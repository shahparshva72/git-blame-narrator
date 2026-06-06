import { NodeHttpServer } from "@effect/platform-node"
import { Layer } from "effect"
import { HttpRouter } from "effect/unstable/http"
import { HttpApiBuilder } from "effect/unstable/httpapi"
import { createServer } from "node:http"
import { Api } from "./api/Api"
import { HealthApiLive } from "./api/health/HealthApiLive"
import { DrizzleLive } from "./db/DrizzleLive"
import { AuthLive } from "./services/Auth/AuthService"
import { CacheLive } from "./services/Cache/CacheService"
import { ChunkerLive } from "./services/Chunker/ChunkerService"
import { GitLive } from "./services/Git/GitService"
import { GitHubLive } from "./services/GitHub/GitHubService"
import { JobQueueLive } from "./services/JobQueue/JobQueueService"
import { NarrativeLive } from "./services/Narrative/NarrativeService"
import { SessionLive } from "./services/Session/SessionService"
import { SynthesizerLive } from "./services/Synthesizer/SynthesizerService"
import { TokenLive } from "./services/Token/TokenService"
import { UserLive } from "./services/User/UserService"

const ApiRoutes = HttpApiBuilder.layer(Api).pipe(Layer.provide(HealthApiLive))

const ServiceLayers = Layer.mergeAll(
  AuthLive,
  UserLive,
  SessionLive,
  TokenLive,
  NarrativeLive,
  SynthesizerLive,
  ChunkerLive,
  GitHubLive,
  GitLive,
  DrizzleLive,
  CacheLive,
  JobQueueLive,
)

export const AppLive = (port: number) =>
  HttpRouter.serve(ApiRoutes).pipe(
    Layer.provide(ServiceLayers),
    Layer.provide(NodeHttpServer.layer(createServer, { port })),
  )
