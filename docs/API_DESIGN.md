# SewaConnect — API Design

## 1. Two mutation surfaces, one service layer

| Surface                             | Used for                                                                                                                            | Protection                                                                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Server Actions** (`"use server"`) | Form submissions from our own UI (booking form, onboarding, admin forms)                                                            | Next.js built-in Origin/Host check; POST only; auth and permission re-checked inside every action                           |
| **Route Handlers** `/api/*`         | JSON reads for client components (filters, infinite lists), file access, cron and webhooks, and a stable API for future mobile apps | Auth from cookie or `Authorization: Bearer`; explicit Origin check on cookie-authenticated mutations; per-route rate limits |

Both call the same `src/server/services/*`. No business logic lives in handlers or actions.

## 2. Conventions

- JSON, `camelCase` fields. IDs are UUIDs. Timestamps are ISO 8601 UTC, with the timezone field where relevant.
- Pagination: `?page=1&pageSize=20` (max 50) → `{ data, meta: { page, pageSize, total, totalPages } }`. Keyset (`?cursor=`) for audit logs and notifications.
- Filtering and sorting via query params, validated by Zod. Unknown params are ignored, invalid ones return 400.
- Every response carries an `x-request-id` header.
- Cache: public GETs use `Cache-Control: s-maxage=60, stale-while-revalidate=300` with tag-based revalidation. Authenticated responses use `private, no-store`.

### Error contract

```json
{
  "error": {
    "code": "SLOT_CONFLICT",
    "message": "This time is no longer available.",
    "requestId": "…",
    "fields": { "requestedDate": ["…"] }
  }
}
```

| HTTP      | Codes                                                                                                                                |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 400       | `VALIDATION_ERROR`                                                                                                                   |
| 401       | `UNAUTHENTICATED`                                                                                                                    |
| 403       | `FORBIDDEN`, `ACCOUNT_SUSPENDED`, `MFA_REQUIRED`                                                                                     |
| 404       | `NOT_FOUND` (also used instead of 403 where existence must not leak, such as another user's booking or `/api/admin/*` for non-staff) |
| 409       | `INVALID_TRANSITION`, `SLOT_CONFLICT`, `ALREADY_REVIEWED`, `VERSION_CONFLICT`, `DUPLICATE`                                           |
| 413 / 415 | `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE`                                                                                            |
| 422       | `BUSINESS_RULE` (for example "provider not accepting bookings")                                                                      |
| 429       | `RATE_LIMITED` (+ `Retry-After`)                                                                                                     |
| 500       | `INTERNAL` (no internals in the message; details only in logs and Sentry)                                                            |

Postgres errors raised by RPCs use `RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SC:SLOT_CONFLICT'`. The DAL maps the `SC:` prefix to typed `AppError`s. Anything else becomes `INTERNAL`.

## 3. Public endpoints (no auth)

| Method | Path                             | Notes                                                                                                                                  |
| ------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/api/services`                  | Active categories (tree) with provider counts                                                                                          |
| GET    | `/api/services/[slug]`           | Category plus subcategories                                                                                                            |
| GET    | `/api/providers`                 | Search: `q, category, province, district, localLevel, verified, minRating, minPrice, maxPrice, minExperience, availableOn, sort, page` |
| GET    | `/api/providers/[slug]`          | Public profile projection only                                                                                                         |
| GET    | `/api/providers/[slug]/services` | Active services                                                                                                                        |
| GET    | `/api/providers/[slug]/reviews`  | Paginated, ACTIVE reviews only                                                                                                         |
| GET    | `/api/locations`                 | `?parent=province:3` hierarchy; `?q=` alias search                                                                                     |
| POST   | `/api/contact`                   | Rate limited; honeypot plus timing check                                                                                               |
| GET    | `/api/health`                    | `{status}` only                                                                                                                        |

Public provider payloads come from database views that expose only safe columns: no email, phone, address, document data, internal notes, or status reasons.

> D-1: the public profile page is `/providers/[slug]`, so the API mirrors it with slugs.

## 4. Authenticated endpoints

### Bookings

| Method | Path                                          | Actor                                                                                                                                                                                                                                                |
| ------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/bookings`                               | customer: `{ providerServiceId, description, problemDetails, localLevelId, ward?, addressLine, landmark?, preferredDate, timeWindow: {start,end}, contactPhone, specialInstructions?, attachmentIds? }` → `201 { id, reference, status: "PENDING" }` |
| GET    | `/api/bookings`                               | own bookings (customer or provider view), `?status=&page=`                                                                                                                                                                                           |
| GET    | `/api/bookings/[id]`                          | parties only                                                                                                                                                                                                                                         |
| POST   | `/api/bookings/[id]/accept`                   | provider `{ version, quoteId? }`                                                                                                                                                                                                                     |
| POST   | `/api/bookings/[id]/reject`                   | provider `{ reason }`                                                                                                                                                                                                                                |
| POST   | `/api/bookings/[id]/cancel`                   | customer or provider `{ reason }`                                                                                                                                                                                                                    |
| POST   | `/api/bookings/[id]/start`                    | provider                                                                                                                                                                                                                                             |
| POST   | `/api/bookings/[id]/complete`                 | provider → COMPLETION_PENDING                                                                                                                                                                                                                        |
| POST   | `/api/bookings/[id]/confirm-completion`       | customer → COMPLETED                                                                                                                                                                                                                                 |
| POST   | `/api/bookings/[id]/dispute`                  | customer or provider `{ reason }` (also opens a complaint)                                                                                                                                                                                           |
| POST   | `/api/bookings/[id]/reschedule`               | `{ proposedSlot, reason }`                                                                                                                                                                                                                           |
| POST   | `/api/bookings/[id]/reschedule/[rid]/respond` | `{ accept: boolean }`                                                                                                                                                                                                                                |
| POST   | `/api/bookings/[id]/quotes`                   | provider `{ amount, notes }`                                                                                                                                                                                                                         |
| POST   | `/api/bookings/[id]/messages`                 | parties `{ body, kind }`                                                                                                                                                                                                                             |
| POST   | `/api/bookings/attachments`                   | multipart upload → `{ attachmentId }`                                                                                                                                                                                                                |

Every transition route calls `BookingService.transition(id, action, payload)`, which calls the `booking_transition` RPC. There is no generic "set status" endpoint.

### Provider

| Method    | Path                                                                             |
| --------- | -------------------------------------------------------------------------------- |
| GET/PATCH | `/api/providers/me`                                                              |
| GET/POST  | `/api/providers/verification` (current application; create a draft)              |
| PATCH     | `/api/providers/verification` (edit a draft)                                     |
| POST      | `/api/providers/verification/documents` (multipart)                              |
| DELETE    | `/api/providers/verification/documents/[id]` (draft only)                        |
| POST      | `/api/providers/verification/submit`                                             |
| POST      | `/api/providers/verification/respond` (for additional-information requests)      |
| GET/POST  | `/api/providers/services` · PATCH/DELETE `/api/providers/services/[id]`          |
| POST      | `/api/providers/media`                                                           |
| GET/PUT   | `/api/providers/availability` · POST/DELETE `/api/providers/unavailable-periods` |

### Reviews, complaints, notifications, files

| Method    | Path                                                                                  |
| --------- | ------------------------------------------------------------------------------------- |
| POST      | `/api/reviews` `{ bookingId, rating, body }`                                          |
| POST      | `/api/reviews/[id]/report`                                                            |
| POST      | `/api/reviews/[id]/reply` (provider, once)                                            |
| POST/GET  | `/api/complaints` · GET `/api/complaints/[id]` · POST `/api/complaints/[id]/messages` |
| GET       | `/api/notifications?cursor=` · POST `/api/notifications/read` `{ ids                  | all }` |
| GET       | `/api/files/[id]` → authorisation check, audit entry, 302 to a signed URL (TTL 60 s)  |
| GET/PATCH | `/api/me` (profile) · POST `/api/me/deletion-request`                                 |

## 5. Admin endpoints (`/api/admin/*`)

Every handler starts with `await requireStaff({ permission, aal: 'aal2' })`. Non-staff get **404**. Staff lacking the permission get **403**.

| Method   | Path                                                                                                    | Permission                              |
| -------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| GET      | `/api/admin/dashboard`                                                                                  | dashboard.read                          |
| GET      | `/api/admin/customers` · `/[id]`                                                                        | customers.read                          |
| POST     | `/api/admin/customers/[id]/suspend` · `/reactivate` `{ reason }`                                        | customers.manage                        |
| POST     | `/api/admin/notes` `{ targetType, targetId, body }`                                                     | (module).manage                         |
| GET      | `/api/admin/providers` · `/[id]`                                                                        | providers.read                          |
| POST     | `/api/admin/providers/[id]/suspend` · `/reactivate`                                                     | providers.manage                        |
| GET      | `/api/admin/verifications` · `/[id]`                                                                    | verification.review                     |
| POST     | `/api/admin/verifications/[id]/start-review`                                                            | verification.review                     |
| POST     | `/api/admin/verifications/[id]/approve` `{ reason, credentials: [{type, result, label?, notes}] }`      | verification.review                     |
| POST     | `/api/admin/verifications/[id]/reject` `{ reason }`                                                     | verification.review                     |
| POST     | `/api/admin/verifications/[id]/request-information` `{ message }`                                       | verification.review                     |
| GET      | `/api/admin/verifications/[id]/documents/[docId]` → signed URL plus audit                               | verification.review                     |
| CRUD     | `/api/admin/categories` (+ `/reorder`)                                                                  | categories.manage                       |
| GET/POST | `/api/admin/services` (+ `/[id]/moderate`)                                                              | services.manage                         |
| GET      | `/api/admin/bookings` · `/[id]`                                                                         | bookings.read                           |
| POST     | `/api/admin/bookings/[id]/intervene` `{ action, reason }` (dispute resolution, D-3 completion fallback) | bookings.manage                         |
| GET      | `/api/admin/reviews` · POST `/[id]/moderate` `{ status, reason }`                                       | reviews.manage                          |
| GET      | `/api/admin/complaints` · POST `/[id]/assign`, `/priority`, `/status`, `/messages`                      | complaints.manage                       |
| CRUD     | `/api/admin/locations`                                                                                  | locations.manage                        |
| GET/POST | `/api/admin/payments` (manual records) · `/refunds`                                                     | payments.read / payments.manage         |
| CRUD     | `/api/admin/promotions`                                                                                 | promotions.manage                       |
| GET/POST | `/api/admin/announcements`                                                                              | notifications.manage                    |
| GET      | `/api/admin/reports/[report]?from=&to=&format=csv`                                                      | reports.read (+ reports.export for csv) |
| GET/POST | `/api/admin/staff` · `/invitations` · `/[id]/roles`                                                     | admins.manage                           |
| GET/PUT  | `/api/admin/roles/[role]/permissions`                                                                   | admins.manage (SUPER_ADMIN only)        |
| GET      | `/api/admin/audit-logs?actor=&action=&target=&from=&to=&cursor=`                                        | audit_logs.read                         |
| GET/PUT  | `/api/admin/settings`                                                                                   | settings.manage                         |

CSV export: streamed, formula-injection safe (cells starting with `= + - @` are prefixed with `'`), and the export itself is audited.

## 6. Internal endpoints

| Path                              | Auth                                                 |
| --------------------------------- | ---------------------------------------------------- |
| POST `/api/internal/outbox`       | `Authorization: Bearer ${CRON_SECRET}` (Vercel Cron) |
| POST `/api/internal/retention`    | same; daily document purge (D-7)                     |
| `/auth/callback`, `/auth/confirm` | Supabase PKCE / OTP token exchange                   |

## 7. Permission catalogue

```
dashboard.read
customers.read        customers.manage
providers.read        providers.manage
verification.review
categories.manage     services.manage      locations.manage
bookings.read         bookings.manage
reviews.manage        complaints.manage
payments.read         payments.manage
promotions.manage     notifications.manage
reports.read          reports.export
settings.manage       admins.manage        audit_logs.read
documents.view        (separate from verification.review so it can be restricted further)
```

Default mapping: **MODERATOR** gets dashboard.read, customers.read, providers.read, bookings.read, reviews.manage, complaints.manage, and services.manage. **ADMIN** gets everything except admins.manage and settings.manage. **SUPER_ADMIN** gets everything.

## 8. Phase 2 implementation notes

**Authentication** uses Server Actions (`src/features/auth/actions.ts`), not JSON endpoints:

| Action                                         | Notes                                                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `signInAction`                                 | Rate limited per IP and email. Gives the same error for an unknown email and a wrong password. Honours a validated `next` path. |
| `signUpCustomerAction`, `signUpProviderAction` | Rate limited per IP. Always redirect to `/verify-email`, so they don't reveal whether an account exists.                        |
| `requestPasswordResetAction`                   | Always returns success (no enumeration).                                                                                        |
| `updatePasswordAction`                         | Requires the recovery session. Signs out other sessions.                                                                        |
| `startTotpEnrolmentAction`, `verifyTotpAction` | Staff only. Verification is rate limited.                                                                                       |
| `signOutAction`                                |                                                                                                                                 |

**Route handlers added:**

| Method | Path                         | Notes                                                                                          |
| ------ | ---------------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/auth/callback`             | Exchanges `token_hash` or `code`, sets cookies, and returns a relative `303` to the right area |
| GET    | `/api/locations?districtId=` | Public reference data, cached (`s-maxage=3600`)                                                |

**RPCs available to signed-in users** (enforced in SQL; see `DATABASE_DESIGN.md §6`):
`my_roles`, `my_permissions`, `start_verification_application`,
`register_verification_document`, `remove_verification_document`,
`submit_verification_application`, `admin_start_verification_review`,
`admin_request_verification_information`, `admin_decide_verification`,
`record_document_access`, `admin_set_account_status`, `admin_set_role`,
`admin_update_setting`, `create_booking_request`, `booking_transition`,
`propose_booking_quote`, `respond_booking_quote`, `post_booking_message`.

The JSON endpoints in §3–§5 are built with their features (Phases 3–6) on top of these RPCs.

## 9. Phase 3 implementation notes

Public discovery is served by Server Components calling RPCs with the anonymous client. The same RPCs are callable over the REST API, and integration tests verify they expose no private fields:

| RPC                       | Parameters                                                                                                                                                                                                     | Notes                                                         |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `search_providers`        | `p_q, p_category_slug, p_location, p_province_id, p_district_id, p_local_level_id, p_verified_only, p_min_rating, p_min_price, p_max_price, p_min_experience, p_available_on, p_sort, p_limit (≤50), p_offset` | ACTIVE providers only; returns card fields plus `total_count` |
| `list_public_categories`  | none                                                                                                                                                                                                           | Active top-level categories with an accurate provider count   |
| `public_provider_reviews` | `p_provider_id, p_limit, p_offset`                                                                                                                                                                             | ACTIVE reviews; reviewer shown as first name plus initial     |
| `popular_locations`       | `p_limit`                                                                                                                                                                                                      | Districts by number of active providers                       |

Server actions added: `createBookingRequestAction` (customers only) and `submitContactAction` (rate limited per IP, honeypot; stored by `src/server/services/contact.ts` with the service role).
