import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup } from "effect/unstable/httpapi";

export class HealthStatus extends Schema.Class<HealthStatus>("HealthStatus")({
  status: Schema.Literal("ok"),
}) {}

export class DbHealthStatus extends Schema.Class<DbHealthStatus>("DbHealthStatus")({
  status: Schema.Literal("ok"),
  database: Schema.Literal("connected"),
}) {}

export class RedisHealthStatus extends Schema.Class<RedisHealthStatus>("RedisHealthStatus")({
  status: Schema.Literal("ok"),
  redis: Schema.Literal("connected"),
}) {}

export class HealthApi extends HttpApiGroup.make("health", { topLevel: true }).add(
  HttpApiEndpoint.get("health", "/health", {
    success: HealthStatus,
  }),
  HttpApiEndpoint.get("healthDb", "/health/db", {
    success: DbHealthStatus,
  }),
  HttpApiEndpoint.get("healthRedis", "/health/redis", {
    success: RedisHealthStatus,
  }),
) {}
