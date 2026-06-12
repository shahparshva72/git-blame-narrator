import { Effect, Layer } from "effect";
import { HttpServerRequest } from "effect/unstable/http/HttpServerRequest";
import * as HttpServerResponse from "effect/unstable/http/HttpServerResponse";
import { HttpApiBuilder } from "effect/unstable/httpapi";
import { AppConfig } from "../../config/AppConfig";
import { Api } from "../Api";
import {
  AuthUserProfile,
  DisconnectResponse,
  LogoutResponse,
  MeAuthenticated,
  MeUnauthenticated,
} from "./AuthApi";
import { RateLimitError } from "../../errors";
import { OAuthError } from "../../services/Auth/authErrors";
import { AuthLive, AuthService } from "../../services/Auth/AuthService";
import { RateLimitExceededError, RateLimitLive, RateLimitService } from "../../services/RateLimit/RateLimitService";
import {
  clearOAuthStateCookie,
  clearSessionCookie,
  OAUTH_STATE_COOKIE,
  readCookie,
  SESSION_COOKIE,
  withOAuthStateCookie,
  withSessionCookie,
} from "../../services/Auth/cookies";

const readRequestMeta = Effect.gen(function* () {
  const request = yield* HttpServerRequest;
  return {
    cookies: request.cookies,
    ipAddress: request.remoteAddress.toString(),
    userAgent: request.headers["user-agent"],
  };
});

const oauthFailureRedirect = (message: string) =>
  Effect.gen(function* () {
    const baseUrl = yield* AppConfig.baseUrl;
    const url = `${baseUrl}?auth_error=${encodeURIComponent(message)}`;
    return HttpServerResponse.redirect(url, { status: 302 });
  });

export const AuthApiLive = HttpApiBuilder.group(Api, "auth", (handlers) =>
  handlers
    .handle("githubSignIn", ({ query }) =>
      Effect.gen(function* () {
        const { ipAddress } = yield* readRequestMeta;
        const rateLimit = yield* RateLimitService;

        if (ipAddress) {
          yield* rateLimit.checkOAuthIp(ipAddress).pipe(
            Effect.catchIf(
              (error): error is RateLimitExceededError =>
                error instanceof RateLimitExceededError,
              (error) =>
                Effect.fail(
                  new RateLimitError({
                    message: "Too many OAuth attempts. Try again later.",
                    retryAfterSeconds: error.retryAfterSeconds,
                  }),
                ),
            ),
          );
        }

        const auth = yield* AuthService;
        const result = yield* auth.startGitHubSignIn(query.redirect_to);

        const response = HttpServerResponse.redirect(result.authorizeUrl, { status: 302 });
        return yield* withOAuthStateCookie(response, result.state);
      }).pipe(Effect.orDie),
    )
    .handle("githubCallback", ({ query }) =>
      Effect.gen(function* () {
        const auth = yield* AuthService;
        const { cookies, ipAddress, userAgent } = yield* readRequestMeta;

        const stateCookie = readCookie(cookies, OAUTH_STATE_COOKIE);
        if (!stateCookie || stateCookie !== query.state) {
          return yield* oauthFailureRedirect("OAuth state mismatch");
        }

        const completion = yield* auth
          .completeGitHubSignIn({
            code: query.code,
            state: query.state,
            ...(ipAddress ? { ipAddress } : {}),
            ...(userAgent ? { userAgent } : {}),
          })
          .pipe(
            Effect.catchIf(
              (error): error is OAuthError =>
                typeof error === "object" &&
                error !== null &&
                "_tag" in error &&
                error._tag === "OAuthError",
              (error) => oauthFailureRedirect(error.message),
            ),
          );

        if (HttpServerResponse.isHttpServerResponse(completion)) {
          return completion;
        }

        const result = completion;
        let response = HttpServerResponse.redirect(result.redirectTo, { status: 302 });
        response = yield* clearOAuthStateCookie(response);
        return yield* withSessionCookie(response, result.session.token, result.session.expiresAt);
      }).pipe(Effect.orDie),
    )
    .handle("logout", () =>
      Effect.gen(function* () {
        const auth = yield* AuthService;
        const { cookies } = yield* readRequestMeta;
        const sessionToken = readCookie(cookies, SESSION_COOKIE);

        yield* auth.logout(sessionToken);

        const response = yield* HttpServerResponse.json(
          new LogoutResponse({ message: "Logged out" }),
        );
        return yield* clearSessionCookie(response);
      }).pipe(Effect.orDie),
    ),
).pipe(Layer.provide(Layer.mergeAll(AuthLive, RateLimitLive)));

export const MeApiLive = HttpApiBuilder.group(Api, "me", (handlers) =>
  handlers
    .handle("me", () =>
      Effect.gen(function* () {
        const auth = yield* AuthService;
        const { cookies } = yield* readRequestMeta;
        const sessionToken = readCookie(cookies, SESSION_COOKIE);
        const result = yield* auth.getMe(sessionToken);

        if (!result.authenticated) {
          return new MeUnauthenticated({ authenticated: false });
        }

        return new MeAuthenticated({
          authenticated: true,
          user: new AuthUserProfile({
            id: result.user.id,
            username: result.user.username,
            displayName: result.user.displayName,
            email: result.user.email,
            avatarUrl: result.user.avatarUrl,
          }),
          scopes: result.scopes,
        });
      }).pipe(Effect.orDie),
    )
    .handle("disconnect", () =>
      Effect.gen(function* () {
        const auth = yield* AuthService;
        const { cookies } = yield* readRequestMeta;
        const sessionToken = readCookie(cookies, SESSION_COOKIE);

        yield* auth.disconnect(sessionToken).pipe(
          Effect.catchIf(
            (error): error is OAuthError =>
              typeof error === "object" &&
              error !== null &&
              "_tag" in error &&
              error._tag === "OAuthError",
            (error) => Effect.fail(error),
          ),
        );

        const response = yield* HttpServerResponse.json(
          new DisconnectResponse({ message: "GitHub account disconnected" }),
        );
        return yield* clearSessionCookie(response);
      }).pipe(Effect.orDie),
    ),
).pipe(Layer.provide(AuthLive));
