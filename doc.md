# Git Blame Narrator — Product Requirements Document

## 1. Executive Summary

**Git Blame Narrator** is a developer tool that transforms raw Git history into a readable, narrative biography of any file in a repository. By analyzing commit messages, diffs, pull request descriptions, and author patterns, the tool synthesizes a coherent story about why a file evolved the way it did, who shaped it most, and what the key turning points were.

The backend is written in **TypeScript** using the **Effect** library and handles Git data parsing, context chunking, and LLM synthesis. Effect provides typed error handling, structured concurrency, dependency injection via Layers, and provider-agnostic AI integration — all of which map directly to this project's async pipeline (clone → parse → chunk → synthesize → cache). Persistent data — narratives, jobs, authors, commit metadata, **user accounts, and encrypted GitHub tokens** — is stored in **PostgreSQL** via **Drizzle ORM**, which provides type-safe schema definitions, zero-overhead query building, and automatic migrations. Redis is used for ephemeral caching, rate limiting, and job queue coordination. The frontend is built in **React** and presents an interactive timeline with expandable story segments, author visualizations, and file evolution maps. **Users authenticate via GitHub OAuth to access private repositories, with scoped token management and session-based access control.**

---

## 2. Problem Statement

Developers frequently need to understand the historical context of a file — why a certain pattern exists, when a critical bug was introduced, or who to ask about a subsystem. Existing tools (`git blame`, `git log`) present raw commit data in chronological lists that require significant manual interpretation. There is no tool that synthesizes this data into a narrative that answers the question: *"What is the story of this file?"*

**For private repositories — where much of professional software development happens — this problem is compounded by the need for authenticated access.** Developers working on proprietary codebases can't use tools that only support public repos. GitHub OAuth integration removes this barrier by letting users securely connect their GitHub identity and access any repository they have permissions to, without sharing long-lived personal access tokens.

### 2.1 Target Users

| Persona | Role | Primary Need |
|---|---|---|
| New Team Member | Junior/Mid Engineer | Onboard quickly by understanding file history without reading every commit |
| Code Archaeologist | Senior Engineer / Staff Engineer | Investigate why legacy decisions were made |
| Tech Lead | Engineering Lead | Prepare context for refactors or ownership transitions |
| Open Source Contributor | External Developer | Understand project norms and file evolution before contributing |
| **Private Repo User** | **Any engineer working on proprietary code** | **Generate narratives for files in private repositories they have access to** |

### 2.2 Pain Points with Existing Tools

- `git log --oneline` shows commits but no narrative thread
- `git blame` shows line-level authorship but no semantic grouping
- GitHub's "History" view is paginated and commit-message-centric
- No tool connects PR descriptions, review comments, and commit messages into a coherent story
- **No narrative tool supports private repositories without manual token management**

---

## 3. Goals & Non-Goals

### 3.1 Goals

1. **Narrative Generation**: Produce a human-readable "biography" of any file that explains its evolution in story form
2. **Key Turning Points**: Automatically identify and highlight major inflection points (rewrites, bug fixes, ownership changes)
3. **Author Influence**: Surface who shaped the file most and in what ways
4. **Interactive Exploration**: Allow users to drill down from high-level narrative into specific commits, diffs, and PRs
5. **Performance**: Generate narratives for files with 500+ commits in under 10 seconds
6. **Private Repository Access**: Allow authenticated users to generate narratives for any private repository they can access on GitHub

### 3.2 Non-Goals

- Real-time narrative updates on every commit (batch/on-demand only)
- Narratives for entire repositories (file-scoped only)
- Automatic code quality judgments or refactoring suggestions
- Integration with non-Git VCS (Mercurial, SVN, etc.)
- Multi-file relationship narratives (out of scope for v1)
- **Acting as a GitHub OAuth identity provider for third-party apps**
- **Requesting write scopes on GitHub (read-only access only)**

---

## 4. User Stories

### US-1: Generate a File Biography
> As a developer, I want to paste a GitHub repo URL and file path, so that I can read a generated narrative about that file's history.

**Acceptance Criteria:**
- User can input a public GitHub repository URL and a file path
- System validates that the file exists in the repo
- System generates a narrative within 10 seconds for files with <500 commits
- Narrative includes: origin story, major phases, key turning points, and dominant authors

### US-2: Explore an Interactive Timeline
> As a developer, I want to view the file's history as an interactive timeline, so that I can click into specific periods or events for more detail.

**Acceptance Criteria:**
- Timeline displays major narrative phases as segments
- Each segment is expandable to show underlying commits
- Commits are clickable and link to GitHub
- Timeline supports zoom (year → month → week granularity)

### US-3: Understand Author Influence
> As a team lead, I want to see who contributed most to a file and when, so that I can identify subject matter experts.

**Acceptance Criteria:**
- Author contribution chart shows lines changed over time by author
- "Key Shapers" section lists top 3 authors with their impact summary
- Hovering an author highlights their commits on the timeline

### US-4: Export or Share Narratives
> As a tech lead, I want to share a file's narrative with my team, so that we can align on context before a refactor.

**Acceptance Criteria:**
- "Copy Link" generates a shareable URL to the narrative view
- "Export Markdown" downloads the narrative as a `.md` file
- Exported markdown includes embedded links to commits and PRs

### US-5: Compare File States
> As a developer, I want to see what changed between two narrative phases, so that I can understand the scope of a rewrite.

**Acceptance Criteria:**
- User can select two points on the timeline
- System displays a diff summary (files changed, lines added/removed)
- Diff is presented in a readable, narrative format (not raw patch)

### US-6: Sign In with GitHub
> As a developer, I want to sign in with my GitHub account, so that the tool knows who I am and can access repositories on my behalf.

**Acceptance Criteria:**
- "Sign in with GitHub" button on the landing page initiates the OAuth flow
- User is redirected to GitHub's authorization screen with requested scopes displayed
- After granting access, user is redirected back and logged in within 2 seconds
- User's GitHub avatar, username, and display name appear in the header
- User can sign out and their tokens are revoked and deleted

### US-7: Generate a Narrative for a Private Repository
> As a developer working on proprietary code, I want to generate a narrative for a file in a private repository I have access to, so that I can onboard teammates or prepare for a refactor.

**Acceptance Criteria:**
- Authenticated user pastes a private repo URL and file path
- System clones the repo using the user's GitHub access token
- System fetches PR descriptions and review comments using the user's token
- Narrative is generated with the same quality and speed as public repos
- If the user lacks access to the repo, a clear error is shown: "You don't have access to this repository on GitHub"
- Unauthenticated users who submit a private repo URL are prompted to sign in

### US-8: Manage GitHub Connection
> As a user, I want to view and manage my GitHub connection, so that I can see what access I've granted and disconnect if needed.

**Acceptance Criteria:**
- Settings page shows connected GitHub account (username, avatar, scopes granted)
- "Disconnect GitHub" button revokes the token on GitHub's side and deletes it locally
- After disconnecting, private repo features are disabled and user is informed
- User can re-authenticate to reconnect

---

## 5. Functional Requirements

### 5.1 Backend (TypeScript / Effect / Drizzle)

| ID | Requirement | Priority |
|---|---|---|
| BE-1 | Clone or shallow-clone GitHub repositories on demand via `@effect/platform/Command` (git CLI) | P0 |
| BE-2 | Parse git log with full diffs, commit messages, and author metadata | P0 |
| BE-3 | Fetch PR descriptions and review comments via GitHub API using `@effect/platform` `HttpClient` | P0 |
| BE-4 | Chunk commit history into semantic phases using heuristics (time gaps, file renames, large diffs) | P0 |
| BE-5 | Synthesize narrative segments via `@effect/ai` `LanguageModel` (OpenAI/Anthropic providers) with chunked context | P0 |
| BE-6 | Persist generated narratives, phases, author influence data, and job state in PostgreSQL via Drizzle ORM | P0 |
| BE-7 | Cache hot narrative lookups in Redis keyed by `(repo, file, commit-range)` for sub-200ms reads | P1 |
| BE-8 | Generate author influence metrics (lines added/removed, commit count, temporal span) | P1 |
| BE-9 | Identify "turning points" using signals: large diffs, revert commits, file renames, PR keywords ("rewrite", "refactor", "fix critical") | P1 |
| BE-10 | Manage database schema evolution via Drizzle Kit migrations (`drizzle-kit generate` / `drizzle-kit migrate`) | P1 |
| BE-11 | **Implement GitHub OAuth 2.0 authorization code flow (authorize → token exchange → token storage)** | **P0** |
| BE-12 | Rate-limit LLM calls (`@effect/experimental/RateLimiter/Redis`) and queue long-running jobs (`@effect/experimental/PersistedQueue`) | P2 |
| BE-13 | **Clone private repositories using the authenticated user's GitHub access token passed via git credential helper or `https://<token>@github.com` URL** | **P0** |
| BE-14 | **Persist GitHub OAuth tokens (access + refresh) encrypted at rest in PostgreSQL; use `Config.redacted` to prevent accidental logging** | **P0** |
| BE-15 | **Implement token refresh flow: detect expired access tokens, exchange refresh token for a new access token, update stored credentials** | **P0** |
| BE-16 | **Verify repository access before cloning: call GitHub API `GET /repos/{owner}/{repo}` with user's token to confirm read permission; surface clear error if 404/403** | **P1** |
| BE-17 | **Manage user sessions via signed, HTTP-only cookies (or JWTs) with configurable TTL; associate sessions with user records in PostgreSQL** | **P0** |
| BE-18 | **Revoke GitHub token on user disconnect: call GitHub API `DELETE /applications/{client_id}/token` and delete local token record** | **P1** |
| BE-19 | **Scope-guard private repo data: narratives generated from private repos are only accessible to users with active GitHub access to that repo; re-verify on access** | **P1** |

### 5.2 Frontend (React)

| ID | Requirement | Priority |
|---|---|---|
| FE-1 | Landing page with repo URL + file path input | P0 |
| FE-2 | Loading state with progress indicators (cloning, parsing, synthesizing) | P0 |
| FE-3 | Narrative view with rendered markdown story | P0 |
| FE-4 | Interactive timeline component with expandable segments | P0 |
| FE-5 | Author influence visualization (bar chart or pie chart) | P1 |
| FE-6 | Commit detail panel with diff preview on segment expand | P1 |
| FE-7 | Shareable URLs with deep-linking to specific narrative views | P1 |
| FE-8 | Export to Markdown functionality | P1 |
| FE-9 | Dark/light mode toggle | P2 |
| FE-10 | Keyboard navigation for timeline (arrow keys, enter to expand) | P2 |
| FE-11 | **"Sign in with GitHub" button on landing page and header; initiates OAuth flow** | **P0** |
| FE-12 | **Authenticated user header: GitHub avatar, display name, dropdown with "Settings" and "Sign out"** | **P0** |
| FE-13 | **Private repo prompt: when an unauthenticated user submits a private repo URL, show an inline card prompting GitHub sign-in** | **P0** |
| FE-14 | **GitHub connection settings page: connected account details, granted scopes, "Disconnect GitHub" action** | **P1** |
| FE-15 | **Auth state management: persist session token, handle token expiry, redirect to re-auth on 401** | **P0** |

---

## 6. System Architecture

### 6.1 High-Level Diagram

```
┌─────────────────┐      ┌──────────────────────────────────┐      ┌─────────────────┐
│   React Client  │◄────►│  Effect HTTP API Server          │◄────►│   LLM Provider  │
│  (Interactive   │      │  (@effect/platform HttpApi,      │      │ (@effect/ai-    │
│   Timeline UI)  │      │   Services + Layers)             │      │  openai/anthropic)│
└─────────────────┘      └──────────────────────────────────┘      └─────────────────┘
        │                        │         │         │
        │            ┌───────────┘         │         └───────────┐
        │            ▼                     ▼                     ▼
        │   ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
        │   │   Git CLI        │  │   GitHub API     │  │   GitHub OAuth   │
        │   │ (Command module) │  │  (HttpClient)    │  │  (Auth + Token)  │
        │   └──────────────────┘  └──────────────────┘  └──────────────────┘
        │                                │
        │                    ┌───────────┴───────────┐
        │                    ▼                       ▼
        │           ┌──────────────────┐    ┌──────────────────┐
        │           │   PostgreSQL     │    │   Redis          │
        │           │ (Drizzle ORM —  │    │ (Cache, Queue,   │
        │           │  Narratives,    │    │  Rate Limiter,   │
        │           │  Jobs, Authors, │    │  Sessions)       │
        │           │  Users, Tokens) │    └──────────────────┘
        │           └──────────────────┘
        │
        └──── OAuth redirect flow (browser ↔ GitHub ↔ API server)
```

### 6.2 GitHub OAuth Flow

```
┌──────────┐     ┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│  Browser │     │  API Server  │     │  GitHub OAuth │     │  PostgreSQL  │
└────┬─────┘     └──────┬───────┘     └──────┬───────┘     └──────┬───────┘
     │                  │                    │                    │
     │  1. Click        │                    │                    │
     │  "Sign in with   │                    │                    │
     │   GitHub"        │                    │                    │
     │─────────────────►│                    │                    │
     │                  │                    │                    │
     │  2. Redirect to  │                    │                    │
     │  GitHub with     │                    │                    │
     │  client_id,      │                    │                    │
     │  redirect_uri,   │                    │                    │
     │  scope, state    │                    │                    │
     │◄─────────────────│                    │                    │
     │                  │                    │                    │
     │  3. User authorizes on GitHub         │                    │
     │──────────────────────────────────────►│                    │
     │                  │                    │                    │
     │  4. Redirect back with code + state   │                    │
     │◄──────────────────────────────────────│                    │
     │                  │                    │                    │
     │  5. POST /auth/  │                    │                    │
     │  callback with   │                    │                    │
     │  code + state    │                    │                    │
     │─────────────────►│                    │                    │
     │                  │                    │                    │
     │                  │  6. Exchange code   │                    │
     │                  │  for access_token   │                    │
     │                  │  + refresh_token    │                    │
     │                  │───────────────────►│                    │
     │                  │◄───────────────────│                    │
     │                  │                    │                    │
     │                  │  7. GET /user       │                    │
     │                  │  (fetch profile)    │                    │
     │                  │───────────────────►│                    │
     │                  │◄───────────────────│                    │
     │                  │                    │                    │
     │                  │  8. Upsert user + store encrypted       │
     │                  │  tokens                                 │
     │                  │────────────────────────────────────────►│
     │                  │◄────────────────────────────────────────│
     │                  │                    │                    │
     │  9. Set session  │                    │                    │
     │  cookie, redirect│                    │                    │
     │  to app          │                    │                    │
     │◄─────────────────│                    │                    │
     │                  │                    │                    │
```

### 6.3 Component Breakdown

#### 6.3.1 Effect Backend Services

Each module is modeled as an **Effect `Context.Tag` service** with a **`Layer` implementation**, composed at the application root. Handlers depend on service interfaces, not concrete implementations — enabling mock layers for tests.

| Service | Layer | Responsibility |
|---|---|---|
| `GitService` | `GitLive` | Clone repos and parse `git log` via `@effect/platform/Command`; extract diffs; handle shallow clones; **inject user's GitHub token into git credential helper for private repo cloning** |
| `GitHubService` | `GitHubLive` | GitHub REST API via `HttpClient`; PRs, reviews, comments; **uses per-request user token from `AuthService` instead of a single app token** |
| `AuthService` | `AuthLive` | **GitHub OAuth flow: generate authorize URL with CSRF state, exchange authorization code for tokens, refresh expired access tokens, revoke tokens on disconnect** |
| `UserService` | `UserLive` | **CRUD for user accounts; upsert on GitHub login; fetch GitHub profile; manage user preferences** |
| `SessionService` | `SessionLive` | **Create and validate user sessions; issue signed HTTP-only cookies; store session data in Redis with configurable TTL** |
| `TokenService` | `TokenLive` | **Encrypt/decrypt GitHub tokens (AES-256-GCM); store in PostgreSQL via `DrizzleService`; token refresh logic; scoped read via `Config.redacted`** |
| `ChunkerService` | `ChunkerLive` | Segment commit history into semantic phases using time/diff heuristics (pure Effect, no I/O) |
| `SynthesizerService` | `SynthesizerLive` | Build prompts; call `@effect/ai` `LanguageModel.generateText`; parallel phase summarization via `Effect.forEach` with `{ concurrency: N }` |
| `NarrativeService` | `NarrativeLive` | Assemble LLM outputs into structured narrative (phases, turning points, authors); persist to PostgreSQL via `DrizzleService`; **associate narratives with user ID for private repos** |
| `DrizzleService` | `DrizzleLive` | Drizzle ORM client wrapping a `node-postgres` connection pool; provides typed queries, inserts, and transactions for all database tables |
| `CacheService` | `CacheLive` | Redis-backed hot cache for recently accessed narratives via `@effect/experimental/Persistence/Redis` |
| `JobQueueService` | `JobQueueLive` | Async narrative jobs via `@effect/experimental/PersistedQueue/Redis` with worker fibers |
| `ApiLive` | — | `@effect/platform` `HttpApi` endpoints, schema validation, middleware (CORS, logging, rate limiting, **authentication middleware**) |

#### 6.3.2 Authentication Middleware

All API endpoints pass through an authentication middleware layer. Routes are classified into three tiers:

| Tier | Routes | Behavior |
|---|---|---|
| **Public** | `POST /api/narratives` (public repos), `GET /api/narratives/:id` (public repo narratives), `GET /auth/github`, `POST /auth/callback` | No authentication required |
| **Auth-Optional** | `POST /api/narratives` (auto-detected) | If repo is private and no session exists, return `401` with `{ action: "github_auth_required" }` |
| **Auth-Required** | `GET /api/me`, `POST /api/me/disconnect`, `GET /api/me/settings`, private repo narrative access | Valid session required; return `401` on missing/expired session |

Middleware implementation via Effect `HttpApiMiddleware`:

```typescript
class AuthMiddleware extends HttpApiMiddleware.Tag<AuthMiddleware>()("AuthMiddleware", {
  provides: CurrentUser,
  failure: Schema.Union(UnauthorizedError, SessionExpiredError),
}) {}
```

#### 6.3.3 Effect Architecture Patterns

| Pattern | Effect API | Usage in This Project |
|---|---|---|
| Service definition | `Context.Tag` + `Effect.Service` | Define `GitService`, `DrizzleService`, `SynthesizerService`, **`AuthService`**, **`TokenService`**, etc. as injectable dependencies |
| Dependency injection | `Layer` composition | Wire services at startup; swap OpenAI ↔ Anthropic via layer provision; swap DrizzleLive for in-memory test layer; **swap `AuthLive` for `AuthTestLive` in tests** |
| Domain schemas | `Schema.Class` / `Schema.Struct` | API request/response validation and serialization; Drizzle tables are the source of truth for persistence shape |
| Typed errors | `Schema.TaggedError` | `GitCloneError`, `GitHubRateLimitError`, `LlmSynthesisError`, `FileNotFoundError`, `DatabaseError`, **`UnauthorizedError`**, **`SessionExpiredError`**, **`TokenRefreshError`**, **`RepoAccessDeniedError`**, **`OAuthCallbackError`** |
| Retry & recovery | `Effect.retry`, `Schedule` | LLM API failures, GitHub rate limits (exponential backoff), **token refresh on 401 from GitHub API** |
| Structured concurrency | `Effect.forEach`, `Fiber`, `Queue` | Parallel phase summarization; background job workers |
| Resource safety | `Effect.acquireRelease`, `Scope` | Temp clone directories, database connection pool, Redis connections, git process handles |
| Configuration | `Config`, `Config.redacted` | API keys, GitHub tokens, **GitHub OAuth `client_id` / `client_secret`**, `DATABASE_URL`, Redis URL, **`TOKEN_ENCRYPTION_KEY`** — never logged in plain text |
| Observability | `Effect.withSpan`, built-in logging | Trace narrative pipeline stages (clone → parse → chunk → synthesize → persist); **trace auth flow (authorize → exchange → profile → persist)** |
| HTTP API | `HttpApi`, `HttpApiBuilder`, `HttpApiEndpoint` | Schema-first REST API with auto-generated OpenAPI docs |
| **HTTP middleware** | **`HttpApiMiddleware`** | **Session validation, current-user injection, auth-tier enforcement** |
| AI abstraction | `@effect/ai` `LanguageModel` | Provider-agnostic LLM calls; swap `@effect/ai-openai` / `@effect/ai-anthropic` at runtime |
| Job queue | `@effect/experimental/PersistedQueue` | Durable Redis-backed queue with automatic retries and job locking |
| Hot caching | `RequestResolver.persisted` + Redis `Persistence` | Cache frequently accessed narratives and GitHub API responses with TTL |
| Rate limiting | `@effect/experimental/RateLimiter/Redis` | Per-IP and per-token rate limits |
| Database access | Drizzle ORM | Type-safe queries, relational reads, and transactions via `DrizzleService` |

#### 6.3.4 React Frontend Components

| Component | Responsibility |
|---|---|
| `RepoInput` | Landing page form for repo URL and file path |
| `LoadingState` | Progress indicator with stage labels |
| `NarrativeView` | Render synthesized story with markdown formatting |
| `Timeline` | Interactive horizontal/vertical timeline with segments |
| `TimelineSegment` | Expandable card for a narrative phase |
| `CommitList` | List of commits within a segment, with diff previews |
| `AuthorChart` | Visualization of author contributions over time |
| `AuthorCard` | Profile card for a key contributor with impact summary |
| `DiffViewer` | Side-by-side or unified diff display |
| `ExportMenu` | Dropdown for copy link, export markdown actions |
| **`GitHubSignInButton`** | **"Sign in with GitHub" button; initiates OAuth redirect** |
| **`UserMenu`** | **Authenticated user header: avatar, name, dropdown with Settings and Sign out** |
| **`PrivateRepoPrompt`** | **Inline card shown when unauthenticated user submits a private repo URL; prompts sign-in** |
| **`GitHubConnectionSettings`** | **Settings page showing connected GitHub account, scopes, and disconnect action** |
| **`AuthCallback`** | **Route handler for `/auth/callback`; exchanges code, sets session, redirects to app** |
| **`AuthProvider`** | **React context provider managing auth state, session token, and 401 redirect logic** |

---

## 7. Data Models

### 7.1 Database Schema (Drizzle ORM)

All persistent data is defined as Drizzle table schemas in `src/db/schema.ts`. These are the source of truth for database structure, and Drizzle Kit generates SQL migrations from them automatically.

```typescript
import { pgTable, text, integer, timestamp, boolean, serial, uuid, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core"
import { relations } from "drizzle-orm"

// ── Users ───────────────────────────────────────────────

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  githubId: integer("github_id").notNull(),
  username: text("username").notNull(),
  displayName: text("display_name"),
  email: text("email"),
  avatarUrl: text("avatar_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("users_github_id_idx").on(table.githubId),
  index("users_username_idx").on(table.username),
])

// ── GitHub Tokens ───────────────────────────────────────

export const githubTokens = pgTable("github_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accessTokenEncrypted: text("access_token_encrypted").notNull(),
  refreshTokenEncrypted: text("refresh_token_encrypted"),
  accessTokenIv: text("access_token_iv").notNull(),
  refreshTokenIv: text("refresh_token_iv"),
  scopes: text("scopes").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  uniqueIndex("github_tokens_user_id_idx").on(table.userId),
])

// ── Sessions ────────────────────────────────────────────

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hashedToken: text("hashed_token").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
}, (table) => [
  index("sessions_user_id_idx").on(table.userId),
  index("sessions_hashed_token_idx").on(table.hashedToken),
  index("sessions_expires_at_idx").on(table.expiresAt),
])

// ── Authors ─────────────────────────────────────────────

export const authors = pgTable("authors", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
}, (table) => [
  uniqueIndex("authors_email_idx").on(table.email),
])

// ── Narratives ──────────────────────────────────────────

export const narratives = pgTable("narratives", {
  id: uuid("id").defaultRandom().primaryKey(),
  repo: text("repo").notNull(),
  filePath: text("file_path").notNull(),
  isPrivate: boolean("is_private").default(false).notNull(),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
  totalCommits: integer("total_commits").notNull(),
  totalAuthors: integer("total_authors").notNull(),
  fullStory: text("full_story").notNull(),
}, (table) => [
  index("narratives_repo_file_idx").on(table.repo, table.filePath),
  index("narratives_created_by_idx").on(table.createdByUserId),
])

// ── Phases ──────────────────────────────────────────────

export const phases = pgTable("phases", {
  id: uuid("id").defaultRandom().primaryKey(),
  narrativeId: uuid("narrative_id").notNull().references(() => narratives.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }).notNull(),
  turningPoint: boolean("turning_point").default(false).notNull(),
  keyChanges: jsonb("key_changes").$type<string[]>().default([]).notNull(),
  sortOrder: integer("sort_order").notNull(),
}, (table) => [
  index("phases_narrative_idx").on(table.narrativeId),
])

// ── Commits ─────────────────────────────────────────────

export const commits = pgTable("commits", {
  id: serial("id").primaryKey(),
  phaseId: uuid("phase_id").notNull().references(() => phases.id, { onDelete: "cascade" }),
  hash: text("hash").notNull(),
  shortHash: text("short_hash").notNull(),
  authorId: integer("author_id").notNull().references(() => authors.id),
  date: timestamp("date", { withTimezone: true }).notNull(),
  message: text("message").notNull(),
  body: text("body").default("").notNull(),
  filesChanged: integer("files_changed").default(0).notNull(),
  insertions: integer("insertions").default(0).notNull(),
  deletions: integer("deletions").default(0).notNull(),
  prNumber: integer("pr_number"),
  prTitle: text("pr_title"),
  prBody: text("pr_body"),
}, (table) => [
  index("commits_phase_idx").on(table.phaseId),
  index("commits_author_idx").on(table.authorId),
  index("commits_hash_idx").on(table.hash),
])

// ── Author Influence (per narrative) ────────────────────

export const authorInfluences = pgTable("author_influences", {
  id: serial("id").primaryKey(),
  narrativeId: uuid("narrative_id").notNull().references(() => narratives.id, { onDelete: "cascade" }),
  authorId: integer("author_id").notNull().references(() => authors.id),
  commitCount: integer("commit_count").notNull(),
  linesAdded: integer("lines_added").notNull(),
  linesRemoved: integer("lines_removed").notNull(),
  firstCommit: timestamp("first_commit", { withTimezone: true }).notNull(),
  lastCommit: timestamp("last_commit", { withTimezone: true }).notNull(),
  impactScore: integer("impact_score").notNull(),
  keyContributions: jsonb("key_contributions").$type<string[]>().default([]).notNull(),
}, (table) => [
  index("author_influences_narrative_idx").on(table.narrativeId),
  uniqueIndex("author_influences_unique_idx").on(table.narrativeId, table.authorId),
])

// ── Jobs ────────────────────────────────────────────────

export const jobs = pgTable("jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  repo: text("repo").notNull(),
  filePath: text("file_path").notNull(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  status: text("status", { enum: ["queued", "cloning", "parsing", "chunking", "synthesizing", "persisting", "complete", "failed"] }).notNull(),
  narrativeId: uuid("narrative_id").references(() => narratives.id),
  completedPhases: integer("completed_phases").default(0).notNull(),
  totalPhases: integer("total_phases").default(0).notNull(),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
  index("jobs_status_idx").on(table.status),
  index("jobs_user_id_idx").on(table.userId),
])

// ── Relations ───────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
  githubToken: one(githubTokens),
  sessions: many(sessions),
  narratives: many(narratives),
  jobs: many(jobs),
}))

export const githubTokensRelations = relations(githubTokens, ({ one }) => ({
  user: one(users, { fields: [githubTokens.userId], references: [users.id] }),
}))

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}))

export const narrativesRelations = relations(narratives, ({ one, many }) => ({
  createdBy: one(users, { fields: [narratives.createdByUserId], references: [users.id] }),
  phases: many(phases),
  authorInfluences: many(authorInfluences),
}))

export const phasesRelations = relations(phases, ({ one, many }) => ({
  narrative: one(narratives, { fields: [phases.narrativeId], references: [narratives.id] }),
  commits: many(commits),
}))

export const commitsRelations = relations(commits, ({ one }) => ({
  phase: one(phases, { fields: [commits.phaseId], references: [phases.id] }),
  author: one(authors, { fields: [commits.authorId], references: [authors.id] }),
}))

export const authorInfluencesRelations = relations(authorInfluences, ({ one }) => ({
  narrative: one(narratives, { fields: [authorInfluences.narrativeId], references: [narratives.id] }),
  author: one(authors, { fields: [authorInfluences.authorId], references: [authors.id] }),
}))

export const jobsRelations = relations(jobs, ({ one }) => ({
  narrative: one(narratives, { fields: [jobs.narrativeId], references: [narratives.id] }),
  user: one(users, { fields: [jobs.userId], references: [users.id] }),
}))
```

### 7.2 Drizzle Client Initialization

```typescript
import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
export const db = drizzle(pool, { schema })
```

### 7.3 Effect Integration — DrizzleService Layer

The Drizzle client is wrapped in an Effect service to integrate with the Layer system, enabling dependency injection and resource-safe connection pool management:

```typescript
import { Context, Effect, Layer } from "effect"
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"

type DrizzleDb = NodePgDatabase<typeof schema>

class DrizzleService extends Context.Tag("DrizzleService")<DrizzleService, {
  readonly db: DrizzleDb
}>() {}

const DrizzleLive = Layer.scoped(
  DrizzleService,
  Effect.acquireRelease(
    Effect.sync(() => {
      const pool = new Pool({ connectionString: process.env.DATABASE_URL })
      return { db: drizzle(pool, { schema }) }
    }),
    ({ db }) => Effect.sync(() => (db as any).$client.end()),
  ),
)
```

### 7.4 Effect Integration — TokenService Layer

The `TokenService` handles encryption, storage, and retrieval of GitHub OAuth tokens:

```typescript
import { Context, Config, Effect, Layer } from "effect"
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

class TokenService extends Context.Tag("TokenService")<TokenService, {
  readonly encrypt: (plaintext: string) => Effect.Effect<{ ciphertext: string; iv: string }>
  readonly decrypt: (ciphertext: string, iv: string) => Effect.Effect<string>
  readonly storeTokens: (userId: string, tokens: {
    accessToken: string
    refreshToken?: string
    scopes: string
    expiresAt?: Date
    refreshExpiresAt?: Date
  }) => Effect.Effect<void>
  readonly getAccessToken: (userId: string) => Effect.Effect<string, TokenRefreshError | UnauthorizedError>
  readonly revokeTokens: (userId: string) => Effect.Effect<void>
}>() {}

const TokenLive = Layer.effect(
  TokenService,
  Effect.gen(function* () {
    const encryptionKey = yield* Config.redacted("TOKEN_ENCRYPTION_KEY")
    const drizzle = yield* DrizzleService
    const github = yield* GitHubService

    return {
      encrypt: (plaintext) => Effect.sync(() => {
        const iv = randomBytes(16)
        const cipher = createCipheriv("aes-256-gcm", /* key from redacted */, iv)
        const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
        const authTag = cipher.getAuthTag()
        return {
          ciphertext: Buffer.concat([encrypted, authTag]).toString("base64"),
          iv: iv.toString("base64"),
        }
      }),
      decrypt: (ciphertext, iv) => Effect.sync(() => {
        // AES-256-GCM decryption with auth tag verification
        // ...
      }),
      storeTokens: (userId, tokens) => Effect.gen(function* () {
        const { ciphertext: accessEnc, iv: accessIv } = yield* this.encrypt(tokens.accessToken)
        // Encrypt refresh token if present, upsert into githubTokens table
        // ...
      }),
      getAccessToken: (userId) => Effect.gen(function* () {
        // Fetch token record; if expired, attempt refresh; if refresh fails, throw
        // ...
      }),
      revokeTokens: (userId) => Effect.gen(function* () {
        // Delete from githubTokens table
        // ...
      }),
    }
  }),
)
```

### 7.5 Example Queries

```typescript
import { eq } from "drizzle-orm"
import { narratives, phases, authorInfluences, users, githubTokens } from "./schema"

// Fetch a full narrative with phases, commits, and author data
const fullNarrative = await db.query.narratives.findFirst({
  where: eq(narratives.id, narrativeId),
  with: {
    phases: {
      orderBy: (phases, { asc }) => [asc(phases.sortOrder)],
      with: { commits: { with: { author: true } } },
    },
    authorInfluences: {
      orderBy: (ai, { desc }) => [desc(ai.impactScore)],
      with: { author: true },
    },
  },
})

// Check for a cached narrative by repo + file path
const existing = await db.query.narratives.findFirst({
  where: and(
    eq(narratives.repo, "owner/repo"),
    eq(narratives.filePath, "src/components/App.tsx"),
  ),
  orderBy: (n, { desc }) => [desc(n.generatedAt)],
})

// Insert a new narrative with phases in a transaction
await db.transaction(async (tx) => {
  const [narrative] = await tx.insert(narratives).values({
    repo: "owner/repo",
    filePath: "src/components/App.tsx",
    isPrivate: true,
    createdByUserId: currentUser.id,
    totalCommits: 142,
    totalAuthors: 8,
    fullStory: markdownContent,
  }).returning()

  await tx.insert(phases).values(
    phasesData.map((p, i) => ({
      narrativeId: narrative.id,
      title: p.title,
      summary: p.summary,
      startDate: p.startDate,
      endDate: p.endDate,
      turningPoint: p.turningPoint,
      keyChanges: p.keyChanges,
      sortOrder: i,
    })),
  )
})

// Upsert user on GitHub OAuth login
await db.insert(users).values({
  githubId: githubProfile.id,
  username: githubProfile.login,
  displayName: githubProfile.name,
  email: githubProfile.email,
  avatarUrl: githubProfile.avatar_url,
}).onConflictDoUpdate({
  target: users.githubId,
  set: {
    username: githubProfile.login,
    displayName: githubProfile.name,
    email: githubProfile.email,
    avatarUrl: githubProfile.avatar_url,
    updatedAt: new Date(),
  },
}).returning()
```

### 7.6 API Schemas (Effect Schema)

Effect `Schema` classes remain the contract for HTTP API request/response validation and serialization. They map to Drizzle query results but are defined independently so the API surface isn't coupled to the database shape:

```typescript
import { Schema } from "effect"

class Author extends Schema.Class<Author>("Author")({
  name: Schema.String,
  email: Schema.String,
}) {}

class PhaseResponse extends Schema.Class<PhaseResponse>("PhaseResponse")({
  id: Schema.String,
  title: Schema.String,
  summary: Schema.String,
  startDate: Schema.DateFromSelf,
  endDate: Schema.DateFromSelf,
  turningPoint: Schema.Boolean,
  keyChanges: Schema.Array(Schema.String),
  commits: Schema.Array(Schema.Struct({
    hash: Schema.String,
    shortHash: Schema.String,
    author: Author,
    date: Schema.DateFromSelf,
    message: Schema.String,
    prNumber: Schema.optional(Schema.Number),
  })),
}) {}

class AuthorInfluenceResponse extends Schema.Class<AuthorInfluenceResponse>("AuthorInfluenceResponse")({
  author: Author,
  commits: Schema.Number,
  linesAdded: Schema.Number,
  linesRemoved: Schema.Number,
  firstCommit: Schema.DateFromSelf,
  lastCommit: Schema.DateFromSelf,
  impactScore: Schema.Number,
  keyContributions: Schema.Array(Schema.String),
}) {}

class FileNarrativeResponse extends Schema.Class<FileNarrativeResponse>("FileNarrativeResponse")({
  id: Schema.String,
  repo: Schema.String,
  filePath: Schema.String,
  isPrivate: Schema.Boolean,
  generatedAt: Schema.DateFromSelf,
  totalCommits: Schema.Number,
  totalAuthors: Schema.Number,
  phases: Schema.Array(PhaseResponse),
  keyShapers: Schema.Array(AuthorInfluenceResponse),
  turningPoints: Schema.Array(PhaseResponse),
  fullStory: Schema.String,
}) {}

// ── Auth Schemas ────────────────────────────────────────

class GitHubUser extends Schema.Class<GitHubUser>("GitHubUser")({
  id: Schema.String,
  username: Schema.String,
  displayName: Schema.optional(Schema.String),
  email: Schema.optional(Schema.String),
  avatarUrl: Schema.String,
}) {}

class AuthStatusResponse extends Schema.Class<AuthStatusResponse>("AuthStatusResponse")({
  authenticated: Schema.Boolean,
  user: Schema.optional(GitHubUser),
  scopes: Schema.optional(Schema.Array(Schema.String)),
}) {}

class OAuthCallbackRequest extends Schema.Class<OAuthCallbackRequest>("OAuthCallbackRequest")({
  code: Schema.String,
  state: Schema.String,
}) {}
```

### 7.7 Domain Errors

All backend errors are modeled as `Schema.TaggedError` variants for type-safe handling in Effect pipelines:

```typescript
class GitCloneError extends Schema.TaggedError<GitCloneError>()("GitCloneError", {
  repo: Schema.String,
  cause: Schema.String,
}) {}

class GitHubRateLimitError extends Schema.TaggedError<GitHubRateLimitError>()("GitHubRateLimitError", {
  resetAt: Schema.DateFromSelf,
}) {}

class LlmSynthesisError extends Schema.TaggedError<LlmSynthesisError>()("LlmSynthesisError", {
  phase: Schema.optional(Schema.String),
  cause: Schema.String,
}) {}

class FileNotFoundError extends Schema.TaggedError<FileNotFoundError>()("FileNotFoundError", {
  repo: Schema.String,
  filePath: Schema.String,
}) {}

class DatabaseError extends Schema.TaggedError<DatabaseError>()("DatabaseError", {
  operation: Schema.String,
  cause: Schema.String,
}) {}

class UnauthorizedError extends Schema.TaggedError<UnauthorizedError>()("UnauthorizedError", {
  reason: Schema.String,
}) {}

class SessionExpiredError extends Schema.TaggedError<SessionExpiredError>()("SessionExpiredError", {
  expiredAt: Schema.DateFromSelf,
}) {}

class TokenRefreshError extends Schema.TaggedError<TokenRefreshError>()("TokenRefreshError", {
  userId: Schema.String,
  cause: Schema.String,
}) {}

class RepoAccessDeniedError extends Schema.TaggedError<RepoAccessDeniedError>()("RepoAccessDeniedError", {
  repo: Schema.String,
  reason: Schema.String,
}) {}

class OAuthCallbackError extends Schema.TaggedError<OAuthCallbackError>()("OAuthCallbackError", {
  cause: Schema.String,
}) {}
```

---

## 8. LLM Prompting Strategy

### 8.1 Context Chunking

Files with long histories exceed LLM context windows. The chunking strategy:

1. **Phase Segmentation**: Group commits into phases using:
   - Time gaps > 30 days
   - File renames
   - Commit messages containing keywords: "rewrite", "refactor", "migrate", "v2", "deprecate"
   - Diffs with >50% line changes

2. **Summarization Cascade** (implemented in `SynthesizerService`):
   - First pass: Summarize each phase independently via `LanguageModel.generateText`, run in parallel with `Effect.forEach(phases, summarizePhase, { concurrency: 5 })`
   - Second pass: Synthesize phase summaries into overall narrative
   - For very long histories: Summarize groups of phases, then synthesize
   - All LLM calls go through `@effect/ai` `LanguageModel` — provider (OpenAI/Anthropic) is selected via Layer provision, not hardcoded

### 8.2 Provider Configuration

LLM providers are wired as interchangeable Layers at startup:

```typescript
import { LanguageModel } from "@effect/ai"
import { OpenAiClient, OpenAiLanguageModel } from "@effect/ai-openai"
import { AnthropicClient, AnthropicLanguageModel } from "@effect/ai-anthropic"
import { Config, Layer } from "effect"
import { FetchHttpClient } from "@effect/platform"

// OpenAI
const OpenAi = OpenAiClient.layerConfig({
  apiKey: Config.redacted("OPENAI_API_KEY"),
}).pipe(Layer.provide(FetchHttpClient.layer))

const Gpt4o = OpenAiLanguageModel.model("gpt-4o").pipe(Layer.provide(OpenAi))

// Anthropic
const Anthropic = AnthropicClient.layerConfig({
  apiKey: Config.redacted("ANTHROPIC_API_KEY"),
}).pipe(Layer.provide(FetchHttpClient.layer))

const ClaudeSonnet = AnthropicLanguageModel.model("claude-3-5-sonnet-20241022").pipe(Layer.provide(Anthropic))
```

Failed LLM calls are retried with `Effect.retry({ schedule: Schedule.exponential("200 millis").pipe(Schedule.compose(Schedule.recurs(3))) })`.

### 8.3 Prompt Templates

#### Phase Summary Prompt

```
You are a technical historian analyzing the evolution of a source code file.

File: {file_path}
Phase: {phase_title} ({start_date} to {end_date})
Commits: {commit_count}

Commits in this phase:
{commit_messages_and_diffs}

Write a 2-3 paragraph summary of what happened in this phase. Focus on:
- What changes were made and why
- Any patterns or architectural decisions
- Notable bugs fixed or introduced
- Keep it factual and grounded in the commit data
```

#### Overall Narrative Prompt

```
You are writing a "biography" of a source code file based on its git history.

File: {file_path}
Repository: {repo}
Total Commits: {total_commits}
Total Authors: {total_authors}

Phase Summaries:
{phase_summaries}

Write a cohesive narrative (500-800 words) that tells the story of this file:
1. How it began (origin)
2. Major phases of evolution
3. Key turning points
4. Who shaped it most
5. Where it stands today

Use a journalistic, engaging tone. Include specific dates and author names where relevant.
```

#### Turning Point Identification Prompt

```
Given the following commit history, identify the 3-5 most significant turning points.
A turning point is a commit or short series of commits that fundamentally changed the file's direction, structure, or purpose.

For each turning point, provide:
- Date
- Commit hash
- Brief explanation of why it matters
```

---

## 9. API Specification

The REST API is defined schema-first using `@effect/platform` `HttpApi`. Request and response bodies are validated automatically via `effect/Schema`. OpenAPI documentation is auto-generated via `HttpApiSwagger.layer`.

### 9.1 Authentication Endpoints

#### GET /auth/github
Initiate GitHub OAuth flow.

**Query Parameters:**
- `redirect_to` (optional): URL to redirect to after authentication (default: `/`)

**Response (302 Redirect):**
Redirects to GitHub's authorization URL:
```
https://github.com/login/oauth/authorize?
  client_id={GITHUB_CLIENT_ID}&
  redirect_uri={BASE_URL}/auth/callback&
  scope=repo read:user user:email&
  state={csrf_token}
```

**OAuth Scopes Requested:**

| Scope | Purpose |
|---|---|
| `repo` | Read access to private repositories (clone, git log, file contents) |
| `read:user` | Read user profile information (username, avatar, display name) |
| `user:email` | Read user's email address for account creation |

#### POST /auth/callback
Exchange authorization code for tokens and create session.

**Request:**
```json
{
  "code": "abc123def456",
  "state": "csrf_token_from_cookie"
}
```

**Response (200 OK):**
```json
{
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "octocat",
    "displayName": "The Octocat",
    "email": "octocat@github.com",
    "avatarUrl": "https://avatars.githubusercontent.com/u/1?v=4"
  },
  "redirect_to": "/"
}
```

Sets `session` HTTP-only, Secure, SameSite=Lax cookie.

#### GET /api/me
Get current authenticated user.

**Headers:** `Cookie: session={token}`

**Response (200 OK):**
```json
{
  "authenticated": true,
  "user": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "username": "octocat",
    "displayName": "The Octocat",
    "avatarUrl": "https://avatars.githubusercontent.com/u/1?v=4"
  },
  "scopes": ["repo", "read:user", "user:email"]
}
```

**Response (200 OK — unauthenticated):**
```json
{
  "authenticated": false
}
```

#### POST /api/me/disconnect
Revoke GitHub token and terminate session.

**Headers:** `Cookie: session={token}`

**Response (200 OK):**
```json
{
  "message": "GitHub account disconnected"
}
```

Clears session cookie. Calls GitHub's `DELETE /applications/{client_id}/token` to revoke the access token server-side.

#### POST /auth/logout
Destroy session without revoking GitHub token.

**Headers:** `Cookie: session={token}`

**Response (200 OK):**
```json
{
  "message": "Logged out"
}
```

### 9.2 Narrative Endpoints

#### POST /api/narratives
Generate a new narrative for a file.

**Request:**
```json
{
  "repo_url": "https://github.com/owner/repo",
  "file_path": "src/components/App.tsx"
}
```

**Authentication behavior:**
- **Public repo, no session**: Works. Clones and generates without authentication.
- **Private repo, valid session**: Works. Uses the user's GitHub token for cloning and API access.
- **Private repo, no session**: Returns `401`:
```json
{
  "error": "UnauthorizedError",
  "message": "This repository is private. Sign in with GitHub to continue.",
  "action": "github_auth_required"
}
```

**Response (202 Accepted):**
```json
{
  "job_id": "nar_abc123",
  "status": "queued",
  "estimated_seconds": 15
}
```

#### GET /api/narratives/:job_id
Poll for narrative generation status.

**Response (200 OK — in progress):**
```json
{
  "job_id": "nar_abc123",
  "status": "synthesizing",
  "progress": {
    "stage": "llm_synthesis",
    "completed_phases": 3,
    "total_phases": 5
  }
}
```

**Response (200 OK — complete):**
```json
{
  "job_id": "nar_abc123",
  "status": "complete",
  "narrative": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "repo": "owner/repo",
    "file_path": "src/components/App.tsx",
    "is_private": false,
    "generated_at": "2026-06-06T12:00:00Z",
    "total_commits": 142,
    "total_authors": 8,
    "phases": [...],
    "key_shapers": [...],
    "turning_points": [...],
    "full_story": "# The Story of App.tsx..."
  }
}
```

**Access control for private repo narratives:** If `is_private` is `true`, the server verifies the requesting user still has access to the repo via the GitHub API before returning the narrative. If access has been revoked, returns `403 RepoAccessDeniedError`.

#### GET /api/narratives/:job_id/phases/:phase_id/commits
Get commits for a specific phase.

#### GET /api/narratives/:job_id/authors
Get author influence data.

#### GET /api/narratives/:job_id/export.md
Export narrative as Markdown.

---

## 10. User Interface Design

### 10.1 Page Flow

```
Landing Page ──► Loading State ──► Narrative Dashboard
     │                                    │
     │                  ┌─────────────────┼─────────────────┐
     │                  ▼                 ▼                 ▼
     │             Story View      Timeline View      Authors View
     │                  │                 │                 │
     │                  └─────────────────┴─────────────────┘
     │                                    │
     │                             Export / Share
     │
     ├──► GitHub OAuth ──► GitHub Authorize ──► Callback ──► Landing Page (authenticated)
     │
     └──► Settings Page ──► GitHub Connection Management
```

### 10.2 Landing Page (Unauthenticated vs. Authenticated)

```
┌─────────────────────────────────────────────────────────────┐
│  Git Blame Narrator                [Sign in with GitHub]    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│       Paste a GitHub repo URL and file path to              │
│       generate a narrative biography of any file.           │
│                                                             │
│  ┌────────────────────────────────────────────────┐         │
│  │  https://github.com/owner/repo                 │         │
│  └────────────────────────────────────────────────┘         │
│  ┌────────────────────────────────────────────────┐         │
│  │  src/components/App.tsx                        │         │
│  └────────────────────────────────────────────────┘         │
│                                                             │
│  [Generate Narrative]                                       │
│                                                             │
│   🔒 Sign in with GitHub to access private repositories     │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

```
┌─────────────────────────────────────────────────────────────┐
│  Git Blame Narrator         [👤 octocat ▼]                  │
│                              ├─ Settings                    │
│                              └─ Sign out                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│       Paste a GitHub repo URL and file path to              │
│       generate a narrative biography of any file.           │
│       ✅ Connected — private repositories accessible        │
│                                                             │
│  ┌────────────────────────────────────────────────┐         │
│  │  https://github.com/owner/private-repo         │         │
│  └────────────────────────────────────────────────┘         │
│  ┌────────────────────────────────────────────────┐         │
│  │  src/core/engine.ts                            │         │
│  └────────────────────────────────────────────────┘         │
│                                                             │
│  [Generate Narrative]                                       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 10.3 Private Repo Prompt (Inline)

Shown when an unauthenticated user submits a private repo URL:

```
┌─────────────────────────────────────────────────────────────┐
│  ┌───────────────────────────────────────────────────────┐  │
│  │  🔒 This repository is private                        │  │
│  │                                                       │  │
│  │  Sign in with GitHub to generate narratives for       │  │
│  │  repositories you have access to.                     │  │
│  │                                                       │  │
│  │  [Sign in with GitHub]                                │  │
│  │                                                       │  │
│  │  We'll request read-only access to your repos.        │  │
│  │  You can disconnect at any time from Settings.        │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 10.4 GitHub Connection Settings

```
┌─────────────────────────────────────────────────────────────┐
│  Settings                                                   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  GitHub Connection                                          │
│  ─────────────────────────────────────────────────────────  │
│                                                             │
│  ┌──┐  Connected as @octocat                                │
│  │👤│  The Octocat · octocat@github.com                     │
│  └──┘  Connected on June 6, 2026                            │
│                                                             │
│  Permissions granted:                                       │
│  • repo — Read access to public and private repositories    │
│  • read:user — Read your GitHub profile                     │
│  • user:email — Read your email address                     │
│                                                             │
│  [Disconnect GitHub]                                        │
│                                                             │
│  Disconnecting will revoke access and remove your stored    │
│  tokens. Narratives you've generated will remain, but       │
│  private repo narratives will no longer be accessible.      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 10.5 Narrative Dashboard Layout

```
┌─────────────────────────────────────────────────────────────┐
│  Git Blame Narrator    [Dark Mode] [Export ▼] [Share]       │
├─────────────────────────────────────────────────────────────┤
│  📁 owner/repo / src/components/App.tsx                     │
│  142 commits · 8 authors · Since Jan 2019  🔒 Private       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  THE STORY OF APP.TSX                               │   │
│  │                                                     │   │
│  │  App.tsx began in January 2019 as a simple class    │   │
│  │  component rendering a static header. Over the      │   │
│  │  next seven years, it evolved into the central      │   │
│  │  routing hub of the application...                  │   │
│  │                                                     │   │
│  │  [Read Full Story]                                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌──────────────────────┐  ┌───────────────────────────┐   │
│  │  KEY SHAPERS         │  │  TURNING POINTS           │   │
│  │  ┌──┐ Sarah Chen     │  │  ⚡ Mar 2021: Hooks       │   │
│  │  │👤│ 42 commits     │  │     Migration             │   │
│  │  └──┘ Led 2020       │  │  ⚡ Aug 2022: Router v6   │   │
│  │  ┌──┐ Jake Miller    │  │  ⚡ Jan 2024: RSC         │   │
│  │  │👤│ 31 commits     │  │     Rewrite               │   │
│  │  └──┘ The Refactorer │  │                           │   │
│  └──────────────────────┘  └───────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  TIMELINE                                           │   │
│  │  ────┬────┬────┬────┬────┬────┬────┬────┬──────   │   │
│  │  2019│2020│2021│2022│2023│2024│2025│2026│         │   │
│  │      │████│████│    │████│    │████│    │         │   │
│  │  [Origin] [Growth] [Rewrite] [Modern]              │   │
│  │       ▲                                              │   │
│  │       └─ Click to expand phase details               │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 10.6 Timeline Segment Expanded

```
┌─────────────────────────────────────────────────────────────┐
│  ▼ Phase: The Hooks Migration (Mar 2021 – Jun 2021)         │
│    ─────────────────────────────────────────────────────    │
│    In March 2021, Sarah Chen led a 3-month effort to        │
│    convert App.tsx from a class component to functional       │
│    components with React Hooks. This reduced the file       │
│    from 340 lines to 180 lines and eliminated 3 lifecycle   │
│    bugs related to stale closures.                          │
│                                                             │
│    Commits in this phase:                                   │
│    • a1b2c3d  Mar 15  Introduce useState, useEffect        │
│    • e4f5g6h  Mar 22  Extract useAuth hook                 │
│    • i7j8k9l  Apr 05  Remove componentDidMount             │
│    • ... (12 more)                                          │
│                                                             │
│    [View Diff]  [View PR #234]                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 11. Technical Stack

### 11.1 Backend

| Layer | Technology | Rationale |
|---|---|---|
| Language | TypeScript 5.4+ (strict mode) | Type safety; required by Effect Schema (`exactOptionalPropertyTypes` recommended) |
| Effect Framework | `effect` (core) | Structured concurrency, typed errors, resource safety, composable services |
| HTTP API | `@effect/platform` (`HttpApi`, `HttpApiBuilder`) | Schema-first REST API with automatic request/response validation and OpenAPI generation |
| Runtime | `@effect/platform-node` (`NodeHttpServer`, `NodeRuntime`) | Node.js HTTP server, `CommandExecutor`, file system access |
| ORM | Drizzle ORM (`drizzle-orm` + `drizzle-kit`) | Type-safe schema definitions, zero-overhead SQL query builder, relational queries, automatic migration generation |
| Database | PostgreSQL 15+ | ACID transactions, JSONB support for flexible fields (key changes, contributions), full-text search potential |
| Git Operations | `@effect/platform/Command` (git CLI) | Resource-safe process spawning; full git feature support without CGO; requires git in container |
| GitHub API | `@effect/platform` `HttpClient` + `FetchHttpClient` | Platform-agnostic HTTP client with typed requests; composable with Effect retry/schedules |
| **GitHub OAuth** | **GitHub OAuth 2.0 (authorization code flow with PKCE)** | **Industry-standard auth; supports token refresh; granular scope control** |
| LLM Integration | `@effect/ai` + `@effect/ai-openai` + `@effect/ai-anthropic` | Provider-agnostic `LanguageModel` service; swap OpenAI/Anthropic via Layer provision; built-in streaming, retry, tracing |
| Schema & Validation | `effect/Schema` (`Schema.Class`, `Schema.TaggedError`) | API request/response validation and error types; Drizzle tables own the persistence shape |
| Caching | Redis via `@effect/experimental/Persistence/Redis` | Hot cache layer for recently accessed narratives and GitHub API responses with TTL |
| **Session Storage** | **Redis (sessions) + PostgreSQL (persistent session records)** | **Fast session lookup via Redis; PostgreSQL as fallback and audit trail** |
| **Token Encryption** | **AES-256-GCM via Node.js `crypto`** | **Encrypt GitHub tokens at rest in PostgreSQL; unique IV per token; auth tag prevents tampering** |
| Job Queue | `@effect/experimental/PersistedQueue/Redis` | Durable Redis queue with automatic retries, job locking, and idempotent job IDs |
| Rate Limiting | `@effect/experimental/RateLimiter/Redis` | Token-bucket and fixed-window rate limiting backed by Redis |
| Configuration | `effect/Config` + `Config.redacted` | Type-safe env config; secrets (API keys, GitHub tokens, **`GITHUB_CLIENT_ID`**, **`GITHUB_CLIENT_SECRET`**, **`TOKEN_ENCRYPTION_KEY`**, `DATABASE_URL`) never logged |
| Dependency Injection | `Layer` composition | Wire all services at startup; swap implementations for tests via mock layers |
| Observability | Effect tracing + logging | Built-in spans for pipeline stages; OpenTelemetry-compatible |
| Deployment | Docker (Node.js 22+) + Fly.io / Railway | Standard container deployment; git CLI and PostgreSQL client installed in image |

#### 11.1.1 Key Dependencies

```json
{
  "dependencies": {
    "effect": "^3.x",
    "@effect/platform": "^0.x",
    "@effect/platform-node": "^0.x",
    "@effect/ai": "^0.x",
    "@effect/ai-openai": "^0.x",
    "@effect/ai-anthropic": "^0.x",
    "@effect/experimental": "^0.x",
    "drizzle-orm": "^0.44.x",
    "pg": "^8.x"
  },
  "devDependencies": {
    "drizzle-kit": "^0.31.x",
    "@types/pg": "^8.x"
  }
}
```

#### 11.1.2 Drizzle Configuration

```typescript
// drizzle.config.ts
import { defineConfig } from "drizzle-kit"

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
})
```

#### 11.1.3 Application Layer Composition

Services are composed into a single runtime `Layer` at startup:

```typescript
const AppLive = HttpApiBuilder.serve().pipe(
  Layer.provide(ApiLive),
  Layer.provide(AuthLive),                 // GitHub OAuth flow
  Layer.provide(UserLive),                 // User account management
  Layer.provide(SessionLive),              // Session management (Redis + PostgreSQL)
  Layer.provide(TokenLive),                // Token encryption and storage
  Layer.provide(NarrativeLive),
  Layer.provide(SynthesizerLive),
  Layer.provide(ChunkerLive),
  Layer.provide(GitHubLive),
  Layer.provide(GitLive),
  Layer.provide(DrizzleLive),              // PostgreSQL via Drizzle ORM
  Layer.provide(CacheLive),                // Redis hot cache
  Layer.provide(JobQueueLive),
  Layer.provide(OpenAiModel),              // or AnthropicModel — swappable
  Layer.provide(RedisPersistenceLive),
  Layer.provide(NodeHttpServer.layer(createServer, { port: 3000 })),
)
```

#### 11.1.4 Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `REDIS_URL` | Yes | Redis connection string |
| `OPENAI_API_KEY` | Yes* | OpenAI API key (*one LLM provider required) |
| `ANTHROPIC_API_KEY` | Yes* | Anthropic API key (*one LLM provider required) |
| `GITHUB_CLIENT_ID` | Yes | GitHub OAuth App client ID |
| `GITHUB_CLIENT_SECRET` | Yes | GitHub OAuth App client secret |
| `TOKEN_ENCRYPTION_KEY` | Yes | 32-byte hex string for AES-256-GCM token encryption |
| `SESSION_SECRET` | Yes | Secret for signing session cookies |
| `SESSION_TTL_HOURS` | No | Session duration in hours (default: 168 / 7 days) |
| `BASE_URL` | Yes | Application base URL for OAuth redirect URI (e.g., `https://gitblamenarrator.com`) |

### 11.2 Frontend

| Layer | Technology | Rationale |
|---|---|---|
| Framework | React 18+ | Component model, ecosystem |
| Language | TypeScript | Type safety for complex data models |
| Styling | Tailwind CSS | Utility-first, rapid UI development |
| UI Components | shadcn/ui | Accessible, customizable primitives |
| Timeline | Custom D3.js or visx | Flexible, interactive timeline visualization |
| Charts | Recharts | React-friendly charting for author data |
| Markdown | react-markdown | Render narrative with GitHub-flavored Markdown |
| Diff Viewer | Custom or `react-diff-viewer` | Syntax-highlighted diff display |
| State Management | React Query (TanStack Query) | Server state, caching, polling |
| Routing | React Router v6 | Deep-linking to narrative views, **auth callback route** |

---

## 12. Performance Requirements

| Metric | Target | Notes |
|---|---|---|
| Time to First Narrative | < 10s | For files with <500 commits, cached Git data |
| Time to Clone Repo | < 5s | Shallow clone with `--depth=500` |
| LLM Synthesis | < 5s | Parallel phase summarization via `Effect.forEach` with `{ concurrency: 5 }` |
| Database Write (full narrative) | < 500ms | Transactional insert of narrative + phases + commits + author influence |
| Database Read (full narrative) | < 100ms | Relational query with phases, commits, and author data via Drizzle |
| Redis Cache Hit Response | < 50ms | Hot cache for frequently accessed narratives |
| Frontend TTI | < 2s | Time to interactive on narrative dashboard |
| Max File Commits | 2,000 | Files with >2k commits require chunked processing |
| Concurrent Jobs | 10 | Max parallel narrative generation jobs (bounded worker pool via `Queue` + `Fiber`) |
| **OAuth Flow Completion** | **< 2s** | **Time from GitHub redirect back to authenticated session (code exchange + profile fetch + DB upsert)** |
| **Token Refresh** | **< 500ms** | **Transparent token refresh before GitHub API calls; user should not observe latency** |
| **Session Validation** | **< 10ms** | **Redis-backed session lookup on every authenticated request** |

---

## 13. Security & Privacy

### 13.1 Token & Secret Management

- **GitHub OAuth `client_secret`**: Stored as `Config.redacted`; never exposed to the frontend or logged
- **GitHub user access tokens**: Encrypted with AES-256-GCM before storage in PostgreSQL; unique IV per token; auth tag prevents tampering
- **`TOKEN_ENCRYPTION_KEY`**: 32-byte key loaded via `Config.redacted`; rotated periodically; old tokens re-encrypted on rotation
- **GitHub tokens are never logged or returned in API responses** (Effect's `Redacted` type prevents accidental logging)
- `DATABASE_URL` stored as `Config.redacted`; connection uses SSL in production
- LLM API keys stored as `Config.redacted`

### 13.2 Session Security

- Sessions use signed, **HTTP-only, Secure, SameSite=Lax cookies** — immune to XSS-based token theft
- Session tokens are hashed (SHA-256) before storage; raw tokens exist only in the cookie
- Sessions expire after a configurable TTL (default: 7 days); sliding window on activity
- `POST /auth/logout` deletes the session record from both Redis and PostgreSQL
- `POST /api/me/disconnect` additionally revokes the GitHub token on GitHub's side

### 13.3 OAuth Security

- **CSRF protection**: A random `state` parameter is generated per OAuth flow, stored in a short-lived HTTP-only cookie, and validated on callback
- **Authorization code flow**: Codes are single-use and exchanged server-side; the frontend never sees the `client_secret`
- **Minimal scopes**: Only `repo`, `read:user`, and `user:email` are requested — no write access to repositories
- **Token refresh**: When GitHub returns token expiry metadata, the `TokenService` proactively refreshes before expiry; if refresh fails, user is prompted to re-authenticate

### 13.4 Data Access Control

- Database access restricted to the application via VPC / private networking (no public exposure)
- **Private repository narratives are tagged with `is_private = true` and `created_by_user_id`**
- **Access to private repo narratives requires the requesting user to have current GitHub access to that repo — verified via GitHub API on each request**
- **Narratives from private repos are excluded from public cache; cached only per-user in Redis with short TTL (1 hour)**
- Private repository data is not cached beyond the user's session (except the user-scoped Redis cache above)
- Database migrations are version-controlled and reviewed before deployment

### 13.5 Rate Limiting & Abuse Prevention

- Rate limiting: 10 requests/minute per IP, 100 requests/hour per GitHub token
- **OAuth flow rate limit: 5 authorization attempts per IP per hour** (prevents OAuth abuse)
- **Failed session validations are logged and rate-limited** to prevent session brute-forcing

### 13.6 LLM Data Privacy

- LLM prompts do not include source code from private repositories (only commit metadata: messages, file names, diff stats)
- All API communication over HTTPS

### 13.7 GitHub OAuth App Configuration

The GitHub OAuth App must be configured with:

| Setting | Value |
|---|---|
| Application name | Git Blame Narrator |
| Homepage URL | `https://gitblamenarrator.com` |
| Authorization callback URL | `https://gitblamenarrator.com/auth/callback` |
| Enable Device Flow | No |
| Webhook | Disabled |

---

## 14. Error Handling

Backend errors are modeled as **typed `Schema.TaggedError` variants** tracked in the Effect error channel. Handlers use `Effect.catchTags` to map domain errors to HTTP responses. Retriable errors (LLM failures, GitHub rate limits) use `Effect.retry` with exponential backoff via `Schedule`.

| Error Scenario | Tagged Error | User-Facing Message | System Action |
|---|---|---|---|
| Invalid repo URL | `GitCloneError` | "We couldn't find that repository. Check the URL and try again." | Log validation error |
| File not found | `FileNotFoundError` | "That file doesn't exist in the repository." | Verify path against repo tree |
| Private repo, no session | `UnauthorizedError` | "This repository is private. Sign in with GitHub to continue." | Return `401` with `action: "github_auth_required"` |
| **Private repo, session exists but user lacks access** | **`RepoAccessDeniedError`** | **"You don't have access to this repository on GitHub."** | **Return `403`; log repo + user for audit** |
| **OAuth callback with invalid/expired code** | **`OAuthCallbackError`** | **"GitHub sign-in failed. Please try again."** | **Log error; redirect to landing page with error toast** |
| **OAuth callback with mismatched state (CSRF)** | **`OAuthCallbackError`** | **"Sign-in request expired. Please try again."** | **Log potential CSRF attempt; do not exchange code** |
| **Session expired** | **`SessionExpiredError`** | **"Your session has expired. Please sign in again."** | **Return `401`; frontend redirects to re-auth** |
| **Token refresh failed** | **`TokenRefreshError`** | **"Your GitHub connection needs to be renewed. Please sign in again."** | **Delete stale token; return `401` prompting re-auth** |
| Rate limited by GitHub | `GitHubRateLimitError` | "GitHub rate limit reached. Try again in {minutes} minutes." | `Effect.retry` with schedule based on `resetAt` |
| LLM API failure | `LlmSynthesisError` | "We're having trouble generating the narrative. Try again shortly." | `Effect.retry` with exponential backoff (`Schedule.exponential`) |
| Database write failure | `DatabaseError` | "We're having trouble saving the narrative. Try again shortly." | Retry transactional insert; log connection state |
| Database connection lost | `DatabaseError` | "Service temporarily unavailable. Try again shortly." | Pool reconnection via `pg` built-in retry; alert on repeated failures |
| File too large (>2k commits) | — | "This file has an extensive history. Narrative generation may take a few minutes." | Enqueue via `PersistedQueue` for chunked processing |
| Git clone timeout | `GitCloneError` | "The repository is taking too long to load. Try a smaller repository." | Cancel clone via `Fiber.interrupt`, clean up with `Effect.acquireRelease` finalizer |

---

## 15. Open Questions

1. Should we support GitLab or Bitbucket in v1, or stay GitHub-only?
2. What is the optimal chunk size for LLM context windows (4k vs 8k vs 128k tokens)?
3. Should narratives be publicly shareable by default, or require explicit sharing?
4. How should we handle files that have been renamed multiple times?
5. Should we include code review comments in the narrative synthesis?
6. What is the pricing model — free tier with limits, or subscription?
7. Should we use Neon or Supabase for managed PostgreSQL, or self-host?
8. **Should we support GitHub Apps (installation tokens) in addition to OAuth user tokens for organization-wide deployments?**
9. **Should we offer a "paste a personal access token" fallback for environments where OAuth redirect is impractical (e.g., CLI usage)?**
10. **How long should we cache private-repo access verification? Every request vs. every 5 minutes vs. every hour?**
11. **Should we support GitHub Enterprise Server (custom domains) or only github.com?**

---

## 16. Milestones

### Milestone 1: MVP (Weeks 1-4)
- PostgreSQL setup + Drizzle schema definitions + initial migration (`drizzle-kit generate` / `drizzle-kit migrate`)
- Effect backend: `GitService` (Command), log parsing, `ChunkerService`, `DrizzleService` layer
- LLM integration: `@effect/ai` phase summarization + overall narrative via `SynthesizerService`
- Persist narratives, phases, commits, and author data to PostgreSQL via Drizzle
- React frontend: Input form, loading state, narrative display
- Deploy to staging (app + managed PostgreSQL + Redis)

### Milestone 2: GitHub Auth & Private Repos (Weeks 5-7)
- **GitHub OAuth App registration and configuration**
- **`AuthService`, `UserService`, `SessionService`, `TokenService` — full OAuth flow**
- **Database tables: `users`, `github_tokens`, `sessions` — migration via Drizzle Kit**
- **Token encryption (AES-256-GCM) and secure storage**
- **Session management: signed HTTP-only cookies, Redis session store**
- **Frontend: `GitHubSignInButton`, `UserMenu`, `AuthProvider`, `AuthCallback` route**
- **Private repo cloning via user's GitHub token**
- **`PrivateRepoPrompt` component for unauthenticated private repo attempts**
- **Access control: private narrative visibility scoped to authorized users**
- **`GitHubConnectionSettings` page with disconnect functionality**

### Milestone 3: Interactive Timeline (Weeks 8-10)
- Timeline component with expandable segments
- Commit detail panels with diff previews
- Author influence visualization
- Relational queries via Drizzle for phase → commit → author drill-down

### Milestone 4: Polish & Scale (Weeks 11-13)
- Redis hot caching layer for frequently accessed narratives
- `PersistedQueue` job queue for large files
- Export to Markdown
- Shareable URLs
- Dark mode
- Database indexing and query optimization
- **Token refresh automation and session sliding window**
- **Security audit (OAuth flow, token encryption, session management, database access controls)**
- **Rate limiting for OAuth endpoints**

---

## 17. Success Metrics

| Metric | Target | Measurement |
|---|---|---|
| Narrative Generation Success Rate | > 95% | % of requests that return a complete narrative |
| Average Generation Time | < 8s | Median time from request to complete narrative |
| User Retention (7-day) | > 30% | % of users who return within 7 days |
| Share Rate | > 10% | % of narratives that are shared or exported |
| NPS Score | > 40 | User satisfaction survey |
| **GitHub Auth Conversion** | **> 60%** | **% of users who encounter a private repo prompt and complete sign-in** |
| **Private Repo Usage** | **> 25%** | **% of narratives generated from private repositories (among authenticated users)** |
| **Auth Flow Completion Rate** | **> 95%** | **% of OAuth flows that complete without error (code exchange + session creation)** |
| **Session Renewal Rate** | **< 5%** | **% of authenticated requests that require re-authentication due to session/token expiry** |

---

## 18. Appendix

### A. Glossary

| Term | Definition |
|---|---|
| **Phase** | A contiguous period in a file's history with a coherent theme or direction |
| **Turning Point** | A commit or small set of commits that fundamentally altered the file's trajectory |
| **Key Shaper** | An author who had disproportionate influence on the file's evolution |
| **Narrative** | The human-readable story synthesized from raw Git data |
| **Layer** | An Effect `Layer` that provides service implementations and manages their dependencies |
| **Fiber** | A lightweight concurrent thread of execution managed by Effect's runtime |
| **Tagged Error** | A typed error variant defined with `Schema.TaggedError`, tracked in Effect's error channel |
| **Chunking** | The process of dividing commit history into manageable segments for LLM processing |
| **Drizzle ORM** | A TypeScript ORM providing type-safe schema definitions, query building, and migration generation for SQL databases |
| **Migration** | A versioned SQL file generated by `drizzle-kit` that evolves the database schema in a controlled, repeatable way |
| **OAuth 2.0** | An authorization framework that allows third-party applications to obtain limited access to a user's account on an HTTP service |
| **Access Token** | A short-lived credential issued by GitHub after OAuth authorization; used to authenticate API requests and git operations |
| **Refresh Token** | A long-lived credential used to obtain new access tokens without requiring the user to re-authorize |
| **CSRF State** | A random, single-use token included in the OAuth flow to prevent cross-site request forgery attacks |

### B. Related Tools

- **GitHub History View**: Native GitHub file history, commit-list only
- **GitLens (VS Code)**: Inline blame annotations, commit details
- **Sourcegraph**: Code search and intelligence, limited narrative features
- **Gource**: Visual Git history as animations, not narrative

### C. LLM Provider Comparison

| Provider | Model | Context Window | Cost (input) | Notes |
|---|---|---|---|---|
| OpenAI | GPT-4o | 128k tokens | $2.50 / 1M tokens | Fast, good at structured output |
| Anthropic | Claude 3.5 Sonnet | 200k tokens | $3.00 / 1M tokens | Excellent long-context reasoning |
| Anthropic | Claude 3 Opus | 200k tokens | $15.00 / 1M tokens | Best quality, highest cost |
| OpenAI | GPT-4o-mini | 128k tokens | $0.15 / 1M tokens | Cost-effective for summaries |

### D. Effect Ecosystem Reference

| Package | Docs | Used For |
|---|---|---|
| `effect` | [effect.website/docs](https://effect.website/docs/getting-started/introduction/) | Core primitives: Effect, Layer, Schema, Queue, Fiber, Config, Schedule |
| `@effect/platform` | [HttpApi README](https://github.com/Effect-TS/effect/blob/main/packages/platform/README.md) | HTTP API, HttpClient, Command |
| `@effect/platform-node` | [platform-node](https://github.com/Effect-TS/effect/tree/main/packages/platform-node) | Node.js runtime, HTTP server, CommandExecutor |
| `@effect/ai` | [effect.website/docs/ai](https://effect.website/docs/ai/introduction/) | Provider-agnostic LanguageModel, streaming, tool calling |
| `@effect/ai-openai` | [API Reference](https://effect-ts.github.io/effect/docs/ai/openai) | OpenAI Chat Completions + Embeddings |
| `@effect/ai-anthropic` | [API Reference](https://effect-ts.github.io/effect/docs/ai/anthropic) | Anthropic Messages API |
| `@effect/experimental` | [API Reference](https://effect-ts.github.io/effect/docs/experimental) | Redis Persistence, PersistedQueue, RateLimiter |

### E. Drizzle ORM Reference

| Package | Docs | Used For |
|---|---|---|
| `drizzle-orm` | [orm.drizzle.team/docs/overview](https://orm.drizzle.team/docs/overview) | Schema definitions, query builder, relational queries, transactions |
| `drizzle-kit` | [orm.drizzle.team/docs/kit-overview](https://orm.drizzle.team/docs/kit-overview) | Migration generation (`generate`), migration execution (`migrate`), schema introspection (`pull`), Drizzle Studio (`studio`) |
| `pg` | [node-postgres.com](https://node-postgres.com/) | PostgreSQL driver for Node.js; connection pooling |

### F. Database Migration Workflow

```bash
# After modifying src/db/schema.ts:
npx drizzle-kit generate          # generates SQL migration in ./drizzle/
npx drizzle-kit migrate           # applies pending migrations to the database

# Inspect the database visually:
npx drizzle-kit studio            # opens Drizzle Studio at https://local.drizzle.studio
```

### G. GitHub OAuth Reference

| Resource | URL |
|---|---|
| GitHub OAuth Documentation | https://docs.github.com/en/apps/oauth-apps/building-oauth-apps |
| OAuth Scopes Reference | https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps |
| Token Exchange Endpoint | `POST https://github.com/login/oauth/access_token` |
| User Profile Endpoint | `GET https://api.github.com/user` |
| Token Revocation Endpoint | `DELETE https://api.github.com/applications/{client_id}/token` |
| GitHub OAuth vs GitHub Apps | https://docs.github.com/en/apps/creating-github-apps/about-creating-github-apps |

---

*Document Version: 1.3*
*Last Updated: June 7, 2026*
