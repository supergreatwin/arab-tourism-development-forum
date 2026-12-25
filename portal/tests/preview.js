// Loopback-only UI fixture. No remote Auth calls, delivery or participant data.
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {project} from '../../database/tests/project.mjs'
import {route} from '../worker.js'
const origin='http://127.0.0.1:41793'
const hook={after(){}}
const paid=await project(hook,'paid'),pub=await project(hook,'public')
const projects={public:pub,paid}
const people={paid:new Map(),public:new Map()}
for(const [k,db] of Object.entries(projects))people[k].set('staff@example.invalid',db.admin)
await pub.db.exec("insert into casa_public.intake(notice,retention_days,enabled) values ('local-test',7,true)")
await paid.db.exec(`insert into casa_paid.packages values
 ('example-attendee','attendee','حضور الملتقى','Forum admission',true),
 ('example-sponsor','sponsor','رعاية الملتقى','Forum partnership',true);
 insert into casa_paid.resources(audience,category,body_ar,body_en,visible) values
 ('attendee','session','راجع محاور الملتقى وتعرّف على المتحدثين قبل اختيار الجلسات.','Explore the forum themes and speakers before choosing sessions.',true),
 ('sponsor','benefit','راجع اسم مؤسستك وبيانات ممثلها قبل اعتماد مواد الرعاية.','Check your organisation and representative details before approving sponsor materials.',true);`)
for(const k of ['attendee','sponsor']){
  const email=k+'@example.invalid',who=await paid.user(email)
  people.paid.set(email,who)
  const id=await paid.rpc(paid.admin,'register','example-'+k,email,k==='attendee'?'سلمى ناصر':'Leila Idrissi',k==='sponsor'?'Atlas Example':null)
  for(const act of ['submit','verified','approve','activate'])await paid.rpc(paid.admin,'decide',id,act,k+'-test',who.sub)
}
people.paid.set('pending@example.invalid',await paid.user('pending@example.invalid'))
people.public.set('visitor@example.invalid',await pub.user('visitor@example.invalid'))
const sessions=new Map()
const env={OPEN:'enabled',REVIEW:'enabled',PUBLIC:'https://aaaaaaaaaaaaaaaaaaaa.supabase.co',
 PAID:'https://bbbbbbbbbbbbbbbbbbbb.supabase.co',PUBLIC_KEY:'sb_publishable_fixtureA',PAID_KEY:'sb_publishable_fixtureB',
 TURNSTILE_SITE_KEY:'fixture',ORIGIN:'https://preview.invalid',NOTICE:'local-test',LIMIT:{limit:async()=>({success:true})}}
const identity={email_confirmed_at:'2026-12-01'}
function adapter(_,area,token){
  const person=sessions.get(token)
  return {auth:{
    signInWithOtp:async()=>({error:null}),
    verifyOtp:async({email,token:code})=>{
      const who=people[area].get(email)
      if(!who||code!=='123456')return {error:true}
      const value='fixture.'+randomUUID()+'.local'
      sessions.set(value,{area,who})
      return {data:{session:{access_token:value,expires_in:900},user:identity}}
    },
    admin:{signOut:async key=>{sessions.delete(key);return {error:null}}},
    getUser:async()=>person?.area===area?{data:{user:identity}}:{error:true}
  },rpc:async(name,args)=>{
    try{return {data:await projects[area].rpc(person.who,name.slice(5),...Object.values(args))}}
    catch(e){return {error:{code:e.code}}}
  }}
}
const mime={css:'text/css',js:'text/javascript',html:'text/html',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',webp:'image/webp'}
let queue=Promise.resolve()
async function serve(req,res){
  if(req.headers.host!=='127.0.0.1:41793')throw Error()
  const path=new URL(req.url,origin).pathname
  if(path.startsWith('/portal/api/')){
    if(req.headers.origin!==origin||req.method!=='POST')throw Error()
    let body=''
    for await(const chunk of req){body+=chunk;if(body.length>12288)throw Error()}
    const headers={Origin:env.ORIGIN,'Content-Type':req.headers['content-type'],'X-Casa':req.headers['x-casa'],
      'CF-Connecting-IP':'127.0.0.1',Cookie:(req.headers.cookie||'').replaceAll('fixture-','__Host-casa-')}
    const result=await route(new Request(env.ORIGIN+path,{method:'POST',body,headers}),env,adapter)
    const data=await result.json()
    if(path.endsWith('/settings'))data.preview=true
    const out={'Content-Type':'application/json','Cache-Control':'no-store'}
    if(result.headers.has('set-cookie'))out['Set-Cookie']=result.headers.get('set-cookie').replace('__Host-casa-','fixture-').replace('; Secure','')
    res.writeHead(result.status,out);res.end(JSON.stringify(data));return
  }
  let file
  if(path==='/portal/'||path==='/portal')file='web/index.html'
  else if(/^\/portal\/portal\.(css|js)$/.test(path))file='web/'+path.split('/').pop()
  else if(/^\/(?:assets\/[a-zA-Z0-9_/-]+\.[a-z0-9]+|styles.css|main.js)$/.test(path))file='../dist'+path
  else if(/^\/[a-z-]*$/.test(path))file='../dist'+(path==='/'?'/index':path)+'.html'
  else throw Error()
  const buf=await readFile(new URL('../'+file,import.meta.url))
  res.writeHead(200,{'Content-Type':mime[file.split('.').pop()],'Cache-Control':'no-store'})
  res.end(buf)
}
http.createServer((req,res)=>{queue=queue.then(()=>serve(req,res)).catch(()=>{res.writeHead(404);res.end()})})
 .listen(41793,'127.0.0.1',()=>console.log(origin+'/portal/'))
