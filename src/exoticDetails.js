import * as T from 'three'
export const exoticDetails = {
  r8: {
    rim: [19, 5, 0.19, -0.022, 0.011, 0.008, 0xc8c9ca, 0x23212a],
    shape: [4.426, 1.94, 1.24, 0.95, 0.26, 0.4, 0.66, 0.85],
    fit: [19, 19, 245, 295],
    mount: 'mid',
    note: [
      'Type 42 V10 plus coupé',
      'Look through the rear glass toward the mid-engine deck. The blade and lamp details are an artist’s interpretation of the R8.'
    ]
  },
  turboS: {
    rim: [20, 10, 0.08, 0.095, 0.008, 0.007, 0xb1b4bc, 0x25242a],
    shape: [4.535, 1.9, 1.303, 1, 0.28, 0.46, 0.69, 0.85],
    fit: [20, 21, 255, 315],
    mount: 'rear',
    note: [
      '992 Turbo S',
      'The flat-six sits behind the rear axle. A wide rear track, side intakes and 21-inch rear wheels distinguish this car. The active spoiler is modeled at a fixed height.'
    ]
  },
  one1: {
    rim: [19, 7, 0.1, 0.099, 0.011, 0.006, 0x494951, 0x16161b],
    shape: [4.5, 2, 1.15, 0.98, 0.3, 0.45, 0.68, 0.84],
    fit: [19, 20, 265, 345],
    mount: 'mid',
    note: [
      'One:1',
      'The name refers to one metric horsepower per kilogram. The simulation shows mechanical horsepower. The top-mounted wing, carbon panels and lights are simplified.'
    ]
  }
}

// Small parts follow the scanned lens contours. Depth is positive toward
// the nose here. Batch geometry bakes these positions into the damage mesh.
export function exoticTrim(body, spec, color, Batch, plate, surface) {
  const metal = new Batch(),
    trim = new Batch(),
    drl = new Batch(),
    led = 0xe6f5ff
  const plateAt = (text, y, z) => plate(body, 'Plate', [0, y, z], 0.318, 0.114, text, '#eff5ff', '#101216')
  function projector(p, r, bank) {
    const [x, y, z] = p
    const normal = new T.Vector3(0, Math.sin(bank), -Math.cos(bank))
    const up = new T.Vector3(0, Math.cos(bank), Math.sin(bank))
    const center = new T.Vector3(x, y, z)
    const circle = Array.from({ length: 26 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 26
      const p = center.clone().addScaledVector(up, r * Math.sin(a))
      p.x += r * Math.cos(a)
      return p.toArray()
    })
    metal.tube(0x9bacc9, circle, 0.004, true)
    metal.ball(0x1a3146, p, [r, r, r * 0.54], [bank, 0, 0])
    drl.ball(
      0xb5d9ff,
      center
        .clone()
        .addScaledVector(normal, r * 0.55)
        .addScaledVector(up, r * 0.19)
        .toArray(),
      [r * 0.24, r * 0.13, 0.002],
      [bank, 0, 0]
    )
  }
  const id = spec.id
  for (const side of [-1, 1]) {
    const points = list => list.map(([x, y, d]) => [x * side, y, -d])
    if (id === 'r8') {
      const face = surface(
        (x, y, offset) => [x, y, -(2.168 - 0.89 * (Math.abs(x) - 0.5) + offset - (y - 0.505) * 0.22)],
        side
      )
      face.stroke(
        drl,
        led,
        [
          [0.455, 0.56],
          [0.469, 0.509],
          [0.622, 0.502],
          [0.774, 0.52],
          [0.814, 0.571],
          [0.828, 0.59]
        ],
        0.009,
        0.007
      )
      face.stroke(
        drl,
        led,
        [
          [0.462, 0.568],
          [0.6, 0.578],
          [0.759, 0.589],
          [0.826, 0.591]
        ],
        0.009,
        0.004
      )
      projector(face.at(0.562, 0.548, 0.008), 0.029, 0.15)
      projector(face.at(0.696, 0.554, 0.008), 0.025, 0.15)
      for (const x of [0.035, 0.105])
        metal.ring(0xbcc1cd, [x * side, 0.625, -2.246 + x * 0.073], 0.041, 0.005)
    } else if (id === 'turboS') {
      // Four separated daytime running lights around each main projector.
      projector([0.674 * side, 0.723, -1.734], 0.054, 0.87)
      for (const [x, y, z] of [
        [0.622, 0.775, 1.695],
        [0.763, 0.744, 1.65],
        [0.605, 0.688, 1.802],
        [0.739, 0.65, 1.766]
      ]) {
        trim.box(0x0d141d, [x * side, y, -z], [0.055, 0.032, 0.028], 0.011, [0.79, 0, 0])
        drl.box(led, [x * side, y + 0.009, -z - 0.01], [0.043, 0.019, 0.013], 0.005, [0.79, 0, 0])
      }
      const running = points([
        [0.47, 0.41, 2.151],
        [0.568, 0.41, 2.085],
        [0.675, 0.411, 2.01],
        [0.778, 0.408, 1.944]
      ])
      trim.tube(0x1a2128, running, 0.016)
      drl.tube(
        led,
        running.map(([x, y, z]) => [x, y, z - 0.016]),
        0.006
      )
    } else {
      drl.tube(
        led,
        points([
          [0.556, 0.531, 2.052],
          [0.621, 0.534, 2.05],
          [0.705, 0.548, 2.006],
          [0.776, 0.574, 1.952],
          [0.821, 0.607, 1.847],
          [0.813, 0.665, 1.733]
        ]),
        0.007
      )
      projector([side * 0.657, 0.567, -1.979], 0.037, 0.69)
      projector([side * 0.733, 0.628, -1.845], 0.047, 0.81)
      const f = surface((x, y, d) => [x, y, -2.224 + x * x * 0.19 + (y - 0.424) * 0.45 - d], side)
      const vent = [
        [0.461, 0.404],
        [0.62, 0.405],
        [0.811, 0.387],
        [0.783, 0.328],
        [0.706, 0.298],
        [0.509, 0.322]
      ]
      f.fill(trim, 0x090c10, vent, 0.015)
      f.stroke(metal, 0x393f47, vent, 0.018, 0.005, true)
      for (const h of [0.341, 0.366])
        f.stroke(
          metal,
          0x212733,
          [
            [0.522, h],
            [0.748, h]
          ],
          0.019,
          0.005
        )
    }
  }
  if (id === 'r8') plateAt('R8 V10', 0.606, 2.01)
  if (id === 'turboS') {
    plateAt('TURBO S', 0.507, 2.24)
    plate(body, 'Model', [0, 0.653, 2.24], 0.34, 0.047, 'turbo S', '#16191c')
  }
  if (id === 'one1') plateAt('ONE:1', 0.602, 1.974)
  body.add(
    trim.mesh(new T.MeshStandardMaterial({ roughness: 0.42 })),
    metal.mesh(new T.MeshPhysicalMaterial({ roughness: 0.19, metalness: 0.74, clearcoat: 0.92 })),
    drl.mesh(new T.MeshBasicMaterial({ toneMapped: false }))
  )
}
