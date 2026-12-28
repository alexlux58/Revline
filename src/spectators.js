import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { personModels } from './media.js'
import { randomSequence } from './surfaces.js'

// Reserve the inner portion of the sidewalk, behind the barrier, for spectators.
// Reuse a small pool of skinned models instead of animating the entire district.
export function spectators(scene, track, fast = false) {
  const models = personModels().filter(Boolean)
  if (!models.length || !track.city) return () => {}
  const rand = randomSequence((533 + track.length) | 0)
  const spots = []
  const width = track.width / 2 + 4
  const rural = ['calabasas', 'malibu'].includes(track.city.id)
  const placements = []
  for (let d = 9; d < track.length; d += rural ? 76 + rand() * 118 : 32 + rand() * 49) {
    for (const side of [-1, 1]) {
      if (d > 9 && rand() < 0.42) continue
      const size = d === 9 ? 3 : 1 + Math.floor(rand() * 4)
      for (let n = 0; n < size; n++) {
        const walk = n === 0 && d > 20 && rand() < 0.42
        const lane = side * (width + (walk ? 2.05 : 0.79 + rand() * 0.43))
        const base = d + n * (0.96 + rand() * 0.46)
        const pos = track.at(base, lane)
        if (track.city.water && pos.x < track.city.waterline + 1) continue
        if (Math.abs(track.nearest(pos.x, pos.z).offset) < width + 0.5) continue
        if (scene.userData.plants?.some(p => Math.hypot(pos.x - p.x, pos.z - p.z) < 0.8)) continue
        placements.push({
          d: base,
          side,
          lane,
          pos,
          walk,
          rate: 0.75 + rand() * 0.32,
          phase: rand() * 10,
          scale: 0.94 + 0.1 * rand(),
          index: (spots.length + n + Math.floor(d)) % models.length
        })
      }
      spots.push(size)
    }
  }
  const groups = models.map(() => [])
  function person(i) {
    const model = models[i]
    const actor = clone(model.scene)
    const mixer = new T.AnimationMixer(actor)
    const clips = ['Idle', 'Walk'].map(action =>
      mixer.clipAction(model.animations.find(c => c.name === action) || model.animations[0])
    )
    actor.traverse(m => {
      if (m.isSkinnedMesh) {
        m.castShadow = true
        m.receiveShadow = true
        m.frustumCulled = false
      }
    })
    scene.add(actor)
    return { actor, mixer, clips, head: actor.getObjectByName('Head'), slot: null }
  }
  const v = new T.Vector3(),
    f = new T.Vector3(),
    eye = new T.Vector3(),
    watch = new T.Vector3()
  let time = 0
  return (cam, dt, car) => {
    cam.getWorldDirection(f)
    eye.copy(cam.position)
    time += dt
    const count = models.map(() => 0)
    const visible = []
    for (const s of placements) {
      v.set(s.pos.x, 1, -s.pos.z).sub(eye)
      if (v.lengthSq() > (fast ? 50 : 95) ** 2 || v.dot(f) < -2) continue
      s.dist = v.lengthSq()
      visible.push(s)
    }
    visible.sort((a, b) => a.dist - b.dist)
    for (const s of visible.slice(0, fast ? 6 : 15)) {
      const i = s.index,
        k = count[i]++
      const o = (groups[i][k] ??= person(i))
      const { actor, mixer, clips, head } = o
      actor.visible = true
      const phase = (time * s.rate + s.phase) % 20
      const back = phase > 10
      const walkPos = (back ? 20 - phase : phase) - 5
      const p = s.walk ? track.at(s.d + walkPos, s.lane) : s.pos
      // Smooth both turnarounds, including the wrap from 20 back to 0.
      const turn = phase < 5 ? phase : phase >= 15 ? phase - 20 : phase - 10
      const change = 0.5 - 0.5 * Math.cos(Math.PI * T.MathUtils.clamp((turn + 0.35) / 0.7, 0, 1))
      const h = phase < 5 || phase >= 15 ? 1 - change : change
      actor.position.set(p.x, 0.075, -p.z)
      actor.rotation.y =
        -p.yaw + (s.walk ? Math.PI * (1 - h) : (-s.side * Math.PI) / 2 + (s.phase - 5) * 0.047)
      actor.scale.setScalar(s.scale)
      if (o.slot !== s) {
        mixer.stopAllAction()
        const a = clips[s.walk ? 1 : 0]
        a.reset().play()
        a.time = (time * s.rate + s.phase) % a.getClip().duration
        o.slot = s
      }
      mixer.update(dt * s.rate)
      if (head && !s.walk && car) {
        watch.set(car.x - p.x, 0, p.z - car.z)
        const yaw = Math.atan2(watch.x, watch.z) - actor.rotation.y
        head.rotation.y = T.MathUtils.clamp(Math.atan2(Math.sin(yaw), Math.cos(yaw)), -0.65, 0.65) * 0.88
      }
    }
    groups.forEach((pool, i) => {
      for (let k = count[i]; k < pool.length; k++) pool[k].actor.visible = false
    })
  }
}
