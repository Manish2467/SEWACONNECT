# SewaConnect — Project Plan

> _Find trusted people. Get things done._
> Status: **Phase 4 complete — awaiting approval to start Phase 5.**
> Last updated: 2026-11-28

## 1. Phase 0 audit findings

| #   | Item                        | Finding                                                                                                                                                          |
| --- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Project structure           | The repository is **empty**: no commits on any branch, no files, and no remote branches. This is a greenfield build, so there is nothing to preserve or migrate. |
| 2   | Existing technologies       | None.                                                                                                                                                            |
| 3   | Existing dependencies       | None (no `package.json`).                                                                                                                                        |
| 4   | Missing dependencies        | All of them. See §4.                                                                                                                                             |
| 5   | Database status             | No Supabase project, migrations, or `supabase/` directory.                                                                                                       |
| 6   | Authentication status       | Not implemented.                                                                                                                                                 |
| 7   | Existing routes             | None.                                                                                                                                                            |
| 8   | Security concerns (current) | None in code. Project-level risks are listed in §6 and in `SECURITY.md`.                                                                                         |
| 9   | Recommended architecture    | See `ARCHITECTURE.md`.                                                                                                                                           |
| 10  | Implementation sequence     | See §5 and `DEVELOPMENT_CHECKLIST.md`.                                                                                                                           |

Build environment observed: Node 22.x, npm 10.x, pnpm 10.x, Docker and `psql` present.

## 2. Product summary

SewaConnect is a request-based local services marketplace for Nepal. It has three surfaces on one backend:

1. **Public website**: discovery, search, provider profiles, SEO.
2. **Customer and provider dashboards**: bookings, onboarding, verification, services, availability, reviews, complaints.
3. **Admin control panel** (`/admin`): verification, moderation, operations, reporting, audit, settings.

The core value is **manual provider verification** with clearly scoped badges (identity, qualification, other credentials), plus a **strict booking state machine** that never auto-confirms or auto-completes bookings.

## 3. Scope of the first pilot release (MVP)

The pilot is ready when the 18 criteria in the master prompt §24 pass. In scope:

- Email/password auth with email verification, password reset, and roles.
- Staff MFA (TOTP) for `/admin`. This goes beyond the prompt; see the decision log.
- Nationwide location hierarchy: 7 provinces, 77 districts, and local levels.
- Category catalogue managed from the database.
- Provider onboarding, verification application, private documents, and admin review.
- Provider services, pricing types, portfolio, availability, and leave.
- Booking request → accept/reject → in progress → completion pending → completed, plus cancellations, reschedules, and disputes.
- Reviews (one per completed booking), review reports, and moderation.
- Complaints with an immutable activity history.
- In-app notifications plus email through an outbox.
- Admin modules (all 17). **Payments** ships as _records and reporting only_. **Promotions** ships as featured providers and banners, with no impression tracking.
- Audit logging, reports, and CSV export.

Explicitly **out of scope for the pilot** (designed for, not built):

- Online payment gateway capture (eSewa, Khalti, Fonepay, cards).
- Phone OTP login.
- Maps and geographic proximity search.
- Nepali UI translation. The i18n structure is in place; only English strings ship.
- Native mobile apps. The web app is mobile-first and responsive.
- Provider organisations (`businesses`) with multiple staff. The schema leaves room for them.

## 4. Technology and dependencies

Use the latest stable version at install time. The versions observed on the npm registry on 2026-11-28 are listed as a reference, not a pin.

| Concern          | Package                                                                                                                                       | Observed                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Framework        | `next` (App Router), `react`, `react-dom`                                                                                                     | 16.4.x / 19.3.x          |
| Language         | `typescript` (strict)                                                                                                                         | latest                   |
| Styling          | `tailwindcss` v4, `@tailwindcss/postcss`                                                                                                      | 4.3.x                    |
| UI               | shadcn/ui (CLI-generated, Radix primitives), `lucide-react`, `class-variance-authority`, `tailwind-merge`, `clsx`, `sonner` (toasts)          | —                        |
| Supabase         | `@supabase/supabase-js`, `@supabase/ssr`, `supabase` CLI (dev)                                                                                | 2.119.x / 0.12.x / 3.4.x |
| Validation/forms | `zod` (v4), `react-hook-form`, `@hookform/resolvers`                                                                                          | 4.6.x / 7.92.x           |
| Dates            | `date-fns`, `@date-fns/tz` (Asia/Kathmandu)                                                                                                   | —                        |
| Charts (admin)   | `recharts` (via shadcn chart)                                                                                                                 | —                        |
| i18n             | `next-intl`                                                                                                                                   | —                        |
| Email            | `resend`, `react-email`                                                                                                                       | —                        |
| Rate limiting    | `@upstash/ratelimit`, `@upstash/redis` _(pending decision D-6)_                                                                               | —                        |
| File checks      | `file-type` (magic bytes), `sharp` (re-encode and strip EXIF)                                                                                 | —                        |
| Monitoring       | `@sentry/nextjs`, `pino` (structured logs)                                                                                                    | —                        |
| Testing          | `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `@playwright/test`, pgTAP (database tests via `supabase test db`) | 5.1.x / — / 1.65.x       |
| Quality          | ESLint (Next config), Prettier, `prettier-plugin-tailwindcss`, Husky + lint-staged (optional)                                                 | —                        |

Package manager: **pnpm** (available, fast, strict dependency resolution).

## 5. Phased delivery

| Phase | Name                             | Key output                                                                                           | Exit gate                                                                                                       |
| ----- | -------------------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 0     | Audit and planning               | These six documents                                                                                  | **Owner approval**                                                                                              |
| 1     | Design system and foundation     | Next.js app, tokens, shadcn components, four layouts, CI (typecheck, lint, unit)                     | Storybook-free component gallery page renders; CI green                                                         |
| 2     | Database and auth                | Migrations, RLS, roles and permissions, storage buckets, auth flows, staff bootstrap                 | pgTAP RLS isolation tests pass                                                                                  |
| 3     | Public website                   | Home, services, category, search, provider profile, static pages, SEO                                | Pages read only real database data; Lighthouse mobile ≥ 90 for performance, SEO, and accessibility on key pages |
| 4     | Provider system                  | Onboarding, verification submission, documents, services, availability, dashboard                    | Integration tests for onboarding and submission                                                                 |
| 5     | Customer system                  | Dashboard, booking form, history, detail, reviews, complaints, notifications                         | Integration tests                                                                                               |
| 6     | Admin panel                      | All 17 modules with permissions and audit                                                            | Authorisation matrix tests pass                                                                                 |
| 7     | Booking engine and notifications | State machine RPCs, concurrency, completion, outbox, email                                           | Concurrency test (parallel accepts) passes                                                                      |
| 8     | Testing and security             | Full E2E, security tests, fixes                                                                      | No open critical or high findings                                                                               |
| 9     | Deployment                       | Vercel and Supabase production, `DEPLOYMENT.md`, `PRODUCTION_CHECKLIST.md`, `BACKUP_AND_RECOVERY.md` | Smoke tests pass on production                                                                                  |
| 10    | Pilot launch                     | Onboarding playbook, analytics, feedback                                                             | Release checklist passes                                                                                        |

> Note on ordering: the booking **database layer** (tables, exclusion constraint, transition RPC) is built in Phase 2 alongside the schema. Phases 5 and 7 then build the UI and the outbox on top of it. This avoids rewriting the booking flow twice.

After every phase I will report what was implemented, files changed, database changes, tests run with real results, and open issues, then ask for approval.

## 6. Key risks

| ID  | Risk                                                                                          | Impact                                                                                     | Mitigation                                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | Route clash: public `/provider/[slug]` and provider dashboard `/provider/*` share a prefix    | A provider slug such as `dashboard` would be shadowed; confusing URLs and middleware rules | Proposed: public profiles at `/providers/[slug]` (decision D-1)                                                                                         |
| R2  | Accurate Nepal local-level dataset (753 local levels and ward counts)                         | Wrong locations reduce trust and search accuracy                                           | Seed provinces and districts fully; local levels from a verified government source, versioned as a data migration; admin can correct                    |
| R3  | Double booking under concurrency                                                              | Broken trust                                                                               | Postgres exclusion constraint (`btree_gist`) on accepted time ranges plus a row lock inside the accept RPC                                              |
| R4  | Identity document leakage                                                                     | Severe legal and reputational harm                                                         | Private bucket, no public paths, short-lived signed URLs issued only after a permission check, every access audited, EXIF stripped, retention policy    |
| R5  | Privilege escalation via profile or JWT metadata                                              | Platform takeover                                                                          | Roles live in `user_roles` with no client write policy; the authoritative check is a database function; changes only through audited `SUPER_ADMIN` RPCs |
| R6  | Misleading verification claims                                                                | Legal exposure                                                                             | Badges are scoped per credential type with fixed copy ("Identity document reviewed on DATE") and no "guaranteed safe" language                          |
| R7  | Completion stuck when customer is unresponsive                                                | Providers can't build reputation                                                           | Disclosed fallback policy (decision D-3)                                                                                                                |
| R8  | Rate limiting on serverless                                                                   | Brute force and spam                                                                       | Shared store such as Upstash (decision D-6); Supabase Auth's own limits as a baseline                                                                   |
| R9  | Email deliverability to Nepali inboxes                                                        | Missed notifications                                                                       | In-app first; email is best-effort through the outbox, with delivery status tracked                                                                     |
| R10 | Legal and privacy compliance (Nepal Individual Privacy Act 2075, Electronic Transactions Act) | Fines and trust                                                                            | Data minimisation, retention policy, legal review of terms and privacy before pilot (owner action)                                                      |
| R11 | Scope size (17 admin modules)                                                                 | Delays                                                                                     | Phased delivery; shared admin primitives (data table, filters, detail drawer, audit hook) reused across modules                                         |
| R12 | Empty marketplace at launch                                                                   | Poor first impression                                                                      | Honest empty states; pilot onboarding of real providers in 1–2 districts first                                                                          |

## 7. Decisions (defaults approved by owner on 2026-11-28)

The owner approved all defaults below. Items marked ⚠ touch security, money, legal compliance, or irreversible data. Changing one later requires a new recorded decision.

| ID    | Decision                                              | Proposed default                                                                                                                                                                                                                                        |
| ----- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-1   | Public provider profile URL                           | `/providers/[slug]` (dashboard stays `/provider/*`)                                                                                                                                                                                                     |
| D-2 ⚠ | Staff MFA                                             | Required (TOTP, Supabase AAL2) for all `/admin` access                                                                                                                                                                                                  |
| D-3 ⚠ | Completion fallback when the customer doesn't respond | No timer-based auto-complete. After 7 days in `COMPLETION_PENDING`, the customer gets reminders. After 14 days, an admin may complete the booking with a recorded reason, and that is audited. The policy is disclosed in the Terms and the booking UI. |
| D-4 ⚠ | Payments in the pilot                                 | Records and reporting only. No gateway integration. Admin-entered records are labelled "manually recorded".                                                                                                                                             |
| D-5 ⚠ | Verification documents collected                      | One government ID (citizenship, passport, driving licence, or national ID), profile photo, municipality-level address (no full ID number stored in plain columns, only last 4 digits for reference), optional certificates, and optional references.    |
| D-6   | Rate-limit store                                      | Upstash Redis (free tier). Alternative: Postgres-backed limiter (no extra vendor, slower).                                                                                                                                                              |
| D-7 ⚠ | Document retention                                    | Raw ID images deleted 90 days after a final decision (approved or rejected). The review record and the decision are kept. Rejected or abandoned drafts are deleted after 180 days.                                                                      |
| D-8   | Pending booking overlap                               | Multiple _pending_ requests may overlap. Only _accepted_ (and later) bookings reserve time.                                                                                                                                                             |
| D-9   | Locale                                                | English UI at launch, `next-intl` structure, Nepali place-name aliases in the database                                                                                                                                                                  |
| D-10  | Staff roles                                           | `SUPER_ADMIN`, `ADMIN`, `MODERATOR` with editable role → permission mapping. A user may hold a staff role and a customer role, but staff accounts can't be providers.                                                                                   |

## 8. Deliverables index

- `docs/PROJECT_PLAN.md`: this file
- `docs/ARCHITECTURE.md`: system architecture, layering, request flow, ADRs
- `docs/DATABASE_DESIGN.md`: schema, ER diagram, constraints, RLS, RPCs
- `docs/API_DESIGN.md`: route handlers, server actions, error contract
- `docs/SECURITY.md`: threat model, controls, security test plan
- `docs/DEVELOPMENT_CHECKLIST.md`: phase-by-phase checklist and definition of done
