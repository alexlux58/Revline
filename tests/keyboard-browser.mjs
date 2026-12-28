import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initial } from '../src/economy.js'

const baseline = !!process.env.BASELINE
const corner = process.argv.includes('--corner') || !!process.env.CORNER
let capture =
  corner && process.env.TAPE_DIR
    ? (await import('../tools/keyboard-capture.mjs')).recording(process.env.TAPE_DIR)
    : null
const id = process.env.CITY || 'la'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
page.setDefaultTimeout(26000)
const errors = []
page.on('pageerror', e => errors.push(e.message.slice(0, 200)))
page.on('console', m => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 250))
})
if (url.startsWith('file:'))
  page.on('request', r => {
    if (/^https?:/.test(r.url())) errors.push('Network on portable game')
  })
const cmd = v =>
  page
    .locator('[data-do="' + v + '"]:visible')
    .first()
    .click()
const shot = label =>
  page.screenshot({
    path: join(
      process.env.REVLINE_SHOTS || tmpdir(),
      'rl-' + (baseline ? 'old' : 'keys') + '-' + id + '-' + label + '.png'
    )
  })
const gas = k => page.keyboard.down(k),
  lift = k => page.keyboard.up(k)
const speed = async () => Number(await page.innerText('#speed'))
const advance = async steps => {
  const data = capture
    ? await capture.frames(page, steps)
    : await page.evaluate(n => window.driveFrames(n), steps)
  console.log(data)
  return data
}
try {
  const state = initial()
  state.audio = !!capture
  if (capture) await capture.init(page)
  state.fast = !!process.env.FAST
  state.raceSettings = { id, mode: 'solo', level: 0 }
  await page.addInitScript(state => {
    if (!localStorage.getItem('revline-v1')) localStorage.setItem('revline-v1', JSON.stringify(state))
    // Hold only the actual race loop. All inputs use browser key events and all
    // physics samples still run. Use deterministic timestamps for screenshots.
    const schedule = requestAnimationFrame.bind(window)
    let update, t
    for (const event of ['keydown', 'keyup'])
      addEventListener(
        event,
        e => {
          if (t !== undefined) Object.defineProperty(e, 'timeStamp', { value: t + 0.001 })
        },
        true
      )
    window.requestAnimationFrame = fn => {
      if (!document.querySelector('#drive') || (!update && !document.querySelector('#drive canvas')))
        return schedule(fn)
      update = fn
      if (t === undefined) t = performance.now()
      return 0
    }
    window.driveFrames = async (frames, fps = 6) => {
      for (let i = 0; i < frames; i++) {
        await new Promise(schedule)
        t += 1000 / fps
        update(t)
      }
      await new Promise(schedule)
      const val = s =>
        document.querySelector(s)?.hidden
          ? ''
          : document.querySelector(s)?.textContent.trim().replaceAll(/\s+/g, ' ')
      return [val('#time'), val('#speed'), val('#gear'), val('#advice'), val('#cue'), val('#assist')]
        .filter(Boolean)
        .join(' · ')
    }
  }, state)
  await page.goto(url, { waitUntil: 'networkidle' })
  await cmd('go:race')
  await shot('setup')
  await cmd('start')
  await page.locator('#drive canvas').waitFor()
  await gas('w')
  await advance(1)
  await shot('grid')
  await advance(25)
  await shot('launch')
  await advance(29)
  await shot('fast')
  const high = await speed()
  assert(high >= 85)
  if (corner) {
    const phase = () => page.locator('#cue:visible').getAttribute('data-phase')
    await advance(13)
    assert.equal(await phase(), 'lift')
    await shot('lift')
    await lift('w')
    await advance(6)
    assert.equal(await phase(), 'brake')
    await shot('zone')
    await gas('s')
    await advance(6)
    assert.equal(await phase(), 'brake')
    assert.equal(await page.locator('#brake-pedal.active').count(), 1)
    await shot('pedal')
    await advance(6)
    await lift('s')
    await advance(8)
    await gas('d')
    await advance(4)
    assert.equal(await phase(), 'turn')
    await shot('turn-in')
    await gas('w')
    await advance(8)
    await shot('turn')
    await advance(4)
    await lift('w')
    await advance(10)
    await lift('d')
    await gas('w')
    await advance(8)
    await shot('exit')
    if (capture) {
      await capture.finish(page)
      capture = null
    }
    assert.match(await page.innerText('#gap'), /1st Street/)
    assert.equal(await page.locator('#damage:not([hidden])').count(), 0)
    console.log('Keyboard cleared the first right turn without contact')
  } else {
    await gas('s')
    await advance(6)
    const braking = await speed()
    await shot('braking')
    console.log('W + S for one second', high, braking)
    if (!baseline) {
      assert(braking < high - 18)
      assert.equal(await page.locator('#brake-pedal.active').count(), 1)
      assert.equal(await page.locator('#gas-pedal.active').count(), 0)
      await advance(32)
      assert.equal(await speed(), 0)
      await lift('w')
      await advance(5)
      assert.equal(await speed(), 0)
      assert.equal(await page.innerText('#gear'), '1')
      await lift('s')
      await advance(2)
      await gas('s')
      await advance(9)
      assert.equal(await page.innerText('#gear'), 'R')
      await lift('s')
      await gas('w')
      await advance(12)
      assert.equal(await page.innerText('#gear'), '1')
      await lift('w')
    }
  }
  if (!baseline) {
    await page.keyboard.press('l')
    await page.keyboard.press('Escape')
    assert.match(await page.innerText('[data-do=line]'), /off/i)
    await cmd('motion')
    await shot('options')
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
    assert.equal(saved.racingLine, false)
    assert.equal(saved.steadyCamera, true)
    await cmd('resume')
    await advance(3)
    await shot('steady')
    await page.reload()
    await cmd('settings')
    assert.match(await page.innerText('[data-do=motion]'), /steady/i)
    assert.match(await page.innerText('[data-do=guide]'), /off/i)
  }
  assert.deepEqual(errors, [])
} finally {
  await page.context().close()
  await browser.close()
}
