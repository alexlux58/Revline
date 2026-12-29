// Render the in-game models as selection thumbnails. Full inspections remain live.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import { cars } from '../src/catalog.js'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage()
  await page.route('**/showroom.html', r =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
  )
  // Serve the exact local body archive like the portable game. This also
  // avoids a very large dev-server JSON module transformation.
  await page.route('**/bodies.json', route =>
    route.fulfill({ path: 'src/bodyData.json', contentType: 'application/json' })
  )
  const port = Number(process.env.REVLINE_PORT || 5173)
  await page.goto('http://127.0.0.1:' + port + '/showroom.html')
  await page.evaluate(async () => {
    globalThis.revlineBodies = await (await fetch('/bodies.json')).json()
  })
  page.on('pageerror', err => console.log(err.message))
  for (const id of [...cars.map(c => c.id), 'shell'].filter(
    id => process.argv.length === 2 || process.argv.slice(2).includes(id)
  )) {
    const data = await page.evaluate(async id => {
      const { stage, lightStudio, releaseScene } = await import('/src/studio.js')
      const { garageCar } = await import('/src/garageModel.js')
      const { specFor } = await import('/src/catalog.js')
      const { carById } = await import('/src/economy.js')
      const { Scene, PerspectiveCamera } = await import('/node_modules/three/build/three.module.js')
      const { renderer, environment } = stage('tile')
      renderer.setSize(600, 236)
      const s = new Scene(),
        cam = new PerspectiveCamera(23, 600 / 236, 0.02, 100)
      lightStudio(s, environment, 1.04)
      const spec = specFor(carById(id === 'shell' ? 'gtr' : id))
      const { car } = garageCar(spec, id === 'shell' ? { base: [] } : null, { full: false })
      const tall = ['truck', 'suv'].includes(spec.body)
      s.add(car)
      const size = (tall ? 1.22 : 1) * Math.max(1, spec.wheelbase / 3.6)
      cam.position.set(-size * 4.58, size * 1.34, -size * 3.88)
      cam.lookAt(0, tall ? 0.9 : 0.68, 0)
      renderer.render(s, cam)
      const img = renderer.domElement.toDataURL('image/webp', 0.95)
      releaseScene(s)
      return img.split(',')[1]
    }, id)
    writeFileSync(new URL('../public/art/bay-' + id + '.webp', import.meta.url), Buffer.from(data, 'base64'))
    console.log(id)
  }
} finally {
  await browser.close()
}
