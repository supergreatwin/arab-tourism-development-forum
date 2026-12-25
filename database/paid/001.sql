create schema casa_paid;
revoke all on schema casa_paid from public,anon,authenticated,service_role;
grant usage on schema casa_paid to authenticated;
create table casa_paid.packages (
  code text primary key check(code ~ '^[a-z0-9_-]{1,60}$'),
  kind text not null check (kind in ('attendee','sponsor')),
  name_ar text not null check(length(btrim(name_ar)) between 1 and 160),
  name_en text not null check(length(btrim(name_en)) between 1 and 160),
  enabled boolean not null default false,
  unique(code,kind)
);
create table casa_paid.applications (
  id uuid primary key default gen_random_uuid(),
  source_ref uuid unique,
  user_id uuid references auth.users(id) on delete restrict,
  kind text not null,
  package text not null,
  foreign key (package,kind) references casa_paid.packages(code,kind),
  email text not null check(email=lower(btrim(email)) and length(email)<=254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  person text not null check(length(btrim(person)) between 1 and 120),
  organisation text check(length(btrim(organisation)) between 1 and 180),
  account text not null default 'pending' check(account in
    ('pending','approved','active','rejected','suspended','revoked')),
  payment text not null default 'unpaid' check(payment in
    ('unpaid','pending_verification','verified','failed','refunded','disputed')),
  created_at timestamptz not null default now(),
  unique(email,kind),
  unique(user_id,kind),
  check(kind <> 'sponsor' or organisation is not null),
  check(account not in ('approved','active') or payment='verified'),
  check(account <> 'active' or user_id is not null)
);
create index applications_package on casa_paid.applications(package,kind);
create table casa_paid.payment_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references casa_paid.applications(id),
  reviewer uuid not null,
  reference text not null unique check(length(btrim(reference)) between 3 and 120),
  outcome text not null check(outcome in ('verified','failed','refunded','disputed')),
  decided_at timestamptz not null default clock_timestamp()
);
create index payment_history on casa_paid.payment_reviews(application_id,decided_at);
create table casa_paid.resources (
  id uuid primary key default gen_random_uuid(),
  audience text not null check(audience in ('attendee','sponsor','both')),
  category text not null check(category in ('announcement','session','benefit','document','support')),
  body_ar text not null check(length(btrim(body_ar)) between 1 and 4000),
  body_en text not null check(length(btrim(body_en)) between 1 and 4000),
  visible boolean not null default false
);
alter table casa_paid.applications enable row level security;
alter table casa_paid.packages enable row level security;
alter table casa_paid.payment_reviews enable row level security;
alter table casa_paid.resources enable row level security;
revoke all on all tables in schema casa_paid from public,anon,authenticated,service_role;
grant select on all tables in schema casa_paid to authenticated;
create policy applications_read on casa_paid.applications for select to authenticated using (
  (select casa_access.admin()) or (user_id=(select casa_access.member())
    and payment='verified' and account='active'));
create policy packages_read on casa_paid.packages for select to authenticated using (
  (select casa_access.admin()) or exists(select from casa_paid.applications a where a.package=code));
create policy resources_read on casa_paid.resources for select to authenticated using (
  (select casa_access.admin()) or (visible and exists(select from casa_paid.applications a
  where audience='both' or a.kind=audience)));
create policy reviews_read on casa_paid.payment_reviews for select to authenticated
  using ((select casa_access.admin()));

-- Only a confirmed MFA administrator may enter an application, including a lead handoff.
create function casa_paid.register(p_package text,p_email text,p_person text,p_org text,p_ref uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare app uuid; role_kind text;
begin
  perform casa_access.require_admin();
  select kind into strict role_kind from casa_paid.packages where code=p_package and enabled for share;
  insert into casa_paid.applications(package,email,person,organisation,source_ref,kind)
    values(p_package,lower(btrim(p_email)),btrim(p_person),nullif(btrim(p_org),''),p_ref,role_kind)
    returning id into app;
  insert into casa_access.audit(event,subject) values('application.created',app);
  return app;
end $$;

-- Each decision locks its application. Reference is the unique external ledger event ID.
create function casa_paid.decide(p_id uuid,p_action text,p_reference text,p_user uuid)
returns void language plpgsql security definer set search_path='' as $$
declare a casa_paid.applications%rowtype;
begin
  perform casa_access.require_admin();
  select * into strict a from casa_paid.applications where id=p_id for update;
  if a.account in ('revoked','rejected') and p_action not in ('refunded','disputed')
    then raise exception 'Closed application'; end if;
  if p_action='submit' and a.payment in ('unpaid','failed') and a.account='pending' then
    a.payment:='pending_verification';
  elsif (p_action in ('verified','failed') and a.payment='pending_verification' and a.account='pending')
    or (p_action in ('refunded','disputed') and a.payment='verified')
    or (p_action='refunded' and a.payment='disputed') then
    insert into casa_paid.payment_reviews(application_id,reviewer,reference,outcome)
      values(p_id,auth.uid(),lower(btrim(p_reference)),p_action);
    a.payment:=p_action;
    if p_action in ('disputed','refunded') and a.account not in ('revoked','rejected')
      then a.account:='suspended'; end if;
  elsif p_action='approve' and a.account='pending' and a.payment='verified' then
    a.account:='approved';
  elsif p_action='activate' and a.account in ('approved','suspended') and a.payment='verified'
    and (a.user_id is null or a.user_id=p_user) and exists (
      select 1 from auth.users u where u.id=p_user and lower(u.email)=a.email
      and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now()))
    then a.user_id:=p_user; a.account:='active';
  elsif p_action='suspend' and a.account in ('active','approved') then a.account:='suspended';
  elsif p_action='revoke' then a.account:='revoked';
  elsif p_action='reject' and a.account='pending' then a.account:='rejected';
  else raise exception 'Invalid decision'; end if;
  update casa_paid.applications set account=a.account,payment=a.payment,user_id=a.user_id where id=p_id;
  insert into casa_access.audit(event,subject) values('decision.'||p_action,p_id);
end $$;
create function casa_paid.profile(p_id uuid,p_person text,p_org text) returns void
language plpgsql security definer set search_path='' as $$
begin
  update casa_paid.applications set person=btrim(p_person),organisation=nullif(btrim(p_org),'')
  where id=p_id and user_id=casa_access.member() and payment='verified' and account='active';
  if not found then raise insufficient_privilege; end if;
  insert into casa_access.audit(event,subject) values('profile.updated',p_id);
end $$;
revoke all on all functions in schema casa_paid from public,anon,authenticated,service_role;
grant execute on function casa_paid.register(text,text,text,text,uuid),
  casa_paid.decide(uuid,text,text,uuid),casa_paid.profile(uuid,text,text) to authenticated;
create function public.casa_register(p_package text,p_email text,p_person text,p_org text default null,p_ref uuid default null)
returns uuid language sql security invoker set search_path='' as $$
  select casa_paid.register(p_package,p_email,p_person,p_org,p_ref)
$$;
create function public.casa_decide(p_id uuid,p_action text,p_reference text default null,p_user uuid default null)
returns void language sql security invoker set search_path='' as $$
  select casa_paid.decide(p_id,p_action,p_reference,p_user)
$$;
create function public.casa_profile(p_id uuid,p_person text,p_org text default null)
returns void language sql security invoker set search_path='' as $$
  select casa_paid.profile(p_id,p_person,p_org)
$$;
create function public.casa_portal() returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'admin',casa_access.admin(),
    'applications',coalesce((select jsonb_agg(to_jsonb(a)-'source_ref') from casa_paid.applications a),'[]'),
    'packages',coalesce((select jsonb_agg(p) from casa_paid.packages p),'[]'),
    'resources',coalesce((select jsonb_agg(r) from casa_paid.resources r),'[]'))
$$;
revoke all on function public.casa_register(text,text,text,text,uuid), public.casa_decide(uuid,text,text,uuid),
 public.casa_profile(uuid,text,text),public.casa_portal() from public,anon,authenticated,service_role;
grant execute on function public.casa_register(text,text,text,text,uuid), public.casa_decide(uuid,text,text,uuid),
 public.casa_profile(uuid,text,text),public.casa_portal() to authenticated;
