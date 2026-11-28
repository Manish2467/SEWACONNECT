-- =============================================================================
-- Identity and access: profiles, roles, permissions, authorisation helpers.
-- Roles are authoritative only in public.user_roles (ADR 003). No client
-- writes to roles or account status are possible (see grants migration).
-- =============================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete restrict,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  display_name text check (char_length(btrim(display_name)) between 2 and 80),
  email extensions.citext not null,
  phone text check (phone ~ '^\+977[0-9]{9,10}$'),
  avatar_path text check (char_length(avatar_path) <= 300),
  status public.account_status not null default 'ACTIVE',
  status_reason text check (char_length(status_reason) <= 1000),
  status_changed_at timestamptz,
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'ne')),
  local_level_id integer references public.local_levels (id),
  terms_version text,
  terms_accepted_at timestamptz,
  deletion_requested_at timestamptz,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_status_idx on public.profiles (status);
create index profiles_local_level_id_idx on public.profiles (local_level_id);
create index profiles_email_idx on public.profiles (email);
create index profiles_created_at_idx on public.profiles (created_at desc);
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index user_roles_role_idx on public.user_roles (role);

create table public.role_change_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id),
  role public.app_role not null,
  action text not null check (action in ('GRANT', 'REVOKE')),
  actor_id uuid references public.profiles (id),
  reason text not null,
  request_id text,
  created_at timestamptz not null default now()
);
create index role_change_history_user_id_idx on public.role_change_history (user_id, created_at desc);
create trigger role_change_history_append_only before update or delete on public.role_change_history
  for each row execute function private.prevent_mutation();

create table public.admin_permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.admin_role_permissions (
  role public.app_role not null check (role in ('MODERATOR', 'ADMIN', 'SUPER_ADMIN')),
  permission_key text not null references public.admin_permissions (key) on delete cascade,
  primary key (role, permission_key)
);

create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  email extensions.citext not null,
  role public.app_role not null check (role in ('MODERATOR', 'ADMIN', 'SUPER_ADMIN')),
  invited_by uuid not null references public.profiles (id),
  token_hash text not null unique,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references public.profiles (id),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index staff_invitations_open_email_key on public.staff_invitations (email)
  where accepted_at is null and revoked_at is null;

-- Permission catalogue (mirrors src/lib/auth/permissions.ts; a test asserts parity).
insert into public.admin_permissions (key, description) values
  ('dashboard.read', 'View the admin dashboard'),
  ('customers.read', 'View customer accounts'),
  ('customers.manage', 'Suspend, reactivate and annotate customers'),
  ('providers.read', 'View provider accounts'),
  ('providers.manage', 'Suspend, reactivate and annotate providers'),
  ('verification.review', 'Review and decide provider verification applications'),
  ('documents.view', 'Open private verification documents'),
  ('categories.manage', 'Manage service categories'),
  ('services.manage', 'Moderate provider service listings'),
  ('locations.manage', 'Manage the location hierarchy'),
  ('bookings.read', 'View all bookings'),
  ('bookings.manage', 'Intervene in bookings and resolve disputes'),
  ('reviews.manage', 'Moderate reviews'),
  ('complaints.manage', 'Handle complaints'),
  ('payments.read', 'View payment records'),
  ('payments.manage', 'Record payments and refunds'),
  ('promotions.manage', 'Manage promotions'),
  ('notifications.manage', 'Send platform announcements'),
  ('reports.read', 'View reports'),
  ('reports.export', 'Export reports as CSV'),
  ('settings.manage', 'Change platform settings'),
  ('admins.manage', 'Manage staff accounts and roles'),
  ('audit_logs.read', 'View audit logs');

insert into public.admin_role_permissions (role, permission_key)
select 'SUPER_ADMIN', key from public.admin_permissions;

insert into public.admin_role_permissions (role, permission_key)
select 'ADMIN', key from public.admin_permissions where key not in ('admins.manage', 'settings.manage');

insert into public.admin_role_permissions (role, permission_key) values
  ('MODERATOR', 'dashboard.read'),
  ('MODERATOR', 'customers.read'),
  ('MODERATOR', 'providers.read'),
  ('MODERATOR', 'bookings.read'),
  ('MODERATOR', 'reviews.manage'),
  ('MODERATOR', 'complaints.manage'),
  ('MODERATOR', 'services.manage');

-- ---------------------------------------------------------------------------
-- Authorisation helpers. STABLE + SECURITY DEFINER so RLS policies can call
-- them without granting direct access to user_roles. All read auth.uid() only;
-- they cannot be used to query another user's roles.
-- ---------------------------------------------------------------------------
create function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.status = 'ACTIVE'
  );
$$;

create function public.has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role = p_role
  );
$$;

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user() and exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid()) and ur.role in ('MODERATOR', 'ADMIN', 'SUPER_ADMIN')
  );
$$;

-- Staff permissions require an active account AND a multi-factor session (AAL2, decision D-2).
create function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user()
    and coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
    and exists (
      select 1
      from public.user_roles ur
      where ur.user_id = (select auth.uid())
        and (
          ur.role = 'SUPER_ADMIN'
          or exists (
            select 1 from public.admin_role_permissions rp
            where rp.role = ur.role and rp.permission_key = p_permission
          )
        )
    );
$$;

-- Permissions of the current user (for UI navigation). Empty unless staff with AAL2.
create function public.my_permissions()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select ap.key
  from public.admin_permissions ap
  where public.has_permission(ap.key)
  order by ap.key;
$$;

-- Current user's roles (for routing). Reads only the caller's own rows.
create function public.my_roles()
returns setof public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select ur.role from public.user_roles ur where ur.user_id = (select auth.uid()) order by ur.role;
$$;
