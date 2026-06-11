import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { Context, Effect, Layer, Redacted } from "effect";
import { AppConfig } from "../../config/AppConfig";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { githubTokens } from "../../db/schema/auth";
import { TokenEncryptionError } from "../Auth/authErrors";
import { createId } from "../Auth/authUtils";
import { GitHubLive, GitHubService } from "../GitHub/GitHubService";

const AUTH_TAG_BYTES = 16;
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

const decodeEncryptionKey = (key: Redacted.Redacted<string>) =>
  Effect.gen(function* () {
    const raw = Redacted.value(key);
    if (!raw) {
      return yield* Effect.fail(
        new TokenEncryptionError({ message: "TOKEN_ENCRYPTION_KEY is not configured" }),
      );
    }
    const buffer = Buffer.from(raw, "base64");
    if (buffer.length !== 32) {
      return yield* Effect.fail(
        new TokenEncryptionError({
          message: "TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key",
        }),
      );
    }
    return buffer;
  });

export type StoredGitHubTokens = {
  accessToken: string;
  refreshToken?: string;
  scopes: string;
  expiresAt?: Date;
  refreshExpiresAt?: Date;
};

export class TokenService extends Context.Service<TokenService>()("TokenService", {
  make: Effect.gen(function* () {
    const { db } = yield* DrizzleService;
    const github = yield* GitHubService;

    const encrypt = (plaintext: string) =>
      Effect.gen(function* () {
        const key = yield* decodeEncryptionKey(yield* AppConfig.tokenEncryptionKey);
        const iv = randomBytes(16);
        const cipher = createCipheriv("aes-256-gcm", key, iv);
        const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
        const authTag = cipher.getAuthTag();
        return {
          ciphertext: Buffer.concat([encrypted, authTag]).toString("base64"),
          iv: iv.toString("base64"),
        };
      });

    const decrypt = (ciphertext: string, iv: string) =>
      Effect.gen(function* () {
        const key = yield* decodeEncryptionKey(yield* AppConfig.tokenEncryptionKey);
        const payload = Buffer.from(ciphertext, "base64");
        const encrypted = payload.subarray(0, payload.length - AUTH_TAG_BYTES);
        const authTag = payload.subarray(payload.length - AUTH_TAG_BYTES);
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
        decipher.setAuthTag(authTag);
        return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
      });

    const storeTokens = (userId: string, tokens: StoredGitHubTokens) =>
      Effect.gen(function* () {
        const { ciphertext: accessEnc, iv: accessIv } = yield* encrypt(tokens.accessToken);
        const refresh =
          tokens.refreshToken !== undefined ? yield* encrypt(tokens.refreshToken) : undefined;

        const existing = yield* db
          .select()
          .from(githubTokens)
          .where(eq(githubTokens.userId, userId))
          .limit(1);

        const values = {
          userId,
          accessTokenEncrypted: accessEnc,
          accessTokenIv: accessIv,
          refreshTokenEncrypted: refresh?.ciphertext,
          refreshTokenIv: refresh?.iv,
          scopes: tokens.scopes,
          expiresAt: tokens.expiresAt,
          refreshExpiresAt: tokens.refreshExpiresAt,
          updatedAt: new Date(),
        };

        if (existing.length > 0) {
          yield* db.update(githubTokens).set(values).where(eq(githubTokens.userId, userId));
          return;
        }

        yield* db.insert(githubTokens).values({
          id: createId(),
          ...values,
        });
      });

    return {
      storeTokens,

      getStoredTokens: (userId: string) =>
        Effect.gen(function* () {
          const rows = yield* db
            .select()
            .from(githubTokens)
            .where(eq(githubTokens.userId, userId))
            .limit(1);

          const row = rows[0];
          if (!row) {
            return undefined;
          }

          const accessToken = yield* decrypt(row.accessTokenEncrypted, row.accessTokenIv);
          const refreshToken =
            row.refreshTokenEncrypted && row.refreshTokenIv
              ? yield* decrypt(row.refreshTokenEncrypted, row.refreshTokenIv)
              : undefined;

          return {
            accessToken,
            refreshToken,
            scopes: row.scopes,
            expiresAt: row.expiresAt ?? undefined,
            refreshExpiresAt: row.refreshExpiresAt ?? undefined,
          };
        }),

      getAccessToken: (userId: string) =>
        Effect.gen(function* () {
          const stored = yield* Effect.gen(function* () {
            const rows = yield* db
              .select()
              .from(githubTokens)
              .where(eq(githubTokens.userId, userId))
              .limit(1);

            const row = rows[0];
            if (!row) {
              return undefined;
            }

            const accessToken = yield* decrypt(row.accessTokenEncrypted, row.accessTokenIv);
            const refreshToken =
              row.refreshTokenEncrypted && row.refreshTokenIv
                ? yield* decrypt(row.refreshTokenEncrypted, row.refreshTokenIv)
                : undefined;

            return {
              accessToken,
              refreshToken,
              scopes: row.scopes,
              expiresAt: row.expiresAt ?? undefined,
              refreshExpiresAt: row.refreshExpiresAt ?? undefined,
            };
          });

          if (!stored) {
            return undefined;
          }

          const expiresSoon =
            stored.expiresAt !== undefined &&
            stored.expiresAt.getTime() <= Date.now() + REFRESH_BUFFER_MS;

          if (!expiresSoon) {
            return stored.accessToken;
          }

          if (!stored.refreshToken) {
            return stored.accessToken;
          }

          if (
            stored.refreshExpiresAt !== undefined &&
            stored.refreshExpiresAt.getTime() <= Date.now()
          ) {
            return stored.accessToken;
          }

          const refreshed = yield* github.refreshAccessToken(stored.refreshToken);
          const expiresAt = refreshed.expires_in
            ? new Date(Date.now() + refreshed.expires_in * 1000)
            : undefined;
          const refreshExpiresAt = refreshed.refresh_token_expires_in
            ? new Date(Date.now() + refreshed.refresh_token_expires_in * 1000)
            : stored.refreshExpiresAt;

          yield* storeTokens(userId, {
            accessToken: refreshed.access_token,
            scopes: refreshed.scope,
            refreshToken: refreshed.refresh_token ?? stored.refreshToken,
            ...(expiresAt ? { expiresAt } : {}),
            ...(refreshExpiresAt ? { refreshExpiresAt } : {}),
          });

          return refreshed.access_token;
        }),

      revokeTokens: (userId: string) =>
        db.delete(githubTokens).where(eq(githubTokens.userId, userId)),
    };
  }),
}) {}

export const TokenLive = Layer.effect(TokenService, TokenService.make).pipe(
  Layer.provide(Layer.mergeAll(DrizzleLive, GitHubLive)),
);
