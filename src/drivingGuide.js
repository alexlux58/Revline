import * as T from 'three'
import { handling } from './tireDynamics.js'

const clamp = (value, lo, hi) => Math.max(lo, Math.min(value, hi))
const significant = p => p.r && (p.limit - p.start) / Math.abs(p.r) > 0.17

// A training line, not a path controller. Shallow turns need less road
// width. Ease out before turn-in, clip the inside, then unwind on exit.
export function lineOffset(turns, d) {
  let offset = 0
  for (const p of turns) {
    const arc = p.limit - p.start
    const approach = clamp(arc * 0.52, 24, 70)
    if (d < p.start - approach || d > p.limit + approach) continue
    const weight = Math.sign(p.r) * clamp(arc / Math.abs(p.r), 0, 1)
    if (d < p.start || d > p.limit) {
      const gap = Math.max(p.start - d, d - p.limit)
      offset -= weight * (1 + Math.cos((Math.PI * gap) / approach)) * 1.1
    } else {
      const phase = (d - p.start) / arc
      offset += weight * (0.36 - 2.56 * Math.cos(2 * Math.PI * phase))
    }
  }
  return clamp(offset, -3.1, 3.1)
}

export function drivingGuide(track, spec, adhesion) {
  const turns = track.pieces.filter(significant)
  let brakingFor = null
  const tireBalance = Math.min(handling(spec, 'front'), handling(spec, 'rear'))
  return {
    turns,
    read(player, station) {
      const bend = turns.find(p => p.limit > station)
      if (!bend) return null
      const speed = Math.max(0, player.speed)
      const wear = Math.max(...player.wear)
      const mu = spec.grip * adhesion * (1 - 0.14 * player.damage) * (1 - 0.35 * wear * wear)
      // Target a sustained fraction of lateral grip. Leave margin for
      // corrections, reaction time and weight transfer before turn-in.
      const target = Math.sqrt(6.95 * mu * tireBalance * Math.abs(bend.r))
      const gap = Math.max(0, bend.start - station)
      const decel = 8.1 * Math.min(mu, spec.brake || 1)
      const slow = Math.max(0, (speed ** 2 - target ** 2) / (2 * decel))
      const brakingDistance = slow > 0 ? slow + speed * 0.47 : 0
      const margin = gap - brakingDistance
      const hot = speed > target + 1.2
      // Avoid flashing between lift and brake as weight moves forward.
      // Hold the prompt while decelerating to the target. Leave steering
      // room on the arc by calling for a lift for a small overspeed.
      const inTurn = gap === 0
      const late = bend.limit - station < Math.min(24, 0.24 * (bend.limit - bend.start))
      const hold = brakingFor === bend && margin < speed * 1.6
      const mustSlow = hot && (margin <= 0 || hold)
      const hard = mustSlow && (!inTurn || speed > target * 1.27)
      brakingFor = hard ? bend : null
      const phase = late
        ? 'exit'
        : hard
          ? 'brake'
          : hot && margin < speed * 0.94
            ? 'lift'
            : gap > 0
              ? 'approach'
              : 'turn'
      return {
        bend,
        gap,
        target,
        phase,
        brakingDistance,
        right: bend.r > 0,
        visible: gap < Math.max(155, speed * 3.9, brakingDistance + speed * 1.2)
      }
    }
  }
}

// One draw call. Paint is fixed at world stations, with only the section
// ahead of the car submitted. Depth testing hides markers behind vehicles.
export function guideMesh(scene, track, turns) {
  const spacing = 5,
    points = [],
    distances = [],
    idx = []
  for (let d = spacing; d < track.length - 3; d += spacing) {
    const offset = lineOffset(turns, d)
    const p = track.at(d, offset)
    const next = track.at(d + 0.4, lineOffset(turns, d + 0.4))
    const yaw = Math.atan2(next.x - p.x, next.z - p.z)
    const s = Math.sin(yaw),
      c = Math.cos(yaw)
    const base = points.length / 3
    for (const [x, z] of [
      [-0.81, -0.93],
      [0, 0.13],
      [0.81, -0.93],
      [-0.81, -0.1],
      [0, 1.06],
      [0.81, -0.1]
    ]) {
      points.push(p.x + x * c + z * s, 0.061, -p.z + x * s - z * c)
    }
    for (const k of [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4]) idx.push(base + k)
    distances.push(d)
  }
  const g = new T.BufferGeometry()
  const colors = new T.BufferAttribute(new Float32Array(4 * 6 * distances.length), 4)
  colors.setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', colors)
  g.setIndex(idx)
  const material = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
    fog: false
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(g, material)
  mesh.name = 'Corner guide'
  mesh.visible = false
  scene.add(mesh)
  const clear = new T.Color('#4ceacc'),
    coasting = new T.Color('#ffb930'),
    brake = new T.Color('#ff3828')
  return (station, advice, speed) => {
    mesh.visible = Number.isFinite(station)
    if (!mesh.visible) return
    const start = clamp(Math.floor(station / spacing), 0, distances.length)
    const end = Math.min(distances.length, start + 26)
    if (start === end) {
      mesh.visible = false
      g.setDrawRange(0, 0)
      return
    }
    const slowAt =
      advice && speed > advice.target + 1.2
        ? advice.phase === 'brake'
          ? station
          : advice.bend.start - advice.brakingDistance
        : Infinity
    for (let i = start; i < end; i++) {
      const d = distances[i],
        gap = d - station
      const alert = advice && d < advice.bend.limit - 10 && advice.phase !== 'exit'
      const color =
        alert && d >= slowAt && !(advice.gap === 0 && advice.phase === 'lift')
          ? brake
          : alert && d >= slowAt - speed * 0.94
            ? coasting
            : clear
      const opacity = clamp((gap - 3) / 9, 0, 1) * clamp((122 - gap) / 58, 0, 1)
      const strength = color !== clear ? 0.97 : advice && advice.bend.start - d < 75 ? 0.74 : 0.42
      for (let k = i * 6; k < i * 6 + 6; k++) colors.setXYZW(k, color.r, color.g, color.b, opacity * strength)
    }
    colors.clearUpdateRanges()
    colors.addUpdateRange(start * 24, (end - start) * 24)
    colors.needsUpdate = true
    g.setDrawRange(start * 12, (end - start) * 12)
  }
}
