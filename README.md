# Git Blame Narrator

Turn git blame into readable narratives. This monorepo contains the Effect API backend and React frontend.

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker (for local PostgreSQL and Redis)

## Setup

```bash
pnpm install          # clones Effect source via prepare script
cp .env.example .env
pnpm db:up            # starts Postgres 17 + Redis 8
pnpm db:migrate       # applies Drizzle migrations
pnpm dev              # API on :3000, web on :5173
```

## Scripts

| Script | Description |
|---|---|
| `pnpm dev` | Run API and web dev servers in parallel |
| `pnpm db:up` / `pnpm db:down` | Start/stop Docker Compose infra |
| `pnpm db:generate` | Generate Drizzle migrations from schema |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm typecheck` | Typecheck all workspace packages |
| `pnpm lint` | Oxlint all packages |
| `pnpm test` | Run tests in all packages |

## Environment variables

See [`.env.example`](.env.example). For the starter scaffold, only these are required:

- `DATABASE_URL` — PostgreSQL connection string
- `PORT` — API port (default `3000`)
- `BASE_URL` — frontend base URL for OAuth redirects (default `http://localhost:5173`)

Additional variables (Redis, GitHub OAuth, LLM keys) are documented in `.env.example` for later milestones.

## Architecture

```
apps/api   Effect v4 HttpApi backend (health routes, Drizzle + @effect/sql-pg)
apps/web   React 19 + Vite 8 + Tailwind 4 + shadcn/ui frontend
```

### Database integration note

The PRD §7.2–7.3 examples use `drizzle-orm/node-postgres` with a manual `Pool`. **This codebase uses the native Effect integration** via `drizzle-orm/effect-postgres` + `@effect/sql-pg` instead.

## Health checks

```bash
curl localhost:3000/health       # {"status":"ok"}
curl localhost:3000/health/db    # {"status":"ok","database":"connected"}
```

The web dev server proxies `/api/*` to the API (e.g. `/api/health` → `localhost:3000/health`).

## Effect source

Effect source is cloned to `.repos/effect` on `pnpm install` (gitignored). See [`.agents/skills/effect-ts/references/setup.md`](.agents/skills/effect-ts/references/setup.md).
