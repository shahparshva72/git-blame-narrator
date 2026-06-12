import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup } from "effect/unstable/httpapi";
import { NotFoundError, RepoAccessDeniedError, UnauthorizedError } from "../../errors";

export class JobStatusResponse extends Schema.Class<JobStatusResponse>("JobStatusResponse")({
  id: Schema.String,
  status: Schema.String,
  completedPhases: Schema.Number,
  totalPhases: Schema.Number,
  narrativeId: Schema.optional(Schema.String),
  errorMessage: Schema.optional(Schema.String),
}) {}

export class JobApi extends HttpApiGroup.make("jobs", { topLevel: true }).add(
  HttpApiEndpoint.get("getById", "/jobs/:id", {
    params: {
      id: Schema.String,
    },
    success: JobStatusResponse,
    error: Schema.Union([NotFoundError, RepoAccessDeniedError, UnauthorizedError]),
  }),
).prefix("/api") {}
