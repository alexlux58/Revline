import * as T from 'three'
export const euroDetails = {
  svj: {
    rim: [20, 7, 0.19, 0.083, 0.009, 0.007, 0x626365, 0x16181f],
    mount: 'mid',
    shape: [4.943, 2.098, 1.136, 0.9, 0.28, 0.45, 0.612, 0.844],
    fit: [20, 21, 255, 355],
    note: [
      'Aventador SVJ coupé',
      'Look for the deep front splitter, high central exhausts and fixed wing. The active aero passages and rear steering are visual approximations.'
    ],
    audio: null
  },
  '570s': {
    rim: [19, 5, 0.212, 0.075, 0.013, 0.009, 0x777c89, 0x202126],
    mount: 'mid',
    shape: [4.53, 1.93, 1.201, 0.882, 0.28, 0.458, 0.622, 0.84],
    fit: [19, 20, 225, 285],
    note: [
      '570S coupé',
      'Look at the recessed side ducts, long roofline and slender rear light arcs. The cabin and carbon panels use simplified finishes.'
    ],
    audio: 'm177'
  },
  db11: {
    rim: [20, 10, 0.069, -0.02, 0.009, 0.008, 0xa2a4af, 0x242832],
    shape: [4.739, 1.94, 1.279, 0.874, 0.31, 0.474, 0.684, 0.871],
    fit: [20, 20, 255, 295],
    note: [
      'DB11 V12 coupé',
      'Look for the clamshell hood, dark roof and long front fenders. The rear AeroBlade air passages and interior trim are simplified.'
    ],
    audio: null
  }
}

// Light guides traced in body coordinates. Keep these on the same damage
// pass as the other panels, but independent of the primary paint color.
export function euroTrim(body, spec, color, Batch, plate) {
  const { id } = spec
  const mcl = id === '570s',
    bull = id === 'svj'
  const dark = new Batch(),
    metal = new Batch(),
    drl = new Batch(),
    tail = new Batch()
  const name = (text, x, y, z, w, h, c = '#d3d8dc') => {
    const decal = plate(body, 'Model', [x, y, z], w, h, text, c)
    if (z < 0 && decal) decal.rotation.y = Math.PI
  }
  const tag = (y, z, w = 0.32, h = 0.15) => {
    const piece = plate(body, 'Plate', [0, y, z], w, h, 'REVLINE', '#edf0f5', '#151822')
    if (z < 0 && piece) piece.rotation.y = Math.PI
  }
  if (mcl) {
    tag(0.48, 2.097)
    name('McLaren', 0, 0.682, 2.089, 0.245, 0.053)
    // The open lamp recess needs a backing, behind the factory mesh.
    dark.box(0x12151b, [0, 0.495, 2.033], [0.426, 0.199, 0.103], 0.024)
    dark.box(0x14171d, [0, 0.675, 2.056], [0.279, 0.052, 0.047], 0.012)
    name('570S', 0.322, 0.594, 2.083, 0.092, 0.033)
  } else if (bull) {
    tag(0.611, 2.226)
    name('Lamborghini', 0, 0.79, 2.227, 0.295, 0.051)
    dark.box(0x12141b, [0, 0.607, 2.178], [0.365, 0.177, 0.091], 0.018)
    dark.box(0x11141a, [0, 0.615, 1.99], [1.809, 0.267, 0.036], 0.015)
  } else {
    tag(0.466, 2.376, 0.501, 0.108)
    tag(0.31, -2.339, 0.501, 0.108)
    name('A S T O N   M A R T I N', 0, 0.714, 2.362, 0.437, 0.032)
  }
  for (const s of [-1, 1]) {
    const pipe = (b, c, coords, r = 0.0065) =>
      b.tube(
        c,
        coords.map(([x, y, z]) => [x * s, y, z]),
        r
      )
    const red = pts => pipe(tail, 0x9c0712, pts, 0.008)
    const day = pts => pipe(drl, 0xe8f4ff, pts)
    if (mcl) {
      dark.box(0x12141c, [s * 0.538, 0.693, 1.849], [0.547, 0.154, 0.043], 0.019, [0, s * 0.369, 0])
      day([
        [0.548, 0.548, -2.139],
        [0.608, 0.587, -2.059],
        [0.676, 0.622, -1.969],
        [0.747, 0.657, -1.876],
        [0.807, 0.674, -1.804],
        [0.837, 0.657, -1.802],
        [0.868, 0.592, -1.814],
        [0.862, 0.549, -1.847]
      ])
      red([
        [0.357, 0.689, 2.022],
        [0.452, 0.729, 1.998],
        [0.548, 0.755, 1.958],
        [0.633, 0.768, 1.92],
        [0.713, 0.758, 1.864],
        [0.771, 0.726, 1.82],
        [0.761, 0.692, 1.86],
        [0.7, 0.681, 1.927],
        [0.638, 0.676, 1.963]
      ])
      metal.ball(0x687289, [s * 0.753, 0.578, -1.953], [0.041, 0.03, 0.022], [0.4, -s * 0.73, 0])
      drl.ball(0xc4dbf6, [s * 0.751, 0.582, -1.968], [0.018, 0.017, 0.015])
    } else if (bull) {
      // Radiator vanes behind the outer mesh. Keep clear of the centre exhausts.
      for (let n = 0; n < 9; n++) {
        const y = 0.518 + n * 0.024
        const x = 0.688 - n * 0.024
        dark.box(0x24282e, [(s * (0.87 + x)) / 2, y, 2.016], [0.87 - x, 0.01, 0.018], 0.004)
      }
      for (let n = 0; n < 11; n++) {
        const x = 0.569 + n * 0.027
        const y = Math.max(0.524, 0.538 - (x - 0.674) * 1.12)
        dark.box(0x1e2227, [s * x, (0.725 + y) / 2, 2.023], [0.003, 0.725 - y, 0.006])
      }
      // The Y-motif headlight is already present on the source mesh.
      for (let k = 0; k < 3; k++) {
        const x = 0.553 + k * 0.109,
          z = 2.181 - 0.045 * k - 0.012 * k * k
        red([
          [x - 0.034, 0.836 - 0.007 * k, z + 0.008],
          [x + 0.007, 0.796 - 0.006 * k, z],
          [x + 0.06, 0.793 - 0.006 * k, z - 0.024]
        ])
        red([
          [x - 0.024, 0.757 - 0.003 * k, z + 0.006],
          [x + 0.008, 0.795 - 0.006 * k, z]
        ])
      }
      dark.disc(0x070809, [s * 0.295, 0.609, 2.157], 0.071, 0.024)
      metal.ring(0x888d99, [s * 0.295, 0.609, 2.226], 0.08, 0.005)
    } else {
      day([
        [0.554, 0.573, -2.164],
        [0.591, 0.622, -2.087],
        [0.653, 0.663, -1.982],
        [0.731, 0.682, -1.891],
        [0.8, 0.69, -1.818],
        [0.834, 0.678, -1.795]
      ])
      day([
        [0.549, 0.56, -2.178],
        [0.623, 0.555, -2.136],
        [0.689, 0.562, -2.07],
        [0.757, 0.592, -1.993]
      ])
      red([
        [0.336, 0.748, 2.319],
        [0.472, 0.752, 2.264],
        [0.61, 0.758, 2.199],
        [0.733, 0.767, 2.099],
        [0.807, 0.781, 1.995],
        [0.833, 0.805, 1.928],
        [0.794, 0.824, 1.984],
        [0.728, 0.84, 2.076],
        [0.643, 0.848, 2.152],
        [0.589, 0.851, 2.197]
      ])
      metal.ball(0x7a8291, [s * 0.675, 0.611, -2.034], [0.032, 0.031, 0.024])
      drl.ball(0xc2def8, [s * 0.674, 0.62, -2.04], [0.019, 0.018, 0.019])
    }
  }
  for (const [b, mat, label] of [
    [dark, new T.MeshStandardMaterial({ roughness: 0.54 }), 'housings'],
    [metal, new T.MeshStandardMaterial({ metalness: 0.76, roughness: 0.24 }), 'metal'],
    [drl, new T.MeshBasicMaterial({ toneMapped: false }), 'running lights'],
    [
      tail,
      new T.MeshStandardMaterial({ emissive: 0xfa1815, emissiveIntensity: 0.36, roughness: 0.23 }),
      'rear guides'
    ]
  ]) {
    if (!b.xyz.length) {
      mat.dispose()
      continue
    }
    const mesh = b.mesh(mat)
    mesh.name = id + ' · ' + label
    body.add(mesh)
    if (b === tail) body.userData.rearGuide = mat
  }
}
