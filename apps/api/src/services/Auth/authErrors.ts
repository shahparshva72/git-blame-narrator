import { Schema } from "effect";

export class OAuthError extends Schema.TaggedErrorClass<OAuthError>()("OAuthError", {
  message: Schema.String,
}) {}

export class TokenRefreshError extends Schema.TaggedErrorClass<TokenRefreshError>()(
  "TokenRefreshError",
  {
    message: Schema.String,
  },
) {}

export class TokenEncryptionError extends Schema.TaggedErrorClass<TokenEncryptionError>()(
  "TokenEncryptionError",
  {
    message: Schema.String,
  },
) {}
