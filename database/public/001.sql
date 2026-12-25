create schema casa_public;
revoke all on schema casa_public from public,anon,authenticated,service_role;
grant usage on schema casa_public to authenticated;
-- No intake until the organiser has approved a notice and retention schedule.
create table casa_public.intake (
  singleton boolean primary key default true check(singleton),
  notice text not null check(length(btrim(notice)) between 1 and 80),
  retention_days integer not null check(retention_days>0),
  enabled boolean not null default false
);
create table casa_public.visitors (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check(length(email) between 3 and 254 and email=lower(btrim(email))),
  person text not null check(length(btrim(person)) between 1 and 120),
  locale text not null check(locale in ('ar','en')),
  created_at timestamptz not null default now(),
  review_at timestamptz not null
);
create table casa_public.leads (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references casa_public.visitors(user_id) on delete cascade,
  category text not null check(category in ('interest','general','participation','sponsorship','feedback','media','newsletter')),
  request text not null check(length(btrim(request)) between 1 and 2000),
  stage text not null default 'new' check(stage in ('new','qualified','referred','converted','closed')),
  transfer_ref uuid unique,
  created_at timestamptz not null default now(),
  unique(owner_id,category),
  check(stage not in ('referred','converted') or transfer_ref is not null)
);
create table casa_public.preferences (
  owner_id uuid not null references casa_public.visitors(user_id) on delete cascade,
  purpose text not null check(purpose in ('newsletter','handoff')),
  allowed boolean not null,
  notice text not null,
  updated_at timestamptz not null default clock_timestamp(),
  primary key(owner_id,purpose)
);
create table casa_public.consent_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references casa_public.visitors(user_id) on delete cascade,
  purpose text not null check(purpose in ('newsletter','handoff','notice')),
  allowed boolean not null,
  notice text not null,
  recorded_at timestamptz not null default clock_timestamp()
);
create index consent_owner on casa_public.consent_history(owner_id,recorded_at);
create index lead_queue on casa_public.leads(stage,created_at);
alter table casa_public.intake enable row level security;
alter table casa_public.visitors enable row level security;
alter table casa_public.leads enable row level security;
alter table casa_public.preferences enable row level security;
alter table casa_public.consent_history enable row level security;
revoke all on all tables in schema casa_public from public,anon,authenticated,service_role;
grant select on casa_public.visitors,casa_public.leads,casa_public.preferences,casa_public.consent_history to authenticated;
create policy visitor_read on casa_public.visitors for select to authenticated
  using(user_id=(select casa_access.member()) or (select casa_access.admin()));
create policy lead_read on casa_public.leads for select to authenticated
  using(owner_id=(select casa_access.member()) or (select casa_access.admin()));
create policy preference_read on casa_public.preferences for select to authenticated
  using(owner_id=(select casa_access.member()) or (select casa_access.admin()));
create policy history_read on casa_public.consent_history for select to authenticated
  using(owner_id=(select casa_access.member()) or (select casa_access.admin()));

create function casa_public.enquire(p_person text,p_locale text,p_category text,p_request text,p_notice text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=casa_access.member(); retention integer; lead uuid;
begin
  if actor is null then raise insufficient_privilege; end if;
  select retention_days into strict retention from casa_public.intake where enabled and notice=p_notice for share;
  insert into casa_public.visitors(user_id,email,person,locale,review_at)
    select actor,lower(btrim(u.email)),btrim(p_person),p_locale,now()+make_interval(days=>retention)
    from auth.users u where u.id=actor
    on conflict(user_id) do update set person=excluded.person,locale=excluded.locale;
  if not exists(select 1 from casa_public.visitors v join auth.users u on u.id=v.user_id
     where v.user_id=actor and v.email=lower(btrim(u.email)) and v.review_at>now()) then
    raise exception 'Profile review required'; end if;
  insert into casa_public.leads(owner_id,category,request) values(actor,p_category,btrim(p_request))
    on conflict(owner_id,category) do nothing returning id into lead;
  if lead is null then
    select id into strict lead from casa_public.leads where owner_id=actor and category=p_category;
  else
    insert into casa_public.consent_history(owner_id,purpose,allowed,notice) values(actor,'notice',true,p_notice);
    insert into casa_access.audit(event,subject) values('lead.created',lead);
  end if;
  return lead;
end $$;
create function casa_public.preference(p_purpose text,p_allowed boolean,p_notice text)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=casa_access.member(); version text; due timestamptz;
begin
  select review_at into strict due from casa_public.visitors where user_id=actor for update;
  if p_allowed then
    select notice into strict version from casa_public.intake where enabled and notice=p_notice and due>now() for share;
  else
    select notice into strict version from casa_public.preferences where owner_id=actor and purpose=p_purpose;
  end if;
  insert into casa_public.preferences as p(owner_id,purpose,allowed,notice)
    values(actor,p_purpose,p_allowed,version) on conflict(owner_id,purpose)
    do update set allowed=excluded.allowed,notice=excluded.notice,updated_at=clock_timestamp()
    where (p.allowed,p.notice) is distinct from (excluded.allowed,excluded.notice);
  if found then
    insert into casa_public.consent_history(owner_id,purpose,allowed,notice) values(actor,p_purpose,p_allowed,version);
    insert into casa_access.audit(event,subject) values('preference.'||p_purpose||'.'||p_allowed::text,actor);
    if p_purpose='handoff' and not p_allowed then
      update casa_public.leads set stage='qualified',transfer_ref=null where owner_id=actor and stage='referred';
    end if;
  end if;
end $$;

-- The opaque handoff reference carries no authentication or payment rights.
create function casa_public.review(p_id uuid,p_stage text,p_ref uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare lead casa_public.leads%rowtype; owner_key uuid;
begin
  perform casa_access.require_admin();
  select owner_id into strict owner_key from casa_public.leads where id=p_id;
  perform 1 from casa_public.visitors where user_id=owner_key and review_at>now() for update;
  if not found then raise exception 'Profile review required'; end if;
  select * into strict lead from casa_public.leads where id=p_id for update;
  if p_stage in ('referred','converted') and lead.category in ('participation','sponsorship')
    and exists(select 1 from casa_public.preferences p join casa_public.intake i on i.notice=p.notice
      where i.enabled and p.owner_id=owner_key and p.purpose='handoff' and p.allowed)
    and ((lead.stage='qualified' and p_stage='referred') or
      (lead.stage='referred' and p_stage='converted' and lead.transfer_ref=p_ref)) then
    lead.transfer_ref:=coalesce(lead.transfer_ref,gen_random_uuid());
  elsif not ((lead.stage='new' and p_stage='qualified') or
      (lead.stage in ('new','qualified','referred') and p_stage='closed')) then
    raise exception 'Invalid lead decision or consent missing';
  end if;
  update casa_public.leads set stage=p_stage,transfer_ref=lead.transfer_ref where id=p_id;
  insert into casa_access.audit(event,subject) values('lead.'||p_stage,p_id);
  return lead.transfer_ref;
end $$;
revoke all on all functions in schema casa_public from public,anon,authenticated,service_role;
grant execute on function casa_public.enquire(text,text,text,text,text),
  casa_public.preference(text,boolean,text),casa_public.review(uuid,text,uuid) to authenticated;
create function public.casa_enquire(p_person text,p_locale text,p_category text,p_request text,p_notice text)
returns uuid language sql security invoker set search_path='' as $$
 select casa_public.enquire(p_person,p_locale,p_category,p_request,p_notice)
$$;
create function public.casa_preference(p_purpose text,p_allowed boolean,p_notice text default null)
returns void language sql security invoker set search_path='' as $$
 select casa_public.preference(p_purpose,p_allowed,p_notice)
$$;
create function public.casa_review(p_id uuid,p_stage text,p_ref uuid default null)
returns uuid language sql security invoker set search_path='' as $$
 select casa_public.review(p_id,p_stage,p_ref)
$$;
create function public.casa_visitors() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('admin',casa_access.admin(),
   'profiles',coalesce((select jsonb_agg(v) from casa_public.visitors v),'[]'),
   'leads',coalesce((select jsonb_agg(l) from casa_public.leads l),'[]'),
   'preferences',coalesce((select jsonb_agg(p) from casa_public.preferences p),'[]'))
$$;
revoke all on function public.casa_enquire(text,text,text,text,text),public.casa_preference(text,boolean,text),
 public.casa_review(uuid,text,uuid),public.casa_visitors() from public,anon,authenticated,service_role;
grant execute on function public.casa_enquire(text,text,text,text,text),public.casa_preference(text,boolean,text),
 public.casa_review(uuid,text,uuid),public.casa_visitors() to authenticated;
