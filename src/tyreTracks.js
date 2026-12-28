import * as T from 'three'
import { paint, randomSequence } from './surfaces.js'

// A ring of short contact patches persists for the current heat. Slip angles
// come from the physics tires. The driver's actions alone do not draw rubber.
export function tyreTracks(scene, fast, wet = false) {
  const capacity = fast ? 190 : 540,
    random = randomSequence(52)
  const mark = paint(128, 128, (c, w, h) => {
    for (let i = 0; i < w; i++) {
      const band = i / w
      const shoulder = Math.sin(band * Math.PI) ** 0.44
      const groove = (i + 3) % 31 < 5 ? 0.25 : 1
      c.globalAlpha = groove * shoulder * (0.58 + 0.42 * random())
      c.fillStyle = '#0a0b0f'
      c.fillRect(i, 0, 1, h)
    }
  })
  const strip = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const rubber = new T.MeshBasicMaterial({
    map: mark,
    opacity: wet ? 0.19 : 0.69,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  })
  const trails = new T.InstancedMesh(strip, rubber, capacity)
  trails.frustumCulled = false
  trails.count = 0
  scene.add(trails)
  const old = [],
    step = new T.Object3D()
  const smoke = []
  const cloud = paint(96, 96, c => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 47)
    g.addColorStop(0, '#ecedf0ed')
    g.addColorStop(0.48, '#c6c6c968')
    g.addColorStop(1, '#aaaab000')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  for (let k = 0; k < (fast ? 0 : 30); k++) {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false }))
    sprite.visible = false
    sprite.renderOrder = 3
    scene.add(sprite)
    smoke.push({ sprite, life: 0 })
  }
  let last = 0,
    free = 0,
    interval = 0
  return (car, input, dt) => {
    const speed = Math.abs(car.speed),
      sin = Math.sin(car.yaw),
      cos = Math.cos(car.yaw)
    for (const q of smoke) {
      if (q.life <= 0) continue
      q.life = Math.max(0, q.life - dt * (wet ? 2.2 : 1.25))
      q.sprite.visible = q.life > 0
      q.sprite.position.addScaledVector(q.drift, dt)
      q.sprite.material.opacity = q.life ** 1.35 * q.density
      q.sprite.material.rotation += dt * 0.18
      q.sprite.scale.setScalar(0.36 + 1.95 * (1 - q.life))
    }
    interval -= dt
    for (let i = 0; i < 4; i++) {
      const rear = i > 1
      const slip = Math.abs(rear ? car.slipRear : car.slipFront)
      const friction = Math.max((slip - 0.12) * 3.7, rear ? input.handbrake || 0 : 0, car.abs ? 0.25 : 0)
      const amount = T.MathUtils.clamp(Math.max(friction, wet && rear ? (speed - 4) / 27 : 0), 0, 1)
      const dz = ((rear ? -1 : 1) * car.wheelbase) / 2,
        dx = (i % 2 ? 1 : -1) * (car.spec.body === 'truck' ? 0.89 : 0.785)
      const x = car.x + dx * cos + dz * sin,
        z = -car.z + dx * sin - dz * cos
      if (speed < 4 || amount < 0.1) {
        old[i] = null
        continue
      }
      const prev = old[i]
      if (prev) {
        const gap = Math.hypot(x - prev.x, z - prev.z)
        if (gap < 0.17) continue
        if (gap < 6) {
          step.position.set((x + prev.x) / 2, 0.011, (z + prev.z) / 2)
          step.scale.set(0.225, 1, gap + 0.035)
          step.rotation.y = Math.atan2(x - prev.x, z - prev.z)
          step.updateMatrix()
          trails.setMatrixAt(last, step.matrix)
          last = (last + 1) % capacity
          trails.count = Math.min(trails.count + 1, capacity)
          trails.instanceMatrix.needsUpdate = true
        }
      }
      old[i] = { x, z }
      if (smoke.length && interval <= 0 && rear && amount > 0.33) {
        const q = smoke[free++ % smoke.length]
        q.life = 1
        q.density = (wet ? 0.19 : 0.31) * amount
        q.drift = new T.Vector3(
          (random() - 0.5) * 0.7 + sin * car.speed * 0.048,
          0.55 + random() * 0.6,
          -cos * car.speed * 0.048
        )
        q.sprite.position.set(x, 0.16, z)
        q.sprite.scale.setScalar(0.22)
        q.sprite.material.opacity = 0.1
        q.sprite.visible = true
      }
    }
    if (interval <= 0) interval = wet ? 0.026 : 0.046
  }
}
