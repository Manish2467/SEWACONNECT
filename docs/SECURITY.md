# SewaConnect — Security Design

## 1. Assets (most to least sensitive)

1. Provider identity documents and address details.
2. Staff accounts and the role and permission system.
3. Customer contact details and booking addresses.
4. Audit, verification, booking, and financial history (integrity).
5. Reviews and ratings (integrity and reputation).
6. Service-role key, Resend key, cron secret.

## 2. Threat model (STRIDE summary)

| Threat                     | Example                                                                                                                    | Primary controls                                                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **S**poofing               | Stolen staff password                                                                                                      | Staff TOTP MFA (AAL2), short sessions for `/admin`, rate-limited login, invitation-only staff onboarding                                                                                         |
| **T**ampering              | Client sets `status=COMPLETED`, edits a rating, alters an audit log                                                        | No direct writes; RPC-only state changes; append-only triggers; immutable `rating`; column-level grants                                                                                          |
| **R**epudiation            | Admin denies approving a provider                                                                                          | `admin_audit_logs` with actor, request ID, and IP hash; verification and booking history                                                                                                         |
| **I**nformation disclosure | Enumerating `/api/files/…`, IDOR on `/customer/bookings/[id]`, leaking phone numbers through provider pages or OG metadata | RLS ownership, 404 on foreign IDs, signed URLs (60 s), safe public views, metadata built only from public columns, `noindex` on private routes                                                   |
| **D**enial of service      | Booking spam, upload floods                                                                                                | Rate limits (per IP and per user), file size limits, max open pending requests per customer (default 5), Vercel and Supabase platform limits                                                     |
| **E**levation of privilege | Signup with `role: ADMIN` in metadata; moderator calling super-admin RPCs                                                  | Roles never read from `user_metadata`; the signup trigger only allows CUSTOMER or PROVIDER; `has_permission()` in every RPC; `admin_set_role` requires SUPER_ADMIN and rejects self-modification |

## 3. Controls

### 3.1 Authentication

- Supabase Auth with the PKCE flow via `@supabase/ssr`. Cookies are `HttpOnly`, `Secure`, and `SameSite=Lax`.
- Server identity via `auth.getUser()` (verified), never via unverified cookie session data.
- Email confirmation is required before booking or onboarding submission.
- Password policy: minimum 10 characters, with Supabase leaked-password protection enabled (HaveIBeenPwned).
- Password reset through the Supabase recovery flow. Responses are identical whether or not the email exists.
- **Staff:** TOTP MFA is mandatory (D-2). `/admin` requires `aal2`. Admin sessions re-authenticate after 12 h.
- Suspension: `profiles.status = SUSPENDED` blocks every protected action immediately through `is_active_user()` in RLS and RPCs, and triggers a global sign-out.
- Phone OTP isn't simulated. It's deferred until a Nepal-capable SMS provider is chosen.

### 3.2 Authorisation

- Three layers: `proxy.ts` (coarse) → layout and service checks (`requireRole`, `requirePermission`) → database RLS and RPC checks (authoritative).
- Ownership is enforced in SQL (`customer_id = auth.uid()`), never by trusting an ID from the client.
- Staff routes return 404 to non-staff.
- Privileged role changes happen only through `admin_set_role()`. There's no UI path to SUPER_ADMIN except via an existing SUPER_ADMIN, and the system can't remove the last SUPER_ADMIN.

### 3.3 Input and output

- Zod schemas for every action, handler, and RPC payload (shared between client and server). RPCs re-validate critical constraints with CHECKs.
- Supabase query builder and parameterised RPCs only. No string-concatenated SQL. Dynamic `ORDER BY` uses an allowlist.
- React escapes output by default. `dangerouslySetInnerHTML` is banned by lint. Legal pages are rendered from markdown with a sanitising renderer (`rehype-sanitize`).
- Free text has length limits. URLs in user content aren't auto-linked.

### 3.4 CSRF

- Server Actions: Next.js verifies the Origin against the Host, and only POST is allowed.
- Route Handlers with cookie auth: explicit `Origin` header allowlist check for non-GET requests. GET handlers are side-effect free.
- `SameSite=Lax` cookies.

### 3.5 HTTP security headers (`next.config` + proxy)

- `Content-Security-Policy` with per-request nonces: `default-src 'self'`; `img-src 'self' data: blob: https://<project>.supabase.co`; `connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co https://*.sentry.io`; `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`.
- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and a `Permissions-Policy` that disables camera, microphone, and geolocation except where needed.

### 3.6 Rate limiting (D-6)

| Action                      | Limit                                                                      |
| --------------------------- | -------------------------------------------------------------------------- |
| Login, password reset       | 5 per 15 min per IP plus email                                             |
| Signup                      | 5 per hour per IP                                                          |
| Booking create              | 10 per hour per user; at most 5 open PENDING per customer (database check) |
| Uploads                     | 30 per hour per user                                                       |
| Contact form                | 3 per hour per IP                                                          |
| Review and complaint create | 10 per day per user                                                        |
| Admin CSV export            | 20 per hour per staff member                                               |

### 3.7 File uploads

- Allowed types: JPEG, PNG, WebP, and HEIC (converted) for images. PDF only for certificates and complaint evidence.
- Max 8 MB per image and 10 MB per PDF. At most 10 files per booking and 8 per verification application.
- Magic-byte validation (`file-type`). Rejected if it doesn't match the declared MIME type or extension.
- Images are re-encoded to WebP with `sharp`, which strips EXIF and GPS.
- Server-generated paths with UUIDs. Original filenames are sanitised and stored only as metadata.
- No SVG uploads (XSS vector).
- Private buckets are reachable only via signed URLs issued after authorisation. Document views are audited (`document.view`).
- Retention (D-7): a daily job purges raw ID images 90 days after a final decision and sets `purged_at`. It keeps the hash and the review outcome.

### 3.8 Secrets

- `.env.example` contains placeholders only. `.env*.local` is git-ignored.
- `src/config/env.ts` validates env with Zod at boot. Server-only variables are never prefixed with `NEXT_PUBLIC_`.
- The service-role key is imported only by allowlisted modules (ESLint rule) that carry `import "server-only"`.
- GitHub secret scanning plus a `gitleaks` pre-commit and CI step.

### 3.9 Logging and privacy

- `pino` with redaction paths (`password`, `token`, `authorization`, `cookie`, `phone`, `email` in error contexts, `*.storage_path` for documents).
- Audit metadata is passed through a sanitiser that drops known sensitive keys.
- No `console.log` of user data in client bundles (lint rule `no-console` in `src/app` and client components).
- IP addresses are stored as a salted SHA-256 (`ip_hash`), not raw.
- Sentry: `sendDefaultPii: false`, with a scrubbing `beforeSend`.

### 3.10 SEO and privacy

- `robots.txt` disallows `/admin`, `/customer`, `/provider`, `/api`. Those layouts also send `noindex`.
- Provider metadata, OG images, and JSON-LD are built only from public view columns. `aggregateRating` is emitted only when `rating_count ≥ 1` and comes from real reviews.
- Public reviews show the customer's first name and last initial only.

### 3.11 Legal and trust copy

- Badge copy is fixed and scoped: "Identity document reviewed by SewaConnect on 12 Dec 2026". The words "guaranteed", "certified safe", and "licensed" are never used unless backed by a specific reviewed credential type.
- The Terms disclose: the request-based booking model, the D-3 completion policy, that verification has limits, and complaint handling.
- Owner action: have the Terms and Privacy Policy reviewed by a Nepali lawyer (Individual Privacy Act 2075 / 2018, Consumer Protection Act 2075) before the pilot.

## 4. Security test plan

Automated in Phase 8 (pgTAP for the database layer, Playwright for HTTP and UI). Each row is a required test.

| #   | Test                                                                                                | Layer                              |
| --- | --------------------------------------------------------------------------------------------------- | ---------------------------------- |
| S1  | Customer → `/provider/dashboard` redirects or forbids                                               | E2E                                |
| S2  | Customer and provider → `/admin` return 404; `/api/admin/*` returns 404                             | E2E + API                          |
| S3  | Moderator → `admin_set_role`, `admin_update_setting` raise FORBIDDEN                                | pgTAP + API                        |
| S4  | Provider A can't read Provider B's `verification_documents` rows or storage objects                 | pgTAP                              |
| S5  | Customer A can't read Customer B's booking (DB and `/customer/bookings/[id]` → 404)                 | pgTAP + E2E                        |
| S6  | User can't update `user_roles` or `profiles.status`, or sign up with role metadata                  | pgTAP + API                        |
| S7  | Public provider API and pages contain no email, phone, storage path, or document ID (snapshot scan) | API                                |
| S8  | Suspended user: every write RPC fails; dashboard access is blocked                                  | pgTAP + E2E                        |
| S9  | Direct `update bookings set status=…` as authenticated fails                                        | pgTAP                              |
| S10 | Two concurrent accepts for overlapping slots: exactly one succeeds                                  | Integration (parallel connections) |
| S11 | Review for a non-completed or foreign booking is rejected; a second review is rejected              | pgTAP                              |
| S12 | Append-only tables reject UPDATE and DELETE even as service_role                                    | pgTAP                              |
| S13 | Upload with a spoofed MIME type (e.g. HTML renamed `.jpg`) is rejected                              | Integration                        |
| S14 | Signed URL is requested for another provider's document → 404, audited attempt                      | API                                |
| S15 | Admin without AAL2 is redirected to the MFA challenge                                               | E2E                                |
| S16 | CSV export escapes formula cells                                                                    | Unit                               |
| S17 | Rate limit returns 429 on login brute force                                                         | Integration                        |
| S18 | Cookie-auth POST from a foreign Origin is rejected                                                  | API                                |

Tooling: `pnpm audit` / `osv-scanner` in CI, `gitleaks`, Supabase Security Advisor (database linter) with zero errors before release, and the OWASP ASVS L2 checklist review in Phase 8.

## 5. Incident response (summary; full version in Phase 9)

1. Detect (Sentry alert, audit anomaly, user report).
2. Contain: suspend the account, rotate keys (Supabase dashboard → API keys), revoke sessions.
3. Assess scope from audit logs (request ID correlation).
4. Notify affected users and the authorities as required by Nepali law.
5. Write a post-mortem in `docs/incidents/`.

## 6. Phase 2 implementation status

| Control                                                                                                  | Status                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server-verified sessions (`getUser`), HttpOnly/SameSite=Lax/Secure cookies                               | ✅ Implemented                                                                                                                                                                                       |
| Email confirmation required; password policy (10–72 chars, a letter and a digit) in Supabase **and** Zod | ✅                                                                                                                                                                                                   |
| Staff MFA (TOTP, AAL2) enforced in the UI **and** in `has_permission()`                                  | ✅ (E2E tested)                                                                                                                                                                                      |
| Roles only in `user_roles`; signup metadata cannot grant staff roles                                     | ✅ (pgTAP S6, integration S6)                                                                                                                                                                        |
| RLS on every table, deny-by-default grants, column-level update grants                                   | ✅ (pgTAP schema tests)                                                                                                                                                                              |
| Append-only history and audit tables (even for the owner role)                                           | ✅ (pgTAP S12)                                                                                                                                                                                       |
| Suspension blocks protected actions immediately (`is_active_user()` in RLS and RPCs)                     | ✅ (pgTAP S8, E2E)                                                                                                                                                                                   |
| Double-booking prevention (exclusion constraint plus provider row lock)                                  | ✅ (pgTAP, concurrent integration test S10)                                                                                                                                                          |
| Provider sees the customer's exact address and phone only after accepting                                | ✅ (pgTAP)                                                                                                                                                                                           |
| Open-redirect protection on `next`                                                                       | ✅ (unit and E2E)                                                                                                                                                                                    |
| No account enumeration on sign-up, sign-in or password reset                                             | ✅                                                                                                                                                                                                   |
| Rate limiting: sign-in, sign-up, reset, MFA                                                              | ✅ Upstash when configured. Without it, an in-memory store (development only; a warning is logged in production, and the limiter fails open if the store errors). Supabase Auth limits always apply. |
| Private storage bucket policies                                                                          | ✅ (pgTAP)                                                                                                                                                                                           |
| Global sign-out on suspension (`auth.admin.signOut`)                                                     | ⏳ Phase 6, with the admin UI. The database already blocks suspended users.                                                                                                                          |
| Nonce-based Content-Security-Policy                                                                      | ⏳ Phase 8. A nonce makes every page dynamic, so it will be tuned with Cache Components. Baseline headers are in place.                                                                              |
| Staff invitations UI and role management UI                                                              | ⏳ Phase 6 (the RPCs exist and are tested)                                                                                                                                                           |

## 7. Phase 4 implementation status

| Control                                                                                                                                                                    | Status                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Upload validation: declared type and size, then magic-byte sniffing, image re-encode (strips EXIF/GPS), PDF structure check, owner-scoped paths enforced by DB constraints | ✅ E2E: EXIF marker removed; HTML disguised as JPEG rejected |
| Quarantine bucket invisible to clients                                                                                                                                     | ✅ pgTAP                                                     |
| Identity documents never public; owner or audited staff access only; other users get 404                                                                                   | ✅ E2E (S14), pgTAP                                          |
| Data minimisation: last 4 ID characters only                                                                                                                               | ✅ schema and DB constraint                                  |
| Verified-name change forces re-verification                                                                                                                                | ✅ trigger, pgTAP and E2E                                    |
| Orphaned quarantine uploads and document retention purge                                                                                                                   | ⏳ Phase 9 scheduled job                                     |
| CSP must allow `connect-src` to the Supabase Storage origin for direct uploads                                                                                             | ⏳ Phase 8 (noted for the CSP work)                          |
