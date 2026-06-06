import { Config, Effect } from "effect"

export const AppConfig = {
  port: Config.number("PORT").pipe(Config.withDefault(3000)),
  baseUrl: Config.string("BASE_URL").pipe(Config.withDefault("http://localhost:5173")),
  databaseUrl: Config.redacted("DATABASE_URL"),
} as const

export const loadAppConfig = Effect.gen(function* () {
  const port = yield* AppConfig.port
  const baseUrl = yield* AppConfig.baseUrl
  const databaseUrl = yield* AppConfig.databaseUrl
  return { port, baseUrl, databaseUrl }
})
