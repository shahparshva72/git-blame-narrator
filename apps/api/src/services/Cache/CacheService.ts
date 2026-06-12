import { Context, Effect, Layer } from "effect";
import { RedisClient, RedisLive } from "../../infra/RedisLive";
import type { FileNarrative } from "../Narrative/narrativeTypes";

const PUBLIC_CACHE_TTL_SECONDS = 24 * 60 * 60;
const PRIVATE_CACHE_TTL_SECONDS = 60 * 60;

const narrativeKey = (id: string, userId?: string) =>
  userId ? `narrative:${id}:user:${userId}` : `narrative:${id}`;

const repoFilePattern = (repo: string, filePath: string) =>
  `narrative:repo:${repo}:file:${filePath}:*`;

export class CacheService extends Context.Service<CacheService>()("CacheService", {
  make: Effect.gen(function* () {
    const { commands: redis } = yield* RedisClient;

    const getNarrative = (id: string, userId?: string) =>
      Effect.tryPromise({
        try: async () => {
          const raw = await redis.get(narrativeKey(id, userId));
          if (!raw) {
            return undefined;
          }
          const parsed = JSON.parse(raw) as FileNarrative;
          return {
            ...parsed,
            generatedAt: new Date(parsed.generatedAt),
            phases: parsed.phases.map((phase) => ({
              ...phase,
              startDate: new Date(phase.startDate),
              endDate: new Date(phase.endDate),
              commits: phase.commits.map((commit) => ({
                ...commit,
                date: new Date(commit.date),
              })),
            })),
            keyShapers: parsed.keyShapers.map((shaper) => ({
              ...shaper,
              firstCommit: new Date(shaper.firstCommit),
              lastCommit: new Date(shaper.lastCommit),
            })),
            turningPoints: parsed.turningPoints.map((phase) => ({
              ...phase,
              startDate: new Date(phase.startDate),
              endDate: new Date(phase.endDate),
              commits: phase.commits.map((commit) => ({
                ...commit,
                date: new Date(commit.date),
              })),
            })),
          } satisfies FileNarrative;
        },
        catch: () => undefined,
      });

    const setNarrative = (narrative: FileNarrative, userId?: string) =>
      Effect.tryPromise({
        try: async () => {
          const ttl = narrative.isPrivate ? PRIVATE_CACHE_TTL_SECONDS : PUBLIC_CACHE_TTL_SECONDS;
          const key = narrativeKey(narrative.id, narrative.isPrivate ? userId : undefined);
          await redis.setex(key, ttl, JSON.stringify(narrative));
        },
        catch: () => undefined,
      });

    const invalidateNarrative = (id: string, userId?: string) =>
      Effect.tryPromise({
        try: async () => {
          await redis.del(narrativeKey(id));
          if (userId) {
            await redis.del(narrativeKey(id, userId));
          }
        },
        catch: () => undefined,
      });

    const invalidateRepoFile = (repo: string, filePath: string) =>
      Effect.tryPromise({
        try: async () => {
          const pattern = repoFilePattern(repo, filePath);
          let cursor = "0";
          do {
            const [nextCursor, keys] = await redis.scan(cursor, "MATCH", pattern, "COUNT", 100);
            cursor = nextCursor;
            if (keys.length > 0) {
              await redis.del(...keys);
            }
          } while (cursor !== "0");
        },
        catch: () => undefined,
      });

    const ping = () =>
      Effect.tryPromise({
        try: () => redis.ping(),
        catch: (cause) => cause,
      });

    return {
      getNarrative,
      setNarrative,
      invalidateNarrative,
      invalidateRepoFile,
      ping,
    };
  }),
}) {}

export const CacheLive = Layer.effect(CacheService, CacheService.make).pipe(Layer.provide(RedisLive));
