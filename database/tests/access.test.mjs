import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {PGlite} from '@electric-sql/pglite'
import {build} from '../build.mjs'

const fixture = `
create role anon;
create role authenticated;
create role service_role bypassrls;
alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now(),
  deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean default false);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$
  select nullif(current_setting('request.jwt.claims',true),'')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
grant usage on schema auth to authenticated;
`
async function project(t,target){
  const db=await PGlite.create()
  t.after(()=>db.close())
  await db.exec(fixture)
  await db.exec(build(target))
  async function val(sql,...args){
    const {rows}=await db.query(sql,args)
    return Object.values(rows[0]||{})[0]
  }
  async function user(email) {
    const sub=randomUUID(),session_id=randomUUID()
    await val('insert into auth.users(id,email) values ($1,$2)',sub,email)
    await val('insert into auth.sessions(id,user_id) values ($1,$2)',session_id,sub)
    return {sub,session_id,exp:Math.floor(Date.now()/1000)+3600,aal:'aal1',user_metadata:{role:'admin'}}
  }
  const admin={...await user('admin@example.invalid'),aal:'aal2'}
  await val('insert into casa_access.administrators(user_id,enabled) values ($1,true)',admin.sub)
  async function as(who,sql,...args){
    await val("select set_config('request.jwt.claims',$1,false)",JSON.stringify(who||{}))
    await db.exec(who?'set role authenticated':'set role anon')
    try{return await val(sql,...args)}finally{await db.exec('reset role')}
  }
  async function rpc(who,name,...args){
    return as(who,'select public.casa_'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+')',...args)
  }
  return {db,val,user,admin,as,rpc}
}
const deny=async promise=>assert.rejects(promise,e=>e.code==='42501')
const invalid=async promise=>assert.rejects(promise,e=>['P0001','P0002','23502','23514','23505'].includes(e.code))
test('Paid access, independent approvals, duplicate prevention and revocation',async t=>{
  const {db,val,user,admin,as,rpc}=await project(t,'paid')
  const a=await user('a@example.invalid'), b=await user('b@example.invalid')
  const read=who=>rpc(who,'portal')
  const act=(id,action,ref=null,uid=null)=>rpc(admin,'decide',id,action,ref,uid)
  const reg=(email,ref)=>rpc(admin,'register','visit',email,'Test',null,ref)
  await deny(read(null))
  await deny(as(a,"update casa_access.administrators set enabled=true"))
  await deny(as(admin,"update casa_paid.applications set payment='verified'"))
  await deny(rpc({...admin,aal:'aal1'},'register','visit','a@example.invalid','Test'))
  await deny(rpc({...a,aal:'aal2'},'register','visit','a@example.invalid','Test'))
  await invalid(reg('a@example.invalid',null))
  await db.exec(`insert into casa_paid.packages values ('visit','attendee','حضور','Visit',true),
    ('partner','sponsor','راع','Partner',true);
    insert into casa_paid.resources(audience,category,body_ar,body_en,visible)
    values ('both','session','جلسة','Session',true),('sponsor','benefit','رعاية','Benefit',true),
      ('attendee','support','دعم','Support',true),('both','document','مسودة','Draft',false);`)
  const ref=randomUUID()
  const one=await reg(' A@example.invalid ',ref)
  await invalid(reg('a@example.invalid',null))
  await invalid(reg('c@example.invalid',ref))
  await invalid(rpc(admin,'register','partner','b@example.invalid','B'))
  const two=await rpc(admin,'register','partner','b@example.invalid','B','Org')
  for(const [id,who] of [[one,a],[two,b]]){
    assert.deepEqual((await read(who)).applications,[])
    await deny(rpc(who,'decide',id,'verified','invented'))
    await invalid(act(id,'approve'))
    await invalid(act(id,'activate',null,who.sub))
    await act(id,'submit')
    if(id===two){
      await act(id,'failed','failed-1')
      await act(id,'submit')
      await invalid(act(id,'verified',' same-event '))
    }
    await act(id,'verified',id===one?'SAME-EVENT':'second-event')
    await invalid(act(id,'verified','different'))
    await invalid(act(id,'activate',null,who.sub))
    await act(id,'approve')
    assert.equal((await read(who)).resources.length,0)
    await invalid(act(id,'activate',null,who===a?b.sub:a.sub))
    await act(id,'activate',null,who.sub)
    const portal=await read(who)
    assert.deepEqual(portal.applications.map(r=>r.id),[id])
    assert.equal(portal.packages.length,1)
    assert.deepEqual(portal.resources.map(r=>r.body_en).sort(),who===a?['Session','Support']:['Benefit','Session'])
  }
  await deny(rpc(b,'profile',one,'Changed'))
  await rpc(a,'profile',one,'Updated')
  assert.equal((await read(a)).applications[0].person,'Updated')
  for(const token of [{...a,session_id:b.session_id},{...a,exp:1},{...a,session_id:randomUUID()}]){
    assert.deepEqual((await read(token)).resources,[])
  }
  await val('update auth.users set banned_until=now()+interval \'1 hour\' where id=$1',a.sub)
  assert.deepEqual((await read(a)).applications,[])
  await val('update auth.users set banned_until=null where id=$1',a.sub)
  await act(one,'suspend')
  assert.deepEqual((await read(a)).resources,[])
  await act(one,'activate',null,a.sub)
  await act(one,'revoke')
  await invalid(act(one,'activate',null,a.sub))
  await act(two,'disputed','dispute-1')
  assert.deepEqual((await read(b)).applications,[])
  await act(two,'refunded','refund-1')
  await invalid(act(two,'activate',null,b.sub))
  assert.equal((await read(admin)).applications.length,2)
  assert.ok(await as(admin,'select count(*)>10 from casa_access.audit'))
  assert.equal(await as(a,'select count(*)::integer from casa_access.audit'),0)
  await val('delete from auth.sessions where id=$1',admin.session_id)
  await deny(rpc(admin,'decide',two,'revoke'))
  assert.deepEqual((await read(admin)).applications,[])
  await assert.rejects(db.exec(build('public')),/already configured/)
  await db.exec('rollback')
  assert.equal(await val("select to_regnamespace('casa_public')"),null)
})
test('Visitor consent, deduplication, isolation, conversion and opt-out',async t=>{
  const {db,val,user,admin,as,rpc}=await project(t,'public')
  const a=await user('a@example.invalid'),b=await user('b@example.invalid')
  const ask=(who,version='v1')=>rpc(who,'enquire','Test','ar','sponsorship','Details please',version)
  const read=who=>rpc(who,'visitors')
  const preference=(purpose,flag)=>rpc(a,'preference',purpose,flag,'v1')
  await deny(ask(null))
  await invalid(ask(a))
  await db.exec("insert into casa_public.intake(notice,retention_days,enabled) values ('v1',30,true)")
  await invalid(ask(a,'old'))
  await val('update auth.users set email_confirmed_at=null where id=$1',b.sub)
  await deny(ask(b))
  await val('update auth.users set email_confirmed_at=now() where id=$1',b.sub)
  const id=await ask(a)
  assert.equal(await ask(a),id)
  assert.deepEqual((await read(b)).leads,[])
  assert.deepEqual((await read(a)).preferences,[])
  assert.equal((await read(a)).leads.length,1)
  await ask(b)
  assert.equal((await read(admin)).leads.length,2)
  assert.equal((await read(a)).profiles.length,1)
  await deny(as(a,"update casa_public.leads set stage='converted'"))
  await deny(rpc(a,'review',id,'qualified'))
  await deny(rpc({...admin,aal:'aal1'},'review',id,'qualified'))
  await rpc(admin,'review',id,'qualified')
  await preference('newsletter',true)
  await preference('newsletter',true)
  await invalid(rpc(admin,'review',id,'referred'))
  await preference('handoff',true)
  const stale=await rpc(admin,'review',id,'referred')
  await preference('handoff',false)
  await invalid(rpc(admin,'review',id,'converted',stale))
  await preference('handoff',true)
  const ref=await rpc(admin,'review',id,'referred')
  assert.notEqual(ref,stale)
  await invalid(rpc(admin,'review',id,'converted',stale))
  await rpc(admin,'review',id,'converted',ref)
  await db.exec('update casa_public.intake set enabled=false')
  await preference('newsletter',false)
  await preference('newsletter',false)
  await invalid(preference('newsletter',true))
  assert.equal(await val("select count(*)::int from casa_public.consent_history where purpose='newsletter'"),2)
  assert.equal((await read(a)).preferences.find(p=>p.purpose==='newsletter').allowed,false)
  assert.equal(await val("select to_regnamespace('casa_paid')"),null)
  await assert.rejects(db.exec(build('paid')),/already configured/)
  await db.exec('rollback')
  assert.equal(await val("select to_regprocedure('public.casa_portal()')"),null)
})
