import { collide, strikeWall } from './impacts.js'
// The course uses metres along its centreline plus a right-positive lane offset.
// Non-player drivers plan speeds along this path. Only the player runs the full
// tire model. Difficulty never changes a driver's location or pace to catch up.
const clamp = (x, min, max) => Math.max(min, Math.min(max, x))
const wrap = (x, n) => ((x % n) + n) % n
const gap = (from, to, length) => to - from - length * Math.round((to - from) / length)
const curvature = (track, d) => track.pieces.find(p => d < p.limit)?.r || 0

// Tuned for a standing start. The faster drivers brake later, carry more speed
// through bends and use more of the power available in the selected class.
function driver(spec, level, index = 0) {
  const skill = [1, 0.955, 0.918][index]
  const power = clamp((spec.hp * 745.7 * 0.84) / spec.mass, 70, 235)
  const classFactor = clamp(Math.sqrt(power / 150), 0.76, 1.08)
  return {
    vmax: [24, 33, 43, 56][level] * skill * Math.sqrt(classFactor),
    launch: [2.9, 4.2, 5.8, 7.9][level] * classFactor * skill,
    corner: [2.75, 4.1, 5.95, 7.9][level] * clamp(spec.grip, 0.84, 1.12) * skill,
    brake: [3.15, 4.6, 6.2, 7.95][level] * skill,
    power: power * skill,
    delay: [0.82, 0.52, 0.29, 0.13][level] + index * 0.09
  }
}
function commuter(index) {
  return {
    vmax: 10.4 + ((index * 37) % 47) / 10,
    launch: 1.45,
    corner: 1.65 + 0.14 * (index % 4),
    brake: 2.25,
    power: 60,
    delay: 0
  }
}
// Project a speed limit backwards from every upcoming bend using v² = u² + 2as.
// The inside line has a smaller radius, hence a lower allowable speed.
function speedLimit(track, d, offset, profile) {
  let square = profile.vmax ** 2
  for (const p of track.pieces) {
    if (!p.r || p.limit <= d) continue
    const remaining = Math.max(0, p.start - d - 3)
    if (remaining * 2 * profile.brake > square) break
    square = Math.min(square, Math.abs(p.r - offset) * profile.corner + 2 * remaining * profile.brake)
  }
  return Math.sqrt(square)
}
function acceleration(profile, speed) {
  return clamp(profile.power / Math.max(8, speed) - 0.00027 * speed ** 2 - 0.13, 0.3, profile.launch)
}

function surfaceProfile(profile, adhesion) {
  // Reduce braking and launch forces and corner limits together.
  return {
    ...profile,
    brake: profile.brake * adhesion,
    corner: profile.corner * adhesion,
    launch: profile.launch * adhesion,
    vmax: profile.vmax * Math.sqrt(adhesion)
  }
}

export function parTime(track, spec, level, traffic = 0, adhesion = 1) {
  // Use the same class and corner limits as a clean reference run. Give a solo
  // learner extra margin, especially at low difficulty or on a busy course.
  const profile = surfaceProfile(driver(spec, level), adhesion)
  let v = 0,
    d = 0,
    t = 0
  const dt = 0.1
  while (d < track.length && t < 900) {
    v += clamp(speedLimit(track, d, 0, profile) - v, -profile.brake * dt, acceleration(profile, v) * dt)
    d += v * dt
    t += dt
  }
  return Math.ceil(t * [1.15, 1.1, 1.06, 1.03][level] + traffic * 0.24 + profile.delay)
}

function pose(track, car) {
  const p = track.at(car.progress, car.offset)
  car.x = p.x
  car.z = p.z
  car.roadYaw = p.yaw
  car.yaw = p.yaw + Math.atan2(car.side, Math.max(2, car.forward))
}
function spawn(track, kind, index, progress, offset, profile) {
  const car = {
    kind,
    index,
    id: kind + '-' + (index + 1),
    profile,
    progress,
    offset,
    goal: offset,
    speed: 0,
    forward: 0,
    side: 0,
    steer: 0,
    ax: 0,
    ay: 0,
    braking: false,
    finished: null,
    hidden: false,
    changeAfter: 0,
    yawRate: 0,
    damage: 0,
    impact: null,
    skid: 0,
    pinned: false
  }
  if (kind === 'civilian') {
    car.speed = car.forward = speedLimit(track, progress, offset, profile)
  }
  pose(track, car)
  return car
}

// Reserve each driver's intended lane as well as the space they occupy during
// a lane change. Traffic keeps to its lane. Only rivals look for overtakes.
function occupies(other, lane) {
  return (
    lane >= Math.min(other.offset, other.goal) - 2.55 && lane <= Math.max(other.offset, other.goal) + 2.55
  )
}
function laneScore(car, lane, actors, length) {
  let clear = 200
  for (const other of actors) {
    if (other === car || other.hidden || !occupies(other, lane)) continue
    const delta = gap(car.progress, other.progress, length)
    const closing = car.speed - other.forward
    // Reject a merge that would force another driver to brake or cut across a car.
    if (
      Math.abs(lane - car.offset) > 1 &&
      (Math.abs(delta) < 10 ||
        (delta < 0 && delta - closing * 2.65 > -10) ||
        (delta > 0 && delta - closing * 1.6 < 8))
    )
      return -1
    if (delta > 0 && closing > -0.35) clear = Math.min(clear, delta - Math.max(0, closing) * 2.4)
  }
  return clear
}
function planPass(car, lanes, actors, length, time) {
  if (time < car.changeAfter || Math.abs(car.offset - car.goal) > 0.1) return
  const blocked = laneScore(car, car.goal, actors, length)
  if (blocked > 18) return
  let best = blocked + 6
  for (const lane of lanes) {
    if (Math.abs(lane - car.offset) > 4.3 || Math.abs(lane - car.offset) < 1) continue
    const score = laneScore(car, lane, actors, length)
    if (score >= 0 && score > best) {
      car.goal = lane
      best = score
      car.changeAfter = time + 2.1
    }
  }
}

// Maintain a stopping margin to the bumper in front. Check lateral clearance
// throughout the pass, not just at the destination lane.
function follow(car, actors, length, limit, r) {
  const margin = car.kind === 'civilian' ? 1.05 : 0.43
  const scale = r ? 1 - car.offset / r : 1
  for (const other of actors) {
    if (other === car || other.hidden || !occupies(other, car.offset)) continue
    const delta = gap(car.progress, other.progress, length) * scale
    if (delta <= 0 || delta > 165) continue
    const ahead = Math.max(0, other.forward)
    const movingOver = Math.abs(car.offset - car.goal) > 0.4
    // Leave room for a low-speed pull-out around a stationary queue.
    const standstill = !movingOver && ahead < 2 ? 10 : 6
    const space = delta - standstill - margin * ahead
    limit = Math.min(limit, Math.sqrt(Math.max(0, ahead ** 2 + 2 * (car.profile.brake + 1) * space)))
    // If a driver cuts into the gap, prioritize avoiding contact.
    if (delta < 6.5) limit = Math.min(limit, Math.max(0, ahead + (delta - 6.5) * 1.5))
    if (other.kind && delta < 5.65) car.speed = Math.min(car.speed, Math.max(0, ahead - 0.3))
  }
  return limit
}

function advance(car, actors, track, time, dt) {
  if (car.skid > 0) {
    // During a slide, the collision impulse takes precedence over path following.
    // The driver then arrests the spin and steers back to the intended lane.
    const brake = 7.2 * dt
    car.side -= clamp(car.side, -brake, brake)
    car.forward -= clamp(car.forward, -brake, brake)
    car.speed = Math.hypot(car.forward, car.side)
    car.offset += car.side * dt
    const r = curvature(track, wrap(car.progress, track.length))
    car.progress += (car.forward * dt) / (r ? 1 - car.offset / r : 1)
    car.yawRate *= Math.exp(-3.5 * dt)
    const yaw = car.yaw + car.yawRate * dt
    pose(track, car)
    const error = yaw - car.roadYaw
    car.yaw = car.roadYaw + Math.atan2(Math.sin(error), Math.cos(error)) * Math.exp(-3 * dt)
    car.skid = Math.max(0, car.skid - dt)
    if (Math.abs(car.side) > 0.1 || car.forward < -0.1 || Math.abs(car.yaw - car.roadYaw) > 0.04)
      car.skid = Math.max(car.skid, dt)
    if (!car.skid) car.yawRate = 0
    car.braking = true
    if (car.kind === 'rival' && car.finished === null && car.progress >= track.length) car.finished = time
    return
  }
  if (time < car.profile.delay) return
  const d = wrap(car.progress, track.length),
    r = curvature(track, d)
  let limit = speedLimit(track, d, car.offset, car.profile) * (1 - 0.24 * car.damage)
  if (car.finished !== null) limit = Math.min(limit, 20)
  const target = follow(car, actors, track.length, limit, r)
  const brake = target < limit - 0.5 ? 9.8 : car.profile.brake + 0.4
  const oldV = car.speed,
    oldSide = car.side
  car.speed += clamp(
    target - car.speed,
    -brake * dt,
    acceleration(car.profile, car.speed) * dt * (1 - 0.45 * car.damage)
  )
  const error = car.goal - car.offset
  const sideLimit = Math.min(3.6, (car.speed + 0.2) * 0.52)
  car.side += clamp(clamp(error * 2.5, -sideLimit, sideLimit) - car.side, -5.2 * dt, 5.2 * dt)
  if (Math.abs(car.side * dt) > Math.abs(error)) car.side = error / dt
  car.offset += car.side * dt
  car.forward = Math.sqrt(Math.max(0, car.speed * car.speed - car.side * car.side))
  const scale = r ? 1 - car.offset / r : 1
  car.progress += (car.forward * dt) / scale
  car.ax = (car.speed - oldV) / dt
  car.ay = (r ? car.forward ** 2 / (r - car.offset) : 0) + (car.side - oldSide) / dt
  car.steer = clamp(Math.atan2(2.72 * car.ay, Math.max(6, car.speed) ** 2), -0.5, 0.5)
  car.braking = car.ax < -0.65
  if (car.kind === 'rival' && car.finished === null && car.progress >= track.length) {
    car.finished = time
  }
  car.hidden = car.finished !== null && car.progress >= track.length + 85
  pose(track, car)
}

// A contact can displace a traffic car away from the path controller. Reproject
// the new world position without losing the lap number at the start/finish seam.
function align(track, car, time) {
  let loc = track.nearest(car.x, car.z)
  car.pinned = strikeWall(car, track, loc, time)
  if (car.pinned) loc = track.nearest(car.x, car.z)
  car.offset = loc.offset
  car.progress += gap(car.progress, loc.distance, track.length)
  car.roadYaw = loc.yaw
}
function playerFrame(track, player, progress) {
  const p = track.at(progress)
  const offset = (player.x - p.x) * Math.cos(p.yaw) - (player.z - p.z) * Math.sin(p.yaw)
  const sin = Math.sin(player.yaw - p.yaw),
    cos = Math.cos(player.yaw - p.yaw)
  const lateral = player.lateral || 0
  return {
    progress,
    offset,
    goal: offset,
    forward: player.speed * cos - lateral * sin,
    side: player.speed * sin + lateral * cos
  }
}
export function createField(track, spec, { rivals = 0, traffic = 0, level = 1, adhesion = 1 } = {}) {
  const lanes = [-3, -1, 1, 3].map(i => (i * track.width) / 8)
  const cars = [],
    racers = []
  for (let i = 0; i < rivals; i++) {
    // Stagger outside the player's launch corridor. Cars fan out towards the outer lanes.
    const actor = spawn(
      track,
      'rival',
      i,
      [10, 4, 0.25][i],
      [-3.6, 4, -4.1][i],
      surfaceProfile(driver(spec, level, i), adhesion)
    )
    actor.goal = lanes[i === 1 ? 3 : 0]
    cars.push(actor)
    racers.push(actor)
  }
  for (let i = 0; i < traffic; i++) {
    const distance = 65 + (i * (track.length - 115)) / traffic
    const lane = [2, 0, 3, 1, 3, 0, 2, 1, 0, 3, 1, 2][i % 12]
    const offset = lanes[lane] + 0.18 * Math.cos(2.4 * i)
    cars.push(spawn(track, 'civilian', i, distance, offset, surfaceProfile(commuter(i), adhesion)))
  }
  let nextPlan = 0
  function step(player, progress, time, dt) {
    if (!cars.length) return null
    const frame = playerFrame(track, player, progress)
    const actors = [...cars, frame]
    if (time >= nextPlan) {
      for (const c of racers) if (!c.hidden) planPass(c, lanes, actors, track.length, time)
      nextPlan = time + 0.13
    }
    const previous = player.impact
    for (const car of cars) {
      if (car.hidden) continue
      car.pinned = false
      advance(car, actors, track, time, dt)
      if (car.skid) align(track, car, time)
    }
    // Most frames need one pass. Repeat for a pile-up or a car pinned to a wall.
    for (let pass = 0; pass < 28; pass++) {
      let moved = false
      for (const car of cars) {
        if (car.hidden) continue
        if (collide(player, car, time)) {
          align(track, car, time)
          moved = true
        }
        if (!car.skid) continue
        for (const other of cars) {
          if (other === car || other.hidden || !collide(car, other, time)) continue
          align(track, car, time)
          align(track, other, time)
          moved = true
        }
      }
      if (!moved) break
    }
    return player.impact !== previous ? player.impact : null
  }
  return { cars, racers, step }
}
