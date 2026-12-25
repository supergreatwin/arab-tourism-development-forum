import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const read = name => readFileSync(new URL(name,import.meta.url),'utf8').trim()
export function build(target) {
  if (!['paid','public'].includes(target)) throw new Error('Expected paid or public')
  const other=target==='paid'?'public':'paid'
  const label=target==='paid'?'Casa (verified participants only)':'Casa Public (visitors only)'
  return `-- CASA / ${label} / 001
begin;
set local lock_timeout='3s';
set local statement_timeout='20s';
do $guard$
begin
  if to_regnamespace('casa_${other}') is not null or to_regnamespace('casa_access') is not null then
    raise exception 'Project already configured. Check target and migration history.';
  end if;
end $guard$;
${read('common.sql')}

${read(target+'/001.sql')}

insert into casa_access.versions(version) values ('${target}-001');
${read('verify.sql').replaceAll('TARGET',target).replaceAll('OTHER',other)}
commit;
select version as applied from casa_access.versions;
`
}
if(process.argv[1]===fileURLToPath(import.meta.url)) process.stdout.write(build(process.argv[2]))
