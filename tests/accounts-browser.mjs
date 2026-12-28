// Exercise the actual release bundle, a throwaway launcher and separate Chrome profiles.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { startServer } from '../server/revline.mjs'
import { initial } from '../src/economy.js'

const dir = await mkdtemp(join(tmpdir(), 'revline-browser-'))
const service = await startServer({ port: 0, dataDir: dir })
const { url } = service
let browser
const errors = []
let page
const $ = s => page.locator(s).first()
const cmd = id => $('[data-do="' + id + '"]:visible').click()
const player = id => $('[data-profile="' + id + '"]').click()
const signedIn = () => $('.driver-button[data-sync=saved]').waitFor()
const guestMode = () => $('.driver-button[data-sync=guest]').waitFor()
const guestState = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
const current = () =>
  page.evaluate(async () => (await fetch('/api/session', { headers: { 'X-Revline': '1' } })).json())
const submit = () => $('.player-panel form button[type=submit]').click()
const shot = name =>
  page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-accounts-' + name + '.png') })
const user = 'CanyonCrew',
  pass = randomUUID()
function track(p) {
  page = p
  page.setDefaultTimeout(18000)
  p.on('pageerror', e => errors.push(e.stack.slice(0, 220)))
  p.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource'))
      errors.push(msg.text().slice(0, 220))
  })
  p.on('request', r => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== url) errors.push('External request')
  })
}
async function credentials(name, create = false, password = pass) {
  await $('[name=username]').fill(name)
  await $('[name=password]').fill(password)
  if (create) await $('[name=confirm]').fill(password)
}
async function rename(name) {
  await cmd('customize')
  await $('#garage-name').fill(name)
  await cmd('rename')
}
async function signOut() {
  await cmd('account')
  await player('logout')
  await guestMode()
}
async function importFile(file) {
  const picker = page.waitForEvent('filechooser')
  await player('import')
  await (await picker).setFiles(file)
}
try {
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader']
  })
  const portable = join(dir, 'Revline.html')
  const original = await readFile(new URL('../Revline.html', import.meta.url), 'utf8')
  assert(original.includes('http://127.0.0.1:43871'))
  await writeFile(portable, original.replaceAll('http://127.0.0.1:43871', url))
  const desktop = { width: 1440, height: 900 }
  track(await (await browser.newContext({ viewport: desktop })).newPage())
  const file = page
  const http = []
  file.on('request', r => {
    if (/^https?:/.test(r.url())) http.push(r.url())
  })
  await file.goto(pathToFileURL(portable).href)
  await rename('Coast Racing')
  await cmd('select:2')
  await cmd('settings')
  await cmd('guide')
  if (/dynamic/i.test(await $('[data-do=motion]').innerText())) await cmd('motion')
  await file.reload()
  await guestMode()
  const guest = await guestState()
  assert.equal(
    guest.steadyCamera ?? (await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)),
    true
  )
  assert.equal(guest.racingLine, false)
  assert.equal(guest.name, 'Coast Racing')
  assert.equal(guest.selected, 2)
  await cmd('account')
  await shot('portable')
  assert.deepEqual(http, [])
  const opened = file.waitForEvent('popup')
  await player('create')
  track(await opened)
  await $('.player-panel form').waitFor()
  assert.match(await $('.copy-progress').innerText(), /Coast Racing/)
  assert.equal(await guestState(), null)
  await shot('create')
  await credentials(user, true)
  await $('[name=confirm]').fill('wrong')
  await submit()
  await $('.player-panel [role=alert]:not(:empty)').waitFor()
  assert.match(await $('.player-panel [role=alert]').innerText(), /match/)
  await $('[name=confirm]').fill(pass)
  await submit()
  await signedIn()
  assert.deepEqual((await current()).state, guest)
  assert.deepEqual(await file.evaluate(() => JSON.parse(localStorage.getItem('revline-v1'))), guest)
  await file.close()
  console.log('Guest reload, offline profile, opt-in transfer and registration passed')
  await cmd('select:0')
  await cmd('customize')
  await cmd('tool:laptop')
  await $('#garage-name').fill('Summit Works')
  await cmd('rename')
  await cmd('go:workshop')
  await cmd('tab:Parts')
  await cmd('part:cooling')
  await cmd('review')
  await cmd('commit')
  await cmd('go:dealer')
  await cmd('inspect:sxt')
  await cmd('shell:sxt')
  await cmd('allbase')
  await cmd('go:academy')
  for (const id of ['topic:A1', 'case:A1-1', 'check:0', 'check:1'])
    await $('[data-study="' + id + '"]').click()
  await page.getByRole('button', { name: /Exhaust valve sealing/ }).click()
  await $('[data-study=next]').click()
  await page.getByRole('button', { name: /Cylinder 3 now holds/ }).click()
  await $('[data-study=next]').click()
  await cmd('go:garage')
  await cmd('select:0')
  await signedIn()
  const beforeRace = (await current()).state
  await cmd('go:race')
  await cmd('event:drag')
  await cmd('level:0')
  await cmd('mode:solo')
  await signedIn()
  // Speed up frame delivery only. Revline still runs all its physics ticks.
  await page.evaluate(() => {
    const frame = window.requestAnimationFrame.bind(window)
    let t
    window.requestAnimationFrame = fn =>
      frame(now => {
        if (!document.querySelector('#drive')) return fn(now)
        t = (t ?? now) + 180
        return fn(t)
      })
  })
  await cmd('start')
  await $('#drive canvas').waitFor()
  await page.keyboard.down('w')
  await $('#rmodal:not([hidden])').waitFor({ timeout: 70000 })
  await page.keyboard.up('w')
  assert.match(await $('#rmodal').innerText(), /Earnings/)
  await cmd('garage')
  await signedIn()
  const built = (await current()).state
  assert.equal(built.starts, 1)
  assert.equal(built.balance, beforeRace.balance + built.earned)
  assert(built.earned > 0)
  assert(built.fleet[0].best['drag/0/0/0'] > 0)
  assert.equal(built.fleet[0].tireWear.stock.length, 4)
  console.log('Account race result, earnings, tire wear and personal best saved')
  assert.equal(built.name, 'Summit Works')
  assert(built.tools.includes('laptop'))
  assert(built.fleet[0].build.parts.includes('cooling'))
  assert(built.balance < guest.balance)
  assert.equal(built.fleet.length, 5)
  assert(built.fleet[4].draft)
  assert.equal(built.academy.scores['A1-1'], 100)
  assert.equal(await guestState(), null)
  await page.reload()
  await signedIn()
  assert.match(await $('.collection').innerText(), /Summit Works/i)
  await cmd('settings')
  assert.match(await $('[data-do=motion]').innerText(), /steady/i)
  assert.match(await $('[data-do=guide]').innerText(), /off/i)
  await cmd('close')
  console.log('Driving preferences survived reload and transfer to an account')
  await cmd('account')
  await shot('profile')
  const download = page.waitForEvent('download')
  await player('export')
  const backup = join(dir, 'backup.json')
  await (await download).saveAs(backup)
  assert.deepEqual(JSON.parse(await readFile(backup)), built)
  await player('logout')
  await guestMode()
  assert.equal((await current()).accountId, null)
  await rename('Local driver')
  const local = await guestState()
  assert.equal(local.fleet.length, 4)
  await cmd('account')
  await shot('guest')
  await importFile({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"fleet":[]}') })
  await $('.player-panel [role=alert]:not(:empty)').waitFor()
  assert.equal(await $('.player-panel [data-profile=replace]').count(), 0)
  await importFile(backup)
  await player('home')
  assert.deepEqual(await guestState(), local)
  await player('create')
  await credentials(user, true)
  await submit()
  await $('.player-panel [role=alert]:not(:empty)').waitFor()
  assert.match(await $('.player-panel [role=alert]').innerText(), /taken/)
  await $('[name=username]').fill('SecondDriver')
  await $('[name=copy]').uncheck()
  await submit()
  await signedIn()
  assert.deepEqual((await current()).state, initial())
  await cmd('account')
  await importFile(backup)
  await player('replace')
  await $('.player-panel').waitFor({ state: 'detached' })
  assert.deepEqual((await current()).state, built)
  await signOut()
  assert.deepEqual(await guestState(), local)
  console.log(
    'Tools, installed parts, shell draft, Academy, backup, fresh account and guest isolation passed'
  )
  await cmd('account')
  await player('login')
  await credentials(user, false, randomUUID())
  await submit()
  await $('.player-panel [role=alert]:not(:empty)').waitFor()
  assert.match(await $('.player-panel [role=alert]').innerText(), /incorrect/i)
  await credentials(user.toLowerCase())
  await submit()
  await signedIn()
  assert.deepEqual((await current()).state, built)
  const first = page
  track(await browser.newPage({ viewport: { width: 390, height: 844 } }))
  await page.goto(url)
  await guestMode()
  await cmd('account')
  await player('login')
  await credentials(user)
  await submit()
  await signedIn()
  assert.deepEqual((await current()).state, built)
  await cmd('account')
  await shot('mobile')
  assert(await $('.player-panel').evaluate(el => el.scrollWidth <= el.clientWidth))
  await player('close')
  await rename('Second window')
  await signedIn()
  await page.context().close()
  page = first
  await rename('Outdated copy')
  await $('.driver-button[data-sync=error]').waitFor()
  await cmd('account')
  await player('compare')
  await $('[data-profile=remote]').waitFor()
  await shot('conflict')
  await player('remote')
  await signedIn()
  assert.match(await $('.collection').innerText(), /Second window/i)
  await page.route('**/api/save', r => r.abort())
  await rename('Recovered')
  await $('.driver-button[data-sync=error]').waitFor()
  await page.unroute('**/api/save')
  await cmd('account')
  await player('retry')
  await signedIn()
  await player('close')
  assert.equal((await current()).state.name, 'Recovered')
  await page.context().clearCookies()
  await rename('Reauthenticated')
  await $('.driver-button[data-sync=error]').waitFor()
  await cmd('account')
  await player('login')
  await $('[name=password]').fill(pass)
  await submit()
  await signedIn()
  assert.equal((await current()).state.name, 'Reauthenticated')
  await signOut()
  assert.deepEqual(await guestState(), local)
  await cmd('account')
  await importFile(backup)
  await player('replace')
  await $('.player-panel').waitFor({ state: 'detached' })
  await page.reload()
  await guestMode()
  assert.deepEqual(await guestState(), built)
  assert.equal((await current()).accountId, null)
  await cmd('account')
  await player('login')
  await credentials(user)
  await submit()
  await signedIn()
  assert.equal((await current()).state.name, 'Reauthenticated')
  assert.deepEqual(await guestState(), built)
  assert.deepEqual(errors, [])
  console.log(
    'Cross-browser login, conflict comparison, save retry, expired login recovery and sign-out passed'
  )
} catch (e) {
  if (page && !page.isClosed()) {
    await shot('error').catch(() => {})
    console.error(
      'Last dialog',
      (
        await $('dialog[open]')
          .textContent({ timeout: 1000 })
          .catch(() => '')
      )?.slice(-220),
      errors
    )
  }
  throw e
} finally {
  // Do not leave a temporary listener behind if Chrome is slow to exit or
  // a page has already disconnected during the recovery checks.
  try {
    await service.close()
  } finally {
    try {
      await browser?.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}
