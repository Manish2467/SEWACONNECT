# SewaConnect

_Find trusted people. Get things done._

A local services discovery, provider verification and booking marketplace for Nepal.

**Status:** Phase 4 (provider system) complete.

## Planning documents

| Document                                                       | Contents                                                         |
| -------------------------------------------------------------- | ---------------------------------------------------------------- |
| [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md)                   | Audit findings, scope, phases, risks, open decisions             |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)                   | System design, layering, auth model, booking state machine, ADRs |
| [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md)             | Schema, ER diagram, constraints, RLS, RPCs                       |
| [docs/API_DESIGN.md](docs/API_DESIGN.md)                       | Endpoints, error contract, permissions                           |
| [docs/SECURITY.md](docs/SECURITY.md)                           | Threat model, controls, security test plan                       |
| [docs/DEVELOPMENT_CHECKLIST.md](docs/DEVELOPMENT_CHECKLIST.md) | Phase-by-phase checklist and definition of done                  |

## Planned stack

Next.js (App Router) · TypeScript (strict) · Tailwind CSS · shadcn/ui · Supabase (Postgres, Auth, Storage) · Zod · React Hook Form · Vitest · Playwright · Vercel.

## Development

Requires Node 22+, pnpm 10 and Docker (for the local Supabase stack).

```bash
pnpm install
pnpm db:start          # local Postgres, Auth, Storage and Mailpit (emails at http://127.0.0.1:54324)
pnpm db:reset          # apply migrations and the development seed
```

Copy `.env.example` to `.env.local` and fill it in from `pnpm exec supabase status -o env` (`API_URL`, `PUBLISHABLE_KEY`, `SECRET_KEY`).

```bash
pnpm dev               # http://localhost:3000
```

### Tests

```bash
pnpm check             # typecheck + lint + unit tests
pnpm db:lint           # Supabase database advisor
pnpm db:test           # pgTAP: RLS, RPCs, integrity
pnpm test:integration  # Auth API, data leakage, concurrency, parity (needs db:start)
pnpm db:reset && pnpm build && pnpm test:e2e   # browser tests on a fresh seed, against the production build
```

If Playwright can't download browsers, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome`.

### Staff access

There is no default admin account. See [docs/BOOTSTRAP.md](docs/BOOTSTRAP.md).
