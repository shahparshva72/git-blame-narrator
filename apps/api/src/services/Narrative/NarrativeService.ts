import { Context, Effect, Layer } from "effect";

export class NarrativeService extends Context.Service<NarrativeService>()("NarrativeService", {
  make: Effect.succeed({}),
}) {}

export const NarrativeLive = Layer.effect(NarrativeService, NarrativeService.make);
