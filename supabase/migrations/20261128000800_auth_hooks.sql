-- =============================================================================
-- Auth integration: signup trigger, JWT claims hook, super-admin bootstrap.
-- =============================================================================

create function private.slugify(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(lower(extensions.unaccent(coalesce(p_text, ''))), '[^a-z0-9]+', '-', 'g'));
$$;

create function private.generate_provider_slug(p_name text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  base text := left(private.slugify(p_name), 60);
  candidate text;
begin
  if char_length(base) < 3 then
    base := 'provider';
  end if;
  loop
    candidate := base || '-' || lower(substr(md5(gen_random_uuid()::text), 1, 5));
    exit when not exists (select 1 from public.provider_profiles where slug = candidate);
  end loop;
  return candidate;
end;
$$;

/*
 * Creates the profile, the role and the role-specific profile for a new auth
 * user. Only CUSTOMER or PROVIDER can come from signup metadata, which the user
 * controls. Staff roles are never derived from metadata (SECURITY.md S6).
 */
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  requested_role text := upper(coalesce(meta ->> 'signup_role', 'CUSTOMER'));
  v_role public.app_role;
  v_full_name text := btrim(coalesce(meta ->> 'full_name', ''));
  v_phone text := nullif(btrim(coalesce(meta ->> 'phone', '')), '');
  v_public_name text;
  v_local_level integer;
  v_category uuid;
  v_years smallint;
begin
  v_role := case when requested_role = 'PROVIDER' then 'PROVIDER'::public.app_role else 'CUSTOMER'::public.app_role end;

  if char_length(v_full_name) < 2 then
    v_full_name := 'SewaConnect user';
  end if;
  v_full_name := left(v_full_name, 120);
  if v_phone is not null and v_phone !~ '^\+977[0-9]{9,10}$' then
    v_phone := null;
  end if;

  -- Optional metadata is accepted only if it references real, active rows.
  if (meta ->> 'local_level_id') ~ '^[0-9]{1,9}$' then
    select id into v_local_level from public.local_levels
    where id = (meta ->> 'local_level_id')::integer and is_active;
  end if;
  -- Categories are referenced by their stable slug.
  if (meta ->> 'primary_category_slug') ~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    select id into v_category from public.service_categories
    where slug = (meta ->> 'primary_category_slug') and is_active and deleted_at is null;
  end if;
  if (meta ->> 'years_experience') ~ '^[0-9]{1,2}$' and (meta ->> 'years_experience')::integer <= 60 then
    v_years := (meta ->> 'years_experience')::smallint;
  end if;

  insert into public.profiles (id, full_name, email, phone, local_level_id, terms_version, terms_accepted_at)
  values (
    new.id, v_full_name, coalesce(new.email, ''), v_phone, v_local_level,
    left(meta ->> 'terms_version', 20),
    case when meta ? 'terms_version' then now() end
  );

  insert into public.user_roles (user_id, role) values (new.id, v_role);

  if v_role = 'PROVIDER' then
    v_public_name := left(btrim(coalesce(nullif(meta ->> 'public_name', ''), v_full_name)), 80);
    insert into public.provider_profiles (
      id, public_name, business_name, slug, primary_category_id, base_local_level_id, years_experience
    ) values (
      new.id,
      v_public_name,
      nullif(left(btrim(coalesce(meta ->> 'business_name', '')), 120), ''),
      private.generate_provider_slug(v_public_name),
      v_category, v_local_level, v_years
    );
  else
    insert into public.customer_profiles (id) values (new.id);
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Keep profiles.email in sync after a confirmed email change.
create function private.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

/*
 * Custom access token hook: adds `app_roles` and `account_status` claims.
 * Claims are a routing hint only; every protected operation re-checks the
 * database (ADR 003).
 */
create function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  claims jsonb := coalesce(event -> 'claims', '{}'::jsonb);
  v_user uuid := (event ->> 'user_id')::uuid;
  roles jsonb;
  v_status text;
begin
  select coalesce(jsonb_agg(ur.role order by ur.role), '[]'::jsonb) into roles
  from public.user_roles ur where ur.user_id = v_user;

  select p.status::text into v_status from public.profiles p where p.id = v_user;

  claims := jsonb_set(claims, '{app_roles}', roles);
  claims := jsonb_set(claims, '{account_status}', to_jsonb(coalesce(v_status, 'ACTIVE')));
  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant select on table public.user_roles to supabase_auth_admin;
grant select (id, status) on table public.profiles to supabase_auth_admin;

/*
 * One-time creation of the first SUPER_ADMIN (docs/DATABASE_DESIGN.md §8).
 * Callable only with the service role (scripts/bootstrap-super-admin.ts).
 * Refuses if any SUPER_ADMIN already exists. The account's password is set by
 * the person via the invitation email; nothing is hardcoded.
 */
create function public.bootstrap_super_admin(p_user_id uuid, p_request_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.user_roles where role = 'SUPER_ADMIN') then
    perform private.fail('SUPER_ADMIN_EXISTS');
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id and status = 'ACTIVE') then
    perform private.fail('NOT_FOUND');
  end if;
  if exists (select 1 from public.user_roles where user_id = p_user_id and role = 'PROVIDER') then
    perform private.fail('STAFF_CANNOT_BE_PROVIDER');
  end if;

  insert into public.user_roles (user_id, role) values (p_user_id, 'SUPER_ADMIN');
  insert into public.role_change_history (user_id, role, action, actor_id, reason, request_id)
  values (p_user_id, 'SUPER_ADMIN', 'GRANT', null, 'Initial super-admin bootstrap', p_request_id);
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, metadata, request_id)
  values (null, 'admins.bootstrap', 'USER', p_user_id::text, '{}'::jsonb, p_request_id);
end;
$$;
revoke execute on function public.bootstrap_super_admin(uuid, text) from public, anon, authenticated;
grant execute on function public.bootstrap_super_admin(uuid, text) to service_role;
