import { Schema } from "effect";

export class LlmSynthesisError extends Schema.TaggedErrorClass<LlmSynthesisError>()(
  "LlmSynthesisError",
  {
    phase: Schema.optional(Schema.String),
    message: Schema.String,
  },
) {}
