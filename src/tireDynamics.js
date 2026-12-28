import { inspectClearance } from './clearance.js'
import { adjusters } from './alignment.js'

// Tire condition and travel use FL, FR, RL, RR throughout. Steering to the
// right produces positive lateral acceleration and loads the left tires.
// These coefficients are game estimates, not manufacturer alignment data.
const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(n, b))
const setting = (n, min, max, base = 0) => (Number.isFinite(n) ? clamp(n, min, max) : base)
const alignment = (axle, key) => {
  const { min, max, stock } = adjusters[key]
  return setting(axle?.[key], min, max, stock)
}

function axleSetup(spec, axle) {
  const front = axle === 'front'
  const a = spec.alignment?.[axle]
  const camber = alignment(a, 'camber')
  const toe = alignment(a, 'toe')
  const offset = alignment(a, 'offset')
  const stiffness = alignment(a, 'stiffness') / 100
  const other = alignment(spec.alignment?.[front ? 'rear' : 'front'], 'stiffness') / 100
  // With more roll stiffness at this axle, the outside tire carries
  // more of the cornering load. A narrower track has a similar effect.
  const transfer = (stiffness - other) / (stiffness + other)
  const balance = 0.107 * transfer + 0.00048 * offset
  // Camber trades straight-line footprint against camber thrust under
  // lateral load. Toe-in softens front turn-in and steadies the rear.
  const footprint = 1 - 0.008 * camber ** 2 - 0.034 * toe ** 2
  const corner =
    -0.032 * camber - balance - 0.033 * Math.max(0, 1 / stiffness - 1) + (front ? -0.012 : 0.012) * toe
  const response = (1 + (front ? -0.14 : 0.18) * toe) * (1 + 0.06 * (stiffness - 1))
  const scrub = 0.0045 * toe ** 2 + 0.00008 * camber ** 2
  const wear =
    1 +
    0.045 * camber ** 2 +
    0.9 * Math.abs(toe) +
    2.6 * toe ** 2 +
    0.0015 * Math.abs(offset) +
    0.05 * (stiffness - 1) ** 2
  return {
    stiffness,
    footprint,
    corner,
    response,
    scrub,
    wear,
    bumpRatio: 0.7 / Math.sqrt(stiffness),
    transfer,
    grip: 1
  }
}

// Studio estimates share the same coefficients as the race. These refer
// to fresh tires with no rub, dry pavement and a representative 0.8 g turn.
export function handling(spec, axle) {
  const a = axleSetup(spec, axle)
  return a.footprint + a.corner
}

export function wearRate(spec, axle) {
  return axleSetup(spec, axle).wear
}

// Quasi-static pitch and roll, with bump travel measured relative to the
// body. Stiffer springs give less travel but higher impact loads. Steering
// geometry and compression are sampled together for each clearance check.
function travel(spec, axles, road, ax, ay, total, bump) {
  const high = spec.body === 'suv' || spec.body === 'truck'
  const limit = high ? 135 : 105
  const height = high ? 1.28 : 1
  for (let i = 0; i < 4; i++) {
    const axle = axles[i >> 1]
    const h = typeof road === 'number' ? road : road?.[i]
    const strike = setting(h, 0, 100) * axle.bumpRatio
    const pitch = (i < 2 ? -1.64 : 1.64) * ax
    const roll = (i % 2 ? -2.04 : 2.04) * ay
    const load = clamp((height * (pitch + roll)) / axle.stiffness, -56, 70)
    total[i] = clamp(load + strike, -56, limit)
    if (bump) bump[i] = total[i] - load
  }
  return total
}

export function compressionFor(spec, bumpMM = 0, ax = 0, ay = 0) {
  return travel(spec, [axleSetup(spec, 'front'), axleSetup(spec, 'rear')], bumpMM, ax, ay, [])
}

export function tireState(spec) {
  const compression = [0, 0, 0, 0]
  return {
    wear: compression.map((_, i) => setting(spec.wear?.[i], 0, 1)),
    bump: [0, 0, 0, 0],
    compression,
    tireAxles: [axleSetup(spec, 'front'), axleSetup(spec, 'rear')],
    clearance: inspectClearance(spec, 0, compression)
  }
}

// An accelerated wear clock makes condition observable over short races.
// 80 km of straight, steady, unstressed running consumes a set. Distances
// are measured at the car, so a static clearance test never costs tread.
export function stepTires(v, dt, road, roughness, lock) {
  const axles = v.tireAxles
  travel(v.spec, axles, road, v.ax, v.ay, v.compression, v.bump)
  v.clearance = inspectClearance(v.spec, v.steer, v.compression, v.clearance)
  const distance = Math.hypot(v.speed, v.lateral) * dt
  const lateral = clamp(v.ay / 9.80665, -1.25, 1.25)
  const cornering = clamp(Math.abs(lateral) / 0.8)
  const pounding = clamp((v.gripUsed - 0.76) / 0.24)
  let drag = 0
  for (let axle = 0; axle < 2; axle++) {
    const a = axles[axle]
    const slip = Math.abs(axle ? v.slipRear : v.slipFront)
    const slide = clamp((slip - 0.035) / 0.24)
    const stress = 1 + 0.7 * pounding + 4.5 * slide + (axle ? 8 * lock : 0)
    const sideLoad = lateral * 0.36 * (1 + a.transfer)
    const foreLoad = clamp((axle ? 1 : -1) * v.ax * 0.032, -0.45, 0.45)
    const rate = (distance / 80000) * a.wear * stress * (1 + foreLoad)
    let grip = 0,
      contact = 0
    for (let i = 2 * axle; i < 2 * axle + 2; i++) {
      const load = i % 2 ? 1 - sideLoad : 1 + sideLoad
      const rub = clamp(-v.clearance[i].gap / 16)
      const impact = clamp(roughness + v.bump[i] / 70)
      // Tread degradation is gradual, with stronger loss toward the end.
      const worn = clamp((v.wear[i] - 0.02) / 0.98)
      const usable = 1 - 0.35 * worn * worn
      const hop = impact * (0.075 + 0.14 * Math.max(0, a.stiffness - 1))
      grip += 0.5 * load * usable * (1 - 0.24 * rub - hop)
      contact += 0.5 * rub
      v.wear[i] = clamp(
        v.wear[i] + rate * load * (1 + impact * a.stiffness) + (distance / 80000) * (25 * rub)
      )
    }
    // Axle contact patches supply both lateral and longitudinal tire forces.
    a.grip = grip * (a.footprint + a.corner * cornering)
    drag += (axle ? 1 - v.frontLoad : v.frontLoad) * (a.scrub + 0.036 * contact)
  }
  return drag
}
