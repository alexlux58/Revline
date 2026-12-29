import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initial } from '../src/economy.js'
import { setup } from '../src/events.js'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
const shot = label =>
  page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'v12-' + label + '.jpg'), quality: 86 })
page.setDefaultTimeout(28000)
page.on('pageerror', e => {
  errors.push(e.message)
  console.error(e.message)
})
page.on('request', r => {
  if (url.startsWith('file:') && /^https?:/.test(r.url())) errors.push('Unexpected request')
})
const cmd = act => page.locator(`[data-do="${act}"]:visible`).first().click()
const radio = act => page.locator(`[data-radio="${act}"]:visible`).first().click()
const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
const music = title =>
  page.waitForFunction(
    t =>
      document.querySelector('.radio-deck strong')?.textContent === t &&
      !window.deck?.paused &&
      window.deck?.currentTime > 0.04,
    title,
    { polling: 50 }
  )
try {
  await page.addInitScript(
    state => {
      if (!localStorage.getItem('revline-v1')) localStorage.setItem('revline-v1', JSON.stringify(state))
      const NativeAudio = window.Audio
      window.Audio = class extends NativeAudio {
        play() {
          if (this.src && !this.loop) window.deck = this
          return super.play()
        }
      }
      const raf = window.requestAnimationFrame.bind(window)
      let loop, t
      window.loaded = []
      new MutationObserver(() => {
        const phase = document.querySelector('#grid-phase')?.textContent
        if (phase && !window.loaded.includes(phase)) window.loaded.push(phase)
      }).observe(document, { subtree: true, childList: true })
      window.requestAnimationFrame = fn => {
        if (window.freeze && document.getElementById('race-loading')) {
          window.freeze = false
          window.paint = () => raf(fn)
          return 0
        }
        if (!document.querySelector('#drive canvas')) return raf(fn)
        loop = fn
        t ??= performance.now()
        return 0
      }
      window.drive = async n => {
        for (let i = 0; i < n; i++) {
          await new Promise(raf)
          t += 150
          loop(t)
        }
      }
    },
    { ...initial(), raceSettings: setup({ id: 'drag', mode: 'solo' }), fast: true, audio: false }
  )
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.locator('header').waitFor()
  assert.ok(await page.evaluate(() => !window.deck))
  await radio('open')
  for (const [i, a, b] of [
    [1, 'Midnight Signal', 'Afterglow'],
    [2, 'Apex Vector', 'Slipstream'],
    [3, 'Heat Cycle', 'Last Exit'],
    [4, 'Flight of the Bumblebee', 'Hungarian Rhapsody No. 2']
  ]) {
    await radio('station-' + i)
    await music(a)
    await page.evaluate(() => (window.deck.currentTime = window.deck.duration - 0.16))
    await music(b)
    await radio('next')
    await music(a)
  }
  await page.locator('#radio input').fill('36')
  assert.equal(await page.evaluate(() => window.deck.volume), 0.36)
  await shot('music')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  assert.ok(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.querySelector('#radio').scrollWidth <= innerWidth
    )
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await radio('play')
  assert.equal(await page.evaluate(() => window.deck.paused), true)
  await radio('close')
  console.log('PASS radio opt-in, eight tracks, four station transitions, volume and mobile')
  await cmd('select:1')
  await cmd('go:workshop')
  await cmd('tab:Engine')
  await cmd('pick:s58c')
  await page.locator('[data-do="resolve:gearbox-m8hp"]').waitFor()
  await shot('swap')
  await cmd('resolve:gearbox-m8hp')
  let state = await read()
  assert.equal(state.fleet[1].draft.gearbox, 'm8hp')
  assert.equal(state.balance, 38500)
  await cmd('go:garage')
  await cmd('select:0')
  await cmd('go:workshop')
  await cmd('tab:Parts')
  await cmd('part:nos100')
  await page.locator('[data-do="resolve:all"]').waitFor()
  await shot('nos')
  await cmd('resolve:all')
  assert.equal((await read()).balance, 38500)
  await cmd('review')
  await cmd('commit')
  await cmd('go:race')
  assert.ok((await read()).fleet[0].build.parts.includes('nos100'))
  await page.evaluate(() => {
    const start = document.querySelector('[data-do=start]')
    window.freeze = true
    start.click()
    start.click()
    if (document.querySelectorAll('#race-loading').length !== 1)
      throw Error('Immediate grid missing or duplicated')
  })
  await shot('grid')
  await page.evaluate(() => window.paint())
  await page.locator('#drive canvas').waitFor()
  assert.equal(await page.locator('#race-loading').count(), 0)
  assert.equal(await page.evaluate(() => window.loaded.length), 3)
  await page.keyboard.down('w')
  await page.keyboard.down('x')
  await page.evaluate(() => window.drive(52))
  console.log('Race', await page.innerText('#nos-meter'), await page.innerText('#speed'))
  await shot('drive')
  await page.keyboard.up('x')
  await page.keyboard.up('w')
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.deck && !window.deck.paused, null, { polling: 50 })
  await page.keyboard.press(']')
  await page.keyboard.press('Escape')
  await page.locator('#rmodal [data-radio=open]').click()
  await music('Hungarian Rhapsody No. 2')
  await radio('play')
  await radio('close')
  state = await read()
  assert.ok(state.fleet[0].nitrousLb < 10 && state.fleet[0].nitrousLb > 9)
  await cmd('race')
  await page.reload({ waitUntil: 'networkidle' })
  await cmd('go:workshop')
  await cmd('refill')
  await cmd('fillBottle')
  const after = await read()
  assert.equal(after.fleet[0].nitrousLb, 10)
  assert.ok(after.balance < state.balance)
  assert.deepEqual(errors, [])
  console.log(
    'PASS one-click dependencies, draft billing, grid, keyboard NOS, race radio, charge persistence and refill'
  )
} catch (e) {
  console.error(e.message.slice(0, 450))
  await shot('failed').catch(() => {})
  throw e
} finally {
  await browser.close()
}
