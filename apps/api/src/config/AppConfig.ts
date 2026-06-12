import { Config, Effect, Redacted } from "effect";

export const AppConfig = {
  port: Config.number("PORT").pipe(Config.withDefault(3000)),
  baseUrl: Config.string("BASE_URL").pipe(Config.withDefault("http://localhost:5173")),
  apiUrl: Config.string("API_URL").pipe(Config.withDefault("http://localhost:3000")),
  databaseUrl: Config.redacted("DATABASE_URL"),
  githubClientId: Config.string("GITHUB_CLIENT_ID").pipe(Config.withDefault("")),
  githubClientSecret: Config.redacted("GITHUB_CLIENT_SECRET").pipe(
    Config.withDefault(Redacted.make("")),
  ),
  tokenEncryptionKey: Config.redacted("TOKEN_ENCRYPTION_KEY").pipe(
    Config.withDefault(Redacted.make("")),
  ),
  githubOAuthScopes: Config.string("GITHUB_OAUTH_SCOPES").pipe(
    Config.withDefault("repo read:user user:email"),
  ),
  sessionTtlHours: Config.number("SESSION_TTL_HOURS").pipe(Config.withDefault(168)),
  redisUrl: Config.string("REDIS_URL").pipe(Config.withDefault("redis://localhost:6379")),
} as const;

export const loadAppConfig = Effect.gen(function* () {
  const port = yield* AppConfig.port;
  const baseUrl = yield* AppConfig.baseUrl;
  const apiUrl = yield* AppConfig.apiUrl;
  const databaseUrl = yield* AppConfig.databaseUrl;
  return { port, baseUrl, apiUrl, databaseUrl };
});
