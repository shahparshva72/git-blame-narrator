import { Context, Effect, Layer } from "effect";

export class SynthesizerService extends Context.Service<SynthesizerService>()(
  "SynthesizerService",
  {
    make: Effect.succeed({}),
  },
) {}

export const SynthesizerLive = Layer.effect(SynthesizerService, SynthesizerService.make);
