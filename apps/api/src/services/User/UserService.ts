import { and, eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import { DrizzleLive, DrizzleService } from "../../db/DrizzleLive";
import { account, user } from "../../db/schema/auth";
import { createId, GITHUB_PROVIDER_ID } from "../Auth/authUtils";

export type GitHubProfile = {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
  avatar_url: string | null;
};

export class UserService extends Context.Service<UserService>()("UserService", {
  make: Effect.gen(function* () {
    const { db } = yield* DrizzleService;

    return {
      upsertFromGitHub: (profile: GitHubProfile) =>
        Effect.gen(function* () {
          const githubAccountId = String(profile.id);
          const email = profile.email ?? `${profile.login}@users.noreply.github.com`;
          const now = new Date();

          const linked = yield* db
            .select({ userId: account.userId })
            .from(account)
            .where(
              and(
                eq(account.providerId, GITHUB_PROVIDER_ID),
                eq(account.accountId, githubAccountId),
              ),
            )
            .limit(1);

          const existingUserId = linked[0]?.userId;

          if (existingUserId) {
            yield* db
              .update(user)
              .set({
                name: profile.name ?? profile.login,
                email,
                image: profile.avatar_url,
                username: profile.login,
                emailVerified: profile.email !== null,
                updatedAt: now,
              })
              .where(eq(user.id, existingUserId));

            const rows = yield* db.select().from(user).where(eq(user.id, existingUserId)).limit(1);
            return rows[0]!;
          }

          const userId = createId();
          const accountId = createId();

          yield* db.transaction((tx) =>
            Effect.gen(function* () {
              yield* tx.insert(user).values({
                id: userId,
                name: profile.name ?? profile.login,
                email,
                emailVerified: profile.email !== null,
                image: profile.avatar_url,
                username: profile.login,
              });

              yield* tx.insert(account).values({
                id: accountId,
                userId,
                providerId: GITHUB_PROVIDER_ID,
                accountId: githubAccountId,
                scope: "repo read:user user:email",
              });
            }),
          );

          const rows = yield* db.select().from(user).where(eq(user.id, userId)).limit(1);
          return rows[0]!;
        }),

      getById: (userId: string) =>
        Effect.gen(function* () {
          const rows = yield* db.select().from(user).where(eq(user.id, userId)).limit(1);
          return rows[0];
        }),
    };
  }),
}) {}

export const UserLive = Layer.effect(UserService, UserService.make).pipe(
  Layer.provide(DrizzleLive),
);
