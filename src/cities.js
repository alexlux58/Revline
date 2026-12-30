// Local street sketches in metres, rotated so +z points along the opening straight.
// Each tuple is [x, z, road leading to the corner, fillet radius]. The grid is at
// (0,0) between the last and first corners. See docs/cities.md for source maps.
function city(id, name, state, route, water, corners) {
  return {
    id,
    name,
    state,
    route,
    water,
    waterline: water ? -20 : null,
    roads: [...new Set(corners.map(c => c[2]))],
    corners
  }
}

export const cities = [
  city('la', 'Downtown LA', 'CA', 'Bunker Hill', false, [
    [0, 470, 'Grand Avenue', 72],
    [310, 470, '1st Street', 60],
    [310, 142, 'Hill Street', 52],
    [452, 142, '3rd Street', 55],
    [452, -190, 'Broadway', 67],
    [0, -190, '5th Street', 79]
  ]),
  city('santamonica', 'Santa Monica', 'CA', 'Ocean Avenue', true, [
    [0, 555, 'Ocean Avenue', 95],
    [542, 555, 'Wilshire Boulevard', 84],
    [542, 220, '5th Street', 56],
    [679, 220, 'Arizona Avenue', 50],
    [679, -28, '6th Street', 75],
    [405, -28, 'Broadway', 48],
    [405, -190, '4th Street', 64],
    [0, -190, 'Colorado Avenue', 83]
  ]),
  city('santabarbara', 'Santa Barbara', 'CA', 'Stearns Wharf', true, [
    [0, 206, 'Cabrillo Boulevard', 190],
    [51, 456, 'Cabrillo Boulevard', 93],
    [104, 571, 'Cabrillo Boulevard', 89],
    [301, 526, 'Castillo Street', 68],
    [282, 124, 'Yanonali Street', 105],
    [315, -284, 'Yanonali Street', 71],
    [0, -284, 'Garden Street', 85]
  ]),
  city('sf', 'San Francisco', 'CA', 'Embarcadero', true, [
    [0, 220, 'The Embarcadero', 125],
    [77, 422, 'The Embarcadero', 95],
    [502, 292, 'Howard Street', 72],
    [419, 18, 'Fremont Street', 110],
    [558, -292, 'Front Street', 79],
    [92, -499, 'Washington Street', 94],
    [0, -238, 'The Embarcadero', 162]
  ]),
  city('sandiego', 'San Diego', 'CA', 'Harbor Drive', true, [
    [0, 478, 'North Harbor Drive', 75],
    [232, 478, 'Ash Street', 63],
    [211, 138, 'Pacific Highway', 66],
    [415, 138, 'Broadway', 81],
    [395, -224, 'Kettner Boulevard', 68],
    [0, -224, 'G Street', 91]
  ]),
  city('calabasas', 'Calabasas', 'CA', 'Old Town', false, [
    [0, 171, 'Calabasas Road', 139],
    [68, 391, 'Calabasas Road', 148],
    [61, 588, 'Calabasas Road', 70],
    [271, 546, 'Park Granada', 88],
    [418, 397, 'Park Sorrento', 132],
    [477, 119, 'Park Sorrento', 145],
    [438, -54, 'Park Sorrento', 97],
    [462, -207, 'Park Sorrento', 66],
    [199, -263, 'Parkway Calabasas', 131],
    [0, -210, 'Parkway Calabasas', 74]
  ]),
  city('malibu', 'Malibu', 'CA', 'Point Dume', true, [
    [0, 257, 'Cliffside Drive', 161],
    [62, 431, 'Birdview Avenue', 122],
    [204, 551, 'Birdview Avenue', 120],
    [436, 642, 'Birdview Avenue', 114],
    [640, 629, 'Birdview Avenue', 78],
    [697, 483, 'Bluff Link', 106],
    [586, 295, 'Bluff Link', 121],
    [623, 87, 'Bluff Link', 89],
    [409, -78, 'Dume Drive', 112],
    [337, -240, 'Dume Drive', 132],
    [106, -337, 'Dume Drive', 85],
    [0, -190, 'Cliffside Drive', 109]
  ]),
  city('orlando', 'Orlando', 'FL', 'Lake Eola', true, [
    [0, 461, 'Central Boulevard', 68],
    [376, 461, 'Summerlin Avenue', 68],
    [376, 166, 'South Street', 62],
    [222, 166, 'Lake Avenue', 49],
    [222, -157, 'Church Street', 69],
    [0, -157, 'Rosalind Avenue', 67]
  ]),
  city('miami', 'Miami', 'FL', 'South Beach', true, [
    [0, 469, 'Ocean Drive', 128],
    [19, 751, 'Ocean Drive', 65],
    [153, 751, '5th Street', 52],
    [153, 526, 'Collins Avenue', 57],
    [309, 526, '7th Street', 55],
    [309, -221, 'Washington Avenue', 72],
    [0, -221, '15th Street', 96]
  ]),
  city('houston', 'Houston', 'TX', 'Discovery Green', false, [
    [0, 235, 'Avenida de las Americas', 85],
    [249, 235, 'Dallas Street', 58],
    [249, 371, 'La Branch Street', 47],
    [537, 371, 'Polk Street', 70],
    [537, -311, 'Austin Street', 81],
    [249, -311, 'Walker Street', 58],
    [249, -180, 'La Branch Street', 52],
    [0, -180, 'McKinney Street', 63]
  ]),
  city('austin', 'Austin', 'TX', 'Lady Bird Lake', true, [
    [0, 301, 'Cesar Chavez Street', 160],
    [39, 545, 'Cesar Chavez Street', 82],
    [280, 545, 'Guadalupe Street', 71],
    [280, 257, '3rd Street', 60],
    [574, 257, 'Colorado Street', 75],
    [574, -198, '5th Street', 85],
    [0, -198, 'Brazos Street', 89]
  ]),
  city('nyc', 'New York', 'NY', 'Midtown', false, [
    [0, 690, '8th Avenue', 84],
    [152, 690, 'West 57th Street', 53],
    [275, 37, 'Broadway', 76],
    [512, 37, 'West 47th Street', 73],
    [512, -294, '6th Avenue', 68],
    [0, -294, 'West 42nd Street', 107]
  ]),
  city('boston', 'Boston', 'MA', 'Back Bay', false, [
    [0, 359, 'Commonwealth Avenue', 64],
    [228, 359, 'Arlington Street', 71],
    [228, -351, 'Boylston Street', 73],
    [-144, -351, 'Exeter Street', 64],
    [-144, -173, 'Marlborough Street', 54],
    [0, -173, 'Dartmouth Street', 48]
  ])
]

// Keep each opening and its landmark in place. Replace the far side of the lap
// with a district-specific detour, sharing the unchanged intersections with
// the standard course. As on the short routes, the connections are fictional.
const detours = {
  la: c => [
    ...c.slice(0, 3),
    [805, 142, '3rd Street', 81],
    [805, -515, 'Los Angeles Street', 93],
    [452, -515, '7th Street', 63],
    [452, -190, 'Broadway', 67],
    ...c.slice(-1)
  ],
  santamonica: c => [
    ...c.slice(0, 3),
    [1160, 220, 'Arizona Avenue', 95],
    [1160, -324, '11th Street', 72],
    [850, -324, 'Olympic Drive', 76],
    [850, -28, '8th Street', 56],
    ...c.slice(-3)
  ],
  santabarbara: c => [
    ...c.slice(0, 3),
    [1058, 354, 'Castillo Street', 105],
    [941, 186, 'Gutierrez Street', 120],
    [917, -12, 'Gutierrez Street', 74],
    [613, 81, 'State Street', 53],
    [633, -227, 'Montecito Street', 96],
    [315, -284, 'Garden Street', 144],
    ...c.slice(-1)
  ],
  sf: c => [
    ...c.slice(0, 2),
    [1209, 70, 'Howard Street', 104],
    [1098, -257, '3rd Street', 76],
    [615, -116, 'Mission Street', 67],
    [708, -502, 'Kearny Street', 109],
    ...c.slice(-2)
  ],
  sandiego: c => [
    ...c.slice(0, 3),
    [984, 138, 'Broadway', 105],
    [954, -369, '4th Avenue', 78],
    [690, -369, 'Market Street', 57],
    [681, -224, 'Front Street', 60],
    ...c.slice(-1)
  ],
  calabasas: c => [
    ...c.slice(0, 4),
    [488, 765, 'Park Granada', 137],
    [903, 663, 'Park Granada', 89],
    [814, 363, 'Park Capri', 123],
    [1045, 180, 'Park Sorrento', 113],
    [941, -132, 'Park Sorrento', 151],
    [558, -331, 'Parkway Calabasas', 136],
    ...c.slice(-2)
  ],
  malibu: c => [
    ...c.slice(0, 5),
    [974, 810, 'Birdview Avenue', 157],
    [1308, 728, 'Westward Beach Road', 111],
    [1491, 440, 'Westward Beach Road', 135],
    [1302, 318, 'Pacific Coast Highway', 74],
    [1108, 374, 'Pacific Coast Highway', 120],
    [896, 140, 'Dume Drive', 167],
    ...c.slice(-5)
  ],
  orlando: c => [
    ...c.slice(0, 3),
    [943, 166, 'South Street', 76],
    [943, -306, 'Anderson Street', 86],
    [636, -306, 'Orange Avenue', 54],
    [636, -157, 'Jackson Street', 64],
    ...c.slice(-1)
  ],
  miami: c => [
    ...c.slice(0, 5),
    [309, 350, 'Washington Avenue', 55],
    [587, 350, '9th Street', 63],
    [587, 105, 'Meridian Avenue', 79],
    [1020, 105, '11th Street', 63],
    [1020, -221, 'Alton Road', 77],
    ...c.slice(-1)
  ],
  houston: c => [
    ...c.slice(0, 4),
    [537, 601, 'Austin Street', 67],
    [813, 601, 'Clay Street', 80],
    [813, -31, 'San Jacinto Street', 85],
    [1113, -31, 'Lamar Street', 72],
    [1113, -311, 'Main Street', 94],
    ...c.slice(-3)
  ],
  austin: c => [
    ...c.slice(0, 5),
    [574, -46, '5th Street', 70],
    [971, -46, 'Congress Avenue', 103],
    [971, -525, '8th Street', 83],
    [733, -525, 'San Jacinto Boulevard', 78],
    [733, -198, '6th Street', 86],
    ...c.slice(-1)
  ],
  nyc: c => [
    ...c.slice(0, 3),
    [674, 37, 'West 47th Street', 67],
    [674, 365, '5th Avenue', 79],
    [1004, 365, 'East 52nd Street', 85],
    [1004, -294, 'Park Avenue', 98],
    ...c.slice(-1)
  ],
  boston: c => [
    ...c.slice(0, 2),
    [228, -713, 'Boylston Street', 97],
    [-397, -713, 'Hereford Street', 83],
    [-397, -351, 'Beacon Street', 54],
    ...c.slice(-3)
  ]
}

// Trim two adjacent straights at their shared tangent points. Each circular
// fillet has a signed radius (right positive). Heading is measured from +z.
function fillets(points) {
  const count = points.length
  return points.map(([x, z, road, radius], i) => {
    const [px, pz] = points[(i + count - 1) % count]
    const [nx, nz] = points[(i + 1) % count]
    const yaw = Math.atan2(x - px, z - pz)
    const delta = Math.atan2(nx - x, nz - z) - yaw
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    const cut = radius * Math.tan(Math.abs(turn) / 2)
    return {
      x: x - cut * Math.sin(yaw),
      z: z - cut * Math.cos(yaw),
      road,
      yaw,
      r: Math.sign(turn) * radius,
      arc: radius * Math.abs(turn)
    }
  })
}

// One raised band per marked crosswalk. Both tire samples and the asphalt
// mesh use these same metre stations and the same height profile in mm.
export const cityCurb = { width: 0.285, heightMM: 72 }
export const crossingHalfLength = 1.5
export const crossingHeight = delta =>
  Math.abs(delta) < crossingHalfLength ? 16 * (1 + Math.cos((Math.PI * delta) / crossingHalfLength)) : 0

function crossingStations(pieces, length) {
  const crossings = []
  for (const [i, p] of pieces.entries()) {
    if (p.r) continue
    for (let d = p.start + 96; d < p.limit - 77; d += 150) crossings.push({ d, road: p.road })
    if (p.limit - p.start >= 80 && p.limit < length - 20)
      crossings.push({ d: p.limit - 22, road: pieces[i + 1]?.road || p.road })
  }
  return crossings
}

export function cityPath(id, extended = false) {
  const base = cities.find(c => c.id === id)
  if (!base) throw new RangeError('Unknown city course: ' + id)
  const route = extended
    ? city(id, base.name, base.state, base.route, base.water, detours[id](base.corners))
    : base
  const pieces = []
  let length = 0,
    end = { x: 0, z: 0 }
  function add(distance, road, yaw, r = 0) {
    const { x, z } = end
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw)
    function sample(d, offset = 0) {
      const angle = yaw + (r ? d / r : 0)
      const a = Math.sin(angle),
        b = Math.cos(angle)
      return {
        x: x + (r ? r * (cs - b) : d * sn) + offset * b,
        z: z + (r ? r * (a - sn) : d * cs) - offset * a,
        yaw: angle
      }
    }
    end = sample(distance)
    const last = end
    function project(px, pz) {
      const forward = (px - x) * sn + (pz - z) * cs
      if (!r) return Math.max(0, Math.min(distance, forward))
      const right = (px - x) * cs - (pz - z) * sn
      const station = r * Math.atan2(forward / r, 1 - right / r)
      if (station >= 0 && station <= distance) return station
      return (px - x) ** 2 + (pz - z) ** 2 < (px - last.x) ** 2 + (pz - last.z) ** 2 ? 0 : distance
    }
    pieces.push({ start: length, limit: length + distance, road, r, sample, project })
    length += distance
  }
  const corners = fillets(route.corners)
  for (const [i, c] of corners.entries()) {
    const distance = (c.x - end.x) * Math.sin(c.yaw) + (c.z - end.z) * Math.cos(c.yaw)
    if (distance < 1 || c.arc < 1) throw new Error('Overlapping turns on ' + id + ' at ' + c.road)
    add(distance, c.road, c.yaw)
    add(c.arc, corners[(i + 1) % corners.length].road, c.yaw, c.r)
  }
  if (Math.abs(end.x) > 0.001 || end.z > -1) throw new Error('Open lap in ' + id)
  add(-end.z, corners[0].road, 0)
  function at(station, offset = 0) {
    const d = ((station % length) + length) % length
    const piece = pieces.find(p => d < p.limit)
    return piece.sample(d - piece.start, offset)
  }
  function nearest(x, z) {
    let best = Infinity,
      distance = 0,
      offset = 0,
      yaw = 0
    for (const p of pieces) {
      const d = p.project(x, z)
      const point = p.sample(d)
      const dx = x - point.x,
        dz = z - point.z
      const sq = dx * dx + dz * dz
      if (sq >= best) continue
      best = sq
      distance = (p.start + d) % length
      offset = dx * Math.cos(point.yaw) - dz * Math.sin(point.yaw)
      yaw = point.yaw
    }
    return { distance, offset, yaw }
  }
  return { city: route, length, width: 16, pieces, at, nearest, crossings: crossingStations(pieces, length) }
}
