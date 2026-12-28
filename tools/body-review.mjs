import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({
    viewport: { width: Number(process.env.WIDTH) || 1616, height: Number(process.env.HEIGHT) || 1320 }
  })
  page.on('console', m => {
    if (m.type() === 'error') console.log(m.text().slice(0, 350))
  })
  page.on('pageerror', e => console.error(e))
  await page.goto(process.env.REVLINE_URL || 'http://127.0.0.1:5173/', { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  for (let id of process.argv.slice(2)) {
    await page.evaluate(async id => {
      const { factoryCar, carById } = await import('/src/economy.js')
      const state =
        JSON.parse(localStorage.getItem('revline-v1')) || (await import('/src/economy.js')).initial()
      state.fleet = [...new Set(['gtr', 'm3', 'supra', 'sxt', id])].map(k => factoryCar(carById(k)))
      state.selected = state.fleet.findIndex(c => c.id === id)
      localStorage.setItem('revline-v1', JSON.stringify(state))
    }, id)
    await page.reload()
    await page.locator('.bay-stage canvas').waitFor({ timeout: 9000 })
    await page.locator('.loadbay').waitFor({ state: 'detached' })
    await page.waitForTimeout(240)
    const shot = async suffix =>
      page.screenshot({
        path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-' + id + suffix + '.png'),
        clip: { x: 480, y: 93, width: 1136, height: 900 }
      })
    await shot('-body')
    if (process.env.FULL)
      await page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-' + id + '-full.png') })
    if (process.env.PHOTO) {
      await page.locator('[data-bay=photo]').click()
      await page.waitForTimeout(600)
      await page.screenshot({ path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-' + id + '-studio.png') })
      await page.keyboard.press('Escape')
    }
    if (process.env.HOOD) {
      await page.locator('[data-bay=reset]').click()
      await page.mouse.move(953, 464)
      await page.mouse.down()
      await page.mouse.move(1035, 578, { steps: 4 })
      await page.mouse.up()
      await page.mouse.wheel(0, -263)
      await page.waitForTimeout(260)
      await shot('-hood')
    }
    if (process.env.TURN) {
      for (const [angle, suffix] of [
        [0.83, '-rear'],
        [1.57, '-side']
      ]) {
        await page.locator('[data-bay=reset]').click()
        await page.mouse.move(952, 488)
        await page.mouse.down()
        await page.mouse.move(952 + (-2.397 + angle) / 0.008, 474, { steps: 3 })
        await page.mouse.up()
        await page.waitForTimeout(200)
        await shot(suffix)
      }
    }
    console.log(id)
  }
} finally {
  await browser.close()
}
