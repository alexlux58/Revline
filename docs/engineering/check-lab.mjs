// Run from the repository root after npm ci. Uses no server, garage or network.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { join } from 'node:path'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 900 },
      offline: true
    })
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('request', r => {
      if (!r.url().startsWith('file:')) errors.push(r.url())
    })
    const btn = label => page.getByRole('button', { name: label }).first().click()
    const check = async (...values) =>
      assert.deepEqual(await page.locator('.metric strong').allTextContents(), values)
    const slider = async v => page.locator('input').fill(String(v))
    async function inspect(id) {
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      assert.ok(
        await page.evaluate(() =>
          Array.from(document.querySelectorAll('svg text')).every(node => {
            const box = node.getBBox()
            return box.x >= -1 && box.x + box.width <= 691 && box.y >= -1 && box.y + box.height <= 270
          })
        ),
        'SVG label bounds ' + id + ' at ' + width
      )
      if (process.env.LAB_SHOTS)
        await page.screenshot({
          path: join(process.env.LAB_SHOTS, 'guide-' + id + width + '.jpg'),
          type: 'jpeg',
          quality: 90,
          fullPage: true
        })
    }
    await page.goto(new URL('lab.html', import.meta.url).href)
    assert.deepEqual(errors, [])
    await check('66.0', '34.9', '4909')
    await inspect('brakes')
    await btn('Fault')
    await check('76.3', '37.1', '5637')
    await btn('Normal')
    await btn('Wet')
    await check('71.2', '36.0', '5277')
    await slider(50)
    await check('0.0', '97.0', '800')
    await btn('Reset')
    await check('66.0', '34.9', '4909')
    await btn('Turn-in')
    await check('53.0', '99.3', 'Lift')
    await btn('Wet')
    await check('46.2', '122.8', 'Brake')
    await inspect('bend')
    await btn('70% worn')
    await slider(110)
    await inspect('worn')
    await slider(40)
    await inspect('slow')
    await btn('Suspension')
    await check('25.9', '-6.9', 'Rub')
    await inspect('rub')
    await slider(0)
    await check('0.0', '+19.0', 'Clear')
    await slider(32)
    await btn('175%')
    await check('16.9', '+2.1', 'Clear')
    await inspect('clear')
    await btn('Save conflict')
    for (const action of ['Load saved garage', 'Replace with tab B']) {
      await btn('Save tab A')
      await btn('Save tab B')
      await check('Apex', '8', 'Conflict')
      await inspect('conflict')
      await btn(action)
      if (action.startsWith('Load')) await check('Apex', '8', 'Loaded')
      else await check('Coast', '9', 'Replaced')
      await btn('Start over')
      await check('Base', '7', 'Ready')
    }
    await btn('Nitrous')
    await check('99.5', '9.93', '99.0')
    await slider(130)
    await check('0.0', '8.87', '88.3')
    assert.match(await page.locator('#flow').textContent(), /Release X/)
    await inspect('limit')
    await btn('Release 4–6 s')
    await check('94.4', '8.99', '89.1')
    assert.match(await page.locator('#flow').textContent(), /Spraying/)
    await inspect('nitrous')
    await slider(50)
    await check('0.0', '9.63', '95.5')
    await btn('50 hp')
    await slider(10)
    await check('49.9', '9.96', '99.5')
    await inspect('small-shot')
    await btn('Reset')
    await check('99.5', '9.93', '99.0')
    assert.deepEqual(errors, [])
    console.log('All five offline experiments passed at ' + width + ' px')
    await page.close()
  }
} finally {
  await browser.close()
}
