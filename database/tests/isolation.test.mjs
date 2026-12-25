import test from 'node:test'
import assert from 'node:assert/strict'
import {PGlite} from '@electric-sql/pglite'
import {build} from '../build.mjs'
test('Refuse a mixed target and roll back even if a late grant check fails',async t=>{
  assert.throws(()=>build('both'))
  const db=await PGlite.create()
  t.after(()=>db.close())
  await db.exec(`create role authenticated; create role anon; create role service_role;
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,
    deleted_at timestamptz,banned_until timestamptz,is_anonymous boolean);
    create table auth.sessions(user_id uuid,id uuid,not_after timestamptz);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create function auth.jwt() returns jsonb language sql as 'select null::jsonb';`)
  for (const target of ['paid','public']){
    await assert.rejects(db.exec(build(target).replace('do $verify$', 'grant usage on schema casa_access to anon; do $verify$')),/Unsafe grants/)
    await db.exec('rollback')
    assert.equal((await db.query("select count(*)::int as n from pg_namespace where nspname like 'casa_%'")).rows[0].n,0)
  }
})
