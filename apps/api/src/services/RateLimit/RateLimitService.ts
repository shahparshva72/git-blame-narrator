import { Context, Effect, Layer } from "effect";
import { RedisClient, RedisLive } from "../../infra/RedisLive";

export class RateLimitExceededError {
  readonly _tag = "RateLimitExceededError" as const;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class RateLimitService extends Context.Service<RateLimitService>()("RateLimitService", {
  make: Effect.gen(function* () {
    const { commands: redis } = yield* RedisClient;

    const checkFixedWindow = (key: string, limit: number, windowSeconds: number) =>
      Effect.gen(function* () {
        const count = yield* Effect.tryPromise({
          try: async () => {
            const pipeline = redis.pipeline();
            pipeline.incr(key);
            pipeline.ttl(key);
            const results = await pipeline.exec();
            const current = Number(results?.[0]?.[1] ?? 0);
            const ttl = Number(results?.[1]?.[1] ?? -1);

            if (ttl < 0) {
              await redis.expire(key, windowSeconds);
            }

            return { current, ttl: ttl > 0 ? ttl : windowSeconds };
          },
          catch: (cause) => cause,
        }).pipe(Effect.orDie);

        if (count.current > limit) {
          return yield* Effect.fail(new RateLimitExceededError(count.ttl));
        }
      });

    return {
      checkOAuthIp: (ip: string) =>
        checkFixedWindow(`ratelimit:oauth:ip:${ip}`, 5, 60 * 60),
      checkNarrativeCreateIp: (ip: string) =>
        checkFixedWindow(`ratelimit:narrative:ip:${ip}`, 10, 60),
      checkAuthenticatedToken: (token: string) =>
        checkFixedWindow(`ratelimit:auth:token:${token}`, 100, 60 * 60),
    };
  }),
}) {}

export const RateLimitLive = Layer.effect(RateLimitService, RateLimitService.make).pipe(
  Layer.provide(RedisLive),
);
