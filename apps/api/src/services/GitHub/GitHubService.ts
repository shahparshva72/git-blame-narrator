import { Effect, Layer, Redacted } from "effect";
import { HttpClient } from "effect/unstable/http/HttpClient";
import * as HttpClientRequest from "effect/unstable/http/HttpClientRequest";
import type { HttpClientResponse } from "effect/unstable/http/HttpClientResponse";
import * as UrlParams from "effect/unstable/http/UrlParams";
import { NodeHttpClient } from "@effect/platform-node";
import { Context } from "effect";
import { AppConfig } from "../../config/AppConfig";
import { OAuthError } from "../Auth/authErrors";
import type { GitHubProfile } from "../User/UserService";

export type GitHubOAuthTokenResponse = {
  access_token: string;
  token_type: string;
  scope: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  error?: string;
};

type GitHubEmail = {
  email: string;
  primary: boolean;
  verified: boolean;
  visibility: string | null;
};

export type GitHubRepo = {
  full_name: string;
  private: boolean;
  default_branch: string;
  html_url: string;
};

const readJson = <A>(response: HttpClientResponse) =>
  Effect.map(response.json, (body) => body as A);

export class GitHubService extends Context.Service<GitHubService>()("GitHubService", {
  make: Effect.gen(function* () {
    const client = yield* HttpClient;
    const clientId = yield* AppConfig.githubClientId;
    const clientSecret = yield* AppConfig.githubClientSecret;

    const getRepo = (slug: string, accessToken?: string) =>
      Effect.gen(function* () {
        const headers: Record<string, string> = {
          Accept: "application/vnd.github+json",
          "User-Agent": "git-blame-narrator",
        };

        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }

        const request = HttpClientRequest.get(`https://api.github.com/repos/${slug}`).pipe(
          HttpClientRequest.setHeaders(headers),
        );

        const response = yield* client.execute(request);
        if (response.status === 404) {
          return undefined;
        }

        if (response.status !== 200) {
          return yield* Effect.fail(
            new OAuthError({ message: `Failed to fetch repository metadata (${response.status})` }),
          );
        }

        return yield* readJson<GitHubRepo>(response);
      });

    return {
      buildAuthorizeUrl: (input: { redirectUri: string; state: string; scopes: string }) => {
        const params = UrlParams.fromInput({
          client_id: clientId,
          redirect_uri: input.redirectUri,
          scope: input.scopes,
          state: input.state,
        });
        return `https://github.com/login/oauth/authorize?${UrlParams.toString(params)}`;
      },

      exchangeCode: (input: { code: string; redirectUri: string }) =>
        Effect.gen(function* () {
          const request = yield* HttpClientRequest.post(
            "https://github.com/login/oauth/access_token",
          ).pipe(
            HttpClientRequest.setHeaders({
              Accept: "application/json",
              "Content-Type": "application/json",
            }),
            HttpClientRequest.bodyJson({
              client_id: clientId,
              client_secret: Redacted.value(clientSecret),
              code: input.code,
              redirect_uri: input.redirectUri,
            }),
          );

          const response = yield* client.execute(request);
          if (response.status !== 200) {
            return yield* Effect.fail(new OAuthError({ message: "GitHub token exchange failed" }));
          }

          const body = yield* readJson<GitHubOAuthTokenResponse>(response);
          if (body.error || !body.access_token) {
            return yield* Effect.fail(
              new OAuthError({
                message: body.error ?? "GitHub token exchange returned no access token",
              }),
            );
          }

          return body;
        }),

      refreshAccessToken: (refreshToken: string) =>
        Effect.gen(function* () {
          const request = yield* HttpClientRequest.post(
            "https://github.com/login/oauth/access_token",
          ).pipe(
            HttpClientRequest.setHeaders({
              Accept: "application/json",
              "Content-Type": "application/json",
            }),
            HttpClientRequest.bodyJson({
              client_id: clientId,
              client_secret: Redacted.value(clientSecret),
              grant_type: "refresh_token",
              refresh_token: refreshToken,
            }),
          );

          const response = yield* client.execute(request);
          if (response.status !== 200) {
            return yield* Effect.fail(new OAuthError({ message: "GitHub token refresh failed" }));
          }

          const body = yield* readJson<GitHubOAuthTokenResponse>(response);
          if (body.error || !body.access_token) {
            return yield* Effect.fail(
              new OAuthError({
                message: body.error ?? "GitHub token refresh returned no access token",
              }),
            );
          }

          return body;
        }),

      getUser: (accessToken: string) =>
        Effect.gen(function* () {
          const request = HttpClientRequest.get("https://api.github.com/user").pipe(
            HttpClientRequest.setHeader("Authorization", `Bearer ${accessToken}`),
            HttpClientRequest.setHeader("Accept", "application/vnd.github+json"),
            HttpClientRequest.setHeader("User-Agent", "git-blame-narrator"),
          );

          const response = yield* client.execute(request);
          if (response.status !== 200) {
            return yield* Effect.fail(
              new OAuthError({ message: "Failed to fetch GitHub user profile" }),
            );
          }

          return yield* readJson<GitHubProfile>(response);
        }),

      getPrimaryEmail: (accessToken: string) =>
        Effect.gen(function* () {
          const request = HttpClientRequest.get("https://api.github.com/user/emails").pipe(
            HttpClientRequest.setHeader("Authorization", `Bearer ${accessToken}`),
            HttpClientRequest.setHeader("Accept", "application/vnd.github+json"),
            HttpClientRequest.setHeader("User-Agent", "git-blame-narrator"),
          );

          const response = yield* client.execute(request);
          if (response.status !== 200) {
            return undefined;
          }

          const emails = yield* readJson<Array<GitHubEmail>>(response);
          const primary = emails.find((entry) => entry.primary && entry.verified);
          return primary?.email;
        }),

      revokeToken: (accessToken: string) =>
        Effect.gen(function* () {
          const request = yield* HttpClientRequest.delete(
            `https://api.github.com/applications/${clientId}/token`,
          ).pipe(
            HttpClientRequest.setHeaders({
              Accept: "application/vnd.github+json",
              "Content-Type": "application/json",
            }),
            HttpClientRequest.basicAuth(clientId, Redacted.value(clientSecret)),
            HttpClientRequest.bodyJson({ access_token: accessToken }),
          );

          const response = yield* client.execute(request);
          if (response.status !== 204 && response.status !== 404) {
            return yield* Effect.fail(new OAuthError({ message: "Failed to revoke GitHub token" }));
          }
        }),

      getRepo,
      checkRepoAccess: getRepo,
    };
  }),
}) {}

export const GitHubLive = Layer.effect(GitHubService, GitHubService.make).pipe(
  Layer.provide(NodeHttpClient.layerFetch),
);
