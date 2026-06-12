import { and, eq, gt, lt } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { AppConfig } from "../../config/AppConfig";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { session, user } from "../../db/schema/auth";
import { createId, createSessionToken, hashSessionToken } from "../Auth/authUtils";

export type AuthSession = {
  sessionId: string;
  userId: string;
  token: string;
  expiresAt: Date;
};

export class SessionService extends Context.Service<SessionService>()("SessionService", {
  make: Effect.gen(function* () {
    const sessionTtlHours = yield* AppConfig.sessionTtlHours;
    const { db } = yield* DrizzleService;

    const ttlMs = sessionTtlHours * 60 * 60 * 1000;

    yield* db.delete(session).where(lt(session.expiresAt, new Date())).pipe(Effect.ignore);

    return {
      create: (input: { userId: string; ipAddress?: string; userAgent?: string }) =>
        Effect.gen(function* () {
          const token = createSessionToken();
          const expiresAt = new Date(Date.now() + ttlMs);
          const sessionId = createId();

          yield* db.insert(session).values({
            id: sessionId,
            userId: input.userId,
            token: hashSessionToken(token),
            expiresAt,
            ipAddress: input.ipAddress,
            userAgent: input.userAgent,
          });

          return { sessionId, userId: input.userId, token, expiresAt } satisfies AuthSession;
        }),

      validate: (rawToken: string) =>
        Effect.gen(function* () {
          const hashed = hashSessionToken(rawToken);
          const now = new Date();

          const rows = yield* db
            .select({
              sessionId: session.id,
              userId: session.userId,
              expiresAt: session.expiresAt,
            })
            .from(session)
            .where(and(eq(session.token, hashed), gt(session.expiresAt, now)))
            .limit(1);

          const row = rows[0];
          if (!row) {
            return undefined;
          }

          const expiresAt = new Date(Date.now() + ttlMs);

          yield* db
            .update(session)
            .set({ updatedAt: now, expiresAt })
            .where(eq(session.id, row.sessionId));

          return {
            sessionId: row.sessionId,
            userId: row.userId,
            token: rawToken,
            expiresAt,
          } satisfies AuthSession;
        }),

      deleteByToken: (rawToken: string) =>
        db.delete(session).where(eq(session.token, hashSessionToken(rawToken))),

      deleteById: (sessionId: string) => db.delete(session).where(eq(session.id, sessionId)),

      deleteAllForUser: (userId: string) => db.delete(session).where(eq(session.userId, userId)),

      deleteExpired: () => db.delete(session).where(lt(session.expiresAt, new Date())),
    };
  }),
}) {}

export const SessionLive = Layer.effect(SessionService, SessionService.make).pipe(
  Layer.provide(DrizzleLive),
);

export type AuthUser = typeof user.$inferSelect;
