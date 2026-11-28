# SewaConnect

_Find trusted people. Get things done._

A local services discovery, provider verification and booking marketplace for Nepal.

**Status:** Phase 1 (design system and foundation) complete. No database or authentication yet.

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

Requires Node 22+ and pnpm 10.

```bash
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3000, component gallery at /dev/components
pnpm check          # typecheck + lint + unit tests
pnpm build && pnpm test:e2e   # end-to-end tests against the production build
```

If Playwright can't download browsers, point it at an installed Chromium with `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome`.

The customer, provider, and admin dashboards are development previews and return 404 in production until authentication lands in Phase 2.
