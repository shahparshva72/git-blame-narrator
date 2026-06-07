import { Duration } from "effect";
import * as HttpServerResponse from "effect/unstable/http/HttpServerResponse";

export const SESSION_COOKIE = "session";
export const OAUTH_STATE_COOKIE = "oauth_state";

const isProduction = process.env.NODE_ENV === "production";

const baseCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: isProduction,
};

export const sessionCookieMaxAge = (expiresAt: Date) =>
  Duration.seconds(Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)));

export const withSessionCookie = (
  response: HttpServerResponse.HttpServerResponse,
  token: string,
  expiresAt: Date,
) =>
  HttpServerResponse.setCookie(response, SESSION_COOKIE, token, {
    ...baseCookieOptions,
    maxAge: sessionCookieMaxAge(expiresAt),
  });

export const withOAuthStateCookie = (
  response: HttpServerResponse.HttpServerResponse,
  state: string,
) =>
  HttpServerResponse.setCookie(response, OAUTH_STATE_COOKIE, state, {
    ...baseCookieOptions,
    maxAge: Duration.minutes(10),
  });

export const clearSessionCookie = (response: HttpServerResponse.HttpServerResponse) =>
  HttpServerResponse.setCookie(response, SESSION_COOKIE, "", {
    ...baseCookieOptions,
    maxAge: Duration.seconds(0),
  });

export const clearOAuthStateCookie = (response: HttpServerResponse.HttpServerResponse) =>
  HttpServerResponse.setCookie(response, OAUTH_STATE_COOKIE, "", {
    ...baseCookieOptions,
    maxAge: Duration.seconds(0),
  });

export const readCookie = (cookies: Readonly<Record<string, string>>, name: string) =>
  cookies[name];
