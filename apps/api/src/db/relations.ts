import { defineRelations } from "drizzle-orm";
import * as schema from "./schema";

export const relations = defineRelations(schema, (r) => ({
  user: {
    sessions: r.many.session(),
    accounts: r.many.account(),
    githubToken: r.one.githubTokens({ from: r.user.id, to: r.githubTokens.userId }),
    narratives: r.many.narratives(),
    jobs: r.many.jobs(),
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
  narratives: {
    createdBy: r.one.user({ from: r.narratives.createdByUserId, to: r.user.id }),
    phases: r.many.phases(),
    authorInfluences: r.many.authorInfluences(),
  },
  phases: {
    narrative: r.one.narratives({ from: r.phases.narrativeId, to: r.narratives.id }),
    commits: r.many.commits(),
  },
  commits: {
    phase: r.one.phases({ from: r.commits.phaseId, to: r.phases.id }),
    author: r.one.authors({ from: r.commits.authorId, to: r.authors.id }),
  },
  authors: {
    commits: r.many.commits(),
    authorInfluences: r.many.authorInfluences(),
  },
  authorInfluences: {
    narrative: r.one.narratives({
      from: r.authorInfluences.narrativeId,
      to: r.narratives.id,
    }),
    author: r.one.authors({ from: r.authorInfluences.authorId, to: r.authors.id }),
  },
  jobs: {
    narrative: r.one.narratives({ from: r.jobs.narrativeId, to: r.narratives.id }),
    user: r.one.user({ from: r.jobs.userId, to: r.user.id }),
  },
}));
