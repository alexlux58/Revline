import * as T from 'three'
export const japanDetails = {
  miata: {
    rim: [14, 7, 0, 0.04, 0.013, 0.011, 0xa4a3a4, 0x62646b],
    shape: [3.95, 1.675, 1.23, 0.91, 0.279, 0.451, 0.65, 0.75],
    fit: [14, 14, 185, 185],
    audio: null,
    note: [
      'NA roadster',
      'The original MX-5 combines retractable headlights with a light, rear-drive chassis. The open-top interior and wheel pattern are simplified.'
    ]
  },
  nsx: {
    rim: [15, 5, 0, 0.26, 0.023, 0.019, 0x9b9ba1, 0x37383c],
    shape: [4.405, 1.81, 1.17, 0.95, 0.28, 0.442, 0.62, 0.84],
    fit: [15, 16, 205, 225],
    mount: 'mid',
    audio: null,
    note: [
      'First-generation NSX',
      'Acura sold this mid-engine coupé in the U.S. with wider rear tires and taller rear rims. Its exterior uses a 1990 Japanese Honda NSX shell with simplified badges.'
    ]
  },
  gt86: {
    rim: [17, 10, 0.069, 0.012, 0.009, 0.006, 0x9cabb3, 0x151618],
    shape: [4.24, 1.775, 1.285, 0.94, 0.28, 0.46, 0.65, 0.81],
    fit: [17, 17, 215, 215],
    audio: null,
    note: [
      'First-generation 86',
      'A low flat-four and rear drive keep major masses close to the road. The GT86 donor retains earlier bumper and lamp shapes.'
    ]
  },
  z370: {
    rim: [18, 5, 0.057, 0.035, 0.018, 0.017, 0x8f9699, 0x43464c],
    shape: [4.245, 1.845, 1.315, 0.96, 0.29, 0.474, 0.63, 0.82],
    fit: [18, 18, 225, 245],
    audio: null,
    note: [
      'Z34 coupé',
      'Look for the short wheelbase, arched roof and boomerang lamps. The front lip and side trim reflect a custom interpretation of the 370Z.'
    ]
  }
}

const dark = 0x07090d,
  silver = 0xabb3bd,
  glassGrey = 0x28374c,
  white = 0xe7f1ff
// The lamp guides are in local body space. Offsets are in metres from a
// fitted bumper surface, so these details can crease with a collision.
export function japanTrim(body, spec, color, Batch, plate, surface) {
  const paint = new Batch(),
    optics = new Batch(),
    metal = new Batch(),
    lamp = new Batch(),
    stop = new Batch()
  const badge = (center, w, h, text) => {
    const label = plate(body, 'Model', center, w, h, text, '#e4e6ee')
    if (label && center[2] < 0) label.rotation.y = Math.PI
  }
  const tag = (y, z) => {
    optics.box(dark, [0, y, z - 0.016], [0.333, 0.16, 0.03], 0.01)
    plate(body, 'Plate', [0, y, z], 0.311, 0.151, 'REVLINE', '#f3f4f6', '#16191c')
  }
  function outlet(x, y, z, r) {
    metal.disc(0x70767c, [x, y, z - 0.092], r, 0.186)
    optics.disc(dark, [x, y, z + 0.002], r - 0.003, 0.004)
    metal.ring(silver, [x, y, z + 0.003], r - 0.003, 0.005)
  }
  // Lens contours sampled from the unmodified donor at a 50 × 40 mm grid.
  // Interpolate depth in millimetres before converting to Revline metres.
  function lens(side, direction, left, bottom, rows) {
    return surface((x, y, offset) => {
      const x0 = T.MathUtils.clamp((Math.abs(x) - left) / 0.05, 0, rows[0].length - 1)
      const y0 = T.MathUtils.clamp((y - bottom) / 0.04, 0, rows.length - 1)
      const i = Math.min(rows[0].length - 2, Math.floor(x0)),
        j = Math.min(rows.length - 2, Math.floor(y0))
      const at = k => T.MathUtils.lerp(rows[k][i], rows[k][i + 1], x0 - i)
      // The Z body moved 34 mm during the final alignment of its wheel wells.
      const shift = spec.id === 'z370' ? 0.034 : 0
      return [x, y, shift + direction * (0.001 * T.MathUtils.lerp(at(j), at(j + 1), y0 - j) + offset)]
    }, side)
  }
  function oval(face, m, c, x, y, w, h, offset, shape = 1) {
    const p = t => Math.sign(t) * Math.abs(t) ** shape
    m.panel(c, 44, 6, (u, v) =>
      face.at(x + v * w * p(Math.cos(u * Math.PI * 2)), y + v * h * p(Math.sin(u * Math.PI * 2)), offset)
    )
  }
  function beam(face, x, y, r) {
    oval(face, optics, dark, x, y, r, r, 0.009)
    oval(face, metal, silver, x, y, r * 0.8, r * 0.8, 0.011)
    oval(face, optics, glassGrey, x, y, r * 0.69, r * 0.69, 0.016)
    oval(face, lamp, 0xd2e6ff, x, y, r * 0.43, r * 0.43, 0.021)
  }
  if (spec.id === 'miata') {
    const windscreen = body.children.find(m => m.name === 'miata · g').material
    windscreen.transparent = true
    windscreen.opacity = 0.41
    windscreen.depthWrite = false
    windscreen.forceSinglePass = true
    for (const s of [-1, 1]) {
      const x = s * 0.473
      // Raised seven-inch round lamps with tapered sheet-metal lids.
      optics.box(0x101113, [x, 0.755, -1.533], [0.243, 0.24, 0.143], 0.016)
      const edge = (u, v) => [
        x + 0.262 * (u - 0.5),
        0.884 - 0.109 * v + 0.006 * Math.sin(u * Math.PI),
        -1.633 + 0.42 * v + 0.009 * (2 * u - 1) ** 2
      ]
      paint.panel(color, 24, 24, edge)
      for (const k of [0, 1]) {
        optics.panel(0x28292c, 20, 4, (u, v) => {
          const t = edge(k, u)
          t[1] -= v * (0.242 - 0.188 * u)
          return t
        })
      }
      paint.box(color, [x, 0.877, -1.621], [0.264, 0.019, 0.034], 0.008)
      metal.ring(silver, [x, 0.764, -1.61], 0.093, 0.006)
      optics.disc(0x282e33, [x, 0.764, -1.606], 0.091, 0.026)
      metal.ring(0x65686c, [x, 0.764, -1.622], 0.084, 0.005)
      lamp.ball(0xfff2db, [x, 0.764, -1.62], [0.081, 0.081, 0.018])
      for (let i = -3; i <= 3; i++) {
        const x0 = x + i * 0.022
        const span = 0.077 * Math.sqrt(1 - ((i * 0.022) / 0.081) ** 2)
        lamp.tube(
          0xe8dfc9,
          [
            [x0, 0.764 + span, -1.627],
            [x0, 0.764, -1.639 + i * i * 0.00084],
            [x0, 0.764 - span, -1.627]
          ],
          0.0016
        )
      }
      const front = lens(s, -1, 0.35, 0.5, [
        [1863, 1853, 1838, 1817, 1792, 1762, 1727],
        [1837, 1827, 1813, 1794, 1772, 1748, 1717],
        [1804, 1794, 1781, 1765, 1745, 1722, 1696]
      ])
      oval(front, optics, 0x252a34, 0.489, 0.545, 0.138, 0.032, 0.002, 0.84)
      oval(front, lamp, 0xc5cdd6, 0.48, 0.546, 0.117, 0.024, 0.007, 0.78)
      oval(front, lamp, 0xf29e40, 0.586, 0.546, 0.031, 0.022, 0.013)
      const rear = lens(s, 1, 0.35, 0.59, [
        [1862, 1854, 1844, 1831, 1811, 1785, 1749, 1680, 1570],
        [1862, 1855, 1843, 1828, 1807, 1778, 1740, 1682, 1570],
        [1856, 1850, 1838, 1823, 1800, 1769, 1730, 1670, 1550],
        [1851, 1844, 1831, 1816, 1793, 1758, 1717, 1643, 1530],
        [1842, 1832, 1821, 1805, 1782, 1741, 1695, 1606, 1490]
      ])
      oval(rear, optics, 0x170e13, 0.536, 0.674, 0.187, 0.076, 0.011, 0.67)
      oval(rear, stop, 0x9d0c0b, 0.486, 0.675, 0.107, 0.064, 0.014, 0.74)
      oval(rear, optics, 0xd46012, 0.639, 0.675, 0.074, 0.063, 0.022, 0.76)
      oval(rear, lamp, 0xb8b5a0, 0.601, 0.675, 0.023, 0.055, 0.025, 0.8)
      for (let i = 0; i < 6; i++)
        rear.stroke(
          optics,
          0x84151f,
          [
            [0.392, 0.636 + i * 0.016],
            [0.553, 0.636 + i * 0.016]
          ],
          0.018,
          0.0014
        )
    }
    outlet(0.52, 0.242, 1.842, 0.036)
    tag(0.667, 1.879)
    badge([-0.274, 0.766, 1.884], 0.115, 0.038, 'Miata')
    badge([0.257, 0.765, 1.885], 0.124, 0.029, 'mazda')
    // Open cockpit. Behind the tinted windscreen the dash is still visible.
    optics.box(0x17191e, [0, 0.736, -0.389], [1.34, 0.168, 0.433], 0.052)
    optics.ring(0x13171a, [-0.337, 0.856, -0.172], 0.144, 0.017)
    optics.box(0x343438, [-0.337, 0.843, -0.177], [0.262, 0.072, 0.032], 0.014)
  }
  if (spec.id === 'nsx') {
    const rear = (x, y, d) => [x, y, 2.158 - 0.09 * x * x - 0.068 * x ** 6 + d]
    const band = surface(rear)
    band.fill(
      optics,
      0x410711,
      [
        [-0.72, 0.797],
        [0.72, 0.797],
        [0.708, 0.684],
        [-0.708, 0.684]
      ],
      0.003
    )
    for (const s of [-1, 1]) {
      const side = surface(rear, s)
      side.fill(
        stop,
        0x93080c,
        [
          [0.254, 0.782],
          [0.606, 0.782],
          [0.606, 0.704],
          [0.254, 0.704]
        ],
        0.005
      )
      side.fill(
        optics,
        0xc64817,
        [
          [0.614, 0.782],
          [0.705, 0.782],
          [0.698, 0.704],
          [0.614, 0.704]
        ],
        0.009
      )
      side.fill(
        metal,
        silver,
        [
          [0.155, 0.781],
          [0.245, 0.781],
          [0.245, 0.704],
          [0.155, 0.704]
        ],
        0.007
      )
      for (let i = 0; i < 5; i++)
        side.stroke(
          optics,
          0x5d0d15,
          [
            [0.055, 0.707 + 0.017 * i],
            [0.691, 0.707 + 0.017 * i]
          ],
          0.012,
          0.002
        )
      const front = lens(s, -1, 0.42, 0.38, [
        [2080, 2060, 2043, 2020, 1990, 1954, 1897, 1830],
        [2080, 2060, 2043, 2020, 1990, 1954, 1897, 1830],
        [2070, 2055, 2036, 2012, 1981, 1947, 1888, 1830]
      ])
      front.fill(
        optics,
        dark,
        [
          [0.425, 0.457],
          [0.718, 0.451],
          [0.741, 0.419],
          [0.712, 0.38],
          [0.423, 0.38]
        ],
        0.01
      )
      front.fill(
        lamp,
        0xd1d9e3,
        [
          [0.441, 0.442],
          [0.646, 0.442],
          [0.649, 0.389],
          [0.443, 0.389]
        ],
        0.016
      )
      front.fill(
        lamp,
        0xed9944,
        [
          [0.649, 0.442],
          [0.707, 0.442],
          [0.722, 0.401],
          [0.652, 0.389]
        ],
        0.017
      )
      for (let i = 0; i < 8; i++)
        front.stroke(
          metal,
          0x696366,
          [
            [0.453 + 0.025 * i, 0.392],
            [0.453 + 0.025 * i, 0.439]
          ],
          0.021,
          0.0014
        )
      outlet(s * 0.512, 0.241, 2.139, 0.053)
    }
    badge([0, 0.742, 2.178], 0.224, 0.038, 'A C U R A')
    badge([-0.436, 0.622, 2.17], 0.123, 0.038, 'NSX')
    badge([0, 0.411, -2.187], 0.153, 0.063, 'NSX')
    tag(0.434, 2.217)
  }
  if (spec.id === 'gt86') {
    for (const s of [-1, 1]) {
      const front = lens(s, -1, 0.45, 0.58, [
        [1994, 1956, 1925, 1893, 1869, 1835, 1797],
        [1972, 1936, 1903, 1875, 1849, 1813, 1762],
        [1954, 1913, 1885, 1866, 1846, 1808, 1733],
        [1932, 1882, 1851, 1836, 1820, 1778, 1678],
        [1912, 1866, 1811, 1783, 1734, 1619, 1588]
      ])
      const housing = [
        [0.448, 0.612],
        [0.565, 0.675],
        [0.711, 0.702],
        [0.7, 0.625],
        [0.652, 0.573],
        [0.466, 0.586]
      ]
      front.fill(optics, 0x121823, housing, 0.003)
      front.stroke(metal, 0x525967, housing, 0.009, 0.004, true)
      beam(front, 0.627, 0.644, 0.041)
      beam(front, 0.541, 0.615, 0.026)
      front.stroke(
        lamp,
        white,
        [
          [0.476, 0.601],
          [0.632, 0.587],
          [0.691, 0.612],
          [0.702, 0.677]
        ],
        0.014,
        0.006
      )
      front.stroke(
        lamp,
        0xffb055,
        [
          [0.702, 0.682],
          [0.706, 0.695]
        ],
        0.018,
        0.005
      )
      const rear = lens(s, 1, 0.45, 0.73, [
        [1983, 1971, 1956, 1935, 1908, 1853, 1810],
        [1960, 1954, 1934, 1924, 1887, 1848, 1812],
        [1954, 1945, 1929, 1907, 1879, 1846, 1816],
        [1953, 1948, 1931, 1905, 1875, 1842, 1814]
      ])
      rear.stroke(
        stop,
        0xad1111,
        [
          [0.483, 0.814],
          [0.561, 0.792],
          [0.634, 0.775],
          [0.712, 0.839]
        ],
        0.008,
        0.009
      )
      rear.stroke(
        lamp,
        0xded8ce,
        [
          [0.48, 0.839],
          [0.576, 0.841]
        ],
        0.007,
        0.005
      )
      outlet(0.481 * s, 0.269, 1.985, 0.056)
    }
    for (const [sx, sy, height] of [
      [1.36, 0.9, 0],
      [0.43, 0.87, 0],
      [1.18, 0.43, 0.013]
    ]) {
      metal.add(
        new T.TorusGeometry(0.033, 0.0038, 6, 32).scale(sx, sy, 1),
        silver,
        [0, 0.624 + height, -2.06 + height * 0.8],
        [0.764, 0, 0]
      )
    }
    tag(0.743, 2.015)
    badge([0, 0.893, 2.024], 0.144, 0.034, 'TOYOTA')
    badge([-0.279, 0.696, 2.018], 0.073, 0.044, '86')
  }
  if (spec.id === 'z370') {
    for (const s of [-1, 1]) {
      const front = lens(s, -1, 0.48, 0.62, [
        [1980, 1949, 1909, 1865, 1818, 1766, 1702],
        [1936, 1909, 1881, 1845, 1804, 1755, 1705],
        [1910, 1860, 1833, 1812, 1778, 1698, 1652],
        [1890, 1815, 1758, 1770, 1741, 1650, 1610],
        [1830, 1780, 1670, 1658, 1676, 1537, 1500]
      ])
      const housing = [
        [0.512, 0.624],
        [0.595, 0.642],
        [0.673, 0.781],
        [0.706, 0.741],
        [0.695, 0.685],
        [0.753, 0.681],
        [0.68, 0.628]
      ]
      front.fill(optics, 0x101821, housing, 0.01)
      front.stroke(metal, 0x36383d, housing, 0.016, 0.004, true)
      beam(front, 0.621, 0.674, 0.029)
      front.stroke(
        lamp,
        white,
        [
          [0.512, 0.632],
          [0.655, 0.646],
          [0.723, 0.675],
          [0.666, 0.679],
          [0.679, 0.764]
        ],
        0.019,
        0.0056
      )
      // The donor has small openings below the hood. Set black mesh behind the lip.
      optics.box(dark, [s * 0.289, 0.582, -1.995], [0.122, 0.043, 0.053], 0.009, [0, -0.26 * s, 0])
      const rear = lens(s, 1, 0.46, 0.73, [
        [1994, 1979, 1964, 1948, 1921, 1853],
        [1978, 1964, 1949, 1932, 1905, 1824],
        [1947, 1937, 1923, 1905, 1872, 1788],
        [1907, 1889, 1873, 1856, 1816, 1734],
        [1830, 1820, 1802, 1786, 1747, 1628]
      ])
      rear.stroke(
        stop,
        0x9f0715,
        [
          [0.466, 0.758],
          [0.532, 0.776],
          [0.643, 0.798],
          [0.667, 0.887]
        ],
        0.009,
        0.009
      )
      rear.stroke(
        lamp,
        0xe4dccc,
        [
          [0.515, 0.801],
          [0.58, 0.812]
        ],
        0.009,
        0.005
      )
      outlet(0.468 * s, 0.232, 2.011, 0.061)
    }
    optics.disc(dark, [0, 0.566, -2.078], 0.052, 0.021)
    metal.ring(silver, [0, 0.568, -2.09], 0.045, 0.005)
    metal.box(silver, [0, 0.567, -2.095], [0.107, 0.024, 0.007], 0.003)
    tag(0.53, 2.132)
    badge([0.399, 0.651, 2.117], 0.118, 0.032, '370Z')
  }
  for (const [name, b, options] of [
    ['skin', paint, { metalness: 0.69, roughness: 0.191, clearcoat: 1 }],
    ['optics', optics, { metalness: 0.28, roughness: 0.286, clearcoat: 0.73 }],
    ['metal', metal, { metalness: 0.75, roughness: 0.244 }],
    ['day lights', lamp, null],
    ['rear guides', stop, { metalness: 0.31, roughness: 0.198, emissive: 0xfa1809, emissiveIntensity: 0.36 }]
  ]) {
    if (!b.xyz.length) continue
    const material = options
      ? new T.MeshPhysicalMaterial(options)
      : new T.MeshBasicMaterial({ toneMapped: false })
    const mesh = b.mesh(material)
    mesh.name = spec.id + ' ' + name
    body.add(mesh)
    if (b === stop) body.userData.rearGuide = material
  }
}
