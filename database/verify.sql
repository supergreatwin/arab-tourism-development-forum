do $verify$
declare
  area text;
begin
  if to_regnamespace('casa_OTHER') is not null or not exists
    (select 1 from casa_access.versions where version='TARGET-001')
    then raise exception 'Wrong project'; end if;
  foreach area in array array['casa_access','casa_TARGET'] loop
    if to_regnamespace(area) is null or has_schema_privilege('anon',area,'usage') or
       has_schema_privilege('authenticated',area,'create') or exists (
      select 1 from pg_class c join pg_namespace n on c.relnamespace=n.oid
      where n.nspname=area and c.relkind='r' and (
        not c.relrowsecurity or has_table_privilege('anon',c.oid,'select,insert,update,delete') or
        has_table_privilege('authenticated',c.oid,'insert,update,delete,truncate,references,trigger')
      )
    ) then raise exception 'Unsafe grants or missing RLS in %',area; end if;
    if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname=area and has_function_privilege('anon',p.oid,'execute')
    ) then raise exception 'Anonymous function access in %',area; end if;
  end loop;
  if exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and left(p.proname,5)='casa_' and
      (p.prosecdef or has_function_privilege('anon',p.oid,'execute') or
       not has_function_privilege('authenticated',p.oid,'execute')))
    then raise exception 'Unsafe RPC privileges'; end if;
end $verify$;
set local role authenticated;
do $probe$
begin
  if casa_access.admin() or casa_access.member() is not null then
    raise exception 'Unexpected privileged session';
  end if;
  begin
    perform casa_access.require_admin();
    raise exception 'Unverified user accepted';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from casa_access.audit) then raise exception 'Audit access'; end if;
end $probe$;
reset role;
