import { extraField } from './additions.js'
// Planar contact in the physics world (+z forward, positive yaw turns right).
// A car's contact-point speed includes rotation, not just the speedometer value.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const dimensions = {
  ...extraField('shape'),
  gtr: [4.71, 1.9],
  supra: [4.38, 1.86],
  skyline: [4.6, 1.8],
  m2: [4.58, 1.88],
  m3: [4.8, 1.91],
  m4: [4.79, 1.89],
  m5: [4.98, 1.91],
  amg: [4.75, 1.88],
  mustang: [4.81, 1.92],
  camaro: [4.78, 1.9],
  corvette: [4.63, 1.94],
  viper: [4.46, 1.94],
  charger: [5.1, 1.92],
  chargerSrt: [5.1, 1.92],
  durango: [5.1, 1.98],
  truck: [5.9, 2.2],
  muscle: [5.02, 1.93],
  coupe: [4.72, 1.9]
}

function body(v, time) {
  const npc = !!v.profile
  const civilian = v.kind === 'civilian'
  const suv = civilian && v.index % 3 === 1
  const model = npc ? ['supra', 'mustang', 'm3'][v.index] : v.spec.id
  const [length, baseWidth] = civilian
    ? [4.68, suv ? 1.92 : 1.84]
    : dimensions[model] || dimensions[v.spec.body] || dimensions.coupe
  // Offset only enlarges the contact box if the tire protrudes beyond the body.
  const axle = v.spec?.alignment
  const recess = v.spec?.trackOut ? 17 : 13
  const protrusion = Math.max(0, -(axle?.front?.offset || 0) - recess, -(axle?.rear?.offset || 0) - recess)
  const width = baseWidth + (npc ? 0 : (v.spec.trackOut || 0) * 2.4 + protrusion * 0.002)
  // A driver holding the brakes on the starting grid resists a low-speed shove.
  const held = npc && time < v.profile.delay
  const mass = npc
    ? (civilian ? (suv ? 1990 : 1570) : [1550, 1780, 1760][v.index]) * (held ? 5 : 1)
    : v.spec.mass
  const sin = Math.sin(v.yaw),
    cos = Math.cos(v.yaw)
  const yaw = npc ? v.roadYaw : v.yaw
  const u = npc ? v.forward : v.speed,
    w = npc ? v.side : v.lateral
  return {
    v,
    sin,
    cos,
    halfL: length / 2,
    halfW: width / 2,
    inv: 1 / mass,
    spin: 12 / (mass * (length ** 2 + width ** 2)),
    vx: u * Math.sin(yaw) + w * Math.cos(yaw),
    vz: u * Math.cos(yaw) - w * Math.sin(yaw),
    omega: v.yawRate || 0
  }
}

function save(b) {
  const v = b.v
  v.yawRate = clamp(b.omega, -5, 5)
  if (v.profile) {
    const c = Math.cos(v.roadYaw),
      s = Math.sin(v.roadYaw)
    v.forward = b.vx * s + b.vz * c
    v.side = b.vx * c - b.vz * s
    v.speed = Math.hypot(v.forward, v.side)
    v.skid = Math.max(v.skid, 0.32)
    v.braking = true
  } else {
    v.speed = b.vx * b.sin + b.vz * b.cos
    v.lateral = b.vx * b.cos - b.vz * b.sin
  }
}

function record(b, kind, time, impact, deltaV) {
  if (impact < 0.8) return
  const v = b.v,
    last = v.impact
  if (last && time - last.time < 0.22 && impact < last.impact * 1.4) return
  const x = b.rx * b.cos - b.rz * b.sin,
    z = b.rz * b.cos + b.rx * b.sin
  const side = Math.abs(x) > 0.32 * b.halfW ? Math.sign(x) : 0
  const end = Math.abs(z) > 0.58 * b.halfL ? Math.sign(z) : 0
  const severity = clamp(deltaV / 17, 0, 1)
  const damage = clamp((deltaV - 1.4) / 21, 0, 1) ** 1.45
  v.damage = Math.min(1, (v.damage || 0) + damage)
  v.impact = { serial: (last?.serial || 0) + 1, kind, time, side, end, severity, impact, deltaV }
  if (deltaV > (v.peakImpact?.deltaV || 0)) v.peakImpact = v.impact
}

// Apply equal and opposite impulses at one shared point. The rotational terms
// reduce the force needed at a corner relative to a centred head-on strike.
function solve(a, b, nx, nz, x, z, time) {
  a.rx = x - a.v.x
  a.rz = z - a.v.z
  if (b) {
    b.rx = x - b.v.x
    b.rz = z - b.v.z
  }
  const speed = (q, dx, dz) => (q ? (q.vx + q.omega * q.rz) * dx + (q.vz - q.omega * q.rx) * dz : 0)
  const arm = (q, dx, dz) => q.rz * dx - q.rx * dz
  const compliance = (q, dx, dz) => (q ? q.inv + q.spin * arm(q, dx, dz) ** 2 : 0)
  const push = (q, dx, dz, j) => {
    q.vx += j * dx * q.inv
    q.vz += j * dz * q.inv
    q.omega += j * arm(q, dx, dz) * q.spin
  }
  const closing = (dx, dz) => speed(a, dx, dz) - speed(b, dx, dz)
  const impact = closing(nx, nz)
  if (impact <= 0) return
  const bounce = impact < 0.8 ? 0 : (b ? 0.31 : 0.18) / (1 + impact / 13)
  const hit = (dx, dz, amount, cap = Infinity) => {
    const j = clamp(amount / (compliance(a, dx, dz) + compliance(b, dx, dz)), -cap, cap)
    push(a, dx, dz, -j)
    if (b) push(b, dx, dz, j)
    return j
  }
  const normal = hit(nx, nz, (1 + bounce) * impact)
  const tangent = hit(nz, -nx, closing(nz, -nx), (b ? 0.27 : 0.38) * normal)
  // Friction can rotate the same corner back into contact.
  const extra = hit(nx, nz, Math.max(0, closing(nx, nz)))
  const impulse = Math.hypot(normal + extra, tangent)
  save(a)
  record(a, b ? b.v.kind || 'player' : 'barrier', time, impact, impulse * a.inv)
  if (b) {
    save(b)
    record(b, a.v.kind || 'player', time, impact, impulse * b.inv)
  }
}

const radius = (b, x, z) =>
  Math.abs(x * b.sin + z * b.cos) * b.halfL + Math.abs(x * b.cos - z * b.sin) * b.halfW

// Separating-axis test on both oriented rectangles. A clipped tangent interval
// locates the contact patch and gives an off-centre strike its turning moment.
export function collide(aCar, bCar, time) {
  const dx = bCar.x - aCar.x,
    dz = bCar.z - aCar.z
  if (dx * dx + dz * dz > 42) return false
  const a = body(aCar, time),
    b = body(bCar, time)
  let depth = Infinity,
    nx,
    nz
  for (const [x, z] of [
    [a.sin, a.cos],
    [a.cos, -a.sin],
    [b.sin, b.cos],
    [b.cos, -b.sin]
  ]) {
    const d = dx * x + dz * z
    const overlap = radius(a, x, z) + radius(b, x, z) - Math.abs(d)
    if (overlap <= 0) return false
    if (overlap < depth) {
      depth = overlap
      const sign = d < 0 ? -1 : 1
      nx = x * sign
      nz = z * sign
    }
  }
  const tangent = dx * nz - dz * nx,
    ta = radius(a, nz, -nx),
    tb = radius(b, nz, -nx)
  const t = (Math.min(ta, tangent + tb) + Math.max(-ta, tangent - tb)) / 2
  const n = radius(a, nx, nz) - depth / 2
  solve(a, b, nx, nz, aCar.x + nx * n + nz * t, aCar.z + nz * n - nx * t, time)
  // Keep the player's path continuous on small overlaps. A traffic car pinned
  // against the barrier must instead let the player's body move away.
  const share = !aCar.profile && bCar.profile ? (bCar.pinned ? 1 : 0) : a.inv / (a.inv + b.inv)
  const gap = depth + 0.001
  aCar.x -= nx * gap * share
  aCar.z -= nz * gap * share
  bCar.x += nx * gap * (1 - share)
  bCar.z += nz * gap * (1 - share)
  return true
}

export function strikeWall(v, track, location, time) {
  const limit = track.width / 2 + 3.71
  if (Math.abs(location.offset) < limit - 3.3) return false
  const b = body(v, time)
  let worst = 0,
    point
  const corners = []
  for (const side of [-b.halfW, b.halfW])
    for (const end of [-b.halfL, b.halfL]) {
      const x = v.x + b.cos * side + b.sin * end,
        z = v.z - b.sin * side + b.cos * end
      const here = track.nearest(x, z)
      const depth = Math.abs(here.offset) - limit
      corners.push({ x, z, depth })
      if (depth > worst) {
        worst = depth
        point = here
      }
    }
  if (!point) return false
  const sign = Math.sign(point.offset)
  const nx = Math.cos(point.yaw) * sign,
    nz = -Math.sin(point.yaw) * sign
  // Both corners share the load in a square hit.
  let x = 0,
    z = 0,
    count = 0
  for (const c of corners)
    if (c.depth > worst - 0.025) {
      x += c.x
      z += c.z
      count++
    }
  solve(b, null, nx, nz, x / count, z / count, time)
  v.x -= nx * (worst + 0.001)
  v.z -= nz * (worst + 0.001)
  return true
}
