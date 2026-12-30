// Run against the packaged file by default. Always use a disposable Chromium profile.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { initial } from '../src/economy.js'
import { locations, course } from '../src/events.js'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const shots = process.env.REVLINE_SHOTS
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    offline: url.startsWith('file:')
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {
    if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 120)])
  })
  if (url.startsWith('file:'))
    page.on('request', r => {
      if (r.url().startsWith('http')) errors.push(r.url())
    })
  page.setDefaultTimeout(25000)
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
  const shot = async name => {
    if (shots) await page.screenshot({ path: join(shots, name + '.jpg'), quality: 90, fullPage: true })
  }
  const click = cmd =>
    page
      .locator('[data-do="' + cmd + '"]:visible')
      .first()
      .click()
  const text = s => page.innerText(s)
  const press = async id =>
    assert.equal(await page.getAttribute('[data-do="' + id + '"]', 'aria-pressed'), 'true')
  const fit = async () =>
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('.race-setup').getBoundingClientRect().bottom <=
            document.querySelector('.stage').getBoundingClientRect().bottom + 2
      )
    )
  const drive = n => page.evaluate(n => window.advance(n), n)
  await page.addInitScript(
    s => {
      if (!localStorage.getItem('revline-v1')) localStorage.setItem('revline-v1', JSON.stringify(s))
      // Render at controlled times while keeping all 120 Hz simulation steps.
      const raf = requestAnimationFrame.bind(window)
      let loop, t
      window.requestAnimationFrame = fn => {
        if (!document.querySelector('#drive canvas')) return raf(fn)
        loop = fn
        t = performance.now()
        return 0
      }
      window.advance = async n => {
        let time = t
        for (let i = 0; i < n && document.querySelector('#rmodal[hidden]'); i++) {
          time += 200
          loop(time)
          if (i % 5 === 0) await new Promise(raf)
        }
        t = time
      }
    },
    { ...initial(), audio: false, fast: true, raceSettings: { id: 'la', mode: 'solo', level: 1 } }
  )
  await page.goto(url, { waitUntil: 'networkidle' })
  await click('go:race')
  await press('layout:original')
  assert.equal(await page.locator('.course-item').count(), 15)
  await click('layout:long')
  await shot('long-la')
  await fit()
  for (const place of locations) {
    await click('event:' + place.id)
    for (const extended of [false, true]) {
      const id = extended ? 'layout:long' : 'layout:original'
      await click(id)
      await press(id)
      const expected = (course(place.id, extended).length / 1609.344).toFixed(2)
      assert.ok((await text('.course-details')).includes(expected + ' mi'), place.id)
      assert.equal((await read()).raceSettings.extended, extended)
    }
  }
  await click('event:sf')
  await click('surface')
  await page.reload({ waitUntil: 'networkidle' })
  await click('go:race')
  await press('event:sf')
  await press('layout:long')
  await press('surface')
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [390, 844],
    [320, 740]
  ]) {
    await page.setViewportSize({ width, height })
    await shot('route-' + width)
    await fit()
  }
  await page.setViewportSize({ width: 1366, height: 840 })
  await click('start')
  await page.waitForSelector('#drive canvas')
  await drive(2)
  assert.match(await text('.hudblock'), /San Francisco · Long/i)
  assert.ok(await page.locator('.minimap').isVisible())
  await shot('street')
  await page.keyboard.press('Escape')
  await click('race')
  await click('event:drag')
  await click('mode:ai')
  await click('layout:original')
  await click('layout:long')
  await press('event:drag')
  await shot('strip')
  await click('start')
  await page.waitForSelector('#drive canvas')
  await page.keyboard.down('w')
  await drive(4)
  await shot('launch')
  assert.equal(await page.locator('#launch-tree .lit').count(), 1)
  assert.equal(await text('#progress strong'), '2640 FT LEFT')
  await drive(23)
  assert.match(await text('#drag-split'), /60 ft/i)
  await shot('sixty')
  await drive(120)
  await page.keyboard.up('w')
  await page.waitForSelector('#rmodal:not([hidden])')
  assert.match(await text('#rmodal'), /Half mile/i)
  assert.equal(await page.locator('.time-slip > div').count(), 4)
  await shot('time-slip')
  const record = (await read()).fleet[0].best
  assert.ok(record['drag/1/1/0/long'] > 13 && !record.drag)
  await click('race')
  await click('layout:original')
  assert.ok((await text('.prizes')).includes('—'))
  await click('layout:long')
  await click('go:dealer')
  await page.selectOption('#dealer-make', 'BMW')
  const bmws = ['b7', 'x6m', 'm4', 'm5']
  for (const id of bmws) {
    const card = page.locator('[data-do="inspect:' + id + '"]')
    await card.locator('img').evaluate(img => img.decode())
    assert.ok(await card.isVisible())
  }
  await shot('bmws')
  const beforeLoan = await read()
  for (const id of ['b7', 'x6m']) {
    await click('inspect:' + id)
    await page.waitForSelector('.dealer-viz canvas')
    assert.match(await text('[data-do="testdrive:' + id + '"]'), /Half mile/i)
    await shot(id)
    await click('testdrive:' + id)
    await page.waitForSelector('#drive canvas')
    await page.keyboard.down('w')
    await drive(36)
    await shot(id + '-race')
    await drive(112)
    await page.keyboard.up('w')
    await page.waitForSelector('#rmodal:not([hidden])')
    assert.match(await text('#rmodal'), /test drive complete/i)
    await click('race')
    await click('close')
    assert.deepEqual(await read(), beforeLoan)
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS · all 30 layouts, saved choice, mobile, wet long course, AI half mile, timing beams, rewards, BMW inventory and both new test drives'
  )
} finally {
  await browser.close()
}
