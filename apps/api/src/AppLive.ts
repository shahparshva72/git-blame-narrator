import { NodeHttpServer } from "@effect/platform-node";
import { Layer } from "effect";
import { HttpRouter } from "effect/unstable/http";
import { HttpApiBuilder, HttpApiSwagger } from "effect/unstable/httpapi";
import { createServer } from "node:http";
import { Api } from "./api/Api";
import { AuthApiLive, MeApiLive } from "./api/auth/AuthApiLive";
import { HealthApiLive } from "./api/health/HealthApiLive";
import { JobApiLive } from "./api/jobs/JobApiLive";
import { NarrativeApiLive } from "./api/narrative/NarrativeApiLive";
import { DrizzleLive } from "./db/DrizzleLive";
import { AuthLive } from "./services/Auth/AuthService";
import { SessionLive } from "./services/Session/SessionService";
import { CacheLive } from "./services/Cache/CacheService";
import { ChunkerLive } from "./services/Chunker/ChunkerService";
import { GitLive } from "./services/Git/GitService";
import { JobQueueLive } from "./services/JobQueue/JobQueueService";
import { RedisLive } from "./infra/RedisLive";
import { NarrativeLive } from "./services/Narrative/NarrativeService";
import { RateLimitLive } from "./services/RateLimit/RateLimitService";
import { SynthesizerLive } from "./services/Synthesizer/SynthesizerService";

const ApiRoutes = Layer.mergeAll(
  HttpApiBuilder.layer(Api, { openapiPath: "/openapi.json" }).pipe(
    Layer.provide(
      Layer.mergeAll(HealthApiLive, AuthApiLive, MeApiLive, NarrativeApiLive, JobApiLive),
    ),
  ),
  HttpApiSwagger.layer(Api, { path: "/docs" }),
);

const ServiceLayers = Layer.mergeAll(
  RedisLive,
  AuthLive,
  SessionLive,
  NarrativeLive,
  SynthesizerLive,
  ChunkerLive,
  GitLive,
  DrizzleLive,
  CacheLive,
  JobQueueLive,
  RateLimitLive,
);

export const AppLive = (port: number) =>
  HttpRouter.serve(ApiRoutes).pipe(
    Layer.provide(ServiceLayers),
    Layer.provide(NodeHttpServer.layer(createServer, { port })),
  );
