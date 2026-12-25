-- Casa Public only. The dashboard's automatic RLS event trigger does not need client execution.
begin;
do $guard$
begin
  if not exists (select 1 from casa_access.versions where version='public-001') or not exists
    (select 1 from pg_event_trigger where evtname='ensure_rls' and evtenabled='O'
       and evtfoid='public.rls_auto_enable()'::regprocedure) then raise exception 'Unexpected project or trigger'; end if;
end $guard$;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
do $verify$
begin
  if has_function_privilege('anon','public.rls_auto_enable()','execute') or
     has_function_privilege('authenticated','public.rls_auto_enable()','execute') then raise exception 'Unexpected execute permission'; end if;
end $verify$;
insert into casa_access.versions(version) values ('public-002');
commit;
select pg_get_userbyid(p.proowner) as owner, p.prorettype::regtype as result_type, t.evtname, t.evtenabled,
 has_function_privilege('anon',p.oid,'execute') as guests,
 has_function_privilege('authenticated',p.oid,'execute') as members
 from pg_proc p join pg_event_trigger t on t.evtfoid=p.oid
 where p.oid='public.rls_auto_enable()'::regprocedure;
