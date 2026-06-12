import { HttpApi, OpenApi } from "effect/unstable/httpapi";
import { AuthApi, MeApi } from "./auth/AuthApi";
import { HealthApi } from "./health/HealthApi";
import { JobApi } from "./jobs/JobApi";
import { NarrativeApi } from "./narrative/NarrativeApi";

export class Api extends HttpApi.make("git-blame-narrator-api")
  .annotateMerge(
    OpenApi.annotations({
      title: "Git Blame Narrator API",
      version: "0.1.0",
      description: "Git blame narrative generation API with GitHub OAuth authentication.",
    }),
  )
  .add(HealthApi)
  .add(AuthApi)
  .add(MeApi)
  .add(NarrativeApi)
  .add(JobApi) {}
