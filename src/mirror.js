import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// This mirror uses its own rear camera. Reuse a small render target and the
// main view’s shadow map. The mounting bracket lives in dashboard space.
export function rearMirror(cockpit, renderer) {
  const mount = new T.Group()
  mount.position.set(0.238, 0.237, -0.59)
  const shell = new T.MeshStandardMaterial({ color: 0x151719, roughness: 0.47, metalness: 0.27 })
  function frame(w, h, d, y, z, r) {
    const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), shell)
    o.position.set(0, y, z)
    mount.add(o)
  }
  frame(0.272, 0.083, 0.03, 0, 0, 0.012)
  frame(0.021, 0.156, 0.028, 0.097, -0.049, 0.007)
  frame(0.04, 0.035, 0.055, 0.018, -0.024, 0.011)
  frame(0.036, 0.015, 0.018, -0.042, -0.003, 0.004)
  const buffer = new T.WebGLRenderTarget(432, 112, {
    type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  })
  const camera = new T.PerspectiveCamera(24, 432 / 112, 0.32, 1100)
  buffer.texture.repeat.x = -1
  buffer.texture.offset.x = 1
  const m = new T.MeshBasicMaterial({ color: 0xc3d3e1, map: buffer.texture, fog: false })
  const glass = new T.Mesh(new T.PlaneGeometry(0.254, 0.066), m)
  glass.position.z = 0.0157
  mount.add(glass)
  cockpit.add(mount)
  let last = -1
  return {
    update(scene, cam, p, clock, slow) {
      mount.visible = cam.aspect >= 1.35
      if (!mount.visible || clock - last < (slow ? 0.11 : 0.048)) return
      last = clock
      const x = Math.sin(p.yaw),
        z = Math.cos(p.yaw)
      camera.position.set(p.x - x * 0.32, cam.position.y + 0.14, -p.z + z * 0.32)
      camera.lookAt(p.x - 18 * x, cam.position.y - 0.94, -p.z + 18 * z)
      const shadow = renderer.shadowMap.autoUpdate
      const old = renderer.getRenderTarget()
      renderer.shadowMap.autoUpdate = false
      cockpit.visible = false
      renderer.setRenderTarget(buffer)
      renderer.render(scene, camera)
      renderer.setRenderTarget(old)
      cockpit.visible = true
      renderer.shadowMap.autoUpdate = shadow
    },
    dispose() {
      buffer.dispose()
    }
  }
}
