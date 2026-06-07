import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup } from "effect/unstable/httpapi";

export class AuthUserProfile extends Schema.Class<AuthUserProfile>("AuthUserProfile")({
  id: Schema.String,
  username: Schema.NullOr(Schema.String),
  displayName: Schema.String,
  email: Schema.String,
  avatarUrl: Schema.NullOr(Schema.String),
}) {}

export class MeAuthenticated extends Schema.Class<MeAuthenticated>("MeAuthenticated")({
  authenticated: Schema.Literal(true),
  user: AuthUserProfile,
  scopes: Schema.Array(Schema.String),
}) {}

export class MeUnauthenticated extends Schema.Class<MeUnauthenticated>("MeUnauthenticated")({
  authenticated: Schema.Literal(false),
}) {}

export const MeResponse = Schema.Union([MeAuthenticated, MeUnauthenticated]);

export class DisconnectResponse extends Schema.Class<DisconnectResponse>("DisconnectResponse")({
  message: Schema.String,
}) {}

export class LogoutResponse extends Schema.Class<LogoutResponse>("LogoutResponse")({
  message: Schema.String,
}) {}

export class AuthApi extends HttpApiGroup.make("auth", { topLevel: true }).add(
  HttpApiEndpoint.get("githubSignIn", "/auth/github", {
    query: {
      redirect_to: Schema.optional(Schema.String),
    },
    success: Schema.Void,
  }),
  HttpApiEndpoint.get("githubCallback", "/auth/callback", {
    query: {
      code: Schema.String,
      state: Schema.String,
    },
    success: Schema.Void,
  }),
  HttpApiEndpoint.post("logout", "/auth/logout", {
    success: LogoutResponse,
  }),
) {}

export class MeApi extends HttpApiGroup.make("me", { topLevel: true })
  .add(
    HttpApiEndpoint.get("me", "/me", {
      success: MeResponse,
    }),
    HttpApiEndpoint.post("disconnect", "/me/disconnect", {
      success: DisconnectResponse,
    }),
  )
  .prefix("/api") {}
