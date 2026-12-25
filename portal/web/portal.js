const el=id=>document.getElementById(id)
const main=el('content'),status=el('status')
let english=new URLSearchParams(location.search).get('lang')==='en'
let area='paid',phase='start',email='',settings={},data=null,timer,busy=false
const t=(ar,en)=>english?en:ar
const publicArea=()=>area==='public'
const node=(tag,txt,cls)=>{
  const n=document.createElement(tag)
  if(txt!=null)n.textContent=txt
  if(cls)n.className=cls
  return n
}
const p=(txt,cls)=>node('p',txt,cls), title=txt=>node('h2',txt)
const h1=txt=>node('h1',txt)
const block=(...els)=>{const n=node('section',null,'block');n.append(...els);return n}
const row=(...els)=>{const n=node('div',null,'row');n.append(...els);return n}
const link=(txt,url)=>{const a=node('a',txt);a.href=url;return a}
const names={
 attendee:['مشارك','Attendee'],sponsor:['راعٍ','Sponsor'],visitor:['زائر','Visitor'],
 active:['نشط','Active'],pending:['قيد الانتظار','Pending'],approved:['مقبول','Approved'],
 suspended:['معلّق','Suspended'],rejected:['مرفوض','Rejected'],revoked:['ملغى','Revoked'],
 verified:['تم التحقق','Verified'],unpaid:['لم يُدفع','Unpaid'],pending_verification:['قيد التحقق','Under review'],
 refunded:['مسترد','Refunded'],disputed:['محل نزاع','Disputed'],failed:['فشل الدفع','Failed'],
 new:['جديد','New'],qualified:['مؤهل','Qualified'],referred:['مُحال','Referred'],converted:['تم التسجيل','Converted'],closed:['مغلق','Closed'],
 general:['استفسار عام','General enquiry'],participation:['المشاركة','Participation'],sponsorship:['الرعاية','Sponsorship'],
 media:['الإعلام','Media'],feedback:['ملاحظات','Feedback'],newsletter:['النشرة البريدية','Newsletter'],
 handoff:['نقل بيانات الطلب لفريق التسجيل','Share this enquiry with registration staff'],interest:['إبداء الاهتمام','Expression of interest'],
 submit:['إرسال للمراجعة','Submit for review'],approve:['اعتماد الطلب','Approve application'],activate:['تفعيل','Activate'],
 suspend:['تعليق','Suspend'],revoke:['إلغاء نهائي','Permanently revoke'],reject:['رفض الطلب','Reject application']
}
const label=k=>Object.hasOwn(names,k)?t(...names[k]):k
const labels={email:()=>t('البريد الإلكتروني','Email address'),person:()=>t('الاسم الكامل','Full name'),org:()=>t('المؤسسة','Organisation')}
function field(key,caption,options={}){
  const wrap=node('label',caption)
  const f=node(options.choices?'select':options.long?'textarea':'input')
  if(options.choices)for(const [value,txt] of options.choices)f.append(new Option(txt,value))
  else if(!options.long)f.type=options.type||'text'
  f.name=key;f.required=!options.optional;f.autocomplete=options.autocomplete||'off'
  if(!options.choices)f.maxLength=options.max||120
  if(options.value)f.value=options.value
  if(options.pattern)f.pattern=options.pattern
  if(options.digits)f.inputMode='numeric'
  f.dir=options.ltr?'ltr':'auto'
  wrap.append(f)
  return wrap
}
function summary(pairs){
  const dl=node('dl')
  for(const [key,val] of pairs)if(val!==null&&val!==undefined&&val!==''){
    const dd=node('dd',val);dd.dir='auto';dl.append(node('dt',key),dd)
  }
  return dl
}
function button(txt,fn,cls){
  const b=node('button',txt,cls);b.type='button'
  b.onclick=()=>run(fn)
  return b
}
function form(fields,txt,fn){
  const f=node('form'),submit=node('button',txt,'primary')
  submit.type='submit'
  f.append(...fields,submit)
  f.onsubmit=e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(f));run(()=>fn(fields))}
  return f
}
function message(txt){status.textContent=txt;status.scrollIntoView({block:'nearest'})}
async function run(fn){
  if(busy)return
  busy=true;status.textContent=''
  const controls=[...document.querySelectorAll('button')].filter(b=>!b.disabled)
  controls.forEach(b=>b.disabled=true)
  try{await fn()}catch(e){
    if(e.status===401&&phase==='dashboard'){await reset();message(t('انتهت الجلسة. سجّل الدخول مجددًا.','Session expired. Sign in again.'))}
    else {
      message(e.status===429?t('انتظر قليلًا ثم أعد المحاولة.','Please wait before trying again.'):
        e.status===401?t('تحقق من الرمز أو اطلب رمزًا جديدًا.','Check the code or request a new one.'):
        e.status===409?t('تعذّر حفظ التغيير. راجع الحالة والبيانات.','Unable to save. Check the status and details.'):
        t('تعذّر إكمال الطلب. حاول مجددًا.','Unable to complete the request. Please try again.'))
      if(phase==='start'&&window.turnstile)window.turnstile.reset()
    }
  }finally{busy=false;controls.forEach(b=>b.disabled=false)}
}
async function api(op,body={}){
  const res=await fetch('/portal/api/'+area+'/'+op,{method:'POST',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json','X-Casa':'portal'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
  if(!res.ok)throw Object.assign(Error(),{status:res.status})
  return res.json()
}
let widget
function captcha(n){
  if(settings.preview)return
  const show=()=>{
    if(n.isConnected)widget=window.turnstile.render(n,{sitekey:settings.siteKey,language:t('ar','en'),size:'flexible',theme:'auto'})
  }
  if(window.turnstile)queueMicrotask(show)
  else{
    let script=el('turnstile-loader')
    if(!script){
      script=node('script');script.id='turnstile-loader'
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      document.head.append(script)
    }
    script.addEventListener('load',show,{once:true})
  }
}
function frame(){
  document.documentElement.lang=t('ar','en')
  document.documentElement.dir=t('rtl','ltr')
  document.title=t('بوابة الملتقى','Forum portal')+' | CASA 2027'
  el('home').href=t('/','/en')
  el('brand1').textContent=t('الملتقى العربي','Arab Tourism')
  el('brand2').textContent=t('للتنمية السياحية','Development Forum')
  el('theme').setAttribute('aria-label',t('تغيير المظهر','Change appearance'))
  el('language').textContent=t('English','العربية')
  el('language').lang=t('en','ar')
  el('logout').textContent=t('خروج','Sign out')
  el('logout').hidden=phase!=='dashboard'
  el('sandbox').hidden=!settings.preview
  el('sandbox').textContent=t('معاينة محلية ببيانات تجريبية فقط · لا تُرسل رسائل','Local preview · Fictional records only · No email is sent')
}
function render(){
  if(widget!==undefined&&window.turnstile){window.turnstile.remove(widget);widget=undefined}
  frame();main.replaceChildren()
  if(phase==='dashboard')dashboard()
  else entrance()
  el('main').focus({preventScroll:true})
}
function entrance(){
  const wrap=node('div',null,'entrance'),left=node('section'),photo=node('figure'),img=node('img')
  img.src='/assets/corniche.jpg';img.alt=t('ساحل الدار البيضاء ومسجد الحسن الثاني','Casablanca coast and Hassan II Mosque')
  photo.append(img);wrap.append(left,photo);main.append(wrap)
  left.append(p(t('الدار البيضاء · ٢٠٢٧','Casablanca · 2027'),'eyebrow'))
  if(phase==='closed'){
    left.append(h1(t('بوابة الملتقى','Forum portal')),p(t('البوابة غير متاحة حاليًا. يمكنك تصفح تفاصيل الملتقى دون تسجيل.','The portal is currently unavailable. You can browse the forum without signing in.')),
      row(link(t('العودة للملتقى','Return to the forum'),t('/','/en'))))
    return
  }
  if(phase==='code'){
    left.append(h1(t('رمز الدخول','Check your email')),
      p(t('إذا كان حسابك مؤهلًا، سيصلك رمز على البريد التالي','If your account is eligible, a code will arrive at the following address.'),'subline'),p(email))
    const otp=field('code',t('رمز البريد الإلكتروني','Email code'),{digits:true,ltr:true,max:10,pattern:'[0-9]{6,10}',autocomplete:'one-time-code'})
    const totp=field('totp',t('رمز تطبيق المصادقة للحسابات المفعلة فقط','Authenticator code, if enrolled'),{optional:true,digits:true,ltr:true,max:6,pattern:'[0-9]{6}'})
    left.append(form([otp,totp],t('تسجيل الدخول','Sign in'),async values=>{
      const response=await api('verify',{email,...values})
      clearTimeout(timer)
      timer=setTimeout(()=>run(logout),response.seconds*1000)
      await load()
    }),button(t('طلب رمز آخر','Request another code'),()=>{phase='start';render()}))
    return
  }
  left.append(h1(t('بوابة الملتقى','Forum portal')))
  const group=node('div',null,'switch')
  for(const [key,txt] of [['paid',t('المشاركون والرعاة','Attendees & sponsors')],['public',t('الزوّار','Visitors')]]){
    const b=button(txt,()=>key===area?undefined:reset(key));b.setAttribute('aria-pressed',String(key===area));group.append(b)
  }
  left.append(group,p(publicArea()?(settings.notice?t('أنشئ حسابًا أو سجّل دخولك لمتابعة استفساراتك واختيار ما يصلك من رسائل.','Register or sign in to track enquiries and choose which updates you receive.'):t('للحسابات القائمة فقط. التسجيل مغلق حاليًا.','Existing accounts only. Registration is currently closed.')):
    t('استخدم البريد المرتبط بدعوتك بعد تأكيد المشاركة أو الرعاية.','Use the email on your invitation once your participation or sponsorship has been confirmed.'),'subline'))
  const challenge=node('div',null,'challenge')
  const address=field('email',labels.email(),{type:'email',max:254,ltr:true,autocomplete:'email',value:email})
  left.append(form([address,challenge],t('إرسال رمز الدخول','Send sign-in code'),async fields=>{
    const proof=settings.preview?'preview':fields['cf-turnstile-response']
    if(!proof){message(t('أكمل التحقق أولًا.','Complete verification first.'));return}
    await api('send',{email:fields.email,captcha:proof})
    email=fields.email;phase='code';render()
  }))
  captcha(challenge)
  left.append(row(link(t('تصفح البرنامج','Explore the programme'),t('/forum#programme','/forum-en#programme')),
    link(t('الخصوصية','Privacy'),t('/privacy','/privacy-en'))))
}
async function reset(next=area){
  area=next;email='';phase='start';data=null;settings={}
  clearTimeout(timer)
  try{settings=await api('settings')}catch{phase='closed'}
  render()
}
async function load(){
  const {result}=await api('read')
  data=result;phase='dashboard';email='';render()
  window.scrollTo(0,0)
}
async function logout(){
  let failed=false
  try{await api('logout')}catch{failed=true}
  await reset()
  if(failed)message(t('تعذر تأكيد إنهاء جميع الجلسات. أغلق المتصفح وتواصل مع الدعم.','Could not confirm global sign-out. Close the browser and contact support.'))
}
async function save(op,fields){
  await api(op,fields)
  await load()
  message(t('تم حفظ التغيير.','Changes saved.'))
}
const personField=value=>field('person',labels.person(),{value})
const orgField=(value,optional)=>field('org',labels.org(),{max:180,value,optional})
function dashboard(){
  const top=node('section'),cols=node('div',null,'columns'),a=node('section'),b=node('section')
  cols.append(a,b);main.append(top,cols)
  const role=data.admin?t('إدارة الملتقى','Administration'):publicArea()?t('حساب الزائر','Visitor account'):
    data.applications.length===1&&data.applications[0].kind==='sponsor'?t('بوابة الرعاة','Sponsor portal'):t('بوابة المشاركة','Participation')
  top.append(p(t('الدار البيضاء · ٢٠٢٧','Casablanca · 2027'),'eyebrow'),h1(role))
  if(data.admin)admin(a,b)
  else if(publicArea())visitor(a,b)
  else participant(a,b)
  b.append(block(title(t('روابط الملتقى','Forum links')),row(
    link(t('المحاور','Programme'),t('/forum#programme','/forum-en#programme')),
    link(t('المتحدثون','Speakers'),t('/speakers','/speakers-en')),
    link(t('الدعم','Support'),'mailto:wilibrahem@arado.org'))))
}
function participant(a,b){
  if(!data.applications.length)a.append(block(title(t('لا يوجد تسجيل نشط','No active registration')),
    p(t('تحتاج المشاركة إلى تأكيد السداد واعتماد الحساب. تواصل مع السكرتارية لمراجعة طلبك.','Access requires a verified payment and an approved account. Contact the secretariat to check your application.'))))
  for(const app of data.applications){
    const plan=data.packages.find(x=>x.code===app.package)
    const edit=node('details')
    edit.append(node('summary',t('تعديل الملف الشخصي','Edit profile')),
      form([personField(app.person),orgField(app.organisation,app.kind!=='sponsor')],
        t('حفظ البيانات','Save profile'),fields=>save('profile',{id:app.id,...fields})))
    a.append(block(title(app.person),summary([[t('الصفة','Role'),label(app.kind)],[labels.org(),app.organisation],
      [t('الباقة','Package'),plan?.[t('name_ar','name_en')]],
      [t('التسجيل','Registration'),label(app.account)],[t('السداد','Payment'),label(app.payment)]]),edit))
  }
  if(data.resources.length){
    b.append(block(title(t('مستجدات الملتقى','Forum updates'))))
    for(const item of data.resources)b.append(block(p(item[t('body_ar','body_en')])))
  }
}
function visitor(a,b){
  const profile=data.profiles[0]
  const categories=['general','interest','participation','sponsorship','media','feedback','newsletter'].filter(k=>!data.leads.some(l=>l.category===k))
  if(settings.notice&&categories.length){
    const check=field('ack',t('قرأت إشعار الخصوصية','I have read the privacy notice'),{type:'checkbox'})
    check.className='ack'
    a.append(block(title(t('استفسار جديد','New enquiry')),form([
      personField(profile?.person),field('category',t('الموضوع','Topic'),{choices:categories.map(k=>[k,label(k)])}),
      field('request',t('الرسالة','Message'),{long:true,max:2000}),link(t('إشعار الخصوصية','Privacy notice'),t('/privacy','/privacy-en')),check],
      t('إرسال الاستفسار','Submit enquiry'),({person,category,request})=>save('enquire',{person,category,request,locale:t('ar','en'),notice:settings.notice}))))
  }else if(!settings.notice)a.append(block(p(t('استقبال الاستفسارات متوقف حاليًا.','Enquiries are currently closed.'))))
  b.append(block(title(t('استفساراتي','My enquiries'))))
  if(!data.leads.length)b.append(p(t('لا توجد استفسارات بعد.','No enquiries yet.')))
  for(const lead of data.leads)b.append(block(summary([[label(lead.category),label(lead.stage)]]),p(lead.request)))
  if(profile){
    const choices=block(title(t('تفضيلات التواصل','Preferences')))
    for(const purpose of ['newsletter','handoff']){
      const on=data.preferences.some(v=>v.purpose===purpose&&v.allowed)
      if(settings.notice||on)choices.append(row(p(label(purpose)),
        button(on?t('سحب الموافقة','Withdraw consent'):t('أوافق','Opt in'),
          ()=>save('preference',{purpose,allowed:!on,notice:settings.notice}))))
    }
    a.append(choices)
  }
}
function confirmChange(question){
  const dialog=node('dialog')
  dialog.setAttribute('aria-labelledby','decision-prompt')
  const prompt=p(question);prompt.id='decision-prompt'
  const cancel=node('button',t('إلغاء','Cancel'))
  const accept=node('button',t('تأكيد','Confirm'),'primary')
  cancel.type=accept.type='button'
  cancel.onclick=()=>dialog.close('no')
  accept.onclick=()=>dialog.close('yes')
  dialog.append(prompt,row(cancel,accept));main.append(dialog)
  return new Promise(resolve=>{
    dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==='yes')}
    dialog.showModal()
  })
}
function admin(a,b){
  if(publicArea()){
    a.append(block(title(t('طلبات الزوّار','Visitor requests'))))
    for(const lead of data.leads){
      const v=data.profiles.find(p=>p.user_id===lead.owner_id)
      const allowed=data.preferences.some(r=>r.owner_id===lead.owner_id&&r.purpose==='handoff'&&r.allowed&&r.notice===settings.notice)
      const next=lead.stage==='new'?['qualified','closed']:lead.stage==='qualified'?
        (allowed&&['sponsorship','participation'].includes(lead.category)?['referred','closed']:['closed']):
        lead.stage==='referred'?['converted','closed']:[]
      a.append(block(title(v?.person),p(v?.email),p(lead.request),summary([[label(lead.category),label(lead.stage)],
        [t('مرجع الإحالة','Referral reference'),lead.transfer_ref]]),row(...next.map(stage=>button(label(stage),async()=>{
          if(await confirmChange(t('تأكيد تغيير حالة الطلب؟','Confirm this change to the request?')))
            return save('review',{id:lead.id,stage,ref:lead.transfer_ref})
        })))))
    }
    b.append(block(title(t('إحالة الطلبات','Referrals')),p(t('راجع إذن نقل البيانات قبل الإحالة. أكّد التحويل بعد اعتماد التسجيل في النظام المنفصل.','Check transfer permission before referral. Mark a conversion only after the separate registration has been confirmed.'))))
    return
  }
  const plans=data.packages.filter(plan=>plan.enabled)
  b.append(block(title(t('تسجيل طلب','Record an application'))))
  if(!plans.length)b.append(p(t('لا توجد باقات معتمدة.','No approved packages.')))
  else b.append(form([field('package',t('الباقة','Package'),{choices:plans.map(x=>[x.code,x[t('name_ar','name_en')]])}),
    personField(),field('email',labels.email(),{type:'email',max:254,ltr:true}),orgField('',true),
    field('ref',t('مرجع الإحالة إن وجد','Referral ID, if applicable'),{optional:true,ltr:true})],
    t('تسجيل الطلب','Record application'),fields=>save('register',{...fields,ref:fields.ref||null,org:fields.org||null})))
  a.append(block(title(t('طلبات المشاركة والرعاية','Applications'))))
  for(const app of data.applications){
    const actions=[]
    if(app.account==='pending'){
      if(['unpaid','failed'].includes(app.payment))actions.push('submit')
      if(app.payment==='pending_verification')actions.push('verified','failed')
      if(app.payment==='verified')actions.push('approve')
      actions.push('reject')
    }
    if(['approved','suspended'].includes(app.account)&&app.payment==='verified')actions.push('activate')
    if(['active','approved'].includes(app.account))actions.push('suspend')
    if(!['revoked','rejected'].includes(app.account))actions.push('revoke')
    if(app.payment==='verified')actions.push('disputed','refunded')
    if(app.payment==='disputed')actions.push('refunded')
    const part=block(title(app.person),p(app.email),summary([[label(app.kind),app.package],[labels.org(),app.organisation],
      [t('الحساب','Account'),label(app.account)],[t('السداد','Payment'),label(app.payment)]]))
    if(actions.length){
      const d=node('details')
      const decision=field('action',t('الإجراء','Decision'),{choices:actions.map(k=>[k,label(k)])})
      const ref=field('reference',t('مرجع القيد المالي المؤكّد','Verified ledger event reference'),{ltr:true})
      const user=field('user',t('معرّف المستخدم المؤكّد','Confirmed user UUID'),{ltr:true})
      const sync=()=>{
        const action=decision.lastChild.value
        ref.hidden=ref.lastChild.disabled=!['verified','failed','refunded','disputed'].includes(action)
        user.hidden=user.lastChild.disabled=action!=='activate'
      }
      decision.lastChild.onchange=sync;sync()
      d.append(node('summary',t('مراجعة الطلب','Review application')),
        p(t('تحقق من السجل المالي المستقل قبل تأكيد السداد. لا تُدخل أي بيانات بطاقات.','Verify the independent ledger before confirming payment. Never enter card details.'),'notice'),
        form([decision,ref,user],t('تأكيد القرار','Record decision'),async fields=>{
          if(await confirmChange(label(fields.action)+' — '+app.person+'?'))return save('decide',{id:app.id,...fields})
        }))
      part.append(d)
    }
    a.append(part)
  }
}
el('language').onclick=()=>{english=!english;status.textContent='';render()}
el('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('dark')
  try{localStorage.setItem('forum-appearance',dark?'dark':'light')}catch{}
}
el('logout').onclick=()=>run(logout)
try{document.documentElement.classList.toggle('dark',localStorage.getItem('forum-appearance')==='dark')}catch{}
window.addEventListener('pagehide',()=>{main.replaceChildren();data=null;email='';status.textContent=''})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
await reset()
