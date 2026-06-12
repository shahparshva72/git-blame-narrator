import { and, desc, eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { NotFoundError, RepoAccessDeniedError, UnauthorizedError } from "../../errors";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import {
  authorInfluences,
  authors,
  commits,
  narratives,
  phases,
} from "../../db/schema/narrative";
import { CacheLive, CacheService } from "../Cache/CacheService";
import { ChunkerLive, ChunkerService } from "../Chunker/ChunkerService";
import type { FileCommit } from "../Git/gitTypes";
import { GitLive, GitService } from "../Git/GitService";
import { normalizeRepoFilePath, repoSlugToParsedRepo } from "../Git/parseRepoUrl";
import { GitHubLive, GitHubService } from "../GitHub/GitHubService";
import { JobQueueLive, JobQueueService } from "../JobQueue/JobQueueService";
import type { JobPayload } from "../JobQueue/jobTypes";
import { SynthesizerLive, SynthesizerService } from "../Synthesizer/SynthesizerService";
import { TokenLive, TokenService } from "../Token/TokenService";
import { exportNarrativeMarkdown } from "./exportMarkdown";
import type {
  AuthorInfluence,
  CommitDiff,
  FileNarrative,
  GenerateResult,
  NarrativeSummary,
} from "./narrativeTypes";

const MAX_DIFF_CHARS = 50_000;
const SYNC_COMMIT_THRESHOLD = 500;

const computeAuthorInfluences = (fileCommits: FileCommit[]): AuthorInfluence[] => {
  const byEmail = new Map<
    string,
    {
      name: string;
      email: string;
      commitCount: number;
      linesAdded: number;
      linesRemoved: number;
      firstCommit: Date;
      lastCommit: Date;
      subjects: string[];
    }
  >();

  for (const commit of fileCommits) {
    const existing = byEmail.get(commit.authorEmail);
    if (!existing) {
      byEmail.set(commit.authorEmail, {
        name: commit.authorName,
        email: commit.authorEmail,
        commitCount: 1,
        linesAdded: commit.insertions,
        linesRemoved: commit.deletions,
        firstCommit: commit.date,
        lastCommit: commit.date,
        subjects: [commit.subject],
      });
      continue;
    }

    existing.commitCount += 1;
    existing.linesAdded += commit.insertions;
    existing.linesRemoved += commit.deletions;
    existing.firstCommit =
      commit.date < existing.firstCommit ? commit.date : existing.firstCommit;
    existing.lastCommit = commit.date > existing.lastCommit ? commit.date : existing.lastCommit;
    if (existing.subjects.length < 5) {
      existing.subjects.push(commit.subject);
    }
  }

  return [...byEmail.values()]
    .map((entry) => ({
      author: { name: entry.name, email: entry.email },
      commits: entry.commitCount,
      linesAdded: entry.linesAdded,
      linesRemoved: entry.linesRemoved,
      firstCommit: entry.firstCommit,
      lastCommit: entry.lastCommit,
      impactScore: entry.commitCount * 10 + entry.linesAdded + entry.linesRemoved,
      keyContributions: entry.subjects,
    }))
    .sort((left, right) => right.impactScore - left.impactScore);
};

const mapNarrativeRow = (row: {
  id: string;
  repo: string;
  filePath: string;
  isPrivate: boolean;
  generatedAt: Date;
  totalCommits: number;
  totalAuthors: number;
  fullStory: string;
  phases: Array<{
    id: string;
    title: string;
    summary: string;
    startDate: Date;
    endDate: Date;
    turningPoint: boolean;
    keyChanges: string[];
    commits: Array<{
      hash: string;
      shortHash: string;
      date: Date;
      message: string;
      author: { name: string; email: string };
    }>;
  }>;
  authorInfluences: Array<{
    commitCount: number;
    linesAdded: number;
    linesRemoved: number;
    firstCommit: Date;
    lastCommit: Date;
    impactScore: number;
    keyContributions: string[];
    author: { name: string; email: string };
  }>;
}): FileNarrative => {
  const narrativePhases = row.phases.map((phase) => ({
    id: phase.id,
    title: phase.title,
    summary: phase.summary,
    startDate: phase.startDate,
    endDate: phase.endDate,
    turningPoint: phase.turningPoint,
    keyChanges: phase.keyChanges,
    commits: phase.commits.map((commit) => ({
      hash: commit.hash,
      shortHash: commit.shortHash,
      author: commit.author,
      date: commit.date,
      message: commit.message,
    })),
  }));

  return {
    id: row.id,
    repo: row.repo,
    filePath: row.filePath,
    isPrivate: row.isPrivate,
    generatedAt: row.generatedAt,
    totalCommits: row.totalCommits,
    totalAuthors: row.totalAuthors,
    phases: narrativePhases,
    keyShapers: row.authorInfluences.map((influence) => ({
      author: influence.author,
      commits: influence.commitCount,
      linesAdded: influence.linesAdded,
      linesRemoved: influence.linesRemoved,
      firstCommit: influence.firstCommit,
      lastCommit: influence.lastCommit,
      impactScore: influence.impactScore,
      keyContributions: influence.keyContributions,
    })),
    turningPoints: narrativePhases.filter((phase) => phase.turningPoint),
    fullStory: row.fullStory,
  };
};

export class NarrativeService extends Context.Service<NarrativeService>()("NarrativeService", {
  make: Effect.gen(function* () {
    const { db } = yield* DrizzleService;
    const git = yield* GitService;
    const chunker = yield* ChunkerService;
    const synthesizer = yield* SynthesizerService;
    const github = yield* GitHubService;
    const tokens = yield* TokenService;
    const cache = yield* CacheService;
    const jobQueue = yield* JobQueueService;

    const resolveAccessToken = (userId?: string) =>
      userId ? tokens.getAccessToken(userId) : Effect.succeed(undefined);

    const findCachedNarrative = (input: {
      repo: string;
      filePath: string;
      isPrivate: boolean;
      userId?: string;
    }) =>
      Effect.gen(function* () {
        const conditions = [
          eq(narratives.repo, input.repo),
          eq(narratives.filePath, input.filePath),
          eq(narratives.isPrivate, input.isPrivate),
        ];

        if (input.isPrivate) {
          if (!input.userId) {
            return undefined;
          }
          conditions.push(eq(narratives.createdByUserId, input.userId));
        }

        const rows = yield* db
          .select({ id: narratives.id })
          .from(narratives)
          .where(and(...conditions))
          .orderBy(desc(narratives.generatedAt))
          .limit(1);

        const cachedId = rows[0]?.id;
        if (!cachedId) {
          return undefined;
        }

        return yield* loadNarrative(cachedId);
      });

    const listForUser = (userId: string) =>
      Effect.gen(function* () {
        const rows = yield* db
          .select({
            id: narratives.id,
            repo: narratives.repo,
            filePath: narratives.filePath,
            isPrivate: narratives.isPrivate,
            generatedAt: narratives.generatedAt,
            totalCommits: narratives.totalCommits,
            totalAuthors: narratives.totalAuthors,
          })
          .from(narratives)
          .where(eq(narratives.createdByUserId, userId))
          .orderBy(desc(narratives.generatedAt))
          .limit(50);

        return rows satisfies NarrativeSummary[];
      });

    const ensureRepoAccess = (input: {
      slug: string;
      userId?: string;
      accessToken?: string;
    }) =>
      Effect.gen(function* () {
        const unauthenticatedRepo = yield* github.getRepo(input.slug);
        const accessToken = input.accessToken;

        if (unauthenticatedRepo) {
          if (unauthenticatedRepo.private && !accessToken) {
            return yield* Effect.fail(
              new UnauthorizedError({
                message: "This repository is private. Sign in with GitHub to continue.",
                action: "github_auth_required",
              }),
            );
          }

          return {
            isPrivate: unauthenticatedRepo.private,
            accessToken,
          };
        }

        if (!accessToken) {
          return yield* Effect.fail(
            new UnauthorizedError({
              message: "This repository is private. Sign in with GitHub to continue.",
              action: "github_auth_required",
            }),
          );
        }

        const authenticatedRepo = yield* github.getRepo(input.slug, accessToken);
        if (!authenticatedRepo) {
          return yield* Effect.fail(
            new RepoAccessDeniedError({
              repo: input.slug,
              message: "You don't have access to this repository on GitHub",
            }),
          );
        }

        return {
          isPrivate: authenticatedRepo.private,
          accessToken,
        };
      });

    const persistNarrative = (input: {
      repo: string;
      filePath: string;
      isPrivate: boolean;
      userId?: string;
      fullStory: string;
      fileCommits: FileCommit[];
      phaseSummaries: Array<{
        phaseId: string;
        title: string;
        summary: string;
        startDate: Date;
        endDate: Date;
        turningPoint: boolean;
        keyChanges: string[];
        commits: FileCommit[];
      }>;
      authorStats: AuthorInfluence[];
    }) =>
      Effect.gen(function* () {
        const authorIdByEmail = new Map<string, number>();

        for (const influence of input.authorStats) {
          const existing = yield* db
            .select()
            .from(authors)
            .where(eq(authors.email, influence.author.email))
            .limit(1);

          if (existing[0]) {
            authorIdByEmail.set(influence.author.email, existing[0].id);
            continue;
          }

          const inserted = yield* db
            .insert(authors)
            .values({
              name: influence.author.name,
              email: influence.author.email,
            })
            .returning({ id: authors.id });

          const authorRow = inserted[0];
          if (authorRow) {
            authorIdByEmail.set(influence.author.email, authorRow.id);
          }
        }

        return yield* db.transaction((tx) =>
          Effect.gen(function* () {
            const narrativeRows = yield* tx
              .insert(narratives)
              .values({
                repo: input.repo,
                filePath: input.filePath,
                isPrivate: input.isPrivate,
                createdByUserId: input.userId,
                totalCommits: input.fileCommits.length,
                totalAuthors: input.authorStats.length,
                fullStory: input.fullStory,
              })
              .returning();

            const narrative = narrativeRows[0];
            if (!narrative) {
              return yield* Effect.die("Failed to persist narrative");
            }

            for (const [index, phaseSummary] of input.phaseSummaries.entries()) {
              const phaseRows = yield* tx
                .insert(phases)
                .values({
                  narrativeId: narrative.id,
                  title: phaseSummary.title,
                  summary: phaseSummary.summary,
                  startDate: phaseSummary.startDate,
                  endDate: phaseSummary.endDate,
                  turningPoint: phaseSummary.turningPoint,
                  keyChanges: phaseSummary.keyChanges,
                  sortOrder: index,
                })
                .returning();

              const phaseRow = phaseRows[0];
              if (!phaseRow) {
                continue;
              }

              if (phaseSummary.commits.length > 0) {
                yield* tx.insert(commits).values(
                  phaseSummary.commits.map((commit) => ({
                    phaseId: phaseRow.id,
                    hash: commit.hash,
                    shortHash: commit.shortHash,
                    authorId: authorIdByEmail.get(commit.authorEmail)!,
                    date: commit.date,
                    message: commit.subject,
                    body: commit.body,
                    filesChanged: commit.filesChanged,
                    insertions: commit.insertions,
                    deletions: commit.deletions,
                  })),
                );
              }
            }

            if (input.authorStats.length > 0) {
              yield* tx.insert(authorInfluences).values(
                input.authorStats.map((influence) => ({
                  narrativeId: narrative.id,
                  authorId: authorIdByEmail.get(influence.author.email)!,
                  commitCount: influence.commits,
                  linesAdded: influence.linesAdded,
                  linesRemoved: influence.linesRemoved,
                  firstCommit: influence.firstCommit,
                  lastCommit: influence.lastCommit,
                  impactScore: influence.impactScore,
                  keyContributions: influence.keyContributions,
                })),
              );
            }

            yield* cache.invalidateRepoFile(input.repo, input.filePath);

            return narrative.id;
          }),
        );
      });

    type PipelineProgress = {
      status: "cloning" | "parsing" | "chunking" | "synthesizing" | "persisting";
      completedPhases?: number;
      totalPhases?: number;
    };

    const buildFromClone = (input: {
      repo: { slug: string };
      filePath: string;
      repoPath: string;
      isPrivate: boolean;
      userId?: string;
      onProgress?: (update: PipelineProgress) => Effect.Effect<unknown, unknown>;
    }) =>
      Effect.gen(function* () {
        yield* input.onProgress?.({ status: "parsing" }) ?? Effect.void;

        const fileCommits = yield* git.getFileHistory(input.repoPath, input.filePath);

        yield* input.onProgress?.({ status: "chunking" }) ?? Effect.void;

        const commitPhases = chunker.chunkCommits(fileCommits);
        const totalPhases = commitPhases.length;

        yield* input.onProgress?.({
          status: "synthesizing",
          completedPhases: 0,
          totalPhases,
        }) ?? Effect.void;

        const phaseSummaries = yield* synthesizer.summarizePhases(input.filePath, commitPhases);
        const authorStats = computeAuthorInfluences(fileCommits);

        const fullStory = yield* synthesizer.synthesizeNarrative({
          repo: input.repo.slug,
          filePath: input.filePath,
          totalCommits: fileCommits.length,
          totalAuthors: authorStats.length,
          phaseSummaries,
        });

        yield* input.onProgress?.({
          status: "persisting",
          completedPhases: totalPhases,
          totalPhases,
        }) ?? Effect.void;

        const phaseData = commitPhases.map((phase, index) => ({
          phaseId: phase.id,
          title: phaseSummaries[index]?.title ?? phase.title,
          summary: phaseSummaries[index]?.summary ?? "",
          startDate: phase.startDate,
          endDate: phase.endDate,
          turningPoint: phase.turningPoint,
          keyChanges: phase.keyChanges,
          commits: phase.commits,
        }));

        const narrativeId = yield* persistNarrative({
          repo: input.repo.slug,
          filePath: input.filePath,
          isPrivate: input.isPrivate,
          ...(input.userId ? { userId: input.userId } : {}),
          fullStory,
          fileCommits,
          phaseSummaries: phaseData,
          authorStats,
        });

        return yield* loadNarrative(narrativeId);
      });

    const runPipeline = (input: {
      repoUrl: string;
      filePath: string;
      userId?: string;
      onProgress?: (update: PipelineProgress) => Effect.Effect<unknown, unknown>;
    }) =>
      Effect.gen(function* () {
        const repo = yield* git.parseRepoUrl(input.repoUrl);
        const filePath = normalizeRepoFilePath(input.filePath);
        const accessToken = yield* resolveAccessToken(input.userId);
        const access = yield* ensureRepoAccess({
          slug: repo.slug,
          ...(input.userId ? { userId: input.userId } : {}),
          ...(accessToken ? { accessToken } : {}),
        });

        yield* input.onProgress?.({ status: "cloning" }) ?? Effect.void;

        const cloneToken = access.isPrivate ? access.accessToken : accessToken;
        const repoPath = yield* git.cloneRepo(repo, cloneToken ? { accessToken: cloneToken } : {});

        return yield* buildFromClone({
          repo,
          filePath,
          repoPath,
          isPrivate: access.isPrivate,
          ...(input.userId ? { userId: input.userId } : {}),
          ...(input.onProgress ? { onProgress: input.onProgress } : {}),
        });
      });

    const loadNarrative = (id: string) =>
      Effect.gen(function* () {
        const row = yield* db.query.narratives.findFirst({
          where: { id },
          with: {
            phases: {
              orderBy: { sortOrder: "asc" },
              with: {
                commits: {
                  with: { author: true },
                },
              },
            },
            authorInfluences: {
              orderBy: { impactScore: "desc" },
              with: { author: true },
            },
          },
        });

        if (!row) {
          return yield* Effect.fail(new NotFoundError({ resource: "narrative", id }));
        }

        return mapNarrativeRow({
          id: row.id,
          repo: row.repo,
          filePath: row.filePath,
          isPrivate: row.isPrivate,
          generatedAt: row.generatedAt,
          totalCommits: row.totalCommits,
          totalAuthors: row.totalAuthors,
          fullStory: row.fullStory,
          phases: row.phases.map((phase) => ({
            id: phase.id,
            title: phase.title,
            summary: phase.summary,
            startDate: phase.startDate,
            endDate: phase.endDate,
            turningPoint: phase.turningPoint,
            keyChanges: phase.keyChanges,
            commits: phase.commits
              .filter((commit) => commit.author !== null)
              .map((commit) => ({
                hash: commit.hash,
                shortHash: commit.shortHash,
                date: commit.date,
                message: commit.message,
                author: {
                  name: commit.author!.name,
                  email: commit.author!.email,
                },
              })),
          })),
          authorInfluences: row.authorInfluences
            .filter((influence) => influence.author !== null)
            .map((influence) => ({
              commitCount: influence.commitCount,
              linesAdded: influence.linesAdded,
              linesRemoved: influence.linesRemoved,
              firstCommit: influence.firstCommit,
              lastCommit: influence.lastCommit,
              impactScore: influence.impactScore,
              keyContributions: influence.keyContributions,
              author: {
                name: influence.author!.name,
                email: influence.author!.email,
              },
            })),
        });
      });

    const verifyPrivateAccess = (narrative: FileNarrative, userId?: string, accessToken?: string) =>
      Effect.gen(function* () {
        if (!narrative.isPrivate) {
          return;
        }

        if (!userId || !accessToken) {
          return yield* Effect.fail(
            new RepoAccessDeniedError({
              repo: narrative.repo,
              message: "This private narrative requires GitHub authentication",
            }),
          );
        }

        const repo = yield* github.getRepo(narrative.repo, accessToken);
        if (!repo) {
          return yield* Effect.fail(
            new RepoAccessDeniedError({
              repo: narrative.repo,
              message: "You no longer have access to this repository on GitHub",
            }),
          );
        }
      });

    const processJob = (payload: JobPayload) =>
      Effect.gen(function* () {
        yield* jobQueue.updateStatus(payload.jobId, "cloning");

        const narrative = yield* runPipeline({
          repoUrl: payload.repoUrl,
          filePath: payload.filePath,
          ...(payload.userId ? { userId: payload.userId } : {}),
          onProgress: (update) =>
            jobQueue
              .updateStatus(payload.jobId, update.status, {
                ...(update.completedPhases !== undefined
                  ? { completedPhases: update.completedPhases }
                  : {}),
                ...(update.totalPhases !== undefined ? { totalPhases: update.totalPhases } : {}),
              })
              .pipe(Effect.asVoid),
        });

        yield* jobQueue.updateStatus(payload.jobId, "complete", {
          narrativeId: narrative.id,
          completedPhases: narrative.phases.length,
          totalPhases: narrative.phases.length,
        });

        yield* cache.setNarrative(narrative, payload.userId);
      });

    yield* Effect.forkDetach(jobQueue.startWorkers((payload) => processJob(payload)));
    yield* Effect.log("Job queue workers started");

    return {
      generate: (input: { repoUrl: string; filePath: string; userId?: string }) =>
        Effect.gen(function* () {
          const repo = yield* git.parseRepoUrl(input.repoUrl);
          const filePath = normalizeRepoFilePath(input.filePath);
          const accessToken = yield* resolveAccessToken(input.userId);
          const access = yield* ensureRepoAccess({
            slug: repo.slug,
            ...(input.userId ? { userId: input.userId } : {}),
            ...(accessToken ? { accessToken } : {}),
          });

          const cached = yield* findCachedNarrative({
            repo: repo.slug,
            filePath,
            isPrivate: access.isPrivate,
            ...(input.userId ? { userId: input.userId } : {}),
          });

          if (cached) {
            const cachedToken = yield* resolveAccessToken(input.userId);
            yield* verifyPrivateAccess(cached, input.userId, cachedToken);
            return { kind: "sync", narrative: cached } satisfies GenerateResult;
          }

          const cloneToken = access.isPrivate ? access.accessToken : accessToken;
          const repoPath = yield* git.cloneRepo(repo, cloneToken ? { accessToken: cloneToken } : {});
          const commitCount = yield* git.countFileCommits(repoPath, filePath);

          if (commitCount > SYNC_COMMIT_THRESHOLD) {
            const jobId = yield* jobQueue.enqueue({
              repo: repo.slug,
              filePath,
              repoUrl: input.repoUrl,
              ...(input.userId ? { userId: input.userId } : {}),
            });
            return { kind: "async", jobId } satisfies GenerateResult;
          }

          const narrative = yield* buildFromClone({
            repo,
            filePath,
            repoPath,
            isPrivate: access.isPrivate,
            ...(input.userId ? { userId: input.userId } : {}),
          });

          yield* cache.setNarrative(narrative, input.userId);

          return { kind: "sync", narrative } satisfies GenerateResult;
        }),

      processJob,

      getById: (id: string, userId?: string) =>
        Effect.gen(function* () {
          const cached = yield* cache.getNarrative(id, userId);
          const narrative = cached ?? (yield* loadNarrative(id));
          const accessToken = yield* resolveAccessToken(userId);
          yield* verifyPrivateAccess(narrative, userId, accessToken);

          if (!cached) {
            yield* cache.setNarrative(narrative, userId);
          }

          return narrative;
        }),

      exportMarkdown: (id: string, userId?: string) =>
        Effect.gen(function* () {
          const narrative = yield* loadNarrative(id);
          const accessToken = yield* resolveAccessToken(userId);
          yield* verifyPrivateAccess(narrative, userId, accessToken);
          return exportNarrativeMarkdown(narrative);
        }),

      getJobStatus: (jobId: string, userId?: string) =>
        Effect.gen(function* () {
          const job = yield* jobQueue.getStatus(jobId);

          if (job.userId && job.userId !== userId) {
            return yield* Effect.fail(
              new RepoAccessDeniedError({
                repo: job.repo,
                message: "You do not have access to this job",
              }),
            );
          }

          if (job.narrativeId) {
            const narrative = yield* loadNarrative(job.narrativeId);
            const accessToken = yield* resolveAccessToken(userId);
            yield* verifyPrivateAccess(narrative, userId, accessToken);
          }

          return job;
        }),

      listForUser,

      getCommitDiff: (narrativeId: string, commitHash: string, userId?: string) =>
        Effect.gen(function* () {
          const narrative = yield* loadNarrative(narrativeId);
          const accessToken = yield* resolveAccessToken(userId);
          yield* verifyPrivateAccess(narrative, userId, accessToken);

          const commitKnown = narrative.phases
            .flatMap((phase) => phase.commits)
            .some((commit) => commit.hash === commitHash || commit.shortHash === commitHash);

          if (!commitKnown) {
            return yield* Effect.fail(
              new NotFoundError({ resource: "commit", id: commitHash }),
            );
          }

          const fullHash =
            narrative.phases
              .flatMap((phase) => phase.commits)
              .find((commit) => commit.hash === commitHash || commit.shortHash === commitHash)
              ?.hash ?? commitHash;

          const repo = yield* Effect.try({
            try: () => repoSlugToParsedRepo(narrative.repo),
            catch: () =>
              new NotFoundError({
                resource: "repository",
                id: narrative.repo,
              }),
          });

          const cloneToken = narrative.isPrivate ? accessToken : undefined;
          const repoPath = yield* git.cloneRepo(
            repo,
            cloneToken ? { accessToken: cloneToken } : {},
          );

          let diff = yield* git.getCommitFileDiff(repoPath, fullHash, narrative.filePath);
          if (diff.length > MAX_DIFF_CHARS) {
            diff = `${diff.slice(0, MAX_DIFF_CHARS)}\n\n… diff truncated (${diff.length.toLocaleString()} characters total)`;
          }

          return {
            hash: fullHash,
            filePath: narrative.filePath,
            diff,
          } satisfies CommitDiff;
        }),
    };
  }),
}) {}

export const NarrativeLive = Layer.effect(NarrativeService, NarrativeService.make).pipe(
  Layer.provide(
    Layer.mergeAll(
      DrizzleLive,
      GitLive,
      ChunkerLive,
      SynthesizerLive,
      GitHubLive,
      TokenLive,
      CacheLive,
      JobQueueLive,
    ),
  ),
);
