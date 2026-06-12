import { Effect, Layer } from "effect";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { Api } from "../Api";
import { JobStatusResponse } from "./JobApi";
import { SessionLive, SessionService } from "../../services/Session/SessionService";
import { readCookie, SESSION_COOKIE } from "../../services/Auth/cookies";
import { NarrativeLive, NarrativeService } from "../../services/Narrative/NarrativeService";
import {
  NotFoundError,
  RepoAccessDeniedError,
  UnauthorizedError,
} from "../../errors";
import { HttpServerRequest } from "effect/unstable/http/HttpServerRequest";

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

export const JobApiLive = HttpApiBuilder.group(Api, "jobs", (handlers) =>
  handlers.handle("getById", ({ params }) =>
    Effect.gen(function* () {
      const narratives = yield* NarrativeService;
      const userId = yield* readSessionUserId;
      const job = yield* narratives.getJobStatus(params.id, userId);

      return new JobStatusResponse({
        id: job.id,
        status: job.status,
        completedPhases: job.completedPhases,
        totalPhases: job.totalPhases,
        ...(job.narrativeId ? { narrativeId: job.narrativeId } : {}),
        ...(job.errorMessage ? { errorMessage: job.errorMessage } : {}),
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
