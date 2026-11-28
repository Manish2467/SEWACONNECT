-- =============================================================================
-- Administration (audit, notes, settings, legal, promotions) and notifications.
-- =============================================================================

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id),
  actor_roles public.app_role[] not null default '{}',
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_type text not null check (char_length(target_type) <= 40),
  target_id text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  request_id text check (char_length(request_id) <= 100),
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_at_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_actor_idx on public.admin_audit_logs (actor_id, created_at desc);
create index admin_audit_logs_target_idx on public.admin_audit_logs (target_type, target_id);
create index admin_audit_logs_action_idx on public.admin_audit_logs (action, created_at desc);
create trigger admin_audit_logs_append_only before update or delete on public.admin_audit_logs
  for each row execute function private.prevent_mutation();

-- Strips keys that must never be written to logs (docs/SECURITY.md §3.9).
create function private.sanitize_metadata(p jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (select jsonb_object_agg(k, v) from jsonb_each(coalesce(p, '{}'::jsonb)) as e(k, v)
     where lower(k) not in ('password', 'token', 'access_token', 'refresh_token', 'authorization',
                            'cookie', 'secret', 'storage_path', 'id_number', 'document')),
    '{}'::jsonb);
$$;

create function private.audit(
  p_action text,
  p_target_type text,
  p_target_id text,
  p_metadata jsonb default '{}'::jsonb,
  p_request_id text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_logs (actor_id, actor_roles, action, target_type, target_id, metadata, request_id)
  values (
    auth.uid(),
    coalesce((select array_agg(ur.role order by ur.role) from public.user_roles ur where ur.user_id = auth.uid()), '{}'),
    p_action, p_target_type, p_target_id, private.sanitize_metadata(p_metadata), left(p_request_id, 100)
  );
end;
$$;

create table public.admin_notes (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('CUSTOMER', 'PROVIDER', 'BOOKING', 'COMPLAINT')),
  target_id uuid not null,
  author_id uuid not null references public.profiles (id),
  body text not null check (char_length(btrim(body)) between 2 and 4000),
  created_at timestamptz not null default now()
);
create index admin_notes_target_idx on public.admin_notes (target_type, target_id, created_at desc);
create trigger admin_notes_append_only before update or delete on public.admin_notes
  for each row execute function private.prevent_mutation();

create table public.platform_settings (
  key text primary key check (key in (
    'platform', 'contact', 'booking_rules', 'verification_rules', 'review_rules', 'notifications', 'legal_versions'
  )),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  is_public boolean not null default false,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (key, value, is_public) values
  ('platform', '{"name": "SewaConnect", "default_locale": "en", "currency": "NPR", "timezone": "Asia/Kathmandu", "service_available": true}', true),
  ('contact', '{"support_email": null, "support_phone": null}', true),
  ('booking_rules', '{"min_lead_minutes": 60, "max_advance_days": 90, "max_open_requests_per_customer": 5, "max_slot_hours": 12, "completion_reminder_days": 7, "completion_admin_fallback_days": 14}', false),
  ('verification_rules', '{"required_credentials": ["IDENTITY"], "document_retention_days_after_decision": 90, "draft_retention_days": 180}', false),
  ('review_rules', '{"min_body_length": 10, "max_body_length": 2000}', true),
  ('notifications', '{"email_enabled": true}', false),
  ('legal_versions', '{"terms": null, "privacy": null}', true);

create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('TERMS', 'PRIVACY', 'PROVIDER_GUIDELINES', 'CUSTOMER_GUIDELINES')),
  version text not null check (char_length(version) between 1 and 20),
  body_md text not null,
  published_at timestamptz,
  published_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (kind, version)
);

create table public.promotional_campaigns (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  kind text not null check (kind in ('FEATURED_PROVIDER', 'BANNER')),
  provider_id uuid references public.provider_profiles (id),
  title text check (char_length(title) <= 120),
  body text check (char_length(body) <= 500),
  image_path text check (char_length(image_path) <= 300),
  link_path text check (link_path ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (kind <> 'FEATURED_PROVIDER' or provider_id is not null)
);
create index promotional_campaigns_active_idx on public.promotional_campaigns (is_active, starts_at, ends_at);
create trigger promotional_campaigns_set_updated_at before update on public.promotional_campaigns
  for each row execute function private.set_updated_at();

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  email extensions.citext not null check (char_length(email) <= 254),
  subject text not null check (char_length(btrim(subject)) between 2 and 160),
  body text not null check (char_length(btrim(body)) between 10 and 4000),
  status text not null default 'NEW' check (status in ('NEW', 'IN_PROGRESS', 'CLOSED')),
  ip_hash text check (char_length(ip_hash) = 64),
  created_at timestamptz not null default now()
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);

-- ---------------------------------------------------------------------------
-- Notifications (in-app + outbox for email/SMS; ADR 005)
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type ~ '^[a-z_]+\.[a-z_]+$'),
  title text not null check (char_length(title) <= 160),
  body text check (char_length(body) <= 1000),
  link_path text check (link_path ~ '^/[A-Za-z0-9/_?=&.-]*$'),
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications (user_id, created_at desc) where read_at is null;
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type ~ '^[a-z_]+\.[a-z_*]+$'),
  channel public.notification_channel not null,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, type, channel)
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel public.notification_channel not null check (channel <> 'IN_APP'),
  template text not null,
  payload jsonb not null default '{}'::jsonb,
  status public.outbox_status not null default 'PENDING',
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error text,
  sent_at timestamptz,
  provider_message_id text,
  dedupe_key text unique,
  created_at timestamptz not null default now()
);
create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at) where status in ('PENDING', 'FAILED');

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  body text not null check (char_length(btrim(body)) between 2 and 4000),
  audience text not null check (audience in ('ALL', 'CUSTOMERS', 'PROVIDERS')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid not null references public.profiles (id),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

/*
 * Writes an in-app notification and, unless the user opted out, an email outbox
 * row in the same transaction as the business change. Delivery happens later in
 * the outbox worker, so a failed email never rolls back the change.
 */
create function private.notify(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_link_path text,
  p_data jsonb default '{}'::jsonb,
  p_dedupe_key text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_opt_out boolean;
begin
  insert into public.notifications (user_id, type, title, body, link_path, data)
  values (p_user_id, p_type, p_title, p_body, p_link_path, coalesce(p_data, '{}'::jsonb));

  select exists (
    select 1 from public.notification_preferences np
    where np.user_id = p_user_id and np.channel = 'EMAIL' and np.enabled = false
      and (np.type = p_type or np.type = split_part(p_type, '.', 1) || '.*')
  ) into email_opt_out;

  if not email_opt_out then
    insert into public.notification_outbox (user_id, channel, template, payload, dedupe_key)
    values (
      p_user_id, 'EMAIL', p_type,
      jsonb_build_object('title', p_title, 'body', p_body, 'link_path', p_link_path, 'data', coalesce(p_data, '{}'::jsonb)),
      p_dedupe_key
    )
    on conflict (dedupe_key) do nothing;
  end if;
end;
$$;
