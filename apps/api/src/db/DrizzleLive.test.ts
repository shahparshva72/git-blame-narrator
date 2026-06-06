import { assert, describe, it } from "@effect/vitest"
import { ConfigProvider, Effect, Layer } from "effect"
import { sql } from "drizzle-orm"
import { DrizzleLive, DrizzleService } from "./DrizzleLive"

const databaseUrl = process.env.DATABASE_URL

describe("DrizzleLive", () => {
  it.live("connects to the database when DATABASE_URL is set", () => {
    if (!databaseUrl) {
      return Effect.void
    }

    return Effect.gen(function* () {
      const { db } = yield* DrizzleService
      const result = yield* db.execute(sql`SELECT 1 as value`)
      assert.isDefined(result)
    }).pipe(
      Effect.provide(
        DrizzleLive.pipe(
          Layer.provide(
            ConfigProvider.layer(
              ConfigProvider.fromEnv({ env: { DATABASE_URL: databaseUrl } }),
            ),
          ),
        ),
      ),
    )
  })
})
