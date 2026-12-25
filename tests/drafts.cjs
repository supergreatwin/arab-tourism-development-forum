// Run locally on the Pages emulator. Inspect mailto links without opening an email app.
async page=>{
  const base=new URL(page.url()).origin
  if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(base))throw Error('Local preview only')
  const errors=[]
  const check=(ok,message)=>{if(!ok)throw Error(message+' '+page.url())}
  page.setDefaultTimeout(3200)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{
    if(!r.url().startsWith(base+'/')||r.method()!=='GET'||r.url().includes('example.invalid'))errors.push('Unexpected request')
  })
  await page.emulateMedia({reducedMotion:'reduce'})
  const go=async path=>{await page.goto(base+path);await page.evaluate(()=>document.fonts.ready)}
  const layout=async()=>{await page.waitForLoadState("load");await page.evaluate(()=>document.fonts.ready);check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Overflow")}
  const screen=async name=>page.screenshot({path:'output/playwright/'+name+'.png',fullPage:true})
  const readDraft=async expected=>{
    const href=await page.getAttribute('#compose','href')
    const draft=new URL(href)
    check(draft.protocol==='mailto:'&&draft.pathname==='wilibrahem@arado.org','Destination')
    check([...draft.searchParams].length===2&&draft.searchParams.get('body').includes(expected),'Message')
    check(!locationTest(page.url()),'External navigation')
  }
  const locationTest=url=>!url.startsWith(base+'/')||url.includes('example.invalid')
  for(const width of [375,1440]){
    await page.setViewportSize({width,height:width===375?812:920})
    for(const en of [false,true]){
      const suffix=en?'-en':''
      const mode=(en?'EN':'AR')+width
      await go(en?'/en':'/')
      await layout()
      check(await page.locator('.quick a').count()===3,'Homepage links')
      await screen('Home-'+mode)
      await page.click('.quick a[href*="newsletter"]')
      await layout()
      await screen('Newsletter-'+mode)
      await page.fill('[name=email]','user@example.invalid')
      await page.click('#mail-draft button')
      check(await page.locator('#draft-review').isHidden(),'Consent gate')
      await page.check('[name=consent]')
      await page.click('#mail-draft button')
      await readDraft(en?'subscribe me':'الاشتراك في نشرة')
      await page.click('#edit-letter')
      await page.selectOption('[name=topic]','unsubscribe')
      check(await page.locator('[name=consent]').isHidden(),'Unsubscribe path')
      await page.click('#mail-draft button')
      await readDraft(en?'unsubscribe':'إلغاء اشتراكي')
      await page.click('#toggle')
      await page.click('#menu .nav-portal')
      await layout()
      check(await page.locator('input').count()===0,'No sign-in collection')
      await page.click('a[href*="#sponsorship"]')
      check(await page.inputValue('[name=topic]')==='sponsorship','Portal topic')
      await layout()
      await screen('Enquiry-'+mode)
      await page.fill('[name=person]','Sample')
      await page.fill('[name=email]','visitor+forum@example.invalid')
      const payload='تجربة & <b>Sample</b> #?\nBcc: nobody@example.invalid'
      await page.fill('[name=message]',payload)
      await page.click('#mail-draft button')
      await readDraft('visitor+forum@example.invalid')
      check(await page.locator('#letter b').count()===0,'Plain text')
      await layout()
      await page.click('#edit-letter')
      check(await page.inputValue('[name=message]')===payload,'Edit preserves draft')
      await page.selectOption('[name=topic]','participation')
      await page.fill('[name=message]','ت'.repeat(650))
      await page.click('#mail-draft button')
      check(await page.locator('#compose').isHidden()&&!await page.getAttribute('#compose','href'),'Long mail fallback')
      await page.click('#copy-letter')
      await page.waitForFunction(()=>!!document.querySelector('#draft-status').textContent)
      await layout()
      await page.click('#theme')
      await page.click('#toggle')
      await page.click('#menu .nav-enquiry')
      check(await page.inputValue('[name=topic]')==='general','General topic')
      await layout()
      await page.click('#theme')
    }
  }
  check(!errors.length,errors.join(' '))
  return 'PASS bilingual forms, navigation, desktop and mobile, consent, opt-out, editing, escaping, copy fallback and no external requests'
}
