import { Context, Effect, Layer } from "effect"

export class AuthService extends Context.Service<AuthService>()("AuthService", {
  make: Effect.succeed({}),
}) {}

export const AuthLive = Layer.effect(AuthService, AuthService.make)
