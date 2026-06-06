import { Context, Effect, Layer } from "effect"

export class TokenService extends Context.Service<TokenService>()("TokenService", {
  make: Effect.succeed({}),
}) {}

export const TokenLive = Layer.effect(TokenService, TokenService.make)
