# SewaConnect — Development Checklist

Legend: `[ ]` todo · `[x]` done · `[~]` partial / deferred with reason.

## Definition of done (per feature)

UI · backend works · data persists · authorisation enforced (server and database) · Zod validation · loading, empty, and error states · mobile layout checked at 360 px · tests written and **executed** · docs updated · typecheck and lint clean.

## Phase 0 — Audit and planning

- [x] Inspect repository (empty, greenfield)
- [x] Confirm toolchain (Node 22, pnpm 10, Docker, psql)
- [x] PROJECT_PLAN.md · ARCHITECTURE.md · DATABASE_DESIGN.md · API_DESIGN.md · SECURITY.md · DEVELOPMENT_CHECKLIST.md
- [x] Owner approval of the plan and decisions D-1 to D-10 (defaults accepted 2026-11-28)

## Phase 1 — Design system and foundation

- [x] `create-next-app` (Next 16.4, TypeScript strict, App Router, `src/`, Tailwind v4, ESLint, Cache Components), pnpm
- [x] `tsconfig` strictness: `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`
- [~] `exactOptionalPropertyTypes`: not enabled, because generated shadcn/ui components don't type-check under it. Revisit after Phase 2.
- [x] Prettier and Tailwind plugin, lint rules (no-restricted-imports for the admin client, no-console, `react/no-danger`, no-explicit-any)
- [x] `src/config/env.ts` (public) and `env.server.ts` (server-only, lazy) Zod validation, plus `.env.example`
- [x] Design tokens in `globals.css` (brand palette, intent colours with subtle variants, radii, shadows, `container-page`)
- [x] Fonts: Geist, Geist Mono, and Noto Sans Devanagari via `next/font`
- [x] shadcn/ui (radix-nova) components: button, input, textarea, select, checkbox, radio-group, switch, label, field, input-group, card, badge, dialog, alert-dialog, sheet, dropdown-menu, tabs, table, pagination, skeleton, sonner, tooltip, avatar, breadcrumb, sidebar, calendar, popover, separator, progress, chart, command, scroll-area, alert. Control heights raised to 40px for touch.
- [x] Shared: `Logo`, `EmptyState`, `ErrorState`, `PageHeader`, `DataTable`, `PaginationNav` (link-based), `StatusBadge` and tone map, `VerificationBadges` (scoped, with disclaimer), `ConfirmDialog` (with required reason), `Stepper`, `FileDropzone`, skeletons, `StatCard`
- [~] `FilterBar`: deferred to Phase 3, where real filters exist
- [x] Layouts: public (header, mobile sheet nav, footer, skip link), customer, provider, admin (17-module sidebar filtered by permission, top bar, breadcrumbs, notification link)
- [x] Dashboard areas gated by `assertDevPreview()`, so they return 404 in production until Phase 2 auth replaces the gate
- [x] `next-intl` (en, typed keys, Asia/Kathmandu time zone)
- [x] Vitest, RTL, and Playwright configured (desktop and Pixel 7 projects, run against the production build)
- [x] GitHub Actions CI: install, typecheck, lint, format, unit, build, E2E
- [x] `/dev/components` gallery (404 in production)
- [~] Admin top-bar global search and account menu: need the backend (Phases 2 and 6)

## Phase 2 — Database and authentication

- [x] `supabase init`; local stack runs (`pnpm db:start`); hardened `config.jsonc` (email confirmation, 10-character passwords, TOTP, claims hook, no auto-exposed tables)
- [x] 12 migrations (extensions, enums, locations, identity, catalogue, providers and verification, admin and notifications, bookings, reviews, complaints and finance, auth hooks, RPCs, RLS and grants, storage)
- [x] Helpers (`has_role`, `has_permission` with AAL2, `is_active_user`, `is_staff`), `set_updated_at`, append-only triggers, typed `SC:` errors
- [x] RLS on every table, deny-by-default grants, column-level update grants; storage buckets and policies
- [x] Booking tables, exclusion constraint, `booking_transitions` reference, `booking_private_details`
- [x] Core RPCs: booking create and transition, quotes, messages; verification start, document, submit, review, request info, decide; document access; account status; roles; settings. All write audit records.
- [x] Custom access token hook (`app_roles`, `account_status` claims)
- [x] Seed (development only): sample local levels and wards, 8 demo providers (no passwords), services, availability, demo bookings and reviews
- [x] Generated types committed; CI drift check
- [x] Auth flows: customer and provider registration, email confirmation (`token_hash` templates), login, logout, forgot and reset password, account-status page
- [x] `requireUser`, `requireRole`, `requireStaff({ permission })` helpers; proxy gating with correct status codes
- [x] Staff MFA enrolment and challenge (`/admin/mfa`), staff login (`/admin/login`)
- [x] `bootstrap:super-admin` script and `docs/BOOTSTRAP.md`
- [x] pgTAP: 102 tests including S3, S4, S5, S6, S8, S9, S11, S12 and the storage tests, **all passing**
- [x] Integration: 28 tests (Auth API S6, REST leakage S7, concurrent accept S10, TS/DB parity), **all passing**
- [x] E2E: registration (both roles), confirmation, login, reset, role redirects, `/admin` 404 for non-staff, suspension, staff MFA, **all passing**
- [~] Full national local-level dataset (753): needs a verified source (R2); only a development sample is seeded
- [~] Global session revocation on suspension, invitations UI: Phase 6 (the database already blocks suspended users)
- [~] Identity-field change triggers re-review: Phase 4 (profile settings)

## Phase 3 — Public website

- [x] Database-side discovery API (`search_providers`, `list_public_categories`, `public_provider_reviews`, `popular_locations`). Security invoker, so RLS applies; LIKE wildcards escaped; page size capped at 50
- [x] Home: hero search, popular services (live counts), featured providers (only when admins feature someone; otherwise "recently added"), how it works, why, popular locations, provider CTA, FAQ, footer. No testimonials until genuine ones exist
- [x] `/services` (instant filter), `/services/[slug]` (filters and sorts in the URL, prebuilt per category)
- [x] `/search`: database-side filtering (text, location text and aliases, province, district, municipality, verified only, rating, price range, experience, works-on date), 4 sorts, link-based pagination, loading, empty and error states
- [x] `/providers/[slug]`: scoped verification with dates and disclaimer, services and pricing, working hours (Nepal time), service areas, experience, portfolio, reviews (first name plus initial), Request Service. Demo profiles are labelled and `noindex`
- [x] Booking request form (`/providers/[slug]/request`) via `create_booking_request`, and a confirmation page (`/customer/bookings/[id]`). Photo attachments come in Phase 5
- [x] Static pages: about, contact (working, rate-limited, honeypot), how-it-works, become-a-provider, FAQ (FAQPage JSON-LD), provider and customer guidelines, terms, privacy (both marked as drafts pending legal review)
- [x] Metadata, canonical URLs, `sitemap.xml` (excludes demo profiles), `robots.txt`, default OG image, LocalBusiness JSON-LD with `aggregateRating` only when real reviews exist
- [x] Lighthouse mobile: accessibility 100, best practices 100 (96 on search because of a test fixture's missing image), SEO 100 on indexable pages. Performance 86–94 (the category page is about 87, below the 90 target; see Phase 8)
- [x] Tests: pgTAP (16 new), integration (3 new), unit (12 new), E2E (discovery, booking request, content, contact, SEO)
- [~] Unknown slugs render the not-found page with `noindex` but return HTTP 200 (streaming); see ARCHITECTURE §17
- [~] Nepali translation of content pages: structure is in place (`src/content/<locale>`), translation pending

## Phase 4 — Provider system

- [x] Provider registration (Phase 2), now leading into guided onboarding
- [x] 7-step onboarding (personal, professional, services, locations, experience, documents, review) with a stepper, saved progress (`onboarding_step`) and resume via `/provider/onboarding`
- [x] Verification application: identity and address details (only the last 4 ID characters stored), qualifications and references, document upload, submit, reply to information requests and resubmit, status page with history, new application after rejection or re-review
- [x] Secure upload pipeline: signed upload to a private quarantine bucket, then server-side magic-byte check, size limit, image re-encode to WebP (EXIF/GPS stripped), move to the final bucket, then the database row. Disguised files are rejected
- [x] Private document viewing via 60-second signed URLs: the owner directly, staff through the audited `record_document_access`, everyone else 404
- [x] Services: create, edit, deactivate, soft delete, five pricing types (no forced price for inspection or quote), moderation status shown
- [x] Portfolio photos (up to 12, public after re-encoding)
- [x] Service areas (atomic replace RPC) and base municipality
- [x] Availability: weekly windows with breaks (atomic replace, overlap-safe), time off in whole Nepal days with a warning for overlapping accepted bookings, pause new requests
- [x] Profile settings; a legal-name change on a verified account revokes the identity badge and takes the profile offline until re-verified (DB trigger, audited, notified)
- [x] Provider dashboard: setup checklist and progress, verification status, live counts
- [x] Tests: pgTAP (15 new), unit (10 new), E2E (full 7-step journey with real uploads, hours and leave, name-change re-review)
- [~] Cleanup of abandoned `incoming/` uploads and the retention purge (D-7): scheduled job in Phase 9
- [~] Provider booking management (accept, reject, quote, complete): Phase 7. The sidebar links for bookings, reviews and notifications become live in Phases 5–7

## Phase 5 — Customer system

- [ ] Customer dashboard
- [ ] Booking request form (validation, no past dates, "this is a request" notice, attachments) and confirmation page
- [ ] Bookings list (tabs) and detail (timeline, quotes, messages, actions)
- [ ] Confirm completion or dispute
- [ ] Review submission and reporting
- [ ] Complaint submission and thread
- [ ] Notifications page and bell (realtime)
- [ ] Profile (name, phone, avatar, location, password, account status, deletion request)
- [ ] Integration tests

## Phase 6 — Admin panel

- [ ] Dashboard: 13 stat cards and 6 charts from real queries
- [ ] Customers · Providers · Verifications (document viewer, per-credential review, decisions)
- [ ] Categories (CRUD, reorder, image, subcategories) · Services moderation
- [ ] Bookings (filters, timeline, notes, intervention) · Reviews moderation · Complaints workflow
- [ ] Locations · Payments (records) · Promotions · Notifications and announcements
- [ ] Reports and CSV export · Admin users, invitations, roles, permissions · Audit logs · Settings
- [ ] Authorisation matrix test (every route × every role)

## Phase 7 — Booking engine and notifications

- [ ] Transition service UI wiring for every action
- [ ] Availability re-validation on accept and reschedule
- [ ] Concurrency test S10 **passing**
- [ ] Completion workflow and D-3 fallback
- [ ] Outbox worker, Resend templates, retries, delivery status, preferences
- [ ] Unit tests: transitions table parity (SQL ↔ TS), availability, review eligibility, pricing

## Phase 8 — Testing and security

- [ ] Performance pass: reduce client JS on result pages (filter panel and Radix Select), aiming for Lighthouse ≥ 90 on category pages

- [ ] Full E2E: customer, provider, and admin journeys (from the brief)
- [ ] Security tests S1–S18
- [ ] Mobile viewport E2E (Pixel 7, iPhone 14)
- [ ] Accessibility (axe) on key pages
- [ ] Supabase Security Advisor clean; dependency audit clean
- [ ] Fix all critical and high findings

## Phase 9 — Deployment

- [ ] DEPLOYMENT.md · PRODUCTION_CHECKLIST.md · BACKUP_AND_RECOVERY.md
- [ ] Supabase production project (region closest to Nepal, e.g. ap-south-1), PITR
- [ ] Vercel project, env vars, cron, domain, HTTPS
- [ ] Sentry, uptime check on `/api/health`
- [ ] Production smoke tests
- [ ] **Explicit production configuration review with owner**

## Phase 10 — Pilot launch

- [ ] Provider onboarding playbook and verification SOP for staff
- [ ] Complaint SOP
- [ ] Analytics (privacy-respecting) and feedback channel
- [ ] Release checklist (master prompt §24, criteria 1–18) all passing
