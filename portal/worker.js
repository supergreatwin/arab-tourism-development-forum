import {createClient} from '@supabase/supabase-js'

const headers = {
  'Content-Type':'application/json', 'Cache-Control':'private, no-store',
  'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
  'X-Robots-Tag':'noindex, nofollow'
}
const reply=(status,data={},cookie)=>new Response(JSON.stringify(data),{
  status,headers:cookie?{...headers,'Set-Cookie':cookie}:headers
})
const cookie=(area,token,seconds)=>'__Host-casa-'+area+'='+token+
  '; Secure; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds
const endpoints={
  paid:{read:['portal'], profile:['profile','id','person','org'],
    register:['register','package','email','person','org','ref'],
    decide:['decide','id','action','reference','user']},
  public:{read:['visitors'],enquire:['enquire','person','locale','category','request','notice'],
    preference:['preference','purpose','allowed','notice'],review:['review','id','stage','ref']}
}
const validEmail = value=>typeof value==='string' && value.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
const tokenPattern=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const keysOK=env=>[env.PUBLIC,env.PAID].every(x=>/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(x)) &&
  [env.PUBLIC_KEY,env.PAID_KEY].every(x=>/^sb_publishable_[a-zA-Z0-9_-]+$/.test(x)) &&
  env.PUBLIC!==env.PAID && env.PUBLIC_KEY!==env.PAID_KEY
async function bodyOf(request){
  if(!request.body)throw Error()
  let bytes=0,raw=''
  const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true})
  while(true){
    const {done,value}=await reader.read()
    if(done)break
    bytes+=value.byteLength
    if(bytes>12288){await reader.cancel();throw Error()}
    raw+=decoder.decode(value,{stream:true})
  }
  const body=JSON.parse(raw+decoder.decode())
  if(!body||Array.isArray(body)||typeof body!=='object')throw Error()
  return body
}
function clientFor(env,area,jwt){
  const target=area.toUpperCase()
  return createClient(env[target],env[target+'_KEY'],{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{headers:jwt?{Authorization:'Bearer '+jwt}:{}}
  })
}
async function serve(request,env,makeClient){
  const url=new URL(request.url)
  const path=url.pathname.match(/^\/portal\/api\/(paid|public)\/([a-z]+)$/)
  if(!path||url.search||env.OPEN!=='enabled'||!keysOK(env)||!env.LIMIT?.limit||!env.TURNSTILE_SITE_KEY)
    return reply(404)
  const [,area,op]=path
  if(request.method!=='POST'||url.protocol!=='https:'||url.origin!==env.ORIGIN||
    request.headers.get('Origin')!==env.ORIGIN||
    request.headers.get('Content-Type')?.split(';')[0]!=='application/json'||
    request.headers.get('X-Casa')!=='portal')return reply(403)
  const ip=request.headers.get('CF-Connecting-IP')
  if(!ip)return reply(403)
  const expired=cookie(area,'',0)
  const token=(request.headers.get('Cookie')||'').split(';').map(v=>v.trim())
    .find(v=>v.startsWith('__Host-casa-'+area+'='))?.split('=')[1]
  if(op==='logout'){
    if(!token||!tokenPattern.test(token))return reply(200,{},expired)
    try{
      const {error}=await makeClient(env,area).auth.admin.signOut(token,'global')
      return reply(error?502:200,{},expired)
    }catch{return reply(502,{},expired)}
  }
  if(!(await env.LIMIT.limit({key:area+':'+ip})).success)return reply(429)
  if(op==='settings')return reply(200,{siteKey:env.TURNSTILE_SITE_KEY,notice:area==='public'?env.NOTICE||null:null})
  let body
  try{body=await bodyOf(request)}catch{return reply(400)}
  if(op==='send'||op==='verify'){
    if(!validEmail(body.email))return reply(400)
    const email=body.email.toLowerCase()
    const {auth}=makeClient(env,area)
    if(op==='send'){
      if(typeof body.captcha!=='string'||!body.captcha||body.captcha.length>2048)return reply(400)
      // Supabase Auth verifies the Turnstile response in the selected project.
      const {error}=await auth.signInWithOtp({email,options:{
        shouldCreateUser:area==='public'&&!!env.NOTICE,captchaToken:body.captcha
      }})
      if(error?.status>=500)return reply(503)
      // Uniform response for unknown, restricted and enrolled addresses.
      return reply(202)
    }
    if(typeof body.code!=='string'||!/^\d{6,10}$/.test(body.code))return reply(400)
    const {data,error}=await auth.verifyOtp({email,type:'email',token:body.code})
    if(error||!data?.session||!data.user?.email_confirmed_at)return reply(401)
    let session=data.session
    const factor=data.user.factors?.find(f=>f.factor_type==='totp'&&f.status==='verified')
    if(factor||body.totp){
      if(!factor||typeof body.totp!=='string'||!/^\d{6}$/.test(body.totp))return reply(401)
      const verified=await auth.mfa.challengeAndVerify({factorId:factor.id,code:body.totp})
      if(verified.error||!verified.data?.access_token)return reply(401)
      session=verified.data
    }
    if(!tokenPattern.test(session.access_token)||session.access_token.length>3600)return reply(401)
    const age=Math.min(900,Number(session.expires_in)||0)
    if(age<=0)return reply(401)
    return reply(200,{seconds:age},cookie(area,session.access_token,age))
  }
  if(!Object.hasOwn(endpoints[area],op))return reply(404)
  if(!token||!tokenPattern.test(token))return reply(401,{},expired)
  const client=makeClient(env,area,token)
  const {data:identity,error:invalid}=await client.auth.getUser(token)
  if(invalid||!identity.user?.email_confirmed_at||identity.user.is_anonymous)return reply(401,{},expired)
  const [name,...fields]=endpoints[area][op]
  if(Object.keys(body).some(key=>!fields.includes(key)))return reply(400)
  for(const [key,value] of Object.entries(body)){
    if(value===null)continue
    if(key==='allowed'?typeof value!=='boolean':typeof value!=='string'||value.length>2000)return reply(400)
  }
  if(op==='preference'&&typeof body.allowed!=='boolean')return reply(400)
  if((op==='enquire'||(op==='preference'&&body.allowed))&&(!env.NOTICE||body.notice!==env.NOTICE))return reply(403)
  if((op==='register'||op==='decide')&&env.REVIEW!=='enabled')return reply(403)
  const args=Object.fromEntries(fields.map(key=>['p_'+key,body[key]??null]))
  const {data,error}=await client.rpc('casa_'+name,args)
  if(error)return reply(error.code==='42501'?403:409)
  return reply(200,{result:data})
}
export async function route(request,env,makeClient=clientFor){
  try{return await serve(request,env,makeClient)}catch{return reply(503)}
}
export default {fetch(request,env){return route(request,env)}}
