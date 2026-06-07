import { PgClient } from "@effect/sql-pg";
import * as PgDrizzle from "drizzle-orm/effect-postgres";
import { Config, Context, Effect, Layer } from "effect";
import { relations } from "./relations";

const PgClientLive = Layer.unwrap(
  Effect.gen(function* () {
    const url = yield* Config.redacted("DATABASE_URL");
    return PgClient.layer({ url });
  }),
);

class DrizzleService extends Context.Service<DrizzleService>()("DrizzleService", {
  make: Effect.gen(function* () {
    const db = yield* PgDrizzle.makeWithDefaults({ relations }).pipe(
      Effect.provide(PgDrizzle.DefaultServices),
    );
    return { db };
  }),
}) {}

export const DrizzleLive = Layer.effect(DrizzleService, DrizzleService.make).pipe(
  Layer.provide(PgClientLive),
);

export { DrizzleService };
