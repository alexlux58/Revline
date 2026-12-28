// Capture the offline build with real game controls in a temporary Chrome profile.
// Run node tools/fit-tour.mjs after npm run build. No player save files are read.
import { chromium } from 'playwright'
import { factoryCar, carById, initial } from '../src/economy.js'
import { factoryFinish } from '../src/livery.js'
import { setFit } from '../src/fitment.js'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const chromiumBrowser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
const setups = [
  [
    'trx',
    '#0872e5',
    10,
    '#0a0c13',
    { rim: 'rally', inch: 2, wide: 'rivet', kit: 'street', hood: 'scoop', ride: 50 },
    'ride'
  ],
  [
    'sxt',
    '#a123c8',
    1,
    '#16111b',
    { rim: 'dish', wide: 'smooth', kit: 'street', hood: 'scoop', spoiler: 'lip', ride: -25 },
    'hood'
  ],
  [
    '570s',
    '#ffd622',
    0,
    '#1f2126',
    { rim: 'split', wide: 'smooth', kit: 'race', hood: 'vented', spoiler: 'gt', ride: -15 },
    'spoiler'
  ],
  [
    'm3',
    '#03744f',
    0,
    '#19191c',
    { rim: 'mesh', wide: 'rivet', kit: 'race', hood: 'carbon', spoiler: 'wing', ride: -30 },
    'rim'
  ]
]
try {
  const page = await chromiumBrowser.newPage({ viewport: { width: 1440, height: 900 } })
  const problems = []
  page.on('pageerror', e => problems.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') problems.push(m.text())
  })
  page.on('request', r => {
    if (r.url().startsWith('http')) problems.push(r.url())
  })
  page.setDefaultTimeout(15000)
  for (const [id, color, wrap, accent, fit, slot] of setups) {
    const state = initial(),
      car = carById(id),
      unit = factoryCar(car)
    unit.build.livery = { ...factoryFinish(car), color, wrap, accent }
    unit.draft = structuredClone(unit.build)
    for (const [key, value] of Object.entries(fit)) setFit(unit.draft, key, value)
    state.fleet = [unit]
    const context = await page.addInitScript(
      s => localStorage.setItem('revline-v1', JSON.stringify(s)),
      state
    )
    await page.goto(new URL('../Revline.html', import.meta.url).href, { waitUntil: 'networkidle' })
    await context.dispose()
    const click = (key, value) => page.locator(`[data-${key}="${value}"]:visible`).first().click()
    const shot = name =>
      page.screenshot({
        path: join(process.env.REVLINE_SHOTS || tmpdir(), 'rl-fit-' + id + '-' + name + '.png')
      })
    await click('do', 'bodyshop')
    await page.locator('.fit-studio canvas').waitFor()
    await page.locator('.finish-status').waitFor({ state: 'detached' })
    assert.equal(await page.locator('.fit-alert').innerText(), '')
    await click('category', slot)
    await page.waitForTimeout(1360)
    await shot('detail')
    if (id === 'm3') {
      await click('look', 'closeup')
      await page.waitForTimeout(1470)
      await shot('focus')
    }
    await click('look', 'front')
    await page.waitForTimeout(1510)
    await shot('front')
    await click('look', 'compare')
    await shot('factory')
    await click('look', 'close')
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('revline-v1'))), state)
    console.log('Verified', id, slot)
  }
  assert.deepEqual(problems, [])
} finally {
  await chromiumBrowser.close()
}
