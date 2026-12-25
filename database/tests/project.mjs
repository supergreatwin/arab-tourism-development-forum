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
export async function project(t,target){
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
