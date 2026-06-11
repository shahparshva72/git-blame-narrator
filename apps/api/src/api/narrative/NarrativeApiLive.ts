import { Effect, Layer } from "effect";
import { HttpServerRequest } from "effect/unstable/http/HttpServerRequest";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { Api } from "../Api";
import {
  AuthorInfluenceSchema,
  FileNarrativeResponse,
  NarrativeAuthorSchema,
  CommitDiffResponse,
  NarrativeCommitSchema,
  NarrativeListResponse,
  NarrativePhaseSchema,
  NarrativeSummarySchema,
} from "./NarrativeApi";
import { SessionLive, SessionService } from "../../services/Session/SessionService";
import { readCookie, SESSION_COOKIE } from "../../services/Auth/cookies";
import { NarrativeLive, NarrativeService } from "../../services/Narrative/NarrativeService";
import type { FileNarrative } from "../../services/Narrative/narrativeTypes";
import {
  NotFoundError,
  RepoAccessDeniedError,
  UnauthorizedError,
} from "../../errors";

const isUnauthorizedError = (error: unknown): error is UnauthorizedError =>
  typeof error === "object" &&
  error !== null &&
  "_tag" in error &&
  error._tag === "UnauthorizedError";

const isRepoAccessDeniedError = (error: unknown): error is RepoAccessDeniedError =>
  typeof error === "object" &&
  error !== null &&
  "_tag" in error &&
  error._tag === "RepoAccessDeniedError";

const isNotFoundError = (error: unknown): error is NotFoundError =>
  typeof error === "object" &&
  error !== null &&
  "_tag" in error &&
  error._tag === "NotFoundError";

const mapDeclaredErrors =
  <E, A, R>(allowed: (error: unknown) => error is E) =>
  (effect: Effect.Effect<A, unknown, R>) =>
    effect.pipe(
      Effect.catchIf(allowed, (error) => Effect.fail(error)),
      Effect.orDie,
    );

const toResponse = (narrative: FileNarrative) =>
  new FileNarrativeResponse({
    id: narrative.id,
    repo: narrative.repo,
    filePath: narrative.filePath,
    isPrivate: narrative.isPrivate,
    generatedAt: narrative.generatedAt,
    totalCommits: narrative.totalCommits,
    totalAuthors: narrative.totalAuthors,
    fullStory: narrative.fullStory,
    phases: narrative.phases.map(
      (phase) =>
        new NarrativePhaseSchema({
          id: phase.id,
          title: phase.title,
          summary: phase.summary,
          startDate: phase.startDate,
          endDate: phase.endDate,
          turningPoint: phase.turningPoint,
          keyChanges: phase.keyChanges,
          commits: phase.commits.map(
            (commit) =>
              new NarrativeCommitSchema({
                hash: commit.hash,
                shortHash: commit.shortHash,
                date: commit.date,
                message: commit.message,
                author: new NarrativeAuthorSchema({
                  name: commit.author.name,
                  email: commit.author.email,
                }),
              }),
          ),
        }),
    ),
    keyShapers: narrative.keyShapers.map(
      (shaper) =>
        new AuthorInfluenceSchema({
          author: new NarrativeAuthorSchema({
            name: shaper.author.name,
            email: shaper.author.email,
          }),
          commits: shaper.commits,
          linesAdded: shaper.linesAdded,
          linesRemoved: shaper.linesRemoved,
          firstCommit: shaper.firstCommit,
          lastCommit: shaper.lastCommit,
          impactScore: shaper.impactScore,
          keyContributions: shaper.keyContributions,
        }),
    ),
    turningPoints: narrative.turningPoints.map(
      (phase) =>
        new NarrativePhaseSchema({
          id: phase.id,
          title: phase.title,
          summary: phase.summary,
          startDate: phase.startDate,
          endDate: phase.endDate,
          turningPoint: phase.turningPoint,
          keyChanges: phase.keyChanges,
          commits: phase.commits.map(
            (commit) =>
              new NarrativeCommitSchema({
                hash: commit.hash,
                shortHash: commit.shortHash,
                date: commit.date,
                message: commit.message,
                author: new NarrativeAuthorSchema({
                  name: commit.author.name,
                  email: commit.author.email,
                }),
              }),
          ),
        }),
    ),
  });

const readSessionUserId = Effect.gen(function* () {
  const request = yield* HttpServerRequest;
  const sessionToken = readCookie(request.cookies, SESSION_COOKIE);
  if (!sessionToken) {
    return undefined;
  }

  const sessions = yield* SessionService;
  const session = yield* sessions.validate(sessionToken);
  return session?.userId;
});

export const NarrativeApiLive = HttpApiBuilder.group(Api, "narratives", (handlers) =>
  handlers
    .handle("list", () =>
      Effect.gen(function* () {
        const narratives = yield* NarrativeService;
        const userId = yield* readSessionUserId;

        if (!userId) {
          return yield* Effect.fail(
            new UnauthorizedError({
              message: "Sign in to view your narratives.",
              action: "github_auth_required",
            }),
          );
        }

        const items = yield* narratives.listForUser(userId);

        return new NarrativeListResponse({
          narratives: items.map(
            (item) =>
              new NarrativeSummarySchema({
                id: item.id,
                repo: item.repo,
                filePath: item.filePath,
                isPrivate: item.isPrivate,
                generatedAt: item.generatedAt,
                totalCommits: item.totalCommits,
                totalAuthors: item.totalAuthors,
              }),
          ),
        });
      }).pipe(mapDeclaredErrors(isUnauthorizedError)),
    )
    .handle("create", ({ payload }) =>
      Effect.gen(function* () {
        const narratives = yield* NarrativeService;
        const userId = yield* readSessionUserId;

        const narrative = yield* narratives.generate({
          repoUrl: payload.repoUrl,
          filePath: payload.filePath,
          ...(userId ? { userId } : {}),
        });

        return toResponse(narrative);
      }).pipe(
        mapDeclaredErrors(
          (error): error is UnauthorizedError | RepoAccessDeniedError =>
            isUnauthorizedError(error) || isRepoAccessDeniedError(error),
        ),
      ),
    )
    .handle("getById", ({ params }) =>
      Effect.gen(function* () {
        const narratives = yield* NarrativeService;
        const userId = yield* readSessionUserId;

        const narrative = yield* narratives.getById(params.id, userId);

        return toResponse(narrative);
      }).pipe(
        mapDeclaredErrors(
          (error): error is NotFoundError | RepoAccessDeniedError | UnauthorizedError =>
            isNotFoundError(error) ||
            isRepoAccessDeniedError(error) ||
            isUnauthorizedError(error),
        ),
      ),
    )
    .handle("getCommitDiff", ({ params }) =>
      Effect.gen(function* () {
        const narratives = yield* NarrativeService;
        const userId = yield* readSessionUserId;

        const diff = yield* narratives.getCommitDiff(params.id, params.hash, userId);

        return new CommitDiffResponse({
          hash: diff.hash,
          filePath: diff.filePath,
          diff: diff.diff,
        });
      }).pipe(
        mapDeclaredErrors(
          (error): error is NotFoundError | RepoAccessDeniedError | UnauthorizedError =>
            isNotFoundError(error) ||
            isRepoAccessDeniedError(error) ||
            isUnauthorizedError(error),
        ),
      ),
    ),
).pipe(Layer.provide(Layer.mergeAll(NarrativeLive, SessionLive)));
