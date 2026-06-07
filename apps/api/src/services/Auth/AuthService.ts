import { and, eq, gt } from "drizzle-orm";
import { Context, Effect, Layer, Redacted } from "effect";
import { AppConfig } from "../../config/AppConfig";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { verification } from "../../db/schema/auth";
import { OAuthError } from "./authErrors";
import { createId, createOAuthState, oauthStateIdentifier } from "./authUtils";
import { GitHubLive, GitHubService } from "../GitHub/GitHubService";
import { SessionLive, SessionService } from "../Session/SessionService";
import { TokenLive, TokenService } from "../Token/TokenService";
import { UserLive, UserService } from "../User/UserService";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

export type AuthenticatedUser = {
  id: string;
  username: string | null;
  displayName: string;
  email: string;
  avatarUrl: string | null;
};

export type MeResponse =
  | { authenticated: false }
  | {
      authenticated: true;
      user: AuthenticatedUser;
      scopes: string[];
    };

export class AuthService extends Context.Service<AuthService>()("AuthService", {
  make: Effect.gen(function* () {
    const { db } = yield* DrizzleService;
    const github = yield* GitHubService;
    const users = yield* UserService;
    const sessions = yield* SessionService;
    const tokens = yield* TokenService;
    const apiUrl = yield* AppConfig.apiUrl;
    const baseUrl = yield* AppConfig.baseUrl;
    const scopes = yield* AppConfig.githubOAuthScopes;

    const redirectUri = `${apiUrl}/auth/callback`;

    const toAuthenticatedUser = (row: {
      id: string;
      username: string | null;
      name: string;
      email: string;
      image: string | null;
    }): AuthenticatedUser => ({
      id: row.id,
      username: row.username,
      displayName: row.name,
      email: row.email,
      avatarUrl: row.image,
    });

    return {
      startGitHubSignIn: (redirectTo?: string) =>
        Effect.gen(function* () {
          const clientId = yield* AppConfig.githubClientId;
          const encryptionKey = yield* AppConfig.tokenEncryptionKey;
          if (!clientId || Redacted.value(encryptionKey).length === 0) {
            return yield* Effect.fail(
              new OAuthError({
                message: "GitHub OAuth is not configured (GITHUB_CLIENT_ID, TOKEN_ENCRYPTION_KEY)",
              }),
            );
          }
          const state = createOAuthState();
          const destination = redirectTo ?? baseUrl;
          const expiresAt = new Date(Date.now() + OAUTH_STATE_TTL_MS);

          yield* db.insert(verification).values({
            id: createId(),
            identifier: oauthStateIdentifier(state),
            value: destination,
            expiresAt,
          });

          return {
            authorizeUrl: github.buildAuthorizeUrl({ redirectUri, state, scopes }),
            state,
            redirectTo: destination,
          };
        }),

      completeGitHubSignIn: (input: {
        code: string;
        state: string;
        ipAddress?: string;
        userAgent?: string;
      }) =>
        Effect.gen(function* () {
          const now = new Date();
          const stateRows = yield* db
            .select()
            .from(verification)
            .where(
              and(
                eq(verification.identifier, oauthStateIdentifier(input.state)),
                gt(verification.expiresAt, now),
              ),
            )
            .limit(1);

          const stateRow = stateRows[0];
          if (!stateRow) {
            return yield* Effect.fail(
              new OAuthError({ message: "Invalid or expired OAuth state" }),
            );
          }

          yield* db.delete(verification).where(eq(verification.id, stateRow.id));

          const tokenResponse = yield* github.exchangeCode({
            code: input.code,
            redirectUri,
          });

          let profile = yield* github.getUser(tokenResponse.access_token);
          if (!profile.email) {
            const email = yield* github.getPrimaryEmail(tokenResponse.access_token);
            profile = { ...profile, email: email ?? null };
          }

          const dbUser = yield* users.upsertFromGitHub(profile);

          const expiresAt = tokenResponse.expires_in
            ? new Date(Date.now() + tokenResponse.expires_in * 1000)
            : undefined;
          const refreshExpiresAt = tokenResponse.refresh_token_expires_in
            ? new Date(Date.now() + tokenResponse.refresh_token_expires_in * 1000)
            : undefined;

          yield* tokens.storeTokens(dbUser.id, {
            accessToken: tokenResponse.access_token,
            scopes: tokenResponse.scope,
            ...(tokenResponse.refresh_token ? { refreshToken: tokenResponse.refresh_token } : {}),
            ...(expiresAt ? { expiresAt } : {}),
            ...(refreshExpiresAt ? { refreshExpiresAt } : {}),
          });

          const authSession = yield* sessions.create({
            userId: dbUser.id,
            ...(input.ipAddress ? { ipAddress: input.ipAddress } : {}),
            ...(input.userAgent ? { userAgent: input.userAgent } : {}),
          });

          return {
            user: toAuthenticatedUser(dbUser),
            redirectTo: stateRow.value,
            session: authSession,
          };
        }),

      getMe: (sessionToken?: string) =>
        Effect.gen(function* () {
          if (!sessionToken) {
            return { authenticated: false } satisfies MeResponse;
          }

          const authSession = yield* sessions.validate(sessionToken);
          if (!authSession) {
            return { authenticated: false } satisfies MeResponse;
          }

          const dbUser = yield* users.getById(authSession.userId);
          if (!dbUser) {
            return { authenticated: false } satisfies MeResponse;
          }

          const storedTokens = yield* tokens.getStoredTokens(authSession.userId);
          const scopeList = storedTokens?.scopes.split(/[,\s]+/).filter(Boolean) ?? [];

          return {
            authenticated: true,
            user: toAuthenticatedUser(dbUser),
            scopes: scopeList,
          } satisfies MeResponse;
        }),

      logout: (sessionToken?: string) =>
        Effect.gen(function* () {
          if (sessionToken) {
            yield* sessions.deleteByToken(sessionToken);
          }
        }),

      disconnect: (sessionToken?: string) =>
        Effect.gen(function* () {
          if (!sessionToken) {
            return yield* Effect.fail(new OAuthError({ message: "Not authenticated" }));
          }

          const authSession = yield* sessions.validate(sessionToken);
          if (!authSession) {
            return yield* Effect.fail(new OAuthError({ message: "Not authenticated" }));
          }

          const storedTokens = yield* tokens.getStoredTokens(authSession.userId);
          if (storedTokens?.accessToken) {
            yield* github.revokeToken(storedTokens.accessToken);
          }

          yield* tokens.revokeTokens(authSession.userId);
          yield* sessions.deleteAllForUser(authSession.userId);
        }),
    };
  }),
}) {}

export const AuthLive = Layer.effect(AuthService, AuthService.make).pipe(
  Layer.provide(Layer.mergeAll(DrizzleLive, GitHubLive, UserLive, SessionLive, TokenLive)),
);
