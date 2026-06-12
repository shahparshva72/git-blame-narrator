import Redis, { type RedisOptions } from "ioredis";
import { Context, Effect, Layer } from "effect";
import { AppConfig } from "../config/AppConfig";

export type RedisConnections = {
  readonly commands: Redis;
  readonly blocking: Redis;
};

const parseRedisUrl = (url: string): RedisOptions => {
  const parsed = new URL(url);
  return {
    host: parsed.hostname,
    port: parsed.port ? Number(parsed.port) : 6379,
    ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
    ...(parsed.username && parsed.username !== "default" ? { username: parsed.username } : {}),
    ...(parsed.pathname.length > 1 ? { db: Number(parsed.pathname.slice(1)) } : {}),
    maxRetriesPerRequest: 3,
    connectTimeout: 5_000,
    commandTimeout: 5_000,
    lazyConnect: true,
  };
};

const connectClient = (client: Redis, label: string) =>
  Effect.tryPromise({
    try: () => client.connect(),
    catch: (cause) => cause,
  }).pipe(
    Effect.tapError((cause) =>
      Effect.logError(
        `Redis ${label} connection failed: ${cause instanceof Error ? cause.message : String(cause)}`,
      ),
    ),
    Effect.orDie,
  );

export class RedisClient extends Context.Service<RedisClient>()("RedisClient", {
  make: Effect.acquireRelease(
    Effect.gen(function* () {
      const redisUrl = yield* AppConfig.redisUrl;
      const options = parseRedisUrl(redisUrl);
      const commands = new Redis(options);
      const blocking = commands.duplicate({
        ...options,
        maxRetriesPerRequest: null,
      });

      yield* connectClient(commands, "commands");
      yield* connectClient(blocking, "blocking");
      yield* Effect.log("Redis connected (commands + blocking)");

      return { commands, blocking } satisfies RedisConnections;
    }),
    ({ commands, blocking }) =>
      Effect.tryPromise(() => Promise.all([commands.quit(), blocking.quit()])).pipe(Effect.orDie),
  ),
}) {}

export const RedisLive = Layer.effect(RedisClient, RedisClient.make);
