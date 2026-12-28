import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { initial } from '../src/economy.js'
import { instrumentGear } from '../src/instruments.js'
const url = process.env.REVLINE_URL || new URL('../Revline.html', import.meta.url).href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1420, height: 880 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('request', r => {
    if (url.startsWith('file:') && /^https?:/.test(r.url())) errors.push(r.url())
  })
  const state = initial()
  state.selected = 2
  state.balance = instrumentGear.reduce((n, t) => n + t.price, 0)
  await page.addInitScript(s => {
    if (!localStorage.getItem('revline-v1')) localStorage.setItem('revline-v1', JSON.stringify(s))
  }, state)
  const cmd = key =>
    page
      .locator('[data-do="' + key + '"]:visible')
      .first()
      .click()
  const view = key => page.locator('.inspect-dialog [data-v="' + key + '"]').click()
  const text = css => page.locator('.inspect-dialog ' + css).innerText()
  const result = () => text('.calc-answer strong')
  const input = page.locator('.inspect-dialog [data-fact]')
  const shot = async name => {
    if (!process.env.REVLINE_SHOTS) return
    await page.waitForTimeout(180)
    await page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-tool-' + name + '.png') })
  }
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1')))
  await page.goto(url, { waitUntil: 'networkidle' })
  await cmd('go:workshop')
  await cmd('tools')
  await shot('store')
  await cmd('model:scanner')
  assert.match(await text('.model-title'), /Free demo/)
  assert.match(await text('.learn-column > .kicker'), /GT-R/i)
  await view('dismiss')
  assert.deepEqual((await save()).tools, [])
  for (const t of instrumentGear) await cmd('tool:' + t.id)
  assert.equal((await save()).balance, 0)
  assert.equal((await save()).tools.length, 6)
  assert.equal(await page.locator('[data-do="tool:crane"]').isDisabled(), true)
  await page.reload({ waitUntil: 'networkidle' })
  await cmd('customize')
  await cmd('model:scanner')
  assert.match(await text('.model-title'), /Installed build/)
  assert.match(await text('.learn-column > .kicker'), /Supra/i)
  for (const tool of instrumentGear) {
    const key = tool.id
    await page.locator('.inspect-dialog [data-model="' + key + '"]').click()
    const start = await result()
    assert.ok(start)
    if (key === 'scanner') {
      await view('testgear3')
      assert.notEqual(await result(), start)
    }
    await shot(key)
    await input.press('End')
    const end = await result()
    await input.press('Home')
    assert.notEqual(await result(), end)
    await view('sweep')
    await page.waitForTimeout(360)
    await view('sweep')
    assert.ok(Number(await input.inputValue()) > Number(await input.getAttribute('min')))
    await view('initial')
    assert.equal(start, await result())
    assert.equal(await text('.model-readout'), start)
    console.log(key, start)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.inspect-dialog [data-model="pyrometer"]').click()
  await shot('phone')
  assert.ok(await page.locator('.inspect-dialog').evaluate(d => d.scrollWidth <= d.clientWidth + 1))
  await view('dismiss')
  await cmd('close')
  assert.equal((await save()).balance, 0)
  assert.deepEqual((await save()).fleet, state.fleet)
  await page.setViewportSize({ width: 1420, height: 880 })
  await page.locator('[data-bay="walk"]').click()
  await page.locator('.destinations [data-point]').filter({ hasText: 'Tools' }).click()
  await page.locator('[data-bay="activate"]').filter({ hasText: 'Tools' }).waitFor({ timeout: 39000 })
  await shot('station')
  await page.keyboard.press('e')
  await cmd('model:hubDyno')
  const base = await result()
  await view('dismiss')
  await cmd('close')
  await page.locator('[data-bay="exit"]').click()
  await cmd('go:workshop')
  await cmd('tab:Parts')
  await cmd('part:intake')
  await cmd('tools')
  await cmd('model:hubDyno')
  assert.match(await text('.model-title'), /Workshop draft/)
  assert.notEqual(await result(), base)
  assert.ok((await text('[data-stock]')).includes(base))
  await shot('tuned')
  assert.deepEqual((await save()).fleet[state.selected].build, state.fleet[state.selected].build)
  assert.deepEqual(errors, [])
  console.log(
    'PASS demo, purchases, low balance, reload, selected car, all six instruments, reset, mobile and unchanged vehicles'
  )
} finally {
  await browser.close()
}
