CREATE TABLE "author_influences" (
	"id" serial PRIMARY KEY,
	"narrative_id" uuid NOT NULL,
	"author_id" integer NOT NULL,
	"commit_count" integer NOT NULL,
	"lines_added" integer NOT NULL,
	"lines_removed" integer NOT NULL,
	"first_commit" timestamp with time zone NOT NULL,
	"last_commit" timestamp with time zone NOT NULL,
	"impact_score" integer NOT NULL,
	"key_contributions" jsonb DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "authors" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "commits" (
	"id" serial PRIMARY KEY,
	"phase_id" uuid NOT NULL,
	"hash" text NOT NULL,
	"short_hash" text NOT NULL,
	"author_id" integer NOT NULL,
	"date" timestamp with time zone NOT NULL,
	"message" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"files_changed" integer DEFAULT 0 NOT NULL,
	"insertions" integer DEFAULT 0 NOT NULL,
	"deletions" integer DEFAULT 0 NOT NULL,
	"pr_number" integer,
	"pr_title" text,
	"pr_body" text
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"repo" text NOT NULL,
	"file_path" text NOT NULL,
	"user_id" text,
	"status" text NOT NULL,
	"narrative_id" uuid,
	"completed_phases" integer DEFAULT 0 NOT NULL,
	"total_phases" integer DEFAULT 0 NOT NULL,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "narratives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"repo" text NOT NULL,
	"file_path" text NOT NULL,
	"is_private" boolean DEFAULT false NOT NULL,
	"created_by_user_id" text,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"total_commits" integer NOT NULL,
	"total_authors" integer NOT NULL,
	"full_story" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "phases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"narrative_id" uuid NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"turning_point" boolean DEFAULT false NOT NULL,
	"key_changes" jsonb DEFAULT '[]' NOT NULL,
	"sort_order" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "author_influences_narrative_idx" ON "author_influences" ("narrative_id");--> statement-breakpoint
CREATE UNIQUE INDEX "author_influences_unique_idx" ON "author_influences" ("narrative_id","author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "authors_email_idx" ON "authors" ("email");--> statement-breakpoint
CREATE INDEX "commits_phase_idx" ON "commits" ("phase_id");--> statement-breakpoint
CREATE INDEX "commits_author_idx" ON "commits" ("author_id");--> statement-breakpoint
CREATE INDEX "commits_hash_idx" ON "commits" ("hash");--> statement-breakpoint
CREATE INDEX "jobs_status_idx" ON "jobs" ("status");--> statement-breakpoint
CREATE INDEX "jobs_user_id_idx" ON "jobs" ("user_id");--> statement-breakpoint
CREATE INDEX "narratives_repo_file_idx" ON "narratives" ("repo","file_path");--> statement-breakpoint
CREATE INDEX "narratives_created_by_idx" ON "narratives" ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "phases_narrative_idx" ON "phases" ("narrative_id");--> statement-breakpoint
ALTER TABLE "author_influences" ADD CONSTRAINT "author_influences_narrative_id_narratives_id_fkey" FOREIGN KEY ("narrative_id") REFERENCES "narratives"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "author_influences" ADD CONSTRAINT "author_influences_author_id_authors_id_fkey" FOREIGN KEY ("author_id") REFERENCES "authors"("id");--> statement-breakpoint
ALTER TABLE "commits" ADD CONSTRAINT "commits_phase_id_phases_id_fkey" FOREIGN KEY ("phase_id") REFERENCES "phases"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "commits" ADD CONSTRAINT "commits_author_id_authors_id_fkey" FOREIGN KEY ("author_id") REFERENCES "authors"("id");--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_narrative_id_narratives_id_fkey" FOREIGN KEY ("narrative_id") REFERENCES "narratives"("id");--> statement-breakpoint
ALTER TABLE "narratives" ADD CONSTRAINT "narratives_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "phases" ADD CONSTRAINT "phases_narrative_id_narratives_id_fkey" FOREIGN KEY ("narrative_id") REFERENCES "narratives"("id") ON DELETE CASCADE;