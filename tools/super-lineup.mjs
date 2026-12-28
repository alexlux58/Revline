// Reproducible group portrait using the game's actual custom finishes and shaders.
// Run with the local Vite server listening on port 5173.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
try {
  const page = await browser.newPage()
  await page.route('**/lineup.html', r =>
    r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' })
  )
  await page.goto('http://127.0.0.1:5173/lineup.html')
  const image = await page.evaluate(async () => {
    const T = await import('/node_modules/three/build/three.module.js')
    const { stage } = await import('/src/studio.js')
    const { photoBay } = await import('/src/photoBay.js')
    const { wetFloor } = await import('/src/showroom.js')
    const { preloadMedia } = await import('/src/media.js')
    const { makeCar } = await import('/src/car.js')
    const { specFor } = await import('/src/catalog.js')
    const { carById } = await import('/src/economy.js')
    await preloadMedia('garage')
    const { renderer, environment } = stage('garage')
    const w = 2430,
      h = 882
    renderer.setSize(w, h)
    renderer.toneMappingExposure = 1.04
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    const scene = new T.Scene(),
      cam = new T.PerspectiveCamera(17, w / h, 0.05, 90)
    scene.environment = environment
    scene.environmentIntensity = 1.21
    scene.background = new T.Color(0x15171b)
    const bay = photoBay()
    bay.children[1].visible = false
    scene.add(bay)
    wetFloor(renderer, scene, false)
    scene.add(new T.HemisphereLight(0xf1f6ff, 0x727183, 0.55))
    const key = new T.DirectionalLight(0xfff5ed, 1.64)
    key.position.set(-4, 10, -4)
    key.castShadow = true
    Object.assign(key.shadow.camera, { left: -10, right: 10, bottom: -9, top: 9, near: 0.1, far: 36 })
    key.shadow.mapSize.set(4096, 4096)
    key.shadow.normalBias = 0.016
    key.shadow.bias = -0.00019
    scene.add(key)
    const fill = new T.DirectionalLight(0xd8eaff, 0.72)
    fill.position.set(4, 2, -6)
    scene.add(fill)
    for (const [id, x, z, yaw, color, wrap, accent] of [
      ['570s', 4.32, 0.31, 0.92, '#ff5c0a', 0, '#202229'],
      ['svj', 0, -0.97, -0.27, '#abf10f', 5, '#191d25'],
      ['turboS', -4.28, 0.14, -0.88, '#2373e8', 2, '#e3eeff']
    ]) {
      const obj = makeCar({
        ...specFor(carById(id)),
        livery: { color, finish: id === 'svj' ? 'gloss' : 'metallic', wrap, accent }
      })
      obj.position.set(x, 0, z)
      obj.rotation.y = yaw
      obj.children[0].traverse(m => {
        if (m.isMesh && !m.material.transparent) {
          m.castShadow = true
          m.receiveShadow = true
        }
      })
      scene.add(obj)
      const light = new T.PointLight(0xe1eaff, 11, 8, 2)
      light.position.set(x - 1.8, 3.69, -2.08)
      scene.add(light)
    }
    cam.position.set(0, 2.25, -16.98)
    cam.lookAt(0, 0.86, 0)
    renderer.render(scene, cam)
    return renderer.domElement.toDataURL('image/jpeg', 0.97).split(',')[1]
  })
  writeFileSync(new URL('../docs/previews/super-lineup.jpg', import.meta.url), Buffer.from(image, 'base64'))
} finally {
  await browser.close()
}
