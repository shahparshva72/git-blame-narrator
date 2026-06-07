import { createHash, randomBytes } from "node:crypto";

export const createId = (): string => randomBytes(16).toString("hex");

export const hashSessionToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

export const createSessionToken = (): string => randomBytes(32).toString("base64url");

export const createOAuthState = (): string => randomBytes(24).toString("base64url");

export const GITHUB_PROVIDER_ID = "github";

export const oauthStateIdentifier = (state: string): string => `oauth_state:${state}`;
