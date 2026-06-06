import { Context, Effect, Layer } from "effect"

export class UserService extends Context.Service<UserService>()("UserService", {
  make: Effect.succeed({}),
}) {}

export const UserLive = Layer.effect(UserService, UserService.make)
