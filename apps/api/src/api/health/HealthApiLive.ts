import { sql } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { Api } from "../Api";
import { DbHealthStatus, HealthStatus } from "./HealthApi";

export const HealthApiLive = HttpApiBuilder.group(Api, "health", (handlers) =>
  handlers
    .handle("health", () => Effect.succeed(new HealthStatus({ status: "ok" })))
    .handle("healthDb", () =>
      Effect.gen(function* () {
        const { db } = yield* DrizzleService;
        yield* db.execute(sql`SELECT 1`);
        return new DbHealthStatus({ status: "ok", database: "connected" });
      }).pipe(Effect.orDie),
    ),
).pipe(Layer.provide(DrizzleLive));
