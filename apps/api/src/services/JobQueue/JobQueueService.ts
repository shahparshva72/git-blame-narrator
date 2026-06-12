import { eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { NotFoundError } from "../../errors";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { jobs } from "../../db/schema/narrative";
import { RedisClient, RedisLive } from "../../infra/RedisLive";
import type { JobPayload, JobRecord, JobStatus } from "./jobTypes";

const QUEUE_KEY = "gbn:narrative-jobs";
const MAX_CONCURRENT_JOBS = 10;

export class JobQueueService extends Context.Service<JobQueueService>()("JobQueueService", {
  make: Effect.gen(function* () {
    const { db } = yield* DrizzleService;
    const { commands: redis, blocking: blockingRedis } = yield* RedisClient;

    const mapRow = (row: typeof jobs.$inferSelect): JobRecord => ({
      id: row.id,
      repo: row.repo,
      filePath: row.filePath,
      userId: row.userId,
      status: row.status,
      narrativeId: row.narrativeId,
      completedPhases: row.completedPhases,
      totalPhases: row.totalPhases,
      errorMessage: row.errorMessage,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });

    const enqueue = (input: {
      repo: string;
      filePath: string;
      repoUrl: string;
      userId?: string;
    }) =>
      Effect.gen(function* () {
        const inserted = yield* db
          .insert(jobs)
          .values({
            repo: input.repo,
            filePath: input.filePath,
            userId: input.userId,
            status: "queued",
          })
          .returning();

        const job = inserted[0];
        if (!job) {
          return yield* Effect.die("Failed to create job");
        }

        const payload: JobPayload = {
          jobId: job.id,
          repoUrl: input.repoUrl,
          filePath: input.filePath,
          ...(input.userId ? { userId: input.userId } : {}),
        };

        yield* Effect.tryPromise({
          try: () => redis.lpush(QUEUE_KEY, JSON.stringify(payload)),
          catch: (cause) => cause,
        }).pipe(Effect.orDie);

        return job.id;
      });

    const updateStatus = (
      jobId: string,
      status: JobStatus,
      extra?: {
        completedPhases?: number;
        totalPhases?: number;
        narrativeId?: string;
        errorMessage?: string;
      },
    ) =>
      db
        .update(jobs)
        .set({
          status,
          updatedAt: new Date(),
          ...(extra?.completedPhases !== undefined ? { completedPhases: extra.completedPhases } : {}),
          ...(extra?.totalPhases !== undefined ? { totalPhases: extra.totalPhases } : {}),
          ...(extra?.narrativeId !== undefined ? { narrativeId: extra.narrativeId } : {}),
          ...(extra?.errorMessage !== undefined ? { errorMessage: extra.errorMessage } : {}),
        })
        .where(eq(jobs.id, jobId));

    const getStatus = (jobId: string) =>
      Effect.gen(function* () {
        const rows = yield* db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
        const row = rows[0];
        if (!row) {
          return yield* Effect.fail(new NotFoundError({ resource: "job", id: jobId }));
        }
        return mapRow(row);
      });

    const takeNext = () =>
      Effect.tryPromise({
        try: () =>
          blockingRedis.brpop(QUEUE_KEY, 5).then((result) => {
            if (!result) {
              return undefined;
            }
            return JSON.parse(result[1]) as JobPayload;
          }),
        catch: (cause) => cause,
      }).pipe(Effect.orDie);

    const startWorkers = <R>(
      processor: (payload: JobPayload) => Effect.Effect<void, unknown, R>,
    ) =>
      Effect.gen(function* () {
        let inFlight = 0;

        yield* Effect.forever(
          Effect.gen(function* () {
            const payload = yield* takeNext();
            if (!payload) {
              return;
            }

            while (inFlight >= MAX_CONCURRENT_JOBS) {
              yield* Effect.sleep("100 millis");
            }

            inFlight += 1;
            yield* Effect.forkDetach(
              processor(payload).pipe(
                Effect.catch((error: unknown) =>
                  updateStatus(payload.jobId, "failed", {
                    errorMessage: error instanceof Error ? error.message : "Job failed",
                  }),
                ),
                Effect.ensuring(Effect.sync(() => {
                  inFlight -= 1;
                })),
              ),
            );
          }),
        );
      });

    return {
      enqueue,
      updateStatus,
      getStatus,
      takeNext,
      startWorkers,
    };
  }),
}) {}

export const JobQueueLive = Layer.effect(JobQueueService, JobQueueService.make).pipe(
  Layer.provide(Layer.mergeAll(DrizzleLive, RedisLive)),
);
