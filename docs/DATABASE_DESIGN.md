# SewaConnect — Database Design

PostgreSQL 15+ on Supabase. All application tables live in `public` unless noted. Extensions: `pgcrypto`, `citext`, `btree_gist`, `pg_trgm`, `unaccent`, `pg_cron`, `pg_net`.

## 1. Conventions

- Primary keys: `uuid default gen_random_uuid()`. User-linked tables use `auth.users.id` as the PK or FK.
- `created_at timestamptz not null default now()`. `updated_at` is maintained by the shared trigger `set_updated_at()`.
- Enums are Postgres `enum` types for stable lifecycles (booking status, verification status). Admin-editable lists are lookup tables.
- Money: `numeric(12,2)` plus `currency char(3) default 'NPR'`. Never `float`.
- Soft delete (`deleted_at`) only where history depends on the row (categories, provider services, profiles). Everything else uses status columns.
- Append-only tables (history, audit, complaint activity) have a `BEFORE UPDATE OR DELETE` trigger that raises an exception. That applies to the service role too.
- Every FK has an index. Every RLS predicate column has an index.
- Naming: snake_case, plural tables, `<table>_<cols>_idx`, `<table>_<cols>_key`.

## 2. Enum types

```
app_role                : CUSTOMER | PROVIDER | MODERATOR | ADMIN | SUPER_ADMIN
account_status          : ACTIVE | SUSPENDED | PENDING_DELETION | DELETED
local_level_type        : METROPOLITAN | SUB_METROPOLITAN | MUNICIPALITY | RURAL_MUNICIPALITY
verification_status     : DRAFT | SUBMITTED | UNDER_REVIEW | ADDITIONAL_INFORMATION_REQUIRED | APPROVED | REJECTED | EXPIRED
credential_type         : IDENTITY | QUALIFICATION | ADDRESS | REFERENCE | OTHER
credential_review_result: PENDING | ACCEPTED | REJECTED | NOT_APPLICABLE
provider_status         : ONBOARDING | PENDING_VERIFICATION | ACTIVE | SUSPENDED | DEACTIVATED
pricing_type            : FIXED | STARTING_FROM | HOURLY | REQUIRES_INSPECTION | CUSTOM_QUOTE
moderation_status       : ACTIVE | FLAGGED | HIDDEN | REMOVED
booking_status          : PENDING | ACCEPTED | RESCHEDULE_REQUESTED | IN_PROGRESS | COMPLETION_PENDING | COMPLETED | REJECTED | CANCELLED | DISPUTED
booking_actor           : CUSTOMER | PROVIDER | ADMIN | SYSTEM
complaint_status        : OPEN | UNDER_REVIEW | WAITING_FOR_RESPONSE | RESOLVED | CLOSED
complaint_priority      : LOW | MEDIUM | HIGH | URGENT
payment_status          : PENDING | SUCCESS | FAILED | REFUNDED | PARTIALLY_REFUNDED
notification_channel    : IN_APP | EMAIL | SMS
outbox_status           : PENDING | PROCESSING | SENT | FAILED | DEAD
```

## 3. Entity–relationship diagram

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : "1:1"
  PROFILES ||--o{ USER_ROLES : has
  USER_ROLES }o--|| ADMIN_ROLE_PERMISSIONS : "role grants"
  ADMIN_ROLE_PERMISSIONS }o--|| ADMIN_PERMISSIONS : ""
  PROFILES ||--o| CUSTOMER_PROFILES : ""
  PROFILES ||--o| PROVIDER_PROFILES : ""
  CUSTOMER_PROFILES ||--o{ CUSTOMER_ADDRESSES : ""

  PROVINCES ||--o{ DISTRICTS : ""
  DISTRICTS ||--o{ LOCAL_LEVELS : ""
  LOCAL_LEVELS ||--o{ WARDS : ""
  LOCAL_LEVELS ||--o{ LOCATION_ALIASES : ""

  SERVICE_CATEGORIES ||--o{ SERVICE_CATEGORIES : "parent/sub"
  PROVIDER_PROFILES ||--o{ PROVIDER_SERVICES : offers
  SERVICE_CATEGORIES ||--o{ PROVIDER_SERVICES : classifies
  PROVIDER_SERVICES ||--o{ SERVICE_MEDIA : portfolio
  PROVIDER_PROFILES ||--o{ PROVIDER_SERVICE_AREAS : covers
  LOCAL_LEVELS ||--o{ PROVIDER_SERVICE_AREAS : ""
  PROVIDER_PROFILES ||--o{ PROVIDER_EXPERIENCE : ""
  PROVIDER_PROFILES ||--o{ PROVIDER_CREDENTIALS : "public badges"

  PROVIDER_PROFILES ||--o{ VERIFICATION_APPLICATIONS : submits
  VERIFICATION_APPLICATIONS ||--o{ VERIFICATION_DOCUMENTS : contains
  VERIFICATION_APPLICATIONS ||--o{ VERIFICATION_CREDENTIAL_REVIEWS : "per credential"
  VERIFICATION_APPLICATIONS ||--o{ VERIFICATION_STATUS_HISTORY : ""

  PROVIDER_PROFILES ||--o{ PROVIDER_AVAILABILITY : weekly
  PROVIDER_PROFILES ||--o{ PROVIDER_UNAVAILABLE_PERIODS : leave

  CUSTOMER_PROFILES ||--o{ BOOKINGS : requests
  PROVIDER_PROFILES ||--o{ BOOKINGS : receives
  PROVIDER_SERVICES ||--o{ BOOKINGS : for
  LOCAL_LEVELS ||--o{ BOOKINGS : "at"
  BOOKINGS ||--o{ BOOKING_STATUS_HISTORY : ""
  BOOKINGS ||--o{ BOOKING_ATTACHMENTS : ""
  BOOKINGS ||--o{ BOOKING_QUOTES : ""
  BOOKINGS ||--o{ BOOKING_RESCHEDULE_REQUESTS : ""
  BOOKINGS ||--o{ BOOKING_MESSAGES : ""
  BOOKINGS ||--o| REVIEWS : "max one"
  REVIEWS ||--o{ REVIEW_REPORTS : ""
  REVIEWS ||--o{ REVIEW_MODERATION_HISTORY : ""

  PROFILES ||--o{ COMPLAINTS : reports
  BOOKINGS ||--o{ COMPLAINTS : "optional"
  COMPLAINTS ||--o{ COMPLAINT_MESSAGES : ""
  COMPLAINTS ||--o{ COMPLAINT_ATTACHMENTS : ""
  COMPLAINTS ||--o{ COMPLAINT_HISTORY : ""

  PROFILES ||--o{ NOTIFICATIONS : receives
  PROFILES ||--o{ NOTIFICATION_PREFERENCES : ""
  NOTIFICATION_OUTBOX }o--|| PROFILES : "to"

  BOOKINGS ||--o{ PAYMENTS : ""
  PAYMENTS ||--o{ REFUNDS : ""
  PROVIDER_PROFILES ||--o{ PROVIDER_SUBSCRIPTIONS : ""
  BOOKINGS ||--o{ COMMISSION_RECORDS : ""

  PROFILES ||--o{ ADMIN_AUDIT_LOGS : "actor"
  PROFILES ||--o{ ADMIN_NOTES : "author"
  PROVIDER_PROFILES ||--o{ PROMOTIONAL_CAMPAIGNS : "featured"
```

## 4. Tables

Below, PK is the primary key, FK a foreign key, UQ a unique constraint, CK a check constraint, IX an index, and † marks an append-only table.

### 4.1 Identity and access

**profiles**: one row per auth user, created by a trigger on `auth.users` insert.
`id` PK, FK `auth.users` · `full_name text` · `display_name text` · `email citext` (mirrored from auth, read-only to the user) · `phone text` (CK E.164 `^\+977\d{9,10}$`) · `avatar_path text` · `status account_status default ACTIVE` · `status_reason text` · `preferred_locale text default 'en'` · `local_level_id` FK · `terms_version text`, `terms_accepted_at` · `last_seen_at` · `deletion_requested_at` · timestamps.
Users may update only `full_name, display_name, phone, avatar_path, local_level_id, preferred_locale`. A column-level `GRANT UPDATE (…)` plus a trigger guard enforce this.

**user_roles**: `user_id` FK · `role app_role` · `granted_by` FK nullable · `granted_at` · UQ(user_id, role). There are **no** insert, update, or delete policies for `authenticated`. Rows are created by the signup trigger (CUSTOMER or PROVIDER only, derived from a whitelisted signup intent) and the `admin_set_role()` RPC.

**role_change_history** †: `user_id, role, action (GRANT|REVOKE), actor_id, reason, request_id, created_at`.

**admin_permissions**: `key text` PK (for example `verification.review`) · `description`.
**admin_role_permissions**: `role app_role` · `permission_key` FK · UQ(role, permission_key). `SUPER_ADMIN` implicitly has every permission.

**staff_invitations**: `email citext`, `role`, `invited_by`, `token_hash` (SHA-256; the raw token appears only in the email), `expires_at`, `accepted_at`, `revoked_at`.

**businesses** _(reserved, not built in the pilot)_.

### 4.2 Locations

**provinces**: `id smallint` PK (1–7) · `name_en`, `name_ne` · `slug` UQ.
**districts**: `id smallint` PK · `province_id` FK · `name_en`, `name_ne` · `slug` UQ. 77 rows.
**local_levels**: `id int` PK · `district_id` FK · `type local_level_type` · `name_en`, `name_ne` · `slug` UQ(district_id, slug) · `ward_count smallint` · `is_active`.
**wards**: `id` PK · `local_level_id` FK · `number smallint` · UQ(local_level_id, number). Generated from `ward_count`.
**location_aliases**: `local_level_id` FK · `alias text` (for example "KTM", "काठमाडौं") · IX trigram.

No coordinates are stored for providers. Optional `centroid point` on `local_levels` is for a later maps phase, sourced from open data only.

### 4.3 Catalogue

**service_categories**: `id` · `parent_id` FK self (subcategories) · `slug` UQ · `name_en`, `name_ne` · `description` · `icon` (Lucide name) · `image_path` · `sort_order int` · `is_active bool` · `deleted_at`. CK no self-parent. IX(is_active, sort_order).

**provider_services**: `id` · `provider_id` FK · `category_id` FK · `title` · `description` · `pricing_type` · `price_amount numeric(12,2)` · `price_unit text` (for example "per hour") · `currency` · `is_active` · `moderation_status default ACTIVE` · `moderation_reason` · `deleted_at`.
CK: `pricing_type in (FIXED, STARTING_FROM, HOURLY) ⇒ price_amount > 0`; `pricing_type in (REQUIRES_INSPECTION, CUSTOM_QUOTE) ⇒ price_amount is null`.
IX(category_id, is_active), IX(provider_id).

**service_media**: `id` · `provider_id` FK · `provider_service_id` FK nullable · `storage_path` · `caption` · `moderation_status` · `sort_order`.

**provider_service_areas**: `provider_id` FK · `local_level_id` FK · UQ(provider_id, local_level_id). District-wide coverage is expanded to rows by the RPC. IX(local_level_id).

### 4.4 Provider

**provider_profiles**: `id` PK = FK `profiles.id` · `slug citext` UQ · `public_name` · `headline` · `bio` · `years_experience smallint` CK 0–60 · `languages text[]` · `primary_category_id` FK · `base_local_level_id` FK · `status provider_status default ONBOARDING` · `onboarding_step smallint` · `contact_preferences jsonb` (Zod-validated shape) · `is_featured bool` (set by promotions only) · `rating_avg numeric(3,2)`, `rating_count int` (trigger-maintained) · `approved_at` · `search_tsv tsvector` (generated) · timestamps.
IX GIN(search_tsv), IX trigram(public_name), IX(status), IX(rating_avg desc, rating_count desc).
The slug is generated from `public_name` plus a short suffix, and checked against a reserved-word list.

**provider_experience**: `provider_id`, `title`, `organisation`, `start_year`, `end_year`, `description`.

**provider_credentials** (the **public** projection of verified claims): `provider_id` · `credential_type` · `label` (for example "Identity document reviewed", "Certificate reviewed: CTEVT Electrician Level 1") · `verified_at` · `verification_application_id` FK · `expires_at` · `revoked_at`. Rows are written **only** by the `admin_decide_verification` RPC. This table is what the public badge reads. Documents are never exposed.

**verification_applications**: `id` · `provider_id` FK · `status verification_status` · `submitted_at` · `decided_at` · `decided_by` · `decision_reason` · `info_request_message` · `provider_response` · `id_document_type text` · `id_number_last4 char(4)` · `address_local_level_id`, `address_ward smallint`, `address_tole text` · `expires_at` · `version int`.
UQ partial: at most **one** non-terminal application per provider (`where status in (DRAFT, SUBMITTED, UNDER_REVIEW, ADDITIONAL_INFORMATION_REQUIRED)`).

**verification_documents**: `id` · `application_id` FK · `provider_id` FK (denormalised for the RLS and storage path check, kept consistent by a CK trigger) · `credential_type` · `storage_path` (bucket `verification-documents`) · `mime_type` · `size_bytes` · `sha256` · `original_filename` (sanitised) · `uploaded_at` · `purged_at` (retention).

**verification_credential_reviews**: `application_id` · `credential_type` · `document_id` nullable · `result credential_review_result` · `notes` (internal) · `reviewed_by` · `reviewed_at`. Lets admins review the identity document, certificate, address, and references separately.

**verification_status_history** †: `application_id, provider_id, previous_status, new_status, actor_id, reason, request_id, created_at`. This is exactly the record required by master prompt §10.5.

**provider_availability**: `provider_id` · `day_of_week smallint` (0 = Sunday, CK 0–6) · `start_time time` · `end_time time` · `slot_minutes smallint` · CK start < end. Several rows per day model breaks (for example 09:00–13:00 and 14:00–18:00).

**provider_unavailable_periods**: `provider_id` · `period tstzrange` · `reason_type (HOLIDAY|LEAVE|OTHER)` · `note`. GiST IX(provider_id, period).

### 4.5 Customer

**customer_profiles**: `id` PK = FK `profiles.id` · `default_address_id`.
**customer_addresses**: `customer_id` · `label` · `local_level_id` FK · `ward smallint` · `tole_street text` · `landmark text` · `is_default`.

### 4.6 Booking

**bookings**

| column                                                                         | notes                                                                                      |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `id uuid`                                                                      | PK                                                                                         |
| `reference text` UQ                                                            | `SC-YYMMDD-XXXXX` (5 Crockford base32 chars, retried on collision)                         |
| `customer_id` FK, `provider_id` FK, `provider_service_id` FK, `category_id` FK |                                                                                            |
| `status booking_status`                                                        | changed **only** by `booking_transition()`                                                 |
| `description`, `problem_details`, `special_instructions`                       | length CKs                                                                                 |
| `local_level_id` FK, `ward`, `address_line`, `landmark`                        | snapshot at request time                                                                   |
| `contact_phone`                                                                | revealed to the provider only after ACCEPTED (enforced in the `booking_for_provider` view) |
| `requested_slot tstzrange`                                                     | CK `lower(requested_slot) > created_at` (no past slots) and duration ≤ 12 h                |
| `timezone text default 'Asia/Kathmandu'`                                       |                                                                                            |
| `estimated_quote_id`, `agreed_quote_id` FK `booking_quotes`                    |                                                                                            |
| `cancellation_reason`, `cancelled_by booking_actor`, `rejection_reason`        |                                                                                            |
| `completed_at`, `completion_confirmed_by`                                      |                                                                                            |
| `version int`                                                                  | optimistic concurrency for UI                                                              |

Indexes: (customer_id, created_at desc), (provider_id, status, lower(requested_slot)), (status, created_at), reference.

**Double-booking guard** (see §5):

```sql
alter table bookings add constraint bookings_no_overlap
  exclude using gist (provider_id with =, requested_slot with &&)
  where (status in ('ACCEPTED','RESCHEDULE_REQUESTED','IN_PROGRESS'));
```

**booking_status_history** †: `booking_id, from_status, to_status, actor_id, actor_type, reason, metadata jsonb, request_id, created_at`.
**booking_transitions** (reference data): `from_status, to_status, actor_type`. Seeded by migration and read by the RPC.
**booking_attachments**: `booking_id, uploaded_by, storage_path, mime_type, size_bytes`.
**booking_quotes**: `booking_id, provider_id, amount, currency, notes, status (PROPOSED|ACCEPTED|SUPERSEDED|DECLINED), created_at`. Never updated except status, which is tracked in history.
**booking_reschedule_requests**: `booking_id, proposed_by, proposed_slot tstzrange, reason, status (PENDING|ACCEPTED|DECLINED|WITHDRAWN), responded_at`.
**booking_messages**: `booking_id, sender_id, body, kind (MESSAGE|CLARIFICATION_REQUEST|SYSTEM)`. This holds the "communication history".

### 4.7 Reviews and disputes

**reviews**: `id` · `booking_id` FK **UQ** · `provider_id` · `customer_id` · `rating smallint` CK 1–5 · `body text` CK length 10–2000 · `moderation_status` · `provider_reply text` · `created_at`. In the pilot, customers can't edit a review after submitting it, which keeps the history simple. **Nobody can change `rating`** after insert: a trigger rejects updates to `rating`, `booking_id`, and `customer_id`. Moderation changes only `moderation_status`, which is recorded in history.
Insert is allowed only through `create_review()`, which checks `booking.status = COMPLETED` and `customer_id = auth.uid()`.

**review_media**: optional photos (`public-media` after moderation).
**review_reports**: `review_id, reporter_id, reason_code, details, status (OPEN|ACTIONED|DISMISSED)` · UQ(review_id, reporter_id).
**review_moderation_history** †: `review_id, previous_status, new_status, actor_id, reason, request_id, created_at`.

**complaints**: `id` · `reference` (`CMP-…`) · `reporter_id` · `against_user_id` nullable · `booking_id` nullable · `category (SERVICE_QUALITY|NO_SHOW|SAFETY|PAYMENT|HARASSMENT|FRAUD|OTHER)` · `description` · `priority` · `status` · `assigned_to` FK nullable · `resolution_notes` · `resolved_at` · timestamps.
**complaint_messages**: `complaint_id, sender_id, body, visibility (PARTIES|INTERNAL)`. Internal notes are never readable by the parties (RLS).
**complaint_attachments**: private bucket.
**complaint_history** †: every status, priority, and assignment change.

### 4.8 Communication

**notifications**: `id, user_id, type text, title, body, link_path, data jsonb, read_at, created_at`. IX(user_id, read_at, created_at desc).
**notification_preferences**: `user_id, type, channel, enabled` · UQ(user_id, type, channel).
**notification_outbox**: `id, user_id, channel, template, payload jsonb, status outbox_status, attempts, next_attempt_at, last_error, sent_at, provider_message_id, dedupe_key UQ`.
**announcements**: `id, title, body, audience (ALL|CUSTOMERS|PROVIDERS), starts_at, ends_at, created_by, published_at`.
**contact_messages**: public contact form. `name, email, subject, body, status, ip_hash` (salted hash, not the raw IP).

### 4.9 Finance (records only in the pilot)

**payments**: `id, booking_id, payer_id, amount, currency, method (CASH|ESEWA|KHALTI|FONEPAY|BANK|OTHER), status payment_status, gateway text, gateway_reference text, gateway_verified_at, recorded_by, source (GATEWAY|MANUAL), notes, created_at`. CK `status = SUCCESS and source = GATEWAY ⇒ gateway_verified_at is not null`. No credentials stored.
**payment_status_history** †.
**refunds**: `payment_id, amount, reason, status, gateway_reference, recorded_by`. CK the sum of refunds ≤ payment amount (enforced in the RPC with a row lock).
**provider_subscriptions**, **commission_records**: schema only, behind the feature flag `platform_settings.features.subscriptions`/`commissions` (off).

### 4.10 Administration

**admin_audit_logs** †: `id bigint identity, actor_id, actor_role, action text (e.g. 'verification.approve'), target_type, target_id, metadata jsonb (sanitised: no tokens, documents, or passwords), request_id, ip_hash, user_agent, created_at`. IX(created_at desc), (actor_id), (target_type, target_id), (action). Partitioned by month once it exceeds about 5M rows.
**admin_notes**: `target_type (CUSTOMER|PROVIDER|BOOKING), target_id, author_id, body, created_at`. Notes are append-only, so corrections are new notes.
**platform_settings**: `key text PK, value jsonb, updated_by, updated_at`. Each key has a Zod schema in code and a CK on known keys. Every change is audited with the previous and new values.
**legal_documents**: `kind (TERMS|PRIVACY|PROVIDER_GUIDELINES|CUSTOMER_GUIDELINES), version, body_md, published_at, published_by`.
**promotional_campaigns**: `id, name, kind (FEATURED_PROVIDER|BANNER), provider_id nullable, title, body, image_path, link_path, starts_at, ends_at, is_active, created_by`. CK ends_at > starts_at.

## 5. Concurrency and integrity

| Concern                                            | Mechanism                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two providers or customers accepting the same slot | The `bookings_no_overlap` exclusion constraint. `booking_transition('ACCEPT')` first takes `SELECT … FROM provider_profiles WHERE id = $1 FOR UPDATE` (serialises accepts per provider), re-checks weekly availability and unavailable periods, then updates. A constraint violation (`23P01`) is mapped to `SLOT_CONFLICT`. |
| Duplicate review                                   | `reviews.booking_id` UNIQUE                                                                                                                                                                                                                                                                                                  |
| Duplicate verification application                 | Partial unique index on open applications                                                                                                                                                                                                                                                                                    |
| Lost update on a booking edit                      | `version` column check in the RPC                                                                                                                                                                                                                                                                                            |
| Over-refund                                        | Row lock on payment plus a sum check                                                                                                                                                                                                                                                                                         |
| History tampering                                  | Append-only triggers on the † tables, with `REVOKE UPDATE, DELETE` from all roles                                                                                                                                                                                                                                            |
| Rating aggregates                                  | Trigger on `reviews` insert or moderation change recomputes `provider_profiles.rating_avg/count`, counting only `ACTIVE` reviews                                                                                                                                                                                             |

## 6. Key RPCs (all `SECURITY DEFINER`, `set search_path = ''`, `p_request_id text` parameter)

| Function                                                                                              | Caller                                  | Does                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `has_role(role)`, `has_permission(key)`, `is_staff()`, `is_active_user()`                             | RLS and RPCs                            | Helpers (STABLE)                                                                                                                                                                    |
| `create_booking_request(...)`                                                                         | customer                                | Checks provider ACTIVE and approved, service active, area coverage, future slot within availability, and no unavailable period. Inserts booking and history, notifies both parties. |
| `booking_transition(booking_id, action, payload jsonb)`                                               | customer, provider, staff               | Single entry point for every status change. Checks the actor against `booking_transitions`, ownership, and required reasons; writes history, outbox, and audit (if staff).          |
| `propose_quote`, `respond_reschedule`, `post_booking_message`                                         | parties                                 | Sub-workflows                                                                                                                                                                       |
| `submit_verification(application_id)`                                                                 | provider                                | Checks completeness (ID document, photo, address) → SUBMITTED; sets provider status to PENDING_VERIFICATION                                                                         |
| `admin_start_review`, `admin_decide_verification(app_id, decision, reason, credential_results jsonb)` | `verification.review`                   | Status change, credential reviews, `provider_credentials` writes, provider status, history, audit, notification                                                                     |
| `create_review`, `moderate_review`, `report_review`                                                   |                                         |                                                                                                                                                                                     |
| `create_complaint`, `complaint_update(...)`                                                           |                                         |                                                                                                                                                                                     |
| `admin_set_account_status(user_id, status, reason)`                                                   | `customers.manage` / `providers.manage` | Plus server-side global sign-out                                                                                                                                                    |
| `admin_set_role(user_id, role, grant bool, reason)`                                                   | `admins.manage` (SUPER_ADMIN)           | Can't modify own roles; can't remove the last SUPER_ADMIN                                                                                                                           |
| `admin_update_setting(key, value, reason)`                                                            | `settings.manage`                       |                                                                                                                                                                                     |
| `record_document_access(document_id)`                                                                 | server, after authorisation             | Audit row                                                                                                                                                                           |
| `claim_outbox_batch(n)`                                                                               | service role only                       | `FOR UPDATE SKIP LOCKED`                                                                                                                                                            |

`EXECUTE` is revoked from `public` and `anon` on every RPC and granted explicitly to `authenticated` (or `service_role`) per function.

## 7. Row-level security summary

Deny by default (RLS enabled, no policy means no access). The table shows key policies; "staff(p)" means `has_permission(p)`.

| Table                                           | SELECT                                                                                                    | INSERT / UPDATE / DELETE                                                              |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| profiles                                        | self; staff(customers.read/providers.read)                                                                | update self (whitelisted columns); no insert or delete                                |
| user_roles                                      | self; staff(admins.manage)                                                                                | none (RPC only)                                                                       |
| provinces/districts/local_levels/wards/aliases  | everyone                                                                                                  | staff(settings.manage) or locations via RPC                                           |
| service_categories                              | everyone where active; staff all                                                                          | staff(categories.manage)                                                              |
| provider_profiles                               | public: through `public_provider_profiles` view (ACTIVE only, safe columns); self; staff                  | update self (safe columns; identity fields trigger re-review); status via RPC only    |
| provider_services, service_areas, service_media | public via view when provider ACTIVE and service active and not hidden; owner; staff                      | owner (not moderation columns); staff(services.manage)                                |
| provider_credentials                            | public via view; owner; staff                                                                             | none (RPC only)                                                                       |
| verification_*                                  | owner; staff(verification.review)                                                                         | owner insert or update while DRAFT or ADDITIONAL_INFORMATION_REQUIRED; status via RPC |
| bookings                                        | customer own; provider own (`booking_for_provider` view hides phone until accepted); staff(bookings.read) | none direct; RPC only                                                                 |
| booking_* children                              | parties of the booking; staff                                                                             | via RPC                                                                               |
| reviews                                         | public where ACTIVE (via view, no customer surname beyond initial); parties; staff(reviews.manage)        | RPC only                                                                              |
| complaints                                      | reporter, the party complained against (limited view), assignee; staff(complaints.manage)                 | RPC only                                                                              |
| complaint_messages                              | parties where visibility = PARTIES; staff all                                                             | RPC only                                                                              |
| notifications                                   | self                                                                                                      | update self (`read_at` only)                                                          |
| notification_outbox                             | none (service role)                                                                                       | none                                                                                  |
| payments/refunds                                | payer and provider of the booking; staff(payments.read)                                                   | RPC with staff(payments.manage)                                                       |
| admin_audit_logs                                | staff(audit_logs.read)                                                                                    | none (RPC and trigger only)                                                           |
| platform_settings                               | public subset via `public_settings` view; staff(settings.manage)                                          | RPC only                                                                              |

### Storage policies

- `verification-documents`: **no** `select` policy for anyone except the owner reading their own drafts (`(storage.foldername(name))[1] = auth.uid()::text`). Staff access only through server-issued signed URLs. Insert by owner into their own folder while the application is editable.
- `booking-attachments`, `complaint-attachments`: no direct select. Server-issued signed URLs after a party or staff check.
- `public-media`: public read; writes only through the server pipeline (service role).

## 8. Seed data (`supabase/seed.sql`, development only)

- 7 provinces and 77 districts (complete). A representative set of about 40 local levels across all provinces, every type present. The full set of 753 comes as a separate **data migration** from a verified source (see R2).
- 12 categories from the brief.
- About 15 demo providers named `Demo Provider – <Trade>` with `is_demo = true` on profiles, services, sample bookings, and reviews. No testimonials.
- **No staff accounts.** The first SUPER_ADMIN is created by `pnpm bootstrap:super-admin --email …`, a one-time script. It requires `SUPABASE_SERVICE_ROLE_KEY`, refuses to run if any SUPER_ADMIN exists, and sends an invite link (no password set by the script).
- The production migration pipeline never runs `seed.sql`. A CI check fails if any `is_demo = true` row exists in production (health check).

## 9. Migrations

- `supabase/migrations/<timestamp>_<name>.sql`, created with `supabase migration new`. They're forward-only. Rollback is a new migration.
- Order: extensions → enums → identity → locations → catalogue → provider → verification → customer → booking → reviews → complaints → notifications → finance → admin → views → functions → RLS → storage → cron.
- Type generation: `supabase gen types typescript --local > src/types/database.types.ts`. CI checks for drift.
- pgTAP tests in `supabase/tests/` cover every RLS policy and RPC transition.

## 10. Phase 2 implementation notes (as built)

The schema lives in `supabase/migrations/` (12 files, applied in order) and is
covered by 102 pgTAP tests in `supabase/tests/`. Differences from the plan above:

| Area                    | As built                                                                                                                                                                                                                                | Why                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Booking contact details | `address_line`, `landmark` and `contact_phone` moved from `bookings` to **`booking_private_details`**. RLS reveals them to the provider only once the booking is ACCEPTED or later.                                                     | Column-level grants can't depend on row state. A separate table makes "hidden until accepted" enforceable in the database. |
| Reschedule exits        | `DECLINE_RESCHEDULE` returns the booking to `ACCEPTED` on the original slot. Either party may `CANCEL` from `RESCHEDULE_REQUESTED`.                                                                                                     | Declining a new time shouldn't silently cancel a confirmed job.                                                            |
| Staff permissions       | `has_permission()` also requires an **AAL2 (MFA) session** (`auth.jwt() ->> 'aal'`).                                                                                                                                                    | Enforces decision D-2 in the database, not only in the UI.                                                                 |
| Provider profile        | Added `business_name`, `photo_path`, `accepting_bookings`, `onboarding_step`. `contact_preferences` holds preferences only (no contact data).                                                                                           | Needed by registration and onboarding. Keeps the table publicly readable for ACTIVE providers.                             |
| Public reads            | Public data is served by RLS on the base tables (ACTIVE providers, active services, ACTIVE reviews, unrevoked credentials). There are no security-definer views.                                                                        | Passes the Supabase linter. Sensitive data lives in separate tables.                                                       |
| Storage paths           | Check constraints tie `avatar_path`, `photo_path` and `service_media.storage_path` to the owner's folder. The trigger `verification_documents_check_owner` enforces `{provider}/{application}/…`.                                       | A user can't point their profile at someone else's file.                                                                   |
| Signup trigger          | Accepts `local_level_id`, `primary_category_slug` and `years_experience` from metadata only if they reference active rows. Roles other than CUSTOMER/PROVIDER are ignored.                                                              | Prevents role escalation through user-controlled metadata (S6).                                                            |
| Privileges              | `auto_expose_new_tables` is off. The last migration revokes everything from `anon`/`authenticated` and grants back table-, column- and function-level privileges explicitly. Internal helpers live in the non-exposed `private` schema. | Deny-by-default (ADR 002).                                                                                                 |
| Local levels            | Production migrations contain 7 provinces, 77 districts and the 12 initial categories. The ~40 sample local levels are in the **development seed only**.                                                                                | The full set of 753 must come from a verified source (risk R2).                                                            |

Tests: `pnpm db:test` (pgTAP), `pnpm test:integration` (Auth API, REST leakage,
concurrency, TS/DB parity), `pnpm db:lint` (Supabase advisor, zero findings).

## 11. Phase 4 additions (migration `…001400_provider_self_service.sql`)

- Bucket `incoming` (private, 10 MB, images and PDF, no client policies): the quarantine for direct uploads.
- `set_provider_service_areas(int[])`: atomic replacement, 1–60 active local levels.
- `set_provider_availability(jsonb)`: atomic replacement, at most 42 windows. Overlaps raise `SC:OVERLAPPING_HOURS`; invalid input raises `SC:VALIDATION_ERROR`.
- `my_bookings_overlapping(start, end)`: security invoker. Returns the caller's committed bookings that overlap a proposed leave period.
- Trigger `profiles_provider_name_rereview`: re-verification on a legal-name change (see ARCHITECTURE §18).
