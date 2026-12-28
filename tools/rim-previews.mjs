// Render the six available rim designs from the same front wheel on a stock GT-R.
// Run after npm run dev to refresh the transparent selector thumbnails.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage()
  await page.route('**/rims.html', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
  )
  await page.goto('http://127.0.0.1:5173/rims.html')
  const images = await page.evaluate(async () => {
    const { Group, Scene, PerspectiveCamera } = await import('/node_modules/three/build/three.module.js')
    const { suspension } = await import('/src/wheels.js')
    const { specFor, cars } = await import('/src/catalog.js')
    const { stage, lightStudio, releaseScene } = await import('/src/studio.js')
    const base = specFor(cars.find(c => c.id === 'gtr'))
    const { renderer, environment } = stage('garage')
    const output = document.createElement('canvas')
    output.width = output.height = 220
    const ctx = output.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    renderer.setSize(660, 660)
    renderer.setClearColor(0x000000, 0)
    const camera = new PerspectiveCamera(29, 1, 0.03, 10)
    const r = base.radius
    camera.position.set(4.08 * r, 0.43 * r, -1.43 * r)
    camera.lookAt(0.04 * r, -0.005 * r, -0.025 * r)
    const result = {}
    for (const rim of ['stock', 'five', 'mesh', 'split', 'dish', 'rally']) {
      const spec = { ...base, fitment: { rim } }
      const group = new Group()
      const [, right] = suspension(spec, group, 1, false, false)
      const scene = new Scene()
      lightStudio(scene, environment, 1.22)
      // Reparent just the right front wheel, retaining its fixed brake.
      right.pivot.position.set(0, 0, 0)
      scene.add(right.pivot)
      renderer.render(scene, camera)
      ctx.clearRect(0, 0, 220, 220)
      ctx.drawImage(renderer.domElement, 0, 0, 220, 220)
      result[rim] = output.toDataURL('image/webp', 0.96).split(',')[1]
      scene.add(group)
      releaseScene(scene)
    }
    return result
  })
  for (const [name, data] of Object.entries(images)) {
    writeFileSync(
      new URL('../public/art/rim-' + name + '.webp', import.meta.url),
      Buffer.from(data, 'base64')
    )
    console.log(name)
  }
} finally {
  await browser.close()
}
