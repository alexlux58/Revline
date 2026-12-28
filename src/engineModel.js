import * as T from 'three'
import { kit, tau, pi, steel, alloy, iron, black, brass, orange, cyan, sat } from './mechanicalParts.js'

// Phase entries are individual cylinder crank angles in degrees at t=0.
// The first front cylinder is at overlap TDC. A complete cycle spans 720°.
// The V6 and V10 use split crank pins for even spacing in this teaching model.
const timing = {
  I4: [[0, 180, 540, 360]],
  // Opposite pistons reach TDC together, on alternating strokes.
  F4: [
    [0, 540],
    [360, 180]
  ],
  F6: [
    [0, 240, 480],
    [360, 600, 120]
  ],
  V12: [
    [0, 240, 480, 120, 600, 360],
    [60, 300, 540, 180, 660, 420]
  ],
  I6: [[0, 240, 480, 120, 600, 360]],
  V6: [
    [0, 240, 480],
    [120, 360, 600]
  ],
  V8: [
    [0, 450, 270, 180],
    [90, 540, 360, 630]
  ],
  V10: [
    [0, 144, 288, 432, 576],
    [72, 216, 360, 504, 648]
  ]
}

// Common cam in the valley, driven by the crank through a 2:1 timing chain.
// The inline version places the cam alongside the bores.
function blockCam(k, crank, length, halfAngle) {
  const { group, part, cyl, ring, box, bolts, tube } = k
  const x = halfAngle ? 0 : -0.84
  const y = halfAngle === pi / 6 ? 1.55 : 1.2
  const shaft = part(group, x, y)
  shaft.name = 'Block camshaft'
  k.spin(shaft, -1)
  cyl(shaft, steel, 0, 0, 0.19, 0.084, length + 0.52)
  const end = length / 2 + 0.47
  const drive = part(group, 0, 0, end)
  drive.rotation.z = Math.atan2(-x, y)
  const distance = Math.hypot(x, y)
  const chain = []
  for (const [hub, r, h, start] of [
    [shaft, 0.34, distance, 0],
    [crank, 0.17, 0, pi]
  ]) {
    cyl(hub, iron, 0, 0, end, r, 0.083)
    ring(hub, steel, 0, 0, end + 0.041, r * 0.88, 0.015)
    bolts(hub, r * 0.62, end + 0.04, 6, 0.021)
    cyl(hub, brass, 0, 0, end + 0.05, 0.06, 0.059, 'z', 6)
    box(hub, orange, 0, r * 0.72, end + 0.07, 0.025, r * 0.44, 0.017, 0.006)
    for (let i = 0; i <= 16; i++) {
      const a = start + (pi * i) / 16
      chain.push([(r + 0.014) * Math.cos(a), h + (r + 0.014) * Math.sin(a), 0])
    }
  }
  tube(drive, steel, 0.026, [...chain, chain[0]], 96)
  return shaft
}

// A 1:1 rocker reverses the follower's motion. Keep both pushrod joints
// connected and the rod length constant as its upper end sweeps an arc.
function rockerDrive(k, bank, head, camX, camY, camZ, valveX, valveZ, label) {
  const { part, cyl, box, ball } = k
  const pivot = (camX + valveX) / 2
  const arm = valveX - pivot
  const height = 3.375
  const rocker = part(head, pivot, height, valveZ)
  rocker.name = 'Rocker ' + label
  box(rocker, alloy, 0, 0, 0, Math.abs(arm) * 2, 0.081, 0.087, 0.024)
  cyl(rocker, iron, 0, 0, 0, 0.086, 0.14)
  cyl(rocker, brass, 0, 0, 0, 0.05, 0.156, 'z', 6)
  cyl(rocker, steel, arm, 0, 0, 0.057, 0.103)
  ball(rocker, brass, -arm, 0, 0, 0.055)
  box(head, iron, pivot, 3.045, valveZ, 0.095, 0.67, 0.09)
  const lifter = part(bank, camX, 0, camZ)
  lifter.name = 'Lifter ' + label
  cyl(lifter, iron, 0, -0.067, 0, 0.073, 0.134, 'y', 16)
  cyl(lifter, steel, 0, -0.14, 0, 0.073, 0.018, 'y', 16)
  ball(lifter, brass, 0, 0, 0, 0.044)
  const base = camY + 0.152 + 0.149
  const dz = valveZ - camZ
  const rod = part(bank, camX, 0, camZ)
  rod.name = 'Pushrod ' + label
  const length = Math.hypot(height - base, dz)
  rod.userData.length = length
  cyl(rod, alloy, 0, length / 2, 0, 0.032, length, 'y', 12)
  const up = new T.Vector3(0, 1, 0),
    direction = new T.Vector3()
  return lift => {
    rocker.rotation.z = Math.asin(-lift / arm)
    const dx = arm * (1 - Math.cos(rocker.rotation.z))
    const dy = Math.sqrt(length * length - dx * dx - dz * dz)
    lifter.position.y = rod.position.y = height + lift - dy
    rod.quaternion.setFromUnitVectors(up, direction.set(dx, dy, dz).normalize())
  }
}

function injector(k, head, z, index) {
  const nozzle = k.part(head, 0, 2.61, z)
  nozzle.name = 'Injector ' + index
  k.cyl(nozzle, steel, 0, 0.219, 0, 0.04, 0.438, 'y', 16)
  k.cyl(nozzle, brass, 0, 0.195, 0, 0.078, 0.095, 'y', 6)
  k.cyl(nozzle, iron, 0, 0.353, 0, 0.068, 0.205, 'y', 16)
  k.cyl(nozzle, brass, 0, 0.457, 0, 0.055, 0.086, 'y', 6)
  const spray = k.part(nozzle)
  spray.name = 'Fuel spray ' + index
  for (let i = 0; i < 6; i++) {
    const jet = k.cyl(spray, k.mat(0xffdb8c, 0.83, 1.4), 0, 0, 0, 0.017, 0.188, 'y', 8, 0.003)
    jet.geometry
      .translate(0, -0.094, 0)
      .rotateZ(1.128)
      .rotateY((tau * i) / 6)
  }
  return spray
}

export function engineModel(spec) {
  const engine = spec.engine || {}
  const declared = engine.layout?.toUpperCase()
  const layout = Object.hasOwn(timing, declared)
    ? declared
    : engine.name?.match(/\b(?:V1[02]|V[68]|I[46]|F[46])\b/i)?.[0].toUpperCase() || 'I4'
  const pushrod = engine.pushrod ?? /\b(?:HEMI|Hellephant|Viper|L[ST]\w*)\b/i.test(engine.name)
  const diesel = !!engine.diesel
  const banks = timing[layout],
    n = banks[0].length,
    v = banks.length === 2
  const k = kit(),
    { group, part, cyl, ring, box, ball, mat, mesh, bolts, move } = k
  const halfAngle = !v
    ? 0
    : layout.startsWith('F')
      ? pi / 2
      : ['V6', 'V12'].includes(layout)
        ? pi / 6
        : pi / 4
  const L = 1.74,
    R = 0.46,
    pitch = 1.18,
    length = n * pitch
  const shaft = part(group),
    crank = part(shaft)
  crank.name = 'Crankshaft'
  move(crank, u => (crank.rotation.z = -2 * tau * u))
  // Separate main journals and paired webs leave the rod's big end visible.
  for (let i = 0; i <= n; i++) {
    const z = length / 2 - i * pitch
    cyl(crank, steel, 0, 0, z, 0.188, 0.34)
    ring(shaft, iron, 0, 0, z, 0.23, 0.057)
    // The narrow shoulders of paired split pins meet wider main journals.
    if (v) cyl(crank, steel, 0, 0, z, 0.133, 0.789)
    for (const s of [-1, 1]) {
      const web = part(shaft, 0, 0, z)
      web.rotation.z = s * 0.845
      box(web, iron, 0, -0.516, 0, 0.152, 0.593, 0.096)
      cyl(shaft, alloy, s * 0.594, -0.512, z, 0.061, 0.163, 'y', 6)
    }
  }
  for (const side of [-1, 1]) {
    box(shaft, iron, side * 0.74, -0.57, 0, 0.13, 0.14, length, 0.034)
    box(shaft, steel, side * 0.74, -0.47, 0, 0.162, 0.038, length, 0.008)
  }
  const front = length / 2 + 0.25
  cyl(crank, iron, 0, 0, front, 0.435, 0.19)
  for (let i = 0; i < 4; i++) ring(crank, steel, 0, 0, front - 0.059 + i * 0.039, 0.43, 0.012)
  cyl(crank, brass, 0, 0, front + 0.105, 0.23, 0.035)
  bolts(crank, 0.148, front + 0.133, 6, 0.027)
  cyl(crank, black, 0, 0, front + 0.156, 0.088, 0.08, 'z', 6)
  box(crank, orange, 0, 0.337, front + 0.098, 0.045, 0.15, 0.015, 0.003)
  cyl(crank, iron, 0, 0, -front, 0.82, 0.18)
  ring(crank, steel, 0, 0, -front, 0.8, 0.068)
  bolts(crank, 0.64, -front + 0.099, 12, 0.045)
  const camshaft = pushrod ? blockCam(k, crank, length, halfAngle) : null
  const samples = []
  for (let b = 0; b < banks.length; b++) {
    const tilt = v ? (b === 0 ? -halfAngle : halfAngle) : 0
    const bank = part(group)
    bank.rotation.z = tilt
    const head = part(bank)
    move(head, (_, e) => (head.position.y = e * 0.86))
    for (const side of [-1, 1]) box(head, iron, side * 0.477, 2.837, 0, 0.096, 0.098, length)
    if (diesel) cyl(head, brass, 0, 3.11, 0, 0.039, length)
    const offset = v ? (b ? -0.097 : 0.097) : 0
    const camCenter = camshaft?.position.clone().applyAxisAngle(new T.Vector3(0, 0, 1), -tilt)
    if (!pushrod) {
      // Rear timing drive is shown behind the open side of the cutaway.
      const end = -length / 2 - 0.18
      for (const s of [-1, 1]) {
        const pulley = part(head, s * 0.246, 3.47, end)
        cyl(pulley, iron, 0, 0, 0, 0.231, 0.082)
        ring(pulley, steel, 0, 0, -0.049, 0.197, 0.019)
        box(pulley, orange, 0, 0.137, -0.061, 0.022, 0.142, 0.012, 0.004)
        move(pulley, u => (pulley.rotation.z = -tau * u))
      }
      const belt = part(bank)
      // Keep the belt with the fixed lower assembly in the exploded view.
      k.tube(
        belt,
        black,
        0.047,
        [
          [-0.111, 0, end],
          [-0.381, 2.36, end],
          [-0.474, 3.47, end],
          [-0.414, 3.64, end],
          [-0.245, 3.703, end],
          [0.245, 3.703, end],
          [0.414, 3.64, end],
          [0.474, 3.47, end],
          [0.381, 2.36, end],
          [0.111, 0, end],
          [0, -0.112, end],
          [-0.111, 0, end]
        ],
        88
      )
      move(belt, (_, e) => (belt.visible = e < 0.015))
      for (const side of [-1, 1]) {
        const x = side * 0.246
        cyl(head, steel, x, 3.47, 0, 0.056, length + 0.11)
        const pulley = part(head, x, 3.47, length / 2 + 0.085)
        pulley.name = 'Overhead cam pulley ' + b + ':' + side
        cyl(pulley, iron, 0, 0, 0, 0.177, 0.075)
        ring(pulley, side < 0 ? cyan : orange, 0, 0, 0.04, 0.144, 0.014)
        bolts(pulley, 0.095, 0.044, 5, 0.019)
        move(pulley, u => (pulley.rotation.z = -tau * u))
      }
    }
    for (let j = 0; j < n; j++) {
      const z = (length - pitch) / 2 - j * pitch + offset
      const start = banks[b][j] / 720
      const pinAngle = 2 * tau * start - tilt
      const pin = part(crank, 0, 0, z)
      pin.name = 'Crank pin ' + samples.length
      pin.rotation.z = -pinAngle
      const shoulder = v ? 0.114 : 0.335
      cyl(pin, steel, 0, R, 0, 0.132, shoulder * 2 + 0.04)
      for (const s of [-1, 1]) {
        const d = s * shoulder
        box(pin, iron, 0, 0.13, d, 0.316, 0.83, 0.096, 0.045)
        cyl(pin, steel, 0, R, d, 0.146, 0.102)
        cyl(pin, iron, 0, -0.25, d, 0.236, 0.113)
        cyl(pin, brass, 0, R, d + s * 0.059, 0.063, 0.025)
      }
      const piston = part(bank, 0, 0, z),
        rod = part(bank, 0, 0, z)
      piston.name = 'Piston ' + samples.length
      rod.name = 'Connecting rod ' + samples.length
      cyl(piston, alloy, 0, 0.076, 0, 0.412, 0.42, 'y')
      cyl(piston, steel, 0, 0.288, 0, 0.423, 0.052, 'y')
      for (let i = 0; i < 3; i++)
        ring(piston, i === 2 ? brass : iron, 0, 0.239 - 0.045 * i, 0, 0.408, 0.014, 'y')
      cyl(piston, iron, 0, 0, 0, 0.11, 0.835)
      cyl(piston, brass, 0, 0, 0, 0.071, 0.852)
      cyl(rod, steel, 0, 0, 0, 0.194, 0.137)
      ring(rod, brass, 0, 0, 0.071, 0.136, 0.022)
      box(rod, alloy, 0, L / 2, 0, 0.17, L - 0.185, 0.089, 0.027)
      box(rod, iron, 0, L / 2, 0.046, 0.082, L - 0.39, 0.013, 0.006)
      for (const s of [-1, 1]) cyl(rod, alloy, s * 0.146, 0, 0, 0.044, 0.29, 'y', 6)
      const bore = part(bank, 0, 0, z)
      move(bore, (_, e) => (bore.position.x = (b ? 1 : -1) * 0.82 * e))
      // Omit the front of the liner so ring travel stays visible.
      const liner = new T.CylinderGeometry(0.45, 0.45, 1.41, 28, 1, true, 1.04, tau - 2.08)
      const sleeve = mat(steel, 0.32)
      mesh(bore, liner, sleeve, 0, 1.94, 0)
      for (const h of [1.25, 2.615]) ring(bore, iron, 0, h, 0, 0.457, 0.033, 'y')
      for (const s of [-1, 1]) {
        cyl(bore, steel, s * 0.483, 1.946, 0, 0.027, 1.42, 'y', 8)
        cyl(head, brass, s * 0.48, 2.737, z, 0.053, 0.097, 'y', 6)
      }
      const roof = 2.64
      cyl(head, iron, 0, roof + 0.046, z, 0.493, 0.089, 'y')
      ring(head, steel, 0, roof, z, 0.471, 0.029, 'y')
      let spray, spark
      if (diesel) {
        spray = injector(k, head, z, samples.length)
      } else {
        const plug = part(head, 0, 2.841, z)
        plug.name = 'Spark plug ' + samples.length
        cyl(plug, alloy, 0, 0, 0, 0.064, 0.341, 'y', 8)
        cyl(plug, iron, 0, -0.194, 0, 0.024, 0.08, 'y', 8)
        for (let t = 0; t < 4; t++) ring(plug, brass, 0, 0.085 + t * 0.033, 0, 0.057, 0.009, 'y')
        spark = k.dynamic(ball(bank, mat(0xfff5ac, 1, 2), 0, 2.552, z, 0.1))
        spark.name = 'Ignition ' + samples.length
      }
      const gas = mat(cyan, 0.47, 0.72).clone()
      const charge = cyl(bank, gas, 0, 2.2, z, 0.392, 1, 'y', 28)
      const flame = k.dynamic(ball(bank, mat(0xffb13e, 0.71, 1.7), 0, 2.572, z, 0.384))
      const valves = []
      for (const s of [-1, 1]) {
        const x = s * 0.246,
          valveZ = pushrod ? z + s * 0.11 : z,
          stem = part(head, x, 0, valveZ),
          inlet = s < 0
        cyl(stem, alloy, 0, 2.99, 0, 0.028, 0.674, 'y', 12)
        cyl(stem, steel, 0, 2.643, 0, 0.15, 0.045, 'y', 24, 0.107)
        cyl(stem, brass, 0, 3.297, 0, 0.106, 0.042, 'y')
        const coil = part(head, x, 2.904, valveZ)
        k.tube(
          coil,
          steel,
          0.012,
          Array.from({ length: 63 }, (_, i) => [
            0.078 * Math.cos(i * 0.54),
            (i * 0.37) / 62,
            0.078 * Math.sin(i * 0.54)
          ]),
          64
        )
        let cam, drive
        if (pushrod) {
          // Four lobes at each V-engine station, all rigidly on the one cam.
          const camZ = z - offset + Math.sign(offset) * 0.182 + s * 0.093
          const label = samples.length + (inlet ? ':inlet' : ':outlet')
          cam = part(camshaft, 0, 0, camZ)
          cam.rotation.z = tilt + pi - tau * (start - (inlet ? 0 : 0.75) - 0.125)
          drive = rockerDrive(k, bank, head, camCenter.x, camCenter.y, camZ, x, valveZ, label)
        } else {
          cam = part(head, x, 3.47, z)
        }
        // Rounded nose is phased with maximum lift at mid-stroke.
        const section = new T.Shape()
        for (let i = 0; i < 48; i++) {
          const a = (tau * i) / 48
          const base = 0.152 + 0.082 * Math.cos(pi * 0.5 * sat(Math.min(a, tau - a) / (pi / 4))) ** 2
          section[i ? 'lineTo' : 'moveTo'](Math.sin(a) * base, -Math.cos(a) * base)
        }
        section.closePath()
        mesh(
          cam,
          new T.ExtrudeGeometry(section, { depth: 0.153, bevelEnabled: false }).translate(0, 0, -0.0765),
          brass
        )
        cyl(cam, iron, 0, 0, 0, 0.093, 0.16)
        const port = part(head, x, 2.77, valveZ)
        const color = inlet ? cyan : orange
        const path = k.tube(port, mat(color, 0.38), 0.109, [
          [0, -0.091, 0],
          [s * 0.088, 0.087, 0],
          [s * 0.263, 0.154, 0],
          [s * 0.41, 0.154, 0]
        ])
        const pulses = [0, 1, 2].map((_, i) => {
          const bead = k.dynamic(ball(port, mat(color, 1, 1), 0, 0, 0, 0.038))
          bead.name = (inlet ? 'Intake ' : 'Exhaust ') + samples.length + ':' + i
          return bead
        })
        valves.push({ inlet, stem, coil, cam, path, pulses, drive })
      }
      const info = { bank: b, index: j, phase: 0 }
      samples.push(info)
      move(piston, u => {
        const f = (u + start) % 1,
          angle = f * tau * 2
        const x = R * Math.sin(angle),
          y = R * Math.cos(angle)
        const travel = y + Math.sqrt(L * L - x * x)
        piston.position.y = travel
        rod.position.set(x, y, z)
        rod.rotation.z = Math.asin(x / L)
        const top = travel + 0.314
        charge.scale.y = roof - top
        charge.position.y = (roof + top) * 0.5
        gas.color.setHex(f < 0.25 ? cyan : f < 0.5 ? 0xffbc42 : f < 0.75 ? 0xff571c : 0x8393ad)
        gas.emissive.copy(gas.color)
        gas.opacity = (j === 0 ? 0.52 : 0.33) + 0.11 * Math.cos(angle)
        const fire = diesel ? sat(1 - Math.abs(f - 0.54) / 0.04) : sat(1 - Math.abs(f - 0.511) / 0.037)
        if (diesel) {
          const pulse = sat((f - 0.48) * 50) * sat((0.555 - f) * 40)
          spray.visible = pulse > 0
          spray.scale.setScalar(pulse)
        } else {
          spark.scale.setScalar(fire)
          spark.visible = fire > 0
        }
        const burn = sat((f - (diesel ? 0.5 : 0.499)) * 8)
        flame.visible = burn > 0 && burn < 1
        const spread = Math.sin(pi * Math.sqrt(burn))
        flame.scale.set(spread, Math.min(1, (roof - top) * 1.12) * spread, spread)
        flame.position.y = roof - (roof - top) * 0.41
        gas.emissiveIntensity = 0.29 + fire * 1.75
        for (const valve of valves) {
          const phase = f - (valve.inlet ? 0 : 0.75),
            open = Math.sin(pi * sat(phase * 4)) ** 2
          valve.stem.position.y = -0.082 * open
          valve.coil.scale.y = 1 - (0.082 * open) / 0.37
          if (valve.drive) valve.drive(0.082 * open)
          else valve.cam.rotation.z = -tau * (phase - 0.125)
          valve.pulses.forEach((dot, i) => {
            const t = (i / 3 + phase * 8 + 8) % 1
            dot.visible = open > 0.012
            dot.position.copy(valve.path.getPointAt(valve.inlet ? 1 - t : t))
          })
        }
        Object.assign(info, {
          phase: Math.floor(f * 4),
          travel,
          inlet: -valves[0].stem.position.y,
          outlet: -valves[1].stem.position.y
        })
      })
    }
  }
  // Cartouche on the leading bank identifies the cylinder the timeline describes.
  const marker = part(group)
  marker.rotation.z = -halfAngle
  const guide = ring(
    marker,
    mat(0xffbe53, 1, 0.78),
    0,
    1.25,
    (length - pitch) / 2 + (v ? 0.097 : 0),
    0.46,
    0.035,
    'y'
  )
  move(guide, (_, e) => (guide.position.x = -0.82 * e))
  return k.finish({ layout, pushrod, diesel, cylinders: samples.length, samples, explode: true })
}
