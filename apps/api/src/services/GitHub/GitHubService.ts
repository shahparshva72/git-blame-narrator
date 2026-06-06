import { Context, Effect, Layer } from "effect"

export class GitHubService extends Context.Service<GitHubService>()("GitHubService", {
  make: Effect.succeed({}),
}) {}

export const GitHubLive = Layer.effect(GitHubService, GitHubService.make)
