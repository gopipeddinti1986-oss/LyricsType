// Requires the actual deployed cloud stack. Uses two disposable test accounts, not
// real customer accounts. They are intentionally retained unless the owner approves cleanup.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const base=process.env.BASE_URL
if(!base)throw new Error('Set BASE_URL to the cloud-enabled deployment.')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox'],...(process.env.BROWSER_PROXY?{proxy:{server:process.env.BROWSER_PROXY,bypass:'localhost,127.0.0.1'}}:{})})
const tag=Date.now().toString(36)
const password=randomBytes(24).toString('base64url')+'A!1'
const emailA=`lyrictype-qa-${tag}-a@example.com`,emailB=`lyrictype-qa-${tag}-b@example.com`
const errors=[]
async function pageFor(){
  const p=await browser.newPage({viewport:{width:1280,height:900}})
  p.on('pageerror',e=>errors.push(e.message))
  return p
}
async function register(page,email,name){
  await page.goto(base+'/auth/register')
  await page.getByLabel('Username:').fill(name)
  await page.getByLabel('Email Address:').fill(email)
  await page.getByLabel('Password:').fill(password)
  await page.getByRole('button',{name:'Create Account',exact:true}).click()
  await page.waitForURL('**/dashboard',{timeout:45000})
  await page.getByText('Cloud synced · Refresh').waitFor({timeout:45000})
}
async function login(page,email){
  await page.goto(base+'/auth/login')
  await page.getByLabel('Email Address:').fill(email)
  await page.getByLabel('Password:').fill(password)
  await page.getByRole('button',{name:'Sign In',exact:true}).click()
  await page.waitForURL('**/dashboard',{timeout:45000})
  await page.getByText('Cloud synced · Refresh').waitFor({timeout:45000})
}
try {
  const a=await pageFor(),b=await pageFor()
  const health=await a.request.get(base+'/api/cloud')
  assert.equal(health.status(),200)
  assert.equal((await health.json()).database,true)
  const unauthorized=await a.request.post(base+'/api/cloud',{data:{action:'sync'}})
  assert.equal(unauthorized.status(),401)
  await register(a,emailA,'Race QA A')
  await a.reload()
  await a.getByText('Cloud synced · Refresh').waitFor({timeout:45000})
  await a.goto(base+'/settings')
  await a.getByText('Lavender Light',{exact:true}).click()
  await a.goto(base+'/songs')
  await a.getByRole('button',{name:'Add favorite'}).first().click()
  await a.getByRole('link',{name:/Morning Flow/}).click()
  const entry=a.getByRole('textbox',{name:'Type the active line here'})
  for(const line of ['A quiet morning starts with light','Find your pace and breathe','One small step is all we need','Keep moving to the beat'])await entry.pressSequentially(line,{delay:35})
  await a.waitForURL('**/results/**')
  await a.getByText('Session Complete!',{exact:true}).waitFor()
  if(process.env.REQUIRE_GROQ==='1')await a.getByText('Groq AI analysis',{exact:true}).waitFor({timeout:45000})
  await a.goto(base+'/dashboard')
  await a.getByText('Cloud synced · Refresh').waitFor({timeout:45000})
  const secondDevice=await pageFor()
  await login(secondDevice,emailA)
  await secondDevice.getByText('Morning Flow',{exact:true}).first().waitFor()
  assert.equal(await secondDevice.locator('html').getAttribute('data-theme'),'light')
  await secondDevice.goto(base+'/songs')
  await secondDevice.getByRole('button',{name:'Favorites',exact:true}).click()
  await secondDevice.getByRole('link',{name:/Morning Flow/}).waitFor()
  await register(b,emailB,'Race QA B')
  // Different account must never see the other account's completed history.
  assert.equal(await b.getByText('Morning Flow',{exact:true}).count(),0)
  await a.goto(base+'/multiplayer')
  await a.getByRole('button',{name:'Create room',exact:true}).click()
  const code=(await a.locator('span.font-mono.text-3xl').innerText()).trim()
  assert.match(code,/^[A-Z2-9]{8}$/)
  await b.goto(base+'/multiplayer')
  await b.getByLabel('Room code').fill(code)
  await b.getByRole('button',{name:'Join room',exact:true}).click()
  await a.getByText(/2\/8 players/).waitFor({timeout:30000})
  await a.getByRole('button',{name:'Start race',exact:true}).click()
  const target=await a.getByTestId('race-target').textContent()
  assert.ok(target)
  const inputA=a.getByLabel('Your typing'),inputB=b.getByLabel('Your typing')
  await inputA.waitFor();await inputB.waitFor()
  await Promise.all([inputA.pressSequentially(target,{delay:95}),inputB.pressSequentially(target,{delay:125})])
  await a.getByRole('heading',{name:'Final standings'}).waitFor({timeout:45000})
  await b.getByRole('heading',{name:'Final standings'}).waitFor({timeout:45000})
  assert.equal(await a.getByTestId('race-standings').getByText(/Finished ·/).count(),2)
  await a.goto(base+'/profile')
  await a.getByRole('button',{name:'Sign Out',exact:true}).click()
  await a.goto(base+'/multiplayer')
  await a.getByRole('heading',{name:'Sign in to race your friends'}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS: authenticated API, registration, session restoration, account-specific history and settings/favorites sync, two distinct users, real private race, and sign-out')
  if(process.env.REQUIRE_GROQ==='1')console.log('PASS: Groq response displayed in completed session')
} finally {await browser.close()}
