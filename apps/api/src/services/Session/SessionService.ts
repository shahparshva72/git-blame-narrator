import { Context, Effect, Layer } from "effect"

export class SessionService extends Context.Service<SessionService>()("SessionService", {
  make: Effect.succeed({}),
}) {}

export const SessionLive = Layer.effect(SessionService, SessionService.make)
