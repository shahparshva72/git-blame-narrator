import { Context, Effect, Layer } from "effect";

export class GitService extends Context.Service<GitService>()("GitService", {
  make: Effect.succeed({}),
}) {}

export const GitLive = Layer.effect(GitService, GitService.make);
