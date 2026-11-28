# SewaConnect — Architecture

## 1. High-level view

```mermaid
flowchart LR
  subgraph Client["Browser (mobile-first)"]
    RSC[Server-rendered pages]
    CC[Client components<br/>forms, filters, dialogs]
  end

  subgraph Vercel["Next.js 16 on Vercel"]
    PX[proxy.ts<br/>session refresh, coarse route gating]
    SC[Server Components<br/>data reads]
    SA[Server Actions<br/>UI mutations]
    RH[Route Handlers /api/*<br/>JSON API, cron, webhooks]
    SVC[Domain services<br/>src/server/services/*]
    DAL[Data access layer<br/>typed Supabase queries]
  end

  subgraph Supabase
    AUTH[Supabase Auth]
    PG[(Postgres<br/>RLS + RPCs + triggers)]
    ST[Storage<br/>private and public buckets]
    CRON[pg_cron]
  end

  EXT1[Resend email]
  EXT2[Sentry]
  EXT3[Upstash Redis<br/>rate limits]

  CC --> SA
  CC --> RH
  RSC --> SC
  PX --> AUTH
  SC --> SVC
  SA --> SVC
  RH --> SVC
  SVC --> DAL
  DAL --> PG
  DAL --> ST
  SVC --> AUTH
  PG -- outbox --> RH
  CRON -- trigger worker --> RH
  RH --> EXT1
  SVC --> EXT3
  Vercel --> EXT2
```

### Guiding principles

1. **The database is the last line of defence.** Every table has RLS enabled. Every state change that matters (booking transitions, verification decisions, moderation, role changes) is a Postgres function that checks permissions, validates the transition, writes history and audit rows, and enqueues notifications **in one transaction**.
2. **The server is the second line.** Services re-check authentication, permissions, and input (Zod) before calling the database. Error messages are safe.
3. **The client is a convenience.** Client-side validation and hidden buttons improve UX but are never relied on.
4. **Server Components by default.** Client components only for interactivity.
5. **No fake data in production paths.** Empty states instead of placeholders.

## 2. Layering

```
app/ (routes, layouts, pages)            ← thin: parse params, call services, render
  └─ server actions / route handlers     ← validate input (Zod), call services, map errors
       └─ src/server/services/*          ← business logic, authz checks, orchestration
            └─ src/server/data/*         ← typed queries and RPC calls (no business logic)
                 └─ Supabase (RLS, RPCs) ← integrity, atomic transitions, audit
```

Rules:

- `app/` never imports `@supabase/*` directly. It goes through services.
- Services are framework-agnostic (no `next/*` imports except `server-only`), so unit tests can run against them.
- Every server-only module starts with `import "server-only"`.
- The **service-role client** lives in `src/server/supabase/admin.ts`. Only an explicit allowlist of services may import it: staff invitations, the outbox worker, and account deletion. An ESLint `no-restricted-imports` rule enforces this.

## 3. Supabase clients

| Client                         | Where                                           | Key             | RLS                                        |
| ------------------------------ | ----------------------------------------------- | --------------- | ------------------------------------------ |
| `createBrowserClient`          | Client components (realtime notifications only) | anon            | enforced                                   |
| `createServerClient` (cookies) | Server Components, Actions, Route Handlers      | anon + user JWT | enforced as the user                       |
| `createAdminClient`            | Allowlisted server modules                      | service role    | **bypassed**, so the caller must authorise |

Authenticated user identity on the server always comes from `supabase.auth.getUser()` (or `getClaims()` with signature verification), **never** from `getSession()` alone. Cookie data isn't trusted without verification.

## 4. Authentication and authorisation model

- **Identity:** Supabase Auth (email and password, email confirmation, password reset). Staff use TOTP MFA (AAL2), pending decision D-2.
- **Roles:** the `user_roles` table (`CUSTOMER`, `PROVIDER`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`). Users can't write this table.
- **Permissions:** `admin_permissions` and `admin_role_permissions` (for example `verification.review`). The SQL function `public.has_permission(perm text)` is the single source of truth, used by RLS policies, RPCs, and the server `requirePermission()` helper.
- **JWT claims:** a Supabase _Custom Access Token Hook_ adds `app_roles` to the JWT for cheap routing decisions in `proxy.ts`. Claims are a **hint only**, refreshed at most every token lifetime. Every protected page, action, and RPC re-checks against the database.
- **Account status:** `profiles.status` (`ACTIVE`, `SUSPENDED`, `PENDING_DELETION`, `DELETED`). `is_active_user()` is required by every write policy and RPC, so suspension takes effect immediately even with a still-valid JWT. Suspension also calls `auth.admin.signOut(user, 'global')` to revoke refresh tokens.

### Route gating

| Path          | `proxy.ts` (coarse)                  | Layout (authoritative)                                                                                                                  |
| ------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| public        | session refresh only                 | —                                                                                                                                       |
| `/customer/*` | must be signed in                    | `requireRole('CUSTOMER')` and active                                                                                                    |
| `/provider/*` | must be signed in                    | `requireRole('PROVIDER')` and active; onboarding redirect if the profile is incomplete                                                  |
| `/admin/*`    | must be signed in with a staff claim | `requireStaff()` plus AAL2, then `requirePermission()` per page. Non-staff users get a **404** so the panel's existence isn't revealed. |

Next.js 16 renamed `middleware.ts` to `proxy.ts`. I'll confirm the exact convention against the installed version during Phase 1.

## 5. Domain services

| Service               | Responsibility                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `AuthService`         | Sign up (customer or provider), sign in, reset, MFA enrolment, sign out                                                    |
| `UserService`         | Profiles, account status, deletion requests                                                                                |
| `CustomerService`     | Customer profile and addresses                                                                                             |
| `ProviderService`     | Provider profile, slug, public projection, profile completion                                                              |
| `VerificationService` | Applications, documents, submit, admin decisions (wraps RPCs), signed URL issuance                                         |
| `CategoryService`     | Category CRUD, ordering, visibility                                                                                        |
| `LocationService`     | Hierarchy lookups, alias search                                                                                            |
| `SearchService`       | Provider search (full text plus filters, keyset or offset pagination)                                                      |
| `BookingService`      | Create request, transition (wraps `booking_transition` RPC), quotes, reschedules                                           |
| `AvailabilityService` | Weekly schedule, breaks, unavailable dates, slot validation                                                                |
| `ReviewService`       | Eligibility, create, report, moderate                                                                                      |
| `ComplaintService`    | Create, assign, message, status changes                                                                                    |
| `NotificationService` | In-app reads and mark-read; outbox producer helpers; delivery worker                                                       |
| `PaymentService`      | Payment and refund records (no gateway in the pilot)                                                                       |
| `AdminService`        | Staff invitations, roles, permissions                                                                                      |
| `AnalyticsService`    | Dashboard counts, time series, reports, CSV                                                                                |
| `AuditLogService`     | Read and query audit logs. Writes happen inside RPCs, or through `audit()` for server-only actions such as document views. |
| `StorageService`      | Upload validation (size, MIME, magic bytes, re-encode), signed URLs                                                        |

## 6. Booking state machine

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> ACCEPTED: provider accepts (availability re-checked, slot locked)
  PENDING --> REJECTED: provider rejects (reason required)
  PENDING --> CANCELLED: customer cancels
  ACCEPTED --> IN_PROGRESS: provider starts
  ACCEPTED --> CANCELLED: either party (reason required)
  ACCEPTED --> RESCHEDULE_REQUESTED: either party proposes new time
  RESCHEDULE_REQUESTED --> ACCEPTED: other party accepts new time (re-validated)
  RESCHEDULE_REQUESTED --> CANCELLED: declined and cancelled
  IN_PROGRESS --> COMPLETION_PENDING: provider marks done
  IN_PROGRESS --> DISPUTED: either party
  COMPLETION_PENDING --> COMPLETED: customer confirms (or D-3 admin fallback)
  COMPLETION_PENDING --> DISPUTED: customer disputes
  DISPUTED --> COMPLETED: admin resolution
  DISPUTED --> CANCELLED: admin resolution
  REJECTED --> [*]
  CANCELLED --> [*]
  COMPLETED --> [*]
```

The transition table is defined **once in SQL** (`booking_transitions` reference table: from, to, allowed actor) and mirrored as a TypeScript constant for UI hints. A unit test asserts the two are identical. Additions beyond the prompt, which I'll flag in the Phase 7 report: `RESCHEDULE_REQUESTED → ACCEPTED/CANCELLED` (needed to exit the state) and admin-only exits from `DISPUTED`.

Clarification requests and quotes don't change status. They are `booking_messages` and `booking_quotes` attached to the booking.

## 7. Time and scheduling

- All timestamps are `timestamptz` (UTC on disk). The display zone is `Asia/Kathmandu` (UTC+05:45, no DST), stored in `platform_settings.timezone` and on each booking (`timezone` column) for historical correctness.
- Weekly availability is stored as local `time` values plus `day_of_week`, interpreted in the provider's timezone.
- Requested slots are stored as `tstzrange` (`requested_slot`). Accepted bookings are protected by an exclusion constraint (see `DATABASE_DESIGN.md` §5).

## 8. Notifications (outbox)

1. Domain RPCs insert into `notification_outbox` in the same transaction as the business change, so nothing is lost and a rolled-back change sends nothing.
2. An in-app `notifications` row is written immediately (same transaction). Users see it via the page or Supabase Realtime.
3. A worker (`POST /api/internal/outbox`, protected by a shared secret, invoked by Vercel Cron every minute and `pg_net` on insert) claims rows with `FOR UPDATE SKIP LOCKED`, sends email through Resend, and records `SENT` or `FAILED` with exponential-backoff retries (max 6), then `DEAD`.
4. Channels are pluggable (`email` now, `sms` later) via a `NotificationChannel` interface.
5. Email failure never affects the booking.

## 9. Search

- Phase 3 uses Postgres full text and trigram search on a `provider_search` **view** (approved, active, not suspended). It covers the display name, category names, and location names including Nepali aliases.
- Filters: category, province, district, local level, verified only, minimum rating, price range, experience, and availability (has availability on a date).
- Sorts: recommended (a documented formula of verification, rating with Bayesian smoothing, review count, profile completeness, recency, and featured status), highest rated, most reviewed, newest.
- Server-side pagination (offset with a cap for UX, plus an index-backed sort). Every parameter lives in the URL.
- Rating aggregates (`rating_avg`, `rating_count`) are maintained on `provider_profiles` by a trigger on `reviews`. This is the only deliberate denormalisation, and it's documented.

## 10. Storage

| Bucket                   | Public | Contents                                     | Path                                          |
| ------------------------ | ------ | -------------------------------------------- | --------------------------------------------- |
| `verification-documents` | no     | ID, certificates                             | `{provider_id}/{application_id}/{uuid}.{ext}` |
| `booking-attachments`    | no     | customer problem photos                      | `{booking_id}/{uuid}.{ext}`                   |
| `complaint-attachments`  | no     | evidence                                     | `{complaint_id}/{uuid}.{ext}`                 |
| `public-media`           | yes    | avatars, approved portfolio, category images | `{kind}/{owner_id}/{uuid}.webp`               |

Uploads go through the server. The server validates size and magic bytes and re-encodes images with `sharp` (EXIF and GPS stripped). PDFs are allowed only for certificates and aren't re-encoded. Private files are never linked directly. Access goes through `GET /api/files/[id]`, which checks the permission, writes an audit entry for documents, and redirects to a signed URL that expires in 60 seconds.

## 11. Observability

- `pino` JSON logs with a `requestId` (from the `x-request-id` header or generated in `proxy.ts`). The same ID is passed into RPCs (`p_request_id`) and stored in `admin_audit_logs.request_id`.
- Sentry for server and client errors, with PII scrubbing (`beforeSend` removes emails, phone numbers, and tokens).
- `GET /api/health`: database round-trip and storage reachability. No details for anonymous callers.

## 12. Internationalisation

`next-intl` with an `en` messages file from day one. All UI strings go through `t()`. Fonts: Geist Sans with `Noto Sans Devanagari` fallback, loaded via `next/font`. Database content (categories, locations) has `name_en` and `name_ne` columns.

## 13. Directory layout (planned)

```
src/
  app/
    (public)/            page.tsx, services/, search/, providers/[slug]/, about/, contact/, how-it-works/, become-a-provider/, faq/, legal pages
    (auth)/              login/, register/, register/provider/, forgot-password/, reset-password/, verify-email/
    customer/            layout.tsx, dashboard/, bookings/, bookings/[id]/, profile/, notifications/, complaints/
    provider/            layout.tsx, dashboard/, onboarding/, verification/, services/, bookings/, availability/, settings/, reviews/
    admin/               layout.tsx, login/ (MFA challenge), dashboard/ … settings/
    api/                 see API_DESIGN.md
    sitemap.ts, robots.ts, opengraph-image.tsx
  components/{ui,public,customer,provider,admin,shared}
  features/<domain>/     client UI and schemas per feature (forms, columns, hooks)
  server/
    supabase/            server.ts, admin.ts, middleware helpers
    auth/                getUser, requireRole, requirePermission, requireAal2
    services/            *.service.ts
    data/                *.repo.ts
    storage/, notifications/, logging/, ratelimit/
  lib/                   validation (shared Zod schemas), utils, constants, permissions (TS mirror)
  config/                site.ts, env.ts (Zod-validated env)
  types/                 database.types.ts (generated by supabase gen types)
supabase/
  migrations/            ordered SQL
  seed.sql               dev-only demo data (labelled)
  tests/                 pgTAP RLS and RPC tests
tests/{unit,integration,e2e}
docs/
```

## 14. Architecture decision records (summary)

| ADR | Decision                                                                   | Reason                                                                                 |
| --- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 001 | Critical mutations as Postgres RPCs (`SECURITY DEFINER`, `search_path=''`) | Atomicity, locking, and audit in one transaction. Can't be bypassed by another client. |
| 002 | RLS on every table, deny by default                                        | Defence in depth if a server check is missed                                           |
| 003 | Roles in a table, JWT claims only as a hint                                | Prevent escalation through `user_metadata` and allow instant revocation                |
| 004 | Exclusion constraint for double booking                                    | Correctness guaranteed by the database, not application timing                         |
| 005 | Outbox for notifications                                                   | Reliable delivery; email failure doesn't roll back bookings                            |
| 006 | Server Actions for UI mutations, Route Handlers for the JSON API           | Built-in origin checks for actions; a stable API for future mobile clients             |
| 007 | Append-only audit and history tables enforced by trigger                   | Even the service role can't update or delete them                                      |
| 008 | Server-side upload pipeline with re-encoding                               | Removes EXIF GPS and polyglot payloads                                                 |
| 009 | `tstzrange` plus a stored timezone                                         | Correct Nepal local-time display and range math                                        |
| 010 | Generated DB types (`supabase gen types`) committed                        | Type-safe DAL; CI fails on drift                                                       |

## 15. Phase 1 implementation notes

- **Next.js 16.4 with Cache Components** (`cacheComponents: true`). Components are prerendered by default. Anything that reads request data (cookies, headers, the current time) must be inside `<Suspense>` or a `"use cache"` function. Example: `currentYear()` in `src/lib/time.ts`. Phase 2 auth checks in layouts must follow this rule.
- **Tailwind v4** is compiled by the `@tailwindcss/turbopack` loader (no PostCSS config). Tokens live in `src/app/globals.css`. Components use token utilities only (`bg-primary`, `text-muted-foreground`, `bg-success-subtle`, …).
- **shadcn/ui** uses the `radix-nova` style. Components live in `src/components/ui` and are owned code, edited where needed (larger touch targets, light-only toaster). The class merger is shadcn's official `cn` package, re-exported from `@/lib/utils`.
- **i18n:** `next-intl` without locale routing. Translation keys are typed from `src/messages/en.json` (`src/global.d.ts`), so a missing key fails the typecheck.
- **Preview gating:** `assertDevPreview()` makes the dashboards and `/dev/components` return 404 in production builds. E2E tests run against `next start` and assert this. Phase 2 swaps the gate for `requireRole` / `requireStaff`.
- **Security headers** (HSTS, nosniff, frame DENY, referrer, permissions policy, no `x-powered-by`) are set in `next.config.ts`. The nonce-based CSP comes in Phase 2 with `proxy.ts`.

## 16. Phase 2 implementation notes

- **Supabase keys:** the new key names are used. `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is safe for the browser. `SUPABASE_SECRET_KEY` is server-only and bypasses RLS, and only `src/server/supabase/admin.ts` reads it.
- **Session cookies are HttpOnly.** `hardenCookieOptions()` forces `HttpOnly`, `SameSite=Lax`, and `Secure` in production. All auth work happens server-side (server actions, route handlers), so a page script can never read the session. A consequence: realtime notifications (Phase 5) need a server-mediated approach, not the browser client.
- **Authentication flows** are server actions in `src/features/auth/actions.ts`: sign-in, sign-up for both roles, password reset, sign-out, and TOTP enrolment and verification. Email links use `token_hash` templates (`supabase/templates/`) and `/auth/callback`, so links work on a different device from the one that signed up.
- **Proxy** (`src/proxy.ts`): request id, session refresh, coarse gating with correct status codes (signed-out → 307 to `/login?next=…`; non-staff on `/admin` → 404; wrong role → own dashboard). Redirects are built from the request's own `Host` header, because auth cookies are host-scoped.
- **Authoritative checks** (`src/server/auth/session.ts`): `requireUser`, `requireRole`, `requireStaff({ permission })`. These verify the user with the Auth server (`getUser`), load status and roles from the database, and require AAL2 for staff.
- **Cache Components:** guarded layouts render inside `<Suspense>`, so pages are partially prerendered (static shell plus streamed per-user content). `createSupabaseServerClient()` calls `await connection()` first, so session code never runs in a prerender or runtime-prefetch pass.
- **Error contract:** RPCs raise `SC:<CODE>`. `fromDatabaseError()` maps it to an `AppError` with a safe message. Unknown database errors become `INTERNAL` without leaking details.

## 17. Phase 3 implementation notes

- **Discovery runs in the database.** `search_providers()` (migration `…001300`) does text and location matching (including aliases), every filter, sorting and pagination. It returns one page plus `total_count`. It is `SECURITY INVOKER`, so the caller's RLS applies and it can only return what an anonymous visitor may already read. `public_provider_reviews()` is the one `SECURITY DEFINER` read: it needs the reviewer's name, and it returns only first name plus initial.
- **Caching:** public reads (`src/server/data/providers.ts`) use `"use cache"` with `cacheLife("minutes")` and tags (`providers`, `categories`, `reviews`, `provider:<slug>`). Admin changes in Phase 6 will call `revalidateTag`. Category and provider pages are prebuilt via `generateStaticParams`. New slugs render on demand.
- **URL is the state.** Search and filter state lives in validated URL parameters (`src/lib/search/params.ts`). Invalid values are dropped silently, never error. Pagination uses plain links.
- **Not found while streaming.** Pages that stream (partial prerendering) send the status line before the database lookup completes. For an unknown slug, Next.js renders the not-found page and injects `noindex`, but the status stays 200. This is accepted for now: crawlers don't index it, and real links always point to valid slugs. A proxy-level existence check is possible if needed.
- **Auth changes trigger a full page load.** Sign-in, sign-out, password change and MFA verification return a destination, and the client calls `window.location.assign`. This discards the client router cache, so a page rendered for the previous session can't be replayed. A test caught exactly that: a cached "redirect to login" survived sign-in.
- **Hidden previous pages:** Next.js 16 keeps recently visited routes mounted but hidden (Activity). Tests use role-based locators, which ignore hidden elements.
- **Content:** long-form pages are Markdown in `src/content/<locale>/`, rendered with `react-markdown` and `rehype-sanitize`. Legal documents become admin-managed versions in Phase 6.
- **Fonts:** the Devanagari font isn't preloaded, because it's only needed for Nepali text. This improved the category page's LCP from 4.2 s to about 3.2 s (Lighthouse mobile).

## 18. Phase 4 implementation notes: uploads and provider self-service

**Upload pipeline** (`src/server/storage/pipeline.ts`). App servers on Vercel accept request bodies only up to about 4.5 MB, so files never pass through server actions:

1. `prepareUploadAction` authorises the provider (and checks that the application is editable or the portfolio limit), checks the declared type and size, and issues a single-use signed upload URL for `incoming/<userId>/<uuid>`. The `incoming` bucket is private and has no client policies.
2. The browser uploads directly to Supabase Storage with that token.
3. A `finalize…Action` downloads the quarantined bytes as the service role. It verifies that the path belongs to the user, checks the size, and sniffs the real type from magic bytes (`sniff.ts`). Images are re-encoded with `sharp` to WebP: EXIF orientation is applied and all metadata (including GPS) is dropped, and undecodable files are rejected. PDFs need a `%PDF-` header and a `%%EOF` trailer. The result goes to the final bucket (`public-media` or `verification-documents`) under an owner-scoped path. The database row is created only after that, and the quarantine object is always deleted.

Database constraints tie every stored path to its owner (`providers/<id>/…`, `portfolio/<id>/…`, `<provider>/<application>/…`).

**Private documents** are opened through `GET /api/files/verification-documents/[id]`, which returns a 302 to a 60-second signed URL with `Referrer-Policy: no-referrer`. The owner can open their own documents. Staff must pass `record_document_access()`, which requires `verification.review`, `documents.view` and MFA, and writes an audit entry. Everyone else gets 404.

**Atomic replacements:** `set_provider_service_areas()` and `set_provider_availability()` replace whole sets in one transaction. A failed save leaves the previous schedule intact, which pgTAP verifies.

**Re-review on legal-name change:** the trigger `profiles_provider_name_rereview` revokes an active IDENTITY credential, sets the provider to `ONBOARDING`, and writes an audit entry and a notification. The provider then submits a new application.

**Provider workspace:** `getProviderWorkspace()` loads everything for the provider pages with the user's session (RLS). Completion and checklist logic is pure (`src/lib/domain/provider-completion.ts`) and unit tested.
