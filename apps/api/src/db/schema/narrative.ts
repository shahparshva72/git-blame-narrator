import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const authors = pgTable(
  "authors",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
  },
  (table) => [uniqueIndex("authors_email_idx").on(table.email)],
);

export const narratives = pgTable(
  "narratives",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    repo: text("repo").notNull(),
    filePath: text("file_path").notNull(),
    isPrivate: boolean("is_private").default(false).notNull(),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
    totalCommits: integer("total_commits").notNull(),
    totalAuthors: integer("total_authors").notNull(),
    fullStory: text("full_story").notNull(),
  },
  (table) => [
    index("narratives_repo_file_idx").on(table.repo, table.filePath),
    index("narratives_created_by_idx").on(table.createdByUserId),
    index("narratives_cache_lookup_idx").on(
      table.repo,
      table.filePath,
      table.isPrivate,
      table.createdByUserId,
    ),
  ],
);

export const phases = pgTable(
  "phases",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    narrativeId: uuid("narrative_id")
      .notNull()
      .references(() => narratives.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    startDate: timestamp("start_date", { withTimezone: true }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true }).notNull(),
    turningPoint: boolean("turning_point").default(false).notNull(),
    keyChanges: jsonb("key_changes").$type<string[]>().default([]).notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (table) => [index("phases_narrative_idx").on(table.narrativeId)],
);

export const commits = pgTable(
  "commits",
  {
    id: serial("id").primaryKey(),
    phaseId: uuid("phase_id")
      .notNull()
      .references(() => phases.id, { onDelete: "cascade" }),
    hash: text("hash").notNull(),
    shortHash: text("short_hash").notNull(),
    authorId: integer("author_id")
      .notNull()
      .references(() => authors.id),
    date: timestamp("date", { withTimezone: true }).notNull(),
    message: text("message").notNull(),
    body: text("body").default("").notNull(),
    filesChanged: integer("files_changed").default(0).notNull(),
    insertions: integer("insertions").default(0).notNull(),
    deletions: integer("deletions").default(0).notNull(),
    prNumber: integer("pr_number"),
    prTitle: text("pr_title"),
    prBody: text("pr_body"),
  },
  (table) => [
    index("commits_phase_idx").on(table.phaseId),
    index("commits_author_idx").on(table.authorId),
    index("commits_hash_idx").on(table.hash),
  ],
);

export const authorInfluences = pgTable(
  "author_influences",
  {
    id: serial("id").primaryKey(),
    narrativeId: uuid("narrative_id")
      .notNull()
      .references(() => narratives.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => authors.id),
    commitCount: integer("commit_count").notNull(),
    linesAdded: integer("lines_added").notNull(),
    linesRemoved: integer("lines_removed").notNull(),
    firstCommit: timestamp("first_commit", { withTimezone: true }).notNull(),
    lastCommit: timestamp("last_commit", { withTimezone: true }).notNull(),
    impactScore: integer("impact_score").notNull(),
    keyContributions: jsonb("key_contributions").$type<string[]>().default([]).notNull(),
  },
  (table) => [
    index("author_influences_narrative_idx").on(table.narrativeId),
    uniqueIndex("author_influences_unique_idx").on(table.narrativeId, table.authorId),
  ],
);

export const jobs = pgTable(
  "jobs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    repo: text("repo").notNull(),
    filePath: text("file_path").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    status: text("status", {
      enum: [
        "queued",
        "cloning",
        "parsing",
        "chunking",
        "synthesizing",
        "persisting",
        "complete",
        "failed",
      ],
    }).notNull(),
    narrativeId: uuid("narrative_id").references(() => narratives.id),
    completedPhases: integer("completed_phases").default(0).notNull(),
    totalPhases: integer("total_phases").default(0).notNull(),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("jobs_status_idx").on(table.status),
    index("jobs_user_id_idx").on(table.userId),
  ],
);
