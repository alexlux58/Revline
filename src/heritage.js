// Details are draped over the donor panels in axle-centred metres. Keep all
// vertices in body coordinates so that the crash and inspection tools see them.
import * as T from 'three'
const black = 0x07090b,
  graphite = 0x22252b,
  silver = 0xc7cfdb,
  gun = 0x525864
const { lerp: mix, smoothstep: smooth } = T.MathUtils
const signs = [-1, 1]
// Draw the rings directly on the curved surface to keep lens triangle
// counts independent of how finely the surrounding trim is tessellated.
function lensAt(face, x, y, radius) {
  const at = (u, r, depth) =>
    face.at(x + Math.cos(2 * Math.PI * u) * r, y + Math.sin(2 * Math.PI * u) * r, depth)
  const disk = (batch, tint, scale, depth) =>
    batch.panel(tint, 32, 3, (u, v) => at(u, radius * scale * v, depth))
  const ring = (batch, tint, scale, depth, width) =>
    batch.tube(
      tint,
      Array.from({ length: 32 }, (_, i) => at(i / 32, radius * scale, depth)),
      width,
      true
    )
  return { disk, ring }
}
export function fitHeritage(body, spec, color, Batch, plate, surface) {
  const paint = new Batch(),
    dark = new Batch(),
    chrome = new Batch(),
    lamp = new Batch(),
    stop = new Batch(),
    glass = new Batch()
  const badge = (pos, w, h, text) => {
    const mesh = plate(body, 'Model', pos, w, h, text, '#d9dce0')
    if (mesh && pos[2] < 0) mesh.rotation.y = Math.PI
  }
  function projector(f, x, y, r, depth = 0.024) {
    const { disk, ring } = lensAt(f, x, y, r)
    disk(glass, 0x111b23, 1.18, depth - 0.006)
    ring(chrome, silver, 1, depth, 0.003)
    disk(glass, 0x466078, 0.82, depth + 0.003)
    disk(lamp, 0xc6e0ef, 0.52, depth + 0.005)
  }
  if (spec.id === 'viper') {
    // Replace the early crosshair with a deep, continuous lower intake.
    for (const mesh of body.children) {
      if (mesh.name.endsWith(' · h')) mesh.visible = false
      // The old outlets stood proud of the rocker. Tuck both behind their new bezels.
      const p = mesh.geometry.attributes.position
      for (let i = 0; i < p.count; i++) {
        if (p.getZ(i) > 0.62 && p.getZ(i) < 0.849 && p.getY(i) < 0.3 && Math.abs(p.getX(i)) > 0.95) {
          p.setX(i, Math.sign(p.getX(i)) * 0.949)
        }
      }
    }
    const nose = (x, y, d = 0) => [x, y, -2.186 + 0.35 * x * x + 0.28 * x ** 6 + 0.32 * (y - 0.23) ** 2 - d]
    const f = surface(nose)
    paint.panel(color, 64, 21, (u, v) => {
      const x = (2 * u - 1) * 0.853,
        y = mix(0.159 + 0.066 * smooth(Math.abs(x), 0.592, 0.82), 0.548, v)
      const roll = 1 - smooth(Math.min(0.853 - Math.abs(x), 0.548 - y), 0, 0.058)
      return nose(x, y, -0.079 * roll - 0.13 * (1 - smooth(v, 0, 0.09)))
    })
    dark.panel(0x121518, 68, 8, (u, v) => {
      const x = (2 * u - 1) * 0.779
      const y = 0.181 + 0.067 * smooth(Math.abs(x), 0.534, 0.822)
      return nose(x, y + 0.035 * v, -0.221 * v)
    })
    const grille = [
      [-0.56, 0.218],
      [-0.439, 0.441],
      [-0.278, 0.482],
      [0.278, 0.482],
      [0.439, 0.441],
      [0.56, 0.218]
    ]
    f.fill(dark, black, grille, 0.004, 0.042)
    f.stroke(dark, graphite, grille, 0.009, 0.008, true)
    for (let i = 0; i < 7; i++) {
      const x = 0.526 - 0.016 * i,
        y = 0.236 + 0.031 * i
      f.stroke(
        dark,
        0x25272a,
        [
          [-x, y],
          [x, y]
        ],
        0.01,
        0.003
      )
    }
    for (let i = -9; i <= 9; i++) {
      const x = i * 0.048
      f.stroke(
        dark,
        0x17191b,
        [
          [x, 0.23],
          [x, 0.47 - 0.04 * (x / 0.45) ** 4]
        ],
        0.009,
        0.002
      )
    }
    f.fill(
      dark,
      black,
      [
        [-0.055, 0.524],
        [-0.048, 0.58],
        [0.048, 0.58],
        [0.055, 0.524],
        [0, 0.492]
      ],
      0.012
    )
    const tail = (x, y, d = 0) => [
      x,
      y,
      2.159 - 0.222 * x * x - 0.045 * x ** 4 - 0.03 * smooth(Math.abs(x), 0.69, 0.834) + d
    ]
    dark.box(black, [0, 0.386, 2.137], [0.343, 0.161, 0.155], 0.018)
    const rear = surface(tail)
    rear.fill(
      dark,
      0x111316,
      [
        [-0.832, 0.799],
        [-0.385, 0.814],
        [0.385, 0.814],
        [0.832, 0.799],
        [0.807, 0.622],
        [0.385, 0.606],
        [-0.385, 0.606],
        [-0.807, 0.622]
      ],
      0,
      0.03
    )
    badge([0, 0.715, 2.179], 0.223, 0.044, 'D O D G E')
    plate(body, 'Plate', [0, 0.39, 2.217], 0.303, 0.136, 'REVLINE', '#e6e8ec', '#131619')
    for (const s of signs) {
      const side = surface(nose, s)
      side.stroke(
        chrome,
        0x838990,
        [
          [0.047, 0.547],
          [0.019, 0.544],
          [0.007, 0.536],
          [0.008, 0.52],
          [0.031, 0.53]
        ],
        0.018,
        0.003
      )
      side.stroke(
        chrome,
        0x989ca4,
        [
          [0.022, 0.521],
          [0.009, 0.5]
        ],
        0.019,
        0.002
      )
      side.stroke(
        dark,
        0x3a3d41,
        [
          [0.571, 0.362],
          [0.711, 0.369]
        ],
        0.015,
        0.004
      )
      side.stroke(
        dark,
        0x3a3d41,
        [
          [0.58, 0.335],
          [0.712, 0.338]
        ],
        0.015,
        0.004
      )
      side.fill(
        dark,
        black,
        [
          [0.516, 0.408],
          [0.769, 0.433],
          [0.75, 0.296],
          [0.592, 0.248]
        ],
        0.007
      )
      side.stroke(
        dark,
        graphite,
        [
          [0.549, 0.379],
          [0.714, 0.389],
          [0.746, 0.39]
        ],
        0.014,
        0.009
      )
      side.stroke(
        dark,
        0x191c1f,
        [
          [0, 0.185],
          [0.44, 0.184],
          [0.61, 0.199],
          [0.776, 0.25]
        ],
        0.019,
        0.017
      )
      side.stroke(
        chrome,
        gun,
        [
          [0.56, 0.208],
          [0.731, 0.25],
          [0.776, 0.264]
        ],
        0.021,
        0.004
      )
      const light = surface(
        (x, y, d) => [
          x,
          y,
          -2.065 + 0.44 * x * x + 0.116 * x ** 6 + 1.18 * (y - 0.64) + 2 * (y - 0.64) ** 2 - d
        ],
        s
      )
      const hoodLamp = [
        [0.401, 0.556],
        [0.56, 0.643],
        [0.705, 0.705],
        [0.813, 0.725],
        [0.853, 0.622],
        [0.799, 0.586],
        [0.612, 0.566]
      ]
      light.fill(glass, 0x0c111a, hoodLamp, 0.005)
      light.stroke(chrome, 0x333741, hoodLamp, 0.009, 0.004, true)
      projector(light, 0.713, 0.634, 0.043)
      projector(light, 0.598, 0.607, 0.024)
      light.stroke(
        lamp,
        0xe1eeff,
        [
          [0.441, 0.568],
          [0.585, 0.578],
          [0.703, 0.585],
          [0.786, 0.606],
          [0.823, 0.665]
        ],
        0.021,
        0.0058
      )
      light.stroke(
        lamp,
        0xff8825,
        [
          [0.82, 0.61],
          [0.838, 0.646]
        ],
        0.018,
        0.005
      )
      // GTS has one extractor per bank. Bridge the slots in the earlier hood.
      const hood = surface(
        (x, z, d) => [
          x,
          0.832 +
            0.105 * (z + 1.235) -
            0.173 * (Math.abs(x) - 0.323) +
            0.027 * smooth(Math.abs(x), 0.487, 0.618) * (1 - smooth(z, -1.16, -0.93)) +
            d,
          z
        ],
        s
      )
      const vent = [
        [0.341, -1.235],
        [0.512, -1.222],
        [0.607, -1.142],
        [0.61, -0.734],
        [0.36, -0.802]
      ]
      hood.fill(dark, black, vent, 0.007, 0.028)
      hood.stroke(dark, graphite, vent, 0.011, 0.005, true)
      for (let i = 0; i < 10; i++) {
        const z = -1.198 + 0.041 * i
        hood.stroke(
          dark,
          0x25282a,
          [
            [0.366, z],
            [i < 2 ? 0.526 : 0.601, z + 0.031]
          ],
          0.012,
          0.005
        )
      }
      const flank = surface((z, y, d) => [s * (0.918 + 0.024 * (y - 0.437) + d), y, z])
      flank.fill(
        dark,
        black,
        [
          [-0.826, 0.648],
          [-0.63, 0.649],
          [-0.414, 0.342],
          [-0.507, 0.339]
        ],
        0.008
      )
      flank.stroke(
        chrome,
        gun,
        [
          [-0.789, 0.63],
          [-0.674, 0.626],
          [-0.477, 0.369]
        ],
        0.013,
        0.005
      )
      const mark = plate(body, 'Model', [s * 0.93, 0.685, -0.704], 0.173, 0.032, 'VIPER GTS', '#dce0e8')
      if (mark) mark.rotation.y = (s * Math.PI) / 2
      // Narrow marker lamps and the body-side sill outlet.
      lamp.box(0xf28631, [s * 0.885, 0.456, -1.73], [0.009, 0.016, 0.082], 0.004, [0, s * 0.438, 0])
      const outlet = surface((z, y, d) => [s * (0.949 + d), y, z])
      outlet.fill(
        dark,
        0x171819,
        [
          [0.599, 0.145],
          [0.683, 0.274],
          [0.842, 0.274],
          [0.842, 0.145]
        ],
        0.002
      )
      dark.disc(black, [s * 0.955, 0.215, 0.742], 0.054, 0.014, true)
      chrome.ring(silver, [s * 0.963, 0.215, 0.742], 0.048, 0.005, true)
      chrome.ring(gun, [s * 0.962, 0.215, 0.742], 0.038, 0.003, true)
      const r = surface(tail, s)
      const lampEdge = [
        [0.268, 0.769],
        [0.58, 0.794],
        [0.804, 0.793],
        [0.778, 0.696],
        [0.696, 0.649],
        [0.421, 0.65]
      ]
      r.fill(glass, 0x480812, lampEdge, 0.008)
      r.stroke(stop, 0xd51810, lampEdge, 0.016, 0.011, true)
      r.stroke(
        chrome,
        0x979899,
        [
          [0.445, 0.711],
          [0.665, 0.715],
          [0.722, 0.746]
        ],
        0.019,
        0.009
      )
      for (const x of [0.217, 0.392, 0.553])
        dark.box(0x141617, [s * x, 0.247, 1.964], [0.012, 0.102, 0.288], 0.005, [-0.35, 0, 0])
    }
  } else {
    // V-spec II carbon hood with the single offset NACA duct over the turbo side.
    const hood = surface((x, z, d) => [
      x,
      0.919 + 0.139 * (z + 1.26) - 0.076 * (z + 1.26) ** 2 - 0.014 * x * x + d,
      z
    ])
    const duct = [
      [-0.348, -1.305],
      [-0.336, -1.394],
      [-0.297, -1.464],
      [-0.281, -1.564],
      [-0.241, -1.564],
      [-0.224, -1.464],
      [-0.188, -1.394],
      [-0.178, -1.305]
    ]
    hood.fill(paint, new T.Color(color).multiplyScalar(0.4), duct, 0.008)
    hood.stroke(dark, 0x14171b, duct, 0.009, 0.003, true)
    hood.fill(
      dark,
      black,
      [
        [-0.341, -1.31],
        [-0.322, -1.368],
        [-0.196, -1.368],
        [-0.181, -1.31]
      ],
      0.012
    )
    const rear = (x, y, d) => [x, y, 2.273 - 0.182 * x * x - 0.19 * (y - 0.825) + d]
    // Staggered rear lamps and the single large exhaust tip beneath the diffuser.
    dark.disc(black, [-0.443, 0.298, 2.241], 0.056, 0.013)
    chrome.ring(0x73767a, [-0.443, 0.295, 2.261], 0.057, 0.003)
    badge([0, 0.819, 2.284], 0.07, 0.015, 'NISSAN')
    for (const s of signs) {
      dark.box(0x151822, [s * 0.246, 0.522, 2.347], [0.143, 0.074, 0.016], 0.009)
      glass.box(s > 0 ? 0xe31416 : 0xc6c9cc, [s * 0.246, 0.522, 2.355], [0.129, 0.054, 0.016], 0.007)
      for (let j = -3; j <= 3; j++)
        glass.box(s > 0 ? 0xad1112 : 0x85878a, [s * 0.246 + j * 0.016, 0.522, 2.363], [0.004, 0.039, 0.003])
      const r = surface(rear, s)
      for (const [x, y, radius] of [
        [0.632, 0.847, 0.092],
        [0.44, 0.823, 0.07]
      ]) {
        const { disk, ring } = lensAt(r, x, y, radius)
        disk(dark, 0x14080b, 1, 0.012)
        ring(chrome, 0x34373d, 1, 0.017, 0.005)
        disk(glass, 0x86000c, 0.91, 0.019)
        ring(stop, 0xc81213, 0.767, 0.022, 0.009)
        ring(glass, 0x560911, 0.52, 0.023, 0.004)
        disk(glass, 0x480613, 0.405, 0.024)
        ring(stop, 0xfb3319, 0.267, 0.025, 0.004)
      }
      const face = surface((x, y, d) => [x, y, -2.241 + 0.553 * x * x + 0.34 * (y - 0.63) - d], s)
      projector(face, 0.569, 0.646, 0.042, 0.01)
      projector(face, 0.445, 0.642, 0.032, 0.015)
      face.stroke(
        chrome,
        silver,
        [
          [0.403, 0.606],
          [0.518, 0.608],
          [0.646, 0.611],
          [0.705, 0.627]
        ],
        0.013,
        0.004
      )
      face.stroke(
        chrome,
        0x545863,
        [
          [0.41, 0.675],
          [0.519, 0.696],
          [0.663, 0.707],
          [0.711, 0.697]
        ],
        0.007,
        0.003
      )
      face.stroke(
        lamp,
        0xffac47,
        [
          [0.684, 0.615],
          [0.711, 0.626]
        ],
        0.015,
        0.005
      )
      for (let i = 0; i < 8; i++) {
        const y = 0.275 + i * 0.021
        dark.box(0x565a60, [s * 0.166, y, -2.184], [0.332, 0.006, 0.017])
      }
    }
    // Interlocking diagonals follow the slight rake of the upper grille.
    for (let i = -10; i <= 10; i++) {
      const x = i * 0.026
      for (const slope of [-1, 1]) {
        dark.tube(
          0x303238,
          [
            [x - 0.027 * slope, 0.565, -2.2 + 0.087 * x * x],
            [x + 0.027 * slope, 0.654, -2.194 + 0.087 * x * x]
          ],
          0.0019
        )
      }
    }
    dark.box(black, [0, 0.612, -2.197], [0.101, 0.084, 0.01], 0.006)
    badge([0, 0.612, -2.205], 0.076, 0.08, 'GT-R')
    badge([0.249, 0.782, 2.281], 0.079, 0.067, 'GT-R')
    badge([0, 0.758, 2.288], 0.342, 0.028, 'S K Y L I N E')
    badge([-0.238, 0.778, 2.278], 0.121, 0.026, 'V·spec II')
    dark.box(black, [0, 0.474, 2.318], [0.343, 0.16, 0.036], 0.011)
    plate(body, 'Plate', [0, 0.474, 2.339], 0.313, 0.151, 'REVLINE', '#f2f4f7', '#12161d')
  }
  for (const [name, b, options] of [
    ['skin', paint, { metalness: 0.7, roughness: 0.193, clearcoat: 1 }],
    ['grilles', dark, { metalness: 0.13, roughness: 0.49 }],
    ['brightwork', chrome, { metalness: 0.78, roughness: 0.247 }],
    ['optics', glass, { metalness: 0.36, roughness: 0.17, clearcoat: 1 }],
    ['headlights', lamp, null],
    ['light guides', stop, { emissive: 0xfc0c06, emissiveIntensity: 0.36, roughness: 0.228 }]
  ]) {
    if (!b.xyz.length) continue
    const material = options
      ? new T.MeshPhysicalMaterial(options)
      : new T.MeshBasicMaterial({ toneMapped: false })
    const piece = b.mesh(material)
    piece.name = spec.id + ' ' + name
    body.add(piece)
    if (b === stop) body.userData.rearGuide = material
  }
}
