import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage({ viewport: { width: 1232, height: 676 } })
  const errors = []
  page.on('console', m => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.log(m.text().slice(0, 540))
    }
  })
  page.on('pageerror', e => console.log(e.message))
  await page.route('**/frame.html', r =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body style="margin:0;background:black"><div id="root" style="position:relative;height:100vh"><div class="hudui" style="display:none"></div></div>'
    })
  )
  await page.goto('http://127.0.0.1:5173/frame.html')
  for (const id of process.argv.slice(2)) {
    const data = await page.evaluate(async id => {
      const [city, d, mode, speed, vehicle, settings, angle, range, tilt] = id.split(',')
      const { preloadMedia } = await import('/src/media.js')
      await preloadMedia(city)
      const { createHeat } = await import('/src/heat.js')
      const { specFor } = await import('/src/catalog.js')
      const { carById } = await import('/src/economy.js')
      const { setup, racePlan } = await import('/src/events.js')
      const { createView } = await import('/src/view.js')
      const spec = specFor(carById(vehicle || 'gtr')),
        plan = racePlan(setup({ id: city, level: 3 }), spec)
      const { player, cars } = createHeat(spec, plan, false)
      Object.assign(player, plan.track.at(+d), { speed: +speed || 0, rpm: 3500, gear: 3 })
      const root = document.querySelector('#root')
      const view = createView(
        root,
        plan.track,
        player,
        cars,
        settings === 'fast',
        false,
        0,
        settings === 'wet'
      )
      for (let i = 0; i < +mode; i++) view.camera()
      view.draw(0.016, {})
      if (angle) view.photo(+angle, +tilt || 0.14, +range || 6.2)
      const img = root.querySelector('canvas').toDataURL()
      view.dispose()
      root.querySelector('canvas').remove()
      return img.split(',')[1]
    }, id)
    const { writeFileSync } = await import('node:fs')
    const name = 'rl-scene-' + id.replaceAll(',', '-') + '.png'
    writeFileSync(join(process.env.REVLINE_SHOTS || tmpdir(), name), Buffer.from(data, 'base64'))
    console.log(name)
  }
  if (errors.length) throw new Error(errors[0])
} finally {
  await browser.close()
}
