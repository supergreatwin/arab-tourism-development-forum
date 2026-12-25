-- Shared source, installed independently in each Supabase project.
-- The enclosing transaction and project check come from build.mjs.
create schema casa_access;
revoke all on schema casa_access from public, anon, authenticated, service_role;
grant usage on schema casa_access to authenticated;
alter default privileges in schema casa_access revoke execute on functions from public;
create table casa_access.versions (
  version text primary key,
  applied_at timestamptz not null default now()
);
create table casa_access.administrators (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  granted_at timestamptz not null default now()
);
create table casa_access.audit (
  id uuid primary key default gen_random_uuid(),
  actor uuid default auth.uid(),
  event text not null check (length(event) between 1 and 100),
  subject uuid not null,
  occurred_at timestamptz not null default clock_timestamp()
);
create index audit_subject on casa_access.audit(subject, occurred_at);
alter table casa_access.versions enable row level security;
alter table casa_access.administrators enable row level security;
alter table casa_access.audit enable row level security;
revoke all on all tables in schema casa_access from public, anon, authenticated, service_role;

-- Resolve identity only from the current project's verified session.
create function casa_access.member() returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u join auth.sessions s on s.user_id = u.id
  where u.id = auth.uid() and s.id = (auth.jwt()->>'session_id')::uuid
    and u.email_confirmed_at is not null and u.deleted_at is null
    and not coalesce(u.is_anonymous,false)
    and (u.banned_until is null or u.banned_until <= now())
    and (s.not_after is null or s.not_after > now())
    and coalesce((auth.jwt()->>'exp')::bigint,0) > extract(epoch from now())
$$;
create function casa_access.admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2',false) and exists
  (select 1 from casa_access.administrators where user_id = casa_access.member() and enabled)
$$;
create function casa_access.require_admin() returns void
language plpgsql stable security invoker set search_path = '' as $$
begin
  if not casa_access.admin() then raise insufficient_privilege; end if;
end $$;
revoke all on all functions in schema casa_access from public,anon,authenticated,service_role;
grant execute on function casa_access.member(), casa_access.admin(), casa_access.require_admin() to authenticated;
create policy admin_audit on casa_access.audit for select to authenticated
  using ((select casa_access.admin()));
grant select on casa_access.audit to authenticated;
