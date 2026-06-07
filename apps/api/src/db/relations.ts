import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session(),
    accounts: r.many.account(),
    githubToken: r.one.githubTokens({ from: r.user.id, to: r.githubTokens.userId }),
  },
  session: {
    user: r.one.user({ from: r.session.userId, to: r.user.id }),
  },
  account: {
    user: r.one.user({ from: r.account.userId, to: r.user.id }),
  },
  githubTokens: {
    user: r.one.user({ from: r.githubTokens.userId, to: r.user.id }),
  },
}));
