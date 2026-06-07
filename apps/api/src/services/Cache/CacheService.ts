import { Context, Effect, Layer } from "effect";

export class CacheService extends Context.Service<CacheService>()("CacheService", {
  make: Effect.succeed({}),
}) {}

export const CacheLive = Layer.effect(CacheService, CacheService.make);
