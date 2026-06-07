import { Context, Effect, Layer } from "effect";

export class ChunkerService extends Context.Service<ChunkerService>()("ChunkerService", {
  make: Effect.succeed({}),
}) {}

export const ChunkerLive = Layer.effect(ChunkerService, ChunkerService.make);
