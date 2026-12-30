// Geometry for the in-game bodies. All dimensions here are millimetres.
// Each row holds original front/rear track, tire section widths, and modeled
// front/rear arch openings measured above the tires at nominal ride height.
// The original track follows the hub stations used by the renderer. Wheel
// well clearances are estimates, not measurements of production vehicles.
const stations = {
  b7: [1621, 1581, 255, 295, 55, 58],
  x6m: [1698, 1678, 295, 315, 82, 88],
  crv: [1606, 1606, 235, 235, 82, 90],
  civicR: [1599, 1599, 265, 265, 51, 55],
  gti: [1538, 1538, 225, 225, 51, 55],
  gt3rs: [1599, 1539, 275, 335, 45, 47],
  lfa: [1604, 1564, 265, 305, 50, 52],
  blackwing: [1581, 1551, 275, 305, 53, 55],
  trackhawk: [1633, 1633, 295, 295, 82, 89],
  gtr: [1619, 1589, 255, 285, 52, 55],
  m3: [1609, 1599, 275, 285, 51, 54],
  supra: [1579, 1559, 255, 275, 50, 53],
  sxt: [1669, 1669, 235, 235, 58, 61],
  m2: [1579, 1569, 275, 285, 50, 51],
  m4: [1589, 1579, 275, 285, 51, 54],
  m5: [1609, 1599, 275, 285, 53, 55],
  amg: [1599, 1569, 255, 285, 50, 53],
  skyline: [1524, 1524, 245, 245, 53, 56],
  rt: [1659, 1659, 245, 245, 55, 58],
  scat: [1695, 1695, 305, 305, 54, 55],
  hellcat: [1695, 1695, 305, 305, 53, 55],
  charger: [1649, 1649, 245, 245, 58, 61],
  chargerSrt: [1685, 1685, 305, 305, 53, 55],
  durango: [1637, 1645, 295, 295, 86, 98],
  viper: [1619, 1559, 295, 355, 47, 49],
  trx: [1892.3, 1882.14, 325, 325, 139, 162],
  raptor: [1880, 1869, 315, 315, 147, 161],
  mustang: [1635, 1635, 255, 255, 54, 56],
  camaro: [1629, 1599, 245, 275, 50, 52],
  corvette: [1669, 1609, 245, 305, 45, 47],
  svj: [1817, 1717, 255, 355, 41, 45],
  '570s': [1679, 1619, 225, 285, 42, 44],
  db11: [1659, 1619, 255, 295, 46, 48],
  miata: [1464, 1464, 185, 185, 54, 55],
  gt86: [1534, 1534, 215, 215, 52, 55],
  z370: [1594, 1574, 225, 245, 51, 53],
  nsx: [1579, 1559, 205, 225, 42, 44],
  r8: [1669, 1619, 245, 295, 44, 46],
  turboS: [1619, 1559, 255, 315, 43, 46],
  one1: [1709, 1629, 265, 345, 43, 46]
}
const fallback = [1600, 1600, 245, 245, 58, 60]
const rad = Math.PI / 180

export function halfTrack(spec, axle = 0) {
  const station = stations[spec.id] || fallback
  const alignment = spec.alignment?.[axle ? 'rear' : 'front']
  return station[axle] / 2000 + (spec.trackOut || 0) - (alignment?.offset || 0) / 1000
}

export function wheelTurn(rack, wheelbase, x, toe = 0) {
  return (rack ? Math.atan2(rack * wheelbase, wheelbase - rack * x) : 0) - Math.sign(x) * toe * rad
}

// Height of the hub when a cambered tire is tangent to the road. These two
// shoulder stations are taken directly from the rounded tread in wheels.js.
export function hubLift(radius, half, angle) {
  if (!angle) return 0
  const y = radius * Math.cos(angle),
    x = half * Math.abs(Math.sin(angle))
  return Math.max(y + 0.79 * x, y - 3 * Math.cos(angle) + 0.87 * x) - radius
}

export function inspectClearance(spec, steer = 0, compression, results = [{}, {}, {}, {}]) {
  const station = stations[spec.id] || fallback
  const wide = spec.fitment?.wide
  const extra = wide === 'smooth' ? 10 : wide === 'rivet' ? 15 : 0
  const r = (spec.radius || 0.34) * 1000,
    wb = spec.wheelbase || 2.7
  const rack = Math.tan(steer)
  const ride = spec.rideMM ?? spec.fitment?.ride ?? 0
  const out = 1000 * (spec.trackOut || 0)
  const truck = spec.body === 'truck'
  for (let axle = 0; axle < 2; axle++) {
    const settings = spec.alignment?.[axle ? 'rear' : 'front']
    const cam = (settings?.camber || 0) * rad,
      toe = settings?.toe || 0,
      offset = settings?.offset || 0
    const h = station[axle + 2] * 0.5 + extra
    const half = station[axle] * 0.5 + out
    const arch = station[axle + 4] + (extra ? (axle ? 1 : 8) : 0)
    const lift = hubLift(r, h, cam)
    const c = Math.cos(cam),
      s = Math.sin(cam)
    // Inner shoulder next to the spring seat. Negative camber draws the
    // shoulder inboard. A positive offset moves the whole wheel inward.
    const strut = (truck ? 37 : axle ? 32 : 27) + out - extra - offset + h * (1 - c) + r * 0.69 * s
    const shoulder = 0.87 * h
    const top = (r - 3) * 0.93969262,
      reach = (r - 3) * 0.34202014 // 20° ahead of / behind the crown
    const upperX = shoulder * c - offset + top * s
    const shoulderY = top * c - shoulder * s
    const centerZ = (axle ? 1 : -1) * wb * 0.5
    for (let index = 2 * axle; index < 2 * axle + 2; index++) {
      const side = index % 2 ? 1 : -1
      const turn = wheelTurn(axle ? 0 : rack, wb, (side * (half - offset)) / 1000, toe)
      const sw = Math.abs(Math.sin(turn)),
        cw = Math.cos(turn)
      const sweep = side * turn > 0 ? 1 : -1
      const travel = (compression?.[index] || 0) + lift
      const above = arch + ride - travel
      // A tucked shoulder can travel inside the lip even if its top is
      // higher than the opening. Check both axes at the upper quarter.
      const xOut = upperX * cw + reach * sw
      const recess = extra ? 17 : 13
      const lip = Math.max(h + recess - xOut, above + top - shoulderY - 0.04 * r * sw)
      // The swept outside corner can reach the bumper liner before the
      // steering stop. The upper liner eventually limits even a tucked tire.
      const sweepX = shoulder * c + Math.abs(offset)
      // At the edge of the bumper the liner tapers toward the sidewall.
      // Increasing outward offset consumes more of this clearance as the
      // front edge sweeps into the taper.
      const taper = Math.max(0, -offset - recess) * 0.7
      const liner = arch * 0.75 + (ride - travel) * 0.35 + r - (r - 3) * cw - (sweepX + taper) * sw
      const roof = above + (truck ? 52 : 38) - lift
      let gap = lip,
        zone = 'Fender lip',
        x = xOut,
        y = shoulderY,
        z = sweep * (upperX * sw - reach * cw)
      if (strut < gap) {
        gap = strut
        zone = 'Spring seat'
        const sx = -h * c - offset + 0.69 * r * s
        x = sx * cw
        y = 0.69 * r * c + h * s
        z = sweep * sx * sw
      }
      if (liner < gap) {
        gap = liner
        zone = 'Inner liner'
        const sx = offset > 0 ? -1 : 1
        x = sx * (sweepX * cw - (r - 3) * sw)
        y = -sx * shoulder * s
        z = sx * sweep * (sweepX * sw + (r - 3) * cw)
      }
      if (roof < gap) {
        gap = roof
        zone = 'Upper liner'
        const sx = (cam > 0 ? -0.79 : 0.79) * h * c - offset + r * s
        x = sx * cw
        y = r + lift
        z = sweep * sx * sw
      }
      const corner = results[index] ?? (results[index] = {})
      corner.gap = gap
      corner.zone = zone
      corner.turn = turn
      corner.x = (side * (half + x)) / 1000
      corner.y = (r + travel + y) / 1000
      corner.z = centerZ + z / 1000
    }
  }
  return results
}
