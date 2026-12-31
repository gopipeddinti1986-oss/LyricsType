// Browser smoke test; run with an installed Playwright and a running preview.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] })
const page = await browser.newPage({viewport:{width:1280,height:800}})
const pageErrors = []
page.on('pageerror',error=>pageErrors.push(error.message))
try {
  await page.goto(base + '/songs')
  await page.getByRole('heading',{name:'Song Catalog'}).waitFor()
  assert.equal(await page.getByRole('link',{name:/Morning Flow/}).count(),1)
  await page.getByRole('button',{name:'Add favorite'}).first().click()
  await page.getByRole('button',{name:'Favorites',exact:true}).click()
  assert.equal(await page.getByRole('link',{name:/Morning Flow/}).count(),1)
  await page.getByRole('link',{name:/Morning Flow/}).click()
  const input = page.getByRole('textbox',{name:'Type the active line here'})
  await input.waitFor()
  const audio = page.locator('audio')
  await audio.evaluate(a => a.play())
  await page.waitForTimeout(750)
  assert.ok(await audio.evaluate(a=>a.currentTime>0))
  await audio.evaluate(a=>a.pause())
  for (const line of ['A quiet morning starts with light','Find your pace and breathe','One small step is all we need','Keep moving to the beat']) {
    await input.pressSequentially(line,{delay:7})
  }
  await page.waitForURL('**/results/**')
  assert.ok(await page.getByText('100%',{exact:true}).count()>0)
  const stats = await page.evaluate(()=>JSON.parse(localStorage.getItem('lyricstype_sessions')))
  assert.equal(stats[0].metrics.completionRate,100)
  assert.equal(stats[0].metrics.errorsCount,0)
  assert.equal(stats[0].metrics.correctChars,stats[0].metrics.totalTypedChars)
  await page.goto(base+'/dashboard')
  await page.getByText('Morning Flow',{exact:true}).first().waitFor()
  await page.goto(base+'/settings')
  await page.getByText('Lavender Light',{exact:true}).click()
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
  await page.reload()
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
  await page.goto(base+'/multiplayer')
  await page.getByText('Live races are not available yet').waitFor()
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'/play/morning-flow')
  await input.waitFor()
  const width = await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}))
  assert.equal(width.scroll,width.client,'mobile horizontal overflow')
  assert.deepEqual(pageErrors,[])
  console.log('PASS: catalogue, favorites, original audio playback, typing results, history, theme persistence, offline gate, mobile overflow, runtime errors')
} finally {await browser.close()}
