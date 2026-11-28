-- =============================================================================
-- Public read API for discovery (Phase 3).
-- SECURITY INVOKER: callers' RLS applies, so these can only ever return what an
-- anonymous visitor may already read (ACTIVE providers, active services,
-- unrevoked credentials). Filtering, sorting and pagination happen here, in the
-- database, never in the browser.
-- =============================================================================

create function private.escape_like(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(p, '\', '\\'), '%', '\%'), '_', '\_');
$$;
grant execute on function private.escape_like(text) to anon, authenticated;

-- Active categories with an accurate count of bookable providers offering them.
create function public.list_public_categories()
returns table (
  id uuid, slug text, name_en text, name_ne text, description text, icon text, image_path text,
  sort_order integer, provider_count integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.slug, c.name_en, c.name_ne, c.description, c.icon, c.image_path, c.sort_order,
    (select count(distinct s.provider_id)::int
     from public.provider_services s
     join public.provider_profiles pp on pp.id = s.provider_id and pp.status = 'ACTIVE'
     where s.category_id = c.id and s.is_active and s.deleted_at is null and s.moderation_status = 'ACTIVE')
  from public.service_categories c
  where c.is_active and c.deleted_at is null and c.parent_id is null
  order by c.sort_order, c.name_en;
$$;

/*
 * Provider search. All parameters optional.
 *  p_q          free text: provider name, headline, bio, service titles, category names
 *  p_location   free text: municipality, district, province or alias the provider serves
 *  p_sort       RECOMMENDED | RATING | REVIEWS | NEWEST
 * Returns one page plus total_count (same value on every row).
 *
 * "Recommended" (documented in ARCHITECTURE.md §9): featured first, then a
 * Bayesian-smoothed rating (prior 3.5 with weight 5), review count,
 * profile completeness and recency.
 */
create function public.search_providers(
  p_q text default null,
  p_category_slug text default null,
  p_location text default null,
  p_province_id smallint default null,
  p_district_id smallint default null,
  p_local_level_id integer default null,
  p_verified_only boolean default false,
  p_min_rating numeric default null,
  p_min_price numeric default null,
  p_max_price numeric default null,
  p_min_experience integer default null,
  p_available_on date default null,
  p_sort text default 'RECOMMENDED',
  p_limit integer default 12,
  p_offset integer default 0
)
returns table (
  id uuid, slug text, public_name text, headline text, photo_path text, years_experience smallint,
  rating_avg numeric, rating_count integer, is_featured boolean, accepting_bookings boolean,
  primary_category text, location_name text, district_name text,
  starting_price numeric, starting_price_type public.pricing_type, has_quote_only_services boolean,
  credential_types public.credential_type[], approved_at timestamptz, total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select
      nullif(btrim(p_q), '') as q,
      '%' || private.escape_like(nullif(btrim(p_q), '')) || '%' as q_like,
      '%' || private.escape_like(nullif(btrim(p_location), '')) || '%' as loc_like,
      nullif(btrim(p_location), '') as loc,
      (select c.id from public.service_categories c
        where c.slug = p_category_slug and c.is_active and c.deleted_at is null) as category_id,
      nullif(btrim(p_category_slug), '') as category_slug
  ),
  cats as (
    -- requested category plus its active subcategories
    select c.id from public.service_categories c, params
    where params.category_id is not null
      and (c.id = params.category_id or c.parent_id = params.category_id)
      and c.is_active and c.deleted_at is null
  ),
  svc as (
    select s.* from public.provider_services s
    where s.is_active and s.deleted_at is null and s.moderation_status = 'ACTIVE'
  ),
  base as (
    select pp.*
    from public.provider_profiles pp, params
    where pp.status = 'ACTIVE'
      -- unknown category slug → no results rather than everything
      and (params.category_slug is null or params.category_id is not null)
      and (params.category_id is null or exists (
            select 1 from svc s where s.provider_id = pp.id and s.category_id in (select id from cats)))
      and (params.q is null
           or pp.search_tsv @@ websearch_to_tsquery('simple', params.q)
           or pp.public_name ilike params.q_like
           or pp.business_name ilike params.q_like
           or pp.headline ilike params.q_like
           or exists (select 1 from svc s join public.service_categories c on c.id = s.category_id
                      where s.provider_id = pp.id
                        and (s.title ilike params.q_like or c.name_en ilike params.q_like
                             or c.name_ne ilike params.q_like or c.slug ilike params.q_like)))
      and (params.loc is null or exists (
            select 1
            from public.provider_service_areas a
            join public.local_levels ll on ll.id = a.local_level_id
            join public.districts d on d.id = ll.district_id
            join public.provinces pr on pr.id = d.province_id
            where a.provider_id = pp.id
              and (ll.name_en ilike params.loc_like or ll.name_ne ilike params.loc_like
                   or d.name_en ilike params.loc_like or d.name_ne ilike params.loc_like
                   or pr.name_en ilike params.loc_like
                   or exists (select 1 from public.location_aliases al
                              where (al.local_level_id = ll.id or al.district_id = d.id)
                                and al.alias ilike params.loc_like))))
      and (p_local_level_id is null or exists (
            select 1 from public.provider_service_areas a
            where a.provider_id = pp.id and a.local_level_id = p_local_level_id))
      and (p_district_id is null or exists (
            select 1 from public.provider_service_areas a join public.local_levels ll on ll.id = a.local_level_id
            where a.provider_id = pp.id and ll.district_id = p_district_id))
      and (p_province_id is null or exists (
            select 1 from public.provider_service_areas a
            join public.local_levels ll on ll.id = a.local_level_id
            join public.districts d on d.id = ll.district_id
            where a.provider_id = pp.id and d.province_id = p_province_id))
      and (not coalesce(p_verified_only, false) or exists (
            select 1 from public.provider_credentials pc
            where pc.provider_id = pp.id and pc.credential_type = 'IDENTITY' and pc.revoked_at is null))
      and (p_min_rating is null or pp.rating_avg >= p_min_rating)
      and (p_min_experience is null or pp.years_experience >= p_min_experience)
      and (p_min_price is null and p_max_price is null or exists (
            select 1 from svc s
            where s.provider_id = pp.id and s.price_amount is not null
              and (params.category_id is null or s.category_id in (select id from cats))
              and (p_min_price is null or s.price_amount >= p_min_price)
              and (p_max_price is null or s.price_amount <= p_max_price)))
      and (p_available_on is null or (
            exists (select 1 from public.provider_availability av
                    where av.provider_id = pp.id and av.day_of_week = extract(dow from p_available_on)::smallint)
            and pp.accepting_bookings))
  ),
  enriched as (
    select
      b.id, b.slug::text as slug, b.public_name, b.headline, b.photo_path, b.years_experience,
      b.rating_avg, b.rating_count, b.is_featured, b.accepting_bookings, b.approved_at, b.created_at,
      c.name_en as primary_category,
      coalesce(bl.name_en, al.name_en) as location_name,
      coalesce(bd.name_en, ad.name_en) as district_name,
      price.price_amount as starting_price, price.pricing_type as starting_price_type,
      exists (select 1 from svc s where s.provider_id = b.id and s.price_amount is null) as has_quote_only_services,
      coalesce((select array_agg(distinct pc.credential_type order by pc.credential_type)
                from public.provider_credentials pc
                where pc.provider_id = b.id and pc.revoked_at is null), '{}') as credential_types,
      (b.rating_count * coalesce(b.rating_avg, 0) + 5 * 3.5) / (b.rating_count + 5) as bayes,
      (case when b.photo_path is not null then 1 else 0 end
       + case when b.bio is not null then 1 else 0 end
       + case when b.headline is not null then 1 else 0 end
       + case when b.years_experience is not null then 1 else 0 end) as completeness
    from base b
    cross join params
    left join public.service_categories c on c.id = b.primary_category_id
    left join public.local_levels bl on bl.id = b.base_local_level_id
    left join public.districts bd on bd.id = bl.district_id
    left join lateral (
      select ll.name_en, ll.district_id from public.provider_service_areas a
      join public.local_levels ll on ll.id = a.local_level_id
      where a.provider_id = b.id order by ll.name_en limit 1
    ) al on true
    left join public.districts ad on ad.id = al.district_id
    left join lateral (
      select s.price_amount, s.pricing_type from svc s
      where s.provider_id = b.id and s.price_amount is not null
        and (params.category_id is null or s.category_id in (select id from cats))
      order by s.price_amount limit 1
    ) price on true
  )
  select e.id, e.slug, e.public_name, e.headline, e.photo_path, e.years_experience, e.rating_avg, e.rating_count,
    e.is_featured, e.accepting_bookings, e.primary_category, e.location_name, e.district_name,
    e.starting_price, e.starting_price_type, e.has_quote_only_services, e.credential_types, e.approved_at,
    count(*) over () as total_count
  from enriched e
  order by
    case when upper(p_sort) = 'RECOMMENDED' or p_sort is null then e.is_featured end desc,
    case when upper(p_sort) = 'RECOMMENDED' or p_sort is null then e.bayes end desc,
    case when upper(p_sort) = 'RATING' then e.rating_avg end desc nulls last,
    case when upper(p_sort) in ('RATING', 'REVIEWS') then e.rating_count end desc,
    case when upper(p_sort) = 'NEWEST' then e.approved_at end desc nulls last,
    e.rating_count desc, e.completeness desc, e.approved_at desc nulls last, e.id
  limit least(greatest(coalesce(p_limit, 12), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

/*
 * Public reviews for a provider. SECURITY DEFINER only to read the reviewer's
 * first name; it returns first name + last initial (SECURITY.md §3.10), never
 * the customer id, full name or contact details. ACTIVE reviews of ACTIVE
 * providers only.
 */
create function public.public_provider_reviews(p_provider_id uuid, p_limit integer default 10, p_offset integer default 0)
returns table (
  id uuid, rating smallint, body text, created_at timestamptz, reviewer_name text,
  provider_reply text, provider_replied_at timestamptz, service_title text, is_demo boolean, total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.rating, r.body, r.created_at,
    split_part(btrim(p.full_name), ' ', 1)
      || case when position(' ' in btrim(p.full_name)) > 0
              then ' ' || left(regexp_replace(btrim(p.full_name), '^.* ', ''), 1) || '.' else '' end,
    r.provider_reply, r.provider_replied_at, s.title, r.is_demo,
    count(*) over ()
  from public.reviews r
  join public.provider_profiles pp on pp.id = r.provider_id and pp.status = 'ACTIVE'
  join public.profiles p on p.id = r.customer_id
  join public.bookings b on b.id = r.booking_id
  left join public.provider_services s on s.id = b.provider_service_id
  where r.provider_id = p_provider_id and r.moderation_status = 'ACTIVE'
  order by r.created_at desc
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Districts with the most bookable providers (homepage "popular locations").
create function public.popular_locations(p_limit integer default 8)
returns table (district_id smallint, district_slug text, district_name text, province_name text, provider_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select d.id, d.slug, d.name_en, pr.name_en, count(distinct a.provider_id)::int
  from public.provider_service_areas a
  join public.provider_profiles pp on pp.id = a.provider_id and pp.status = 'ACTIVE'
  join public.local_levels ll on ll.id = a.local_level_id
  join public.districts d on d.id = ll.district_id
  join public.provinces pr on pr.id = d.province_id
  group by d.id, d.slug, d.name_en, pr.name_en
  order by count(distinct a.provider_id) desc, d.name_en
  limit least(greatest(coalesce(p_limit, 8), 1), 24);
$$;

grant execute on function
  public.list_public_categories(),
  public.search_providers(text, text, text, smallint, smallint, integer, boolean, numeric, numeric, numeric, integer, date, text, integer, integer),
  public.public_provider_reviews(uuid, integer, integer),
  public.popular_locations(integer)
to anon, authenticated;

-- Contact form submissions are written by the server (service role) after
-- validation and rate limiting; no client insert policy exists.
