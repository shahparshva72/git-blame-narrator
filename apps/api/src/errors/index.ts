import { Schema } from "effect";

export class DatabaseError extends Schema.TaggedErrorClass<DatabaseError>()("DatabaseError", {
  message: Schema.String,
}) {}

export class NotFoundError extends Schema.TaggedErrorClass<NotFoundError>()("NotFoundError", {
  resource: Schema.String,
  id: Schema.String,
}) {}

export class UnauthorizedError extends Schema.TaggedErrorClass<UnauthorizedError>()(
  "UnauthorizedError",
  {
    message: Schema.String,
    action: Schema.optional(Schema.String),
  },
) {}

export class RepoAccessDeniedError extends Schema.TaggedErrorClass<RepoAccessDeniedError>()(
  "RepoAccessDeniedError",
  {
    repo: Schema.String,
    message: Schema.String,
  },
) {}

export class RateLimitError extends Schema.TaggedErrorClass<RateLimitError>()("RateLimitError", {
  message: Schema.String,
  retryAfterSeconds: Schema.Number,
}) {}
