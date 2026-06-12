# Security Audit — M4

Audit date: 2026-06-11. Scope: OAuth, tokens, sessions, narrative access control, Redis cache isolation, rate limits.

## Checklist

| Area | Status | Notes |
|------|--------|-------|
| OAuth CSRF (`state` cookie) | Pass | Validated in `AuthApiLive.githubCallback` |
| OAuth minimal scopes | Pass | `repo read:user user:email` via `AppConfig.githubOAuthScopes` |
| Token encryption (AES-256-GCM) | Pass | `TokenService` encrypts at rest; tokens never in API responses |
| Token refresh | Pass | Proactive refresh with 5-minute buffer in `TokenService` |
| Session cookies | Pass | HTTP-only, Secure, SameSite=Lax via `cookies.ts` |
| Session hashing | Pass | SHA-256 before Postgres storage |
| Session sliding window | Pass | `expiresAt` extended on each `validate` call |
| Private narrative access | Pass | `verifyPrivateAccess` on get, export, jobs, diffs |
| Public share policy | Pass | Public narratives readable by link; private require GitHub auth + repo access |
| Redis cache isolation | Pass | Private narratives keyed per-user (`narrative:{id}:user:{userId}`), 1h TTL |
| Rate limiting | Pass | OAuth 5/hr/IP; narrative create 10/min/IP; authenticated 100/hr/token |
| Job access control | Pass | Jobs scoped to owning `userId` when present |
| Dependencies | Pass | `@effect/experimental` pinned; run `pnpm audit` before deploy |

## Recommendations (non-blocking)

- Move session hot path to Redis if Postgres validation exceeds 10ms under load.
- Add structured security event logging for failed OAuth state checks and rate-limit hits.
- Rotate `TOKEN_ENCRYPTION_KEY` with a documented re-encryption procedure.
