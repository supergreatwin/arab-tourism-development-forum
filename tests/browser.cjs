// Run with playwright-cli run-code --filename=tests/browser.cjs after opening
// the local root. Exercises both source URLs and Pages' extensionless routes.
async page => {
  const base = new URL(page.url()).origin
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base)) throw Error('Local QA only')
  const errors = []
  const assert = (ok, name) => { if (!ok) throw Error(name + ' at ' + page.url()) }
  const onError = e => errors.push(e.message)
  const onResponse = r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()) }
  const onRequest = req => { if (!req.url().startsWith(base+'/')) errors.push(req.url()) }
  const onLog = m => { if (m.type() === 'error') errors.push(m.text()) }
  page.on('pageerror', onError).on('response', onResponse).on('request', onRequest).on('console', onLog)
  page.setDefaultTimeout(4000)
  let journeys = 0, scans = 0
  try {
    await page.emulateMedia({reducedMotion:'reduce'})
    for (const [width,height] of [[390,844],[768,1024],[1440,900]]) {
      await page.setViewportSize({width,height})
      for (const lang of ['ar','en']) {
        const en = lang==='en', suffix = en ? '-en' : ''
        const direction = en ? 'ltr' : 'rtl'
        for (const dark of [false,true]) {
          const home = en ? '/en.html' : '/'
          await page.goto(base + home)
          if (await page.locator('html.dark').count() !== Number(dark)) await page.click('#theme')
          await page.evaluate(() => document.fonts.ready)
          const check = async () => {
            const layout = await page.evaluate(() => ({
              lang:document.documentElement.lang, dir:document.documentElement.dir,
              overflow:document.documentElement.scrollWidth - innerWidth,
              dark:document.documentElement.classList.contains('dark'),
              overlap:[...document.querySelectorAll('.nav a')].some(a => a.getBoundingClientRect().bottom > document.querySelector('header').getBoundingClientRect().bottom+1)
            }))
            assert(layout.lang===lang && layout.dir===direction && layout.dark===dark && !layout.overlap && layout.overflow<=1, JSON.stringify({layout,width,lang,dark}))
            assert(await page.locator('.nav-sponsorship').count()===1, 'duplicate link')
          }
          await check()
          await page.click('#toggle')
          assert(await page.locator('#menu').isVisible() && await page.locator('#menu a:focus').count()===1, 'menu focus')
          await page.keyboard.press('Escape')
          assert(await page.locator('#menu').isHidden() && await page.locator('#toggle:focus').count()===1,'menu Escape')
          if (width<=600) await page.click('#toggle')
          await page.click('.nav-sponsorship')
          await page.waitForURL(new RegExp('/sponsorship'+suffix+'(\\.html)?$'))
          await page.evaluate(() => document.fonts.ready)
          await check()
          assert(await page.locator('#partner-title').innerText()===(en?'Sponsorship':'الرعاية'),'title')
          assert(await page.locator('#sponsorship a[href^="mailto:"]').count()===1,'secretariat contact')
          assert(await page.locator('.nav-sponsorship[aria-current=page]').count()===1,'current page')
          await page.goto(base+'/sponsors'+suffix+'.html')
          await page.waitForURL(new RegExp('/sponsorship'+suffix+'(\\.html)?#sponsors$'))
          await page.waitForFunction(() => document.querySelector('#sponsors h2').getBoundingClientRect().top < innerHeight)
          await page.waitForFunction(() => document.querySelector('#language').hash === '#sponsors')
          await page.click('#language')
          await page.waitForURL(new RegExp('/sponsorship'+(en?'':'-en')+'(\\.html)?#sponsors$'))
          assert(await page.locator('html').getAttribute('lang')===(en?'ar':'en'),'language switch')
          journeys++
        }
        for (const name of ['forum','participation','speakers','subscription','requirements','legal','privacy','cookies']) {
          await page.goto(base+'/'+name+suffix+'.html')
          await page.evaluate(() => document.fonts.ready)
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth-innerWidth)
          assert(overflow<=1,'overflow '+overflow+'px at '+width)
          assert(await page.locator('.nav-sponsorship').count()===1,'single link')
          if (name==='cookies') {
            await page.click('#clear-appearance')
            assert(await page.locator('html.dark').count()===0,'theme reset')
          }
          if (name==='participation') {
            await page.click('#discussion summary')
            await page.waitForFunction(() => document.querySelector('#language').hash==='#discussion')
            await page.click('#language')
            await page.waitForSelector('#discussion[open]')
          }
          scans++
        }
      }
    }
    assert(errors.length===0,errors.slice(0,5).join(', '))
    return {journeys,scans,errors}
  } finally {
    await page.emulateMedia({reducedMotion:'no-preference'})
    page.off('pageerror', onError).off('response', onResponse).off('request', onRequest).off('console', onLog)
  }
}
