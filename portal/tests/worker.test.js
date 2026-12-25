import test from 'node:test'
import assert from 'node:assert/strict'
import {route} from '../worker.js'
const env={
  OPEN:'enabled',PUBLIC:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',
  PAID:'https://bbbbbbbbbbbbbbbbbbbb.supabase.co',
  PUBLIC_KEY:'sb_publishable_testA',PAID_KEY:'sb_publishable_testB',
  TURNSTILE_SITE_KEY:'mock',ORIGIN:'https://casa.example.invalid',
  LIMIT:{limit:async()=>({success:true})},NOTICE:'v1'
}
function send(path,{body={},headers={},config={},client,method='POST',cookie=''}={}){
  const req=new Request(env.ORIGIN+'/portal/api/'+path,{method,body:method==='POST'?JSON.stringify(body):undefined,
    headers:{Origin:env.ORIGIN,'X-Casa':'portal','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.3',Cookie:cookie,...headers}})
  return route(req,{...env,...config},client)
}
const email='test@example.invalid'
const jwt='header.claims.signature'
const cookie='__Host-casa-paid='+jwt
const user={email_confirmed_at:'2026-12-01'}
test('Fails closed without separate configuration, same-origin POST, abuse controls and correct scope',async()=>{
  for(const config of [{OPEN:''},{PAID:env.PUBLIC},{PUBLIC_KEY:env.PAID_KEY},{PAID_KEY:'sb_secret_example'},{LIMIT:null},{TURNSTILE_SITE_KEY:''}])
    assert.equal((await send('paid/settings',{config})).status,404)
  for(const headers of [{Origin:'https://other.invalid'},{'X-Casa':''},{'Content-Type':'text/plain'}])
    assert.equal((await send('paid/settings',{headers})).status,403)
  assert.equal((await send('public/settings',{method:'GET'})).status,403)
  assert.equal((await send('public/send',{config:{LIMIT:{limit:async()=>({success:false})}}})).status,429)
  assert.equal((await send('paid/portal')).status,404)
  assert.equal((await send('public/read',{cookie})).status,401)
  assert.equal((await send('paid/send',{body:{email}})).status,400)
  assert.equal((await send('public/send',{body:{email,captcha:'a'.repeat(20000)}})).status,400)
})
test('Only public OTP with a notice can create accounts. No address enumeration in replies',async()=>{
  const calls=[]
  const client=(_,area)=>({auth:{signInWithOtp:async p=>{calls.push([area,p.options]);return {error:area==='paid'?{status:422}:null}}}})
  for (const [area,notice] of [['paid','v1'],['public',null],['public','v1']]){
    const res=await send(area+'/send',{client,body:{email,captcha:'captcha'},config:{NOTICE:notice}})
    assert.equal(res.status,202)
    assert.deepEqual(await res.json(),{})
  }
  assert.deepEqual(calls.map(c=>c[1].shouldCreateUser),[false,false,true])
  assert.ok(calls.every(c=>c[1].captchaToken==='captcha'))
})
test('Verification issues a short HttpOnly cookie only after required second factor',async()=>{
  const client=()=>({auth:{
    verifyOtp:async({token})=>token==='111111'?{data:{session:{access_token:jwt,expires_in:3600},
      user:{...user,factors:[{factor_type:'totp',status:'verified',id:'test'}]}}}:{error:true},
    mfa:{challengeAndVerify:async({code})=>({data:code==='222222'?{access_token:jwt,expires_in:3600}:null})}
  }})
  for(const body of [{code:'111111'},{code:'333333'},{code:'111111',totp:'999999'}]){
    const result=await send('paid/verify',{body:{email,...body},client})
    assert.equal(result.status,401)
    assert.equal(result.headers.get('set-cookie'),null)
  }
  const res=await send('paid/verify',{client,body:{email,code:'111111',totp:'222222'}})
  assert.equal(res.status,200)
  assert.equal(res.headers.get('set-cookie'),cookie+'; Secure; Path=/; HttpOnly; SameSite=Strict; Max-Age=900')
  assert.deepEqual(await res.json(),{seconds:900})
})
test('Route and parameters are allowlisted. The session goes only to its own project',async()=>{
  const calls=[]
  const client=(_,area,token)=>({auth:{getUser:async()=>({data:{user}})},rpc:async(name,body)=>{
    calls.push([area,token,name,body]);return {data:true}
  }})
  const body={id:'test',person:'Name',org:null}
  assert.equal((await send('paid/profile',{client,cookie,body:{...body,role:'admin'}})).status,400)
  assert.equal((await send('paid/enquire',{client,cookie})).status,404)
  assert.equal((await send('paid/decide',{client,cookie})).status,403)
  const res=await send('paid/profile',{client,cookie,body})
  assert.equal(res.status,200)
  assert.match(res.headers.get('cache-control'),/no-store/)
  assert.deepEqual(calls,[['paid',jwt,'casa_profile',{p_id:'test',p_person:'Name',p_org:null}]])
})
test('Revocation removes local cookie even on provider failure and never returns provider errors',async()=>{
  for(const fail of [true,false]){
    let signedOut=false
    const client=()=>({auth:{admin:{signOut:async(token,scope)=>{
      signedOut=token===jwt&&scope==='global'
      if(fail)throw Error('private')
      return {error:null}
    }}}})
    const res=await send('paid/logout',{cookie,client})
    assert.equal(signedOut,true)
    assert.equal(res.status,fail?502:200)
    assert.match(res.headers.get('set-cookie'),/Max-Age=0/)
    assert.deepEqual(await res.json(),{})
  }
})
