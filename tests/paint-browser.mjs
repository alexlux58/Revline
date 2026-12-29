import { additions } from '../src/additions.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initial } from '../src/economy.js'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1512, height: 930 } })
  const errors = []
  const report = msg => {
    errors.push(msg.slice(0, 640))
    console.log(msg.slice(0, 640))
  }
  page.on('console', m => {
    if (m.type() === 'error') report(m.text())
  })
  page.on('pageerror', e => report(e.stack))
  page.on('request', r => {
    if (url.startsWith('file:') && r.url().startsWith('http')) report(r.url())
  })
  page.setDefaultTimeout(15000)
  const shot = key =>
    page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-paint-' + key + '.png') })
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
  const pick = (k, v) =>
    page
      .locator('[data-' + k + '="' + v + '"]:visible')
      .first()
      .click()
  const look = v => pick('look', v)
  const go = v => pick('do', v)
  const start = async (cmd = 'paint') => {
    await go(cmd)
    await page.locator('.finish-stage canvas').waitFor()
    await page.locator('.finish-status').waitFor({ state: 'detached' })
  }
  const apply = async label => {
    assert.match(await page.locator('[data-look=apply]').innerText(), label)
    await look('apply')
    await page.locator('.paint-studio').waitFor({ state: 'detached' })
  }
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile-garage')
  const paintBounds = await page.locator('.paint-action').boundingBox()
  const yearBounds = await page.locator('.eyebrow').boundingBox()
  assert(paintBounds.y + paintBounds.height <= yearBounds.y)
  await page.setViewportSize({ width: 1512, height: 930 })
  await start()
  await page.locator('[data-picker=color]').fill('#abe156')
  assert.equal(await page.locator('[data-code=color]').innerText(), '#ABE156')
  const download = page.waitForEvent('download')
  await look('save')
  assert.equal((await download).suggestedFilename(), 'Revline-gtr-paint.png')
  await pick('color', '#155ce6')
  await pick('finish', 'pearl')
  await shot('color')
  await pick('page', 'wrap')
  await pick('wrap', 1)
  await pick('accent', '#ffdb12')
  await shot('twins')
  const cmp = page.locator('[data-look=compare]')
  await cmp.hover()
  await page.mouse.down()
  assert.equal(await cmp.getAttribute('aria-pressed'), 'true')
  await page.mouse.up()
  const before = initial()
  await pick('page', 'wheels')
  await pick('rim', '#bdc6d3')
  await pick('coat', 'caliper')
  await pick('caliper', '#ffdb12')
  await page.waitForTimeout(1300)
  await shot('wheel')
  await apply(/6,000/)
  let st = await state()
  assert.equal(st.balance, before.balance - 6000)
  assert.equal(st.fleet[0].build.livery.wrap, 1)
  assert.equal(st.fleet[0].build.livery.rim, '#bdc6d3')
  assert.equal(st.fleet[0].build.livery.caliper, '#ffdb12')
  assert.match(st.fleet[0].preview, /^data:image\/webp;base64,/)
  assert.deepEqual(st.fleet.slice(1), before.fleet.slice(1))
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('.loadbay').waitFor({ state: 'detached' })
  await shot('garage')
  await start()
  for (let i = 0; i <= 11; i++) {
    if (!i) await pick('page', 'wrap')
    await pick('wrap', i)
  }
  await look('undo')
  assert.equal(await page.locator('[data-look=apply]').isDisabled(), true)
  await look('factory')
  await apply(/free/i)
  const balance = st.balance
  st = await state()
  assert.equal(st.balance, balance)
  assert(!st.fleet[0].build.livery && !st.fleet[0].preview)
  await start()
  await pick('page', 'looks')
  await pick('history', '0')
  await apply(/free/i)
  assert.equal((await state()).balance, balance)
  await go('go:dealer')
  await go('make:New arrivals')
  assert.equal(await page.locator('.lot').count(), Object.keys(additions).length)
  await page.selectOption('#dealer-make', 'Audi')
  assert.equal(await page.locator('.lot').count(), 1)
  await page.selectOption('#dealer-make', '')
  await page.selectOption('#dealer-sort', 'power')
  assert.equal(await page.locator('.lot').first().getAttribute('data-do'), 'inspect:one1')
  await page.locator('#toast.show').waitFor({ state: 'detached' })
  await shot('dealer')
  await go('inspect:svj')
  await start('paint:svj')
  await pick('color', '#bfff16')
  await pick('finish', 'gloss')
  await pick('page', 'wrap')
  await pick('wrap', 5)
  await pick('accent', '#191d25')
  await shot('svj')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  assert(await page.locator('.paint-studio').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  await page.keyboard.press('Escape')
  await page.locator('.dealer-viz canvas').waitFor()
  assert.equal((await state()).balance, balance)
  await page.setViewportSize({ width: 1512, height: 930 })
  await start('paint:svj')
  await pick('color', '#17ceee')
  await pick('page', 'wrap')
  await pick('wrap', 1)
  await pick('accent', '#191d25')
  const prior = await state()
  await look('apply')
  await page.locator('#drive canvas').waitFor()
  await page.waitForTimeout(700)
  await shot('drive')
  await page.keyboard.press('Escape')
  await go('race')
  await page.locator('.dealer-viz canvas').waitFor()
  assert.deepEqual(await state(), prior)
  assert.deepEqual(errors, [])
  console.log(
    'Paint studio OK. 12 wrap states, compare, save, reload, factory restore, free reapply, wheels, filters, mobile preview, cancel and custom test drive.'
  )
} finally {
  await browser.close()
}
