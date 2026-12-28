import * as T from 'three'
import { move } from './cityArt.js'
import { buildPierWheel, pierCoaster } from './pierWheel.js'
import { concertPavilion } from './concertPavilion.js'

// Hand-modelled silhouettes for each district. A reservation keeps houses, trees
// and high-rise lots out of the foreground of these structures.
export function landmarks({
  scene,
  city,
  plants,
  rand,
  at,
  first,
  clear,
  add,
  box,
  board,
  facadeBox,
  storefront
}) {
  const id = city.id,
    pi = Math.PI,
    tau = pi * 2
  const sites = []
  const spot = (x, z, yaw = 0) => ({ x, z, yaw })
  const site = (x, z, r, yaw = 0) => {
    const p = spot(x, z, yaw)
    sites.push([p, r])
    return p
  }
  const stone = '#f4e1c4',
    ink = '#233443',
    ice = '#e6f1fb',
    rust = '#ad4123',
    timber = '#8b5b3e',
    steel = '#81919e',
    teal = '#247e87'
  const round = (p, y, r, h, c) => add('round', p, y, r, h, r, c)
  const cone = (p, y, r, h, c) => add('cone', p, y, r, h, r, c)
  const glow = (p, y, w, h, d, c, a = 0) => add('paint', p, y, w, h, d, c, a)
  // Beam endpoints are in local XY coordinates of the parent.
  function beam(p, x, y, xx, yy, width, c, depth = width) {
    box(
      move(p, (x + xx) / 2),
      (y + yy) / 2,
      Math.hypot(xx - x, yy - y),
      width,
      depth,
      c,
      0,
      Math.atan2(yy - y, xx - x)
    )
  }
  function hoop(p, y, r, thickness, c, n = 36) {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        b = ((i + 1) * tau) / n
      beam(p, r * Math.cos(a), y + r * Math.sin(a), r * Math.cos(b), y + r * Math.sin(b), thickness, c)
    }
  }
  function pier(z, length) {
    const p = spot(-16 - length * 0.5, z)
    box(p, 0.96, length, 1.35, 17, timber)
    box(p, 1.67, length, 0.16, 16, '#d7b586')
    box(p, 0.14, length - 0.18, 0.54, 16.92, '#472f20')
    // Closely spaced pilings take the deck down through the tidal line.
    for (let d = 2; d < length; d += 3.5)
      for (const side of [-1, 1]) {
        add('pipe', spot(-16 - d, z + side * 8.18), 0.02, 0.27, 2.05, 0.27, '#44392e')
      }
    for (let i = 0; i < 11; i++) {
      add('block', spot(-15.91 + i * 0.263, z), 1.618 - i * 0.157, 0.3, 0.28, 8.8, '#dbc9b0')
    }
    for (let d = 3; d < length; d += 7)
      for (const s of [-1, 1]) {
        const q = spot(-16 - d, z + s * 7.75)
        box(q, 1, 0.59, 3.7, 0.62, ink)
        if (d % 21 === 3) {
          box(q, 3, 0.16, 5.4, 0.16, ink)
          add('crown', q, 5.8, 0.46, 0.46, 0.46, stone)
        }
      }
    for (const s of [-1, 1])
      for (const y of [2.14, 2.65]) add('metal', move(p, 0, s * 7.75), y, length, 0.083, 0.095, ink)
  }
  function sail(x, z, scale = 1, yaw = 0) {
    const p = spot(x, z, yaw)
    box(p, 0.52 * scale, 2.56 * scale, 1.35 * scale, 9.2 * scale, ice)
    box(p, 1.68 * scale, 2.01 * scale, 1.21 * scale, 4.09 * scale, steel)
    box(p, 8 * scale, 0.14 * scale, 15.6 * scale, 0.14 * scale, ink)
    // Twin triangular sails.
    add('sail', p, 3.1 * scale, scale, 10.3 * scale, scale, ice)
    add('sail', p, 3.1 * scale, scale, 11.9 * scale, scale, '#edce98', pi)
  }
  function gable(p, y, w, d, c, slope = 0.33) {
    for (const s of [-1, 1]) box(move(p, s * w * 0.25), y, w * 0.55, 0.63, d, c, 0, -s * slope)
  }
  function pinnacles(p, levels) {
    let base = 0
    for (const [w, h, d, material, c] of levels) {
      facadeBox(p, base, w, h, d, material, c)
      base += h
      box(p, base, w + 0.7, 1, d + 0.7, steel)
    }
    return base
  }
  function kiosk(p, width, shade, name) {
    box(p, 1.6, width, 3.36, 3.16, shade)
    add('metal', p, 3.36, width + 0.63, 0.24, 4.18, ink)
    const glass = move(p, 0, -1.61)
    add('shop1', glass, 1.5, width - 0.41, 2.81, 1, ice)
    box(move(p, 0, -1.96), 0.81, width - 0.17, 0.141, 0.96, timber)
    const panel = move(p, 0, -2.09)
    box(panel, 3.15, width + 0.45, 0.73, 0.14, shade)
    board(name, move(panel, 0, -0.08), 3.15, width + 0.4, 0.68, 0, shade, '#f8e2ae')
    for (const k of [-1, 1]) {
      const post = move(p, (width * 0.5 - 0.15) * k, -1.92)
      add('metal', post, 1.65, 0.12, 3.44, 0.12, ink)
      const wall = move(p, k * (width * 0.5 + 0.018))
      add('shop2', wall, 1.67, 2.63, 2.46, 1, ice, (k * pi) / 2)
    }
  }
  if (id === 'santamonica') {
    pier(106, 148)
    const center = site(-48, 106, 27, -0.33)
    buildPierWheel(scene, center)
    pierCoaster(scene)
    box(spot(-87, 126), 1, 91, 1.57, 29, timber)
    for (let i = 0; i < 16; i++)
      for (const s of [-1, 1]) {
        add('pipe', spot(-43 - i * 5.85, 126 + s * 13.55), 0.6, 0.32, 2.59, 0.32, ink)
      }
    for (let i = 0; i < 5; i++) {
      const p = spot(-51 - i * 6, 115)
      for (const s of [-1, 1]) box(move(p, s * 2.42), 3.46, 0.092, 3.51, 0.092, ice)
      add('cone', p, 6.1, 3.7, 2.2, 3.7, '#e1c787')
    }
    for (let i = 0; i < 7; i++) {
      const p = spot(-79 - i * 10.1, 106)
      const level = 6.15 + (i % 3) * 0.59
      const color = ['#6f9697', '#c79a70', '#e2c99f', '#7eadaa'][i % 4]
      box(p, (level + 1.74) / 2, 8.8, level - 1.74, 12, color)
      add('shop' + (i % 4), move(p, 0, -6.06), 3.52, 8.19, 3.36, 1, ice)
      add('shop2', move(p, 4.47), 3.52, 11.31, 3.36, 1, ice, pi / 2)
      box(move(p, 0, -6.33), 5.48, 9.14, 0.24, 1.7, i % 2 ? '#aa482e' : '#dbd0ac', 0, 0, 0.28)
      if (i % 3 === 2) add('metal', p, level, 9.67, 0.46, 13.2, steel)
      else gable(p, level + 0.66, 9.2, 13.1, i % 2 ? '#813d28' : '#815b47')
    }
    const entrance = spot(-23, 99.3, -0.19)
    for (const side of [-1, 1]) {
      const leg = move(entrance, side * 4.54)
      add('pipe', leg, 4.44, 0.164, 5.69, 0.164, teal)
      for (const i of [-1, 1]) beam(leg, 0, 5.24, i * 0.96, 6.71, 0.099, teal)
    }
    box(entrance, 7.09, 10.74, 1.58, 0.34, '#114565')
    board('SANTA MONICA PIER', move(entrance, 0, -0.19), 7.08, 10.51, 1.34, 0, '#163b54', '#ffd8a0')
    for (const y of [6.36, 7.83]) glow(move(entrance, 0, -0.21), y, 10.73, 0.066, 0.07, '#f2b658')
  }
  if (id === 'santabarbara') {
    pier(95, 156)
    for (const i of [0, 1, 2, 3]) {
      const p = site(-53 - i * 31, 95, 10)
      box(p, 5.1, 23, 6.8, 13.1, stone)
      facadeBox(p, 1.8, 23.3, 6.68, 13.28, 'villa', '#fff0da')
      gable(p, 10, 24, 14, rust)
      box(move(p, 0, -7.2), 6.14, 24.1, 0.3, 2.13, teal)
    }
    const q = spot(-29, 86)
    for (const s of [-1, 1]) box(move(q, s * 6.24), 5, 0.5, 8, 0.56, ink)
    board('STEARNS WHARF', q, 8.2, 14.3, 2.7, 0, '#49545a')
    for (let i = 0; i < 7; i++) sail(-52 - rand() * 74, 120 + i * 26, 1.22 + rand() * 0.5, 0.41 + i)
  }
  if (id === 'sf') {
    const tower = site(-28, 135, 23)
    add('block', tower, 0.018, 22.5, 0.58, 114, stone)
    facadeBox(tower, 0.2, 21, 10, 112, 'stone', '#efeee4')
    box(tower, 10.28, 21.65, 1.22, 112, stone)
    box(tower, 20, 11.52, 21, 11.52, stone)
    for (const s of [-1, 1]) {
      box(move(tower, 0, s * 5.83), 19, 7, 12, 0.3, ink)
      for (let j = -1; j <= 1; j++) box(move(tower, j * 2.2, s * 5.98), 17, 0.46, 16, 0.66, stone)
    }
    for (let i = 0; i < 4; i++) {
      const face = { ...tower, yaw: (i * pi) / 2 },
        q = move(face, 0, -5.93)
      add('round', q, 28, 2.85, 0.47, 2.85, ink, 0, 0, pi / 2)
      add('round', move(q, 0, -0.39), 28, 2.55, 0.33, 2.55, ice, 0, 0, pi / 2)
      beam(move(q, 0, -0.65), 0, 28, 1.2, 29.3, 0.24, ink)
      beam(move(q, 0, -0.65), 0, 28, -1.49, 28.72, 0.21, ink)
    }
    box(tower, 31.4, 12.7, 1.63, 12.7, stone)
    facadeBox(tower, 32, 7.42, 6, 7.42, 'stone', stone)
    cone(tower, 42, 5.62, 9.45, '#719797')
    box(tower, 48, 0.4, 7, 0.4, stone)
    board('FERRY BUILDING', move(tower, 0, -56.2), 7.4, 17.64, 2.66, 0, '#263646')
    // Steel-grey bridge towers and parabolic suspension cables across the bay.
    const span = site(-190, 270, 9)
    for (const s of [-1, 1]) {
      const p = move(span, s * 87)
      for (const x of [-1, 1]) box(move(p, x * 6.83), 39.9, 2.89, 82, 6.14, steel)
      for (let y = 16; y < 82; y += 14) {
        beam(p, -7, y, 7, y - 13, 1.13, steel)
        beam(p, 7, y, -7, y - 13, 1.13, steel)
        box(p, y, 14, 1.3, 6, steel)
      }
    }
    box(span, 21.41, 331, 4.12, 11.2, steel)
    // Carry the deck into its anchorage and continue across the bay.
    add('block', move(span, 163), 10.8, 12.3, 22.5, 14.1, steel)
    box(move(span, -442), 21.41, 554, 4.12, 11.2, steel)
    for (let x = -165; x > -715; x -= 62) add('block', move(span, x), 10.7, 5, 22.43, 11, steel)
    const cable = x => 34 + 0.006 * x * x
    for (let i = -87; i < 87; i += 6) {
      const y = cable(i)
      beam(span, i, y, i + 6, cable(i + 6), 0.76, steel)
      box(move(span, i), (y + 21.41) / 2, 0.33, y - 21.41, 0.33, steel)
    }
    for (const s of [-1, 1]) beam(span, s * 87, 79, s * 165, 24, 0.89, steel)
  }
  if (id === 'sandiego') {
    // Harbor Drive marina and a large sailing ship.
    pier(120, 104)
    const p = site(-55, 94, 21, 0.54)
    box(p, 2.4, 11.8, 5, 44.5, '#4e2719')
    box(p, 4.7, 12.09, 0.88, 44.85, stone)
    for (let i = -7; i <= 7; i++) {
      const q = move(p, 6, 2.8 * i)
      box(q, 3.3, 0.14, 0.83, 1.45, ink)
      box(q, 5.72, 0.11, 1.47, 0.12, timber)
    }
    box(move(p, 6), 6.38, 0.12, 0.14, 44.5, timber)
    for (const side of [-1, 1]) {
      const tip = move(p, 0, side * 23)
      box(tip, 4.82, 10, 0.32, 11, stone, pi * 0.25)
      beam({ ...p, yaw: p.yaw - pi / 2 }, side * 13.5, 37, side * 27, 5, 0.087, timber)
    }
    for (const i of [-1, 0, 1]) {
      const mast = move(p, 0, 13.5 * i)
      box(mast, 20, 0.45, 37, 0.49, timber)
      for (let j = 0; j < 4; j++) {
        const y = 12 + j * 6.36 - Math.abs(i * 2.13),
          width = 16 - j * 2
        box(mast, y, width, 5.43, 0.54, '#efd9b4', 0.32)
        box(mast, y + 2.95, width + 1, 0.29, 0.31, timber, 0.32)
      }
    }
    for (let i = 0; i < 10; i++) sail(-36 - (i % 4) * 11.85, 156 + i * 14, 1 + rand() * 0.46, 0.31 + i)
  }
  if (id === 'austin' || id === 'orlando') {
    // A low opposite bank encloses the water instead of an open ocean horizon.
    box(spot(-313, 170), 0.4, 219, 1.93, 1700, '#64904c')
    for (let i = 0; i < 92; i++) {
      const p = spot(-212 - rand() * 39, -341 + i * 12)
      plants.push({ x: p.x, z: p.z, type: 'oak', h: 11 })
      if (i % 4 === 0) {
        const q = move(p, -65)
        facadeBox(q, 0, 30, 28 + rand() * 48, 32, i % 8 ? 'glass' : 'stone', '#e2e8ee')
      }
    }
  }
  if (id === 'austin') {
    const p = site(-131, 182, 8)
    box(p, 12.5, 222, 2.88, 20.1, stone)
    box(p, 14.04, 222, 0.54, 20.28, ink)
    for (const s of [-1, 1]) add('block', move(p, s * 104), 6, 16, 13.42, 20.02, stone)
    for (let i = -3; i <= 3; i++) {
      const q = move(p, i * 31.5)
      box(q, 6, 5.75, 13.33, 20, stone)
      box(q, 16, 0.3, 5, 0.3, ink)
      if (i === 3) continue
      for (let k = 0; k < 12; k++) {
        const t = (k * pi) / 12,
          u = ((k + 1) * pi) / 12
        beam(
          q,
          15.75 - 15.75 * Math.cos(t),
          3 + 7.8 * Math.sin(t),
          15.75 - 15.75 * Math.cos(u),
          3 + 7.8 * Math.sin(u),
          2.85,
          stone,
          19.4
        )
      }
    }
  }
  if (id === 'orlando') {
    const p = site(-58, 113, 16)
    round(p, 1.27, 18, 3.03, '#a1dcdb')
    round(p, 3.2, 15, 1.58, teal)
    for (let j = 0; j < 6; j++)
      round(p, 4.08 + j * 1.36, 13 - j * 1.61, 1.5, j % 2 === 0 ? '#9edfed' : '#d8f7ff')
    for (let i = 0; i < 18; i++) {
      const q = { ...p, yaw: (i * tau) / 18 }
      for (let j = 0; j < 8; j++) {
        const y = t => 3.1 + 26 * t * (1 - t)
        beam(q, 12 + 0.97 * j, y(j / 8), 12 + 0.97 * (j + 1), y((j + 1) / 8), 0.32, '#e4fbff')
      }
    }
    add('cone', p, 14.46, 2.36, 11, 2.44, ice)
  }
  if (id === 'la') {
    // Folded silver concert pavilion on Grand Avenue, composed of swept metal panels.
    const p = site(-45, 116, 42)
    kiosk(site(-22, 27, 5, -0.71), 6.3, '#384734', 'GRAND  ·  COFFEE')
    for (const x of [-46, -29])
      for (const z of [36, 45]) {
        const b = spot(x, z)
        add('pipe', b, 1.55, 0.054, 3.1, 0.054, ink)
        round(b, 0.73, 0.93, 0.082, '#756857')
        round(b, 0.14, 0.31, 0.38, ink)
        cone(b, 2.88, 2.23, 0.86, x === -29 ? '#984524' : '#ceab7b')
        for (const sign of [-1, 1]) {
          const q = move(b, sign * 1.36)
          add('metal', q, 0.255, 0.44, 0.51, 0.47, ink)
          box(move(q, sign * 0.19), 0.71, 0.09, 0.48, 0.49, timber)
        }
      }
    concertPavilion(scene, p, add)
    // Broad stair, ticket doors, a stainless entrance canopy and a palm court.
    for (let i = 0; i < 8; i++) {
      add('block', move(p, 0, -33.6 + i * 0.8), i * 0.17, 35, 0.34, 0.84, '#ecece5')
    }
    for (let i = -5; i <= 5; i++) {
      add('metal', move(p, i * 2.8, -28.4), 2.99, 0.13, 3.6, 0.15, steel)
    }
    add('metal', move(p, 0, -30), 5.07, 34, 0.46, 5.78, '#adb2b3')
    box(move(p, 0, -32.83), 5.85, 17.6, 1.56, 0.21, ink)
    board('CONCERT HALL', move(p, 0, -32.95), 5.85, 17.5, 1.54, 0, '#273035')
    for (const x of [-66, -36]) {
      for (const z of [49, 59, 69]) {
        if (x === -36 && z > 49) continue
        plants.push({ x, z, type: 'palm', h: 14 + (z % 3) })
        add('block', spot(x, z), 0.32, 3, 0.66, 3, '#e5e6dc')
      }
    }
    const q = site(85, first - 56, 32)
    if (clear(q, 28)) {
      round(q, 44, 21, 88, '#7b8c99')
      for (let i = 0; i < 21; i++) round(q, 89 + i * 2.75, 20 - i * 0.44, 2.77, i % 2 ? '#afbac2' : '#637688')
      round(q, 149, 9.2, 6.1, '#edf2f3')
    }
  }
  if (id === 'nyc') {
    kiosk(site(-19.5, 32, 5, -0.84), 5.9, '#1e353e', 'NEWS   •   MAGAZINES')
    kiosk(site(21.5, 53, 6, 0.96), 7.4, '#6d281b', 'BROADWAY   DELI')
    const corner = site(28, 34, 10, pi / 2)
    box(corner, 2.04, 17.5, 4.36, 12, '#462f2b')
    add('shop3', spot(28, 25.22), 1.77, 11.72, 3.53, 1, '#fff1d4')
    add('metal', spot(28, 24.57), 3.68, 12, 0.36, 1.68, ink)
    storefront(move(corner, 0, -6.89), 17.1)
    facadeBox(corner, 4.03, 17.5, 11.27, 12, 'brick', '#bd9e8a')
    add('metal', corner, 15.38, 18.19, 0.46, 12.53, ink)
    for (const roof of [-1, 1]) box(move(corner, roof * 5.3), 16.22, 2.44, 1.72, 3.56, steel)
    // Subway railings and green globe entry lamps.
    const entrance = site(17.36, 71, 5)
    box(entrance, 0.1, 3, 0.24, 8.1, ink)
    for (const side of [-1, 1]) {
      const q = move(entrance, side * 1.43)
      for (const y of [0.41, 1.26]) add('metal', q, y, 0.09, 0.097, 8.15, '#284237')
      for (let k = 0; k <= 24; k++) add('metal', move(q, 0, k / 3 - 4), 0.7, 0.041, 1.23, 0.041, '#284237')
      const lamp = move(q, 0, -4)
      add('pipe', lamp, 1.38, 0.092, 2.83, 0.092, '#284237')
      add('crown', lamp, 2.99, 0.28, 0.28, 0.28, '#369560')
    }
    box(move(entrance, 0, -4), 2.37, 2.87, 0.57, 0.12, ink)
    board('Subway', move(entrance, 0, -4.074), 2.37, 2.84, 0.55, 0, '#171918')
    const spire = site(-67, Math.min(first - 16, 365), 35)
    const y = pinnacles(spire, [
      [54, 60, 55, 'stone', ice],
      [41, 49, 44, 'stone', ice],
      [30, 22, 36, 'stone', ice],
      [20, 17, 23, 'stone', stone],
      [14, 9, 17, 'stone', ice]
    ])
    round(spire, y + 9, 3.5, 18, steel)
    glow(spire, y + 26, 0.8, 26, 0.8, '#ffbd6c')
    for (const side of [-1, 1]) {
      const p = site(side * 31, 92 + side * 22, 19, side * 0.66)
      facadeBox(p, 0.1, 21, 71, 18, 'glass', ice)
      // Fluted theatre facade and a projecting marquee beneath office windows.
      const q = move(p, 0, -9.17)
      for (const x of [-6.5, 0, 6.5]) {
        add('shop3', move(q, x, -0.045), 1.68, 6.36, 3.37, 1, '#ffe6be')
        for (const t of [-1, 1]) add('metal', move(q, x + t * 0.97, -0.107), 1.57, 0.089, 3.14, 0.132, steel)
      }
      for (const x of [-9.8, -6, -3, 0, 3, 6, 9.8]) {
        add('block', move(q, x), 8.47, 0.56, 16.95, 0.64, '#d4d2c6')
        glow(move(q, x, -0.38), 10, 0.066, 13, 0.059, '#ffdb9e')
      }
      add('metal', move(q, 0, -1.33), 4.34, 17.5, 1.61, 3.8, '#242a31')
      for (const y of [3.51, 5.21]) glow(move(q, 0, -1.33), y, 17.7, 0.1, 3.93, '#ffdfae')
      board(
        side < 0 ? 'BROADWAY   •   LIVE TONIGHT' : 'THE MIDTOWN JAZZ ORCHESTRA',
        move(q, 0, -3.26),
        4.34,
        17.16,
        1.34,
        0,
        '#f6d599',
        '#38251b'
      )
      for (let j = -1; j <= 1; j++) {
        const poster = move(q, j * 5.83, -0.31)
        box(poster, 10.14, 4.53, 7.9, 0.27, '#11161c')
        board(
          (side < 0 ? ['ACT I', 'VELVET', 'ACT II'] : ['JAZZ', 'NYC', 'SOUL'])[j + 1],
          move(poster, 0, -0.15),
          10.14,
          4.2,
          7.55,
          0,
          side < 0 ? '#6c2923' : '#18293e',
          '#f7e2c0'
        )
      }
      add('pool', move(q, 0, -4), 0.05, 16, 1, 6, '#fbd6a8')
      for (const x of [-7.8, -5.8, -3.8, -1.8, 0, 1.8, 3.8, 5.8, 7.8]) {
        glow(move(q, x, -3.2), 3.43, 0.1, 0.1, 0.12, '#fff3ba')
        add('pipe', move(q, x, -4.37), 0.46, 0.069, 0.93, 0.069, '#837964')
      }
    }
  }
  if (id === 'boston') {
    const p = site(-40, 108, 30)
    for (const x of [-67, -52, -35, -21]) {
      plants.push({ x, z: 47 + (Math.abs(x) % 7), type: 'autumn', h: 12.6 })
      add('block', spot(x, 48), 0.22, 4, 0.51, 7, stone)
    }
    facadeBox(p, 0, 27, 16, 41, 'brick', stone)
    gable(p, 18.82, 28, 42, ink, 0.48)
    const t = move(p, 0, -17)
    facadeBox(t, 0, 12.6, 32, 13, 'brick', '#efcfbd')
    for (const y of [17, 23, 31.8]) box(t, y, 13.31, 0.76, 13.9, stone)
    cone(t, 40, 8.9, 17.4, '#3c5f65')
    box(t, 50.15, 0.36, 4, 0.36, stone)
    for (let i = 0; i < 7; i++) add('block', move(t, 0, -10 + 0.58 * i), 0.16 * i, 13, 0.28, 0.64, stone)
    box(move(t, 0, -6.65), 3.3, 5, 5.4, 0.32, ink)
    for (const s of [-1, 1]) box(move(t, s * 2.82, -6.65), 3.3, 0.61, 6.42, 0.58, stone)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) box(move(t, s * 5.9, i * 3.8 - 5.7), 14, 0.94, 28, 1, stone)
      for (let i = 0; i < 3; i++) box(move(t, s * (i * 1.88 + 0.71), -6.62), 27.48, 1, 5.61, 0.36, ink)
    }
  }
  if (id === 'houston') {
    const p = site(43, 85, 52)
    facadeBox(p, 0, 37, 20, 114, 'stone', ice)
    for (const k of [-1, 0, 1]) {
      const q = move(p, 0, k * 34)
      round(q, 26, 4.62, 20, '#e2381b')
      round(q, 35.1, 4.75, 1.22, '#a92c1b')
      box(move(q, -19), 11.7, 3.5, 20, 13, '#236d92')
    }
    box(move(p, -19), 20.65, 5.47, 1.54, 120, ice)
    const hoops = site(-26, 73, 11, 0.15)
    for (let i = 0; i < 5; i++)
      hoop(
        move(hoops, 0, 2.8 * i),
        7.31,
        7.15,
        0.78,
        ['#e5371e', '#fd8221', '#ffc736', '#04a584', '#0083a8'][i],
        20
      )
  }
  if (id === 'calabasas') {
    const p = site(-33, 84, 27)
    box(p, 4.68, 25, 9.4, 42, '#cf995b')
    gable(p, 11, 25.48, 43, '#76402b')
    facadeBox(p, 0, 25.1, 4.1, 42.1, 'window', '#9e8b75')
    box(move(p, 0, -22.5), 4.35, 26, 0.38, 3.7, '#843920', 0, 0, 0.16)
    for (let j = -3; j <= 3; j++) {
      box(move(p, j * 3.98, -23.81), 1.94, 0.27, 4.11, 0.27, timber)
      box(move(p, j * 3.98, -23.81), 0.36, 0.5, 0.77, 0.5, stone)
    }
    for (let i = -3; i <= 3; i++) {
      const q = move(p, 14.4, i * 6)
      box(q, 2, 0.42, 4.42, 0.42, timber)
      box(move(q, -1.7), 4.5, 6, 0.5, 6.1, rust, 0, -0.18)
      box(move(q, -1.89), 6.5, 0.22, 2, 2.4, ink)
    }
    board('OLD TOWN', move(p, 0, -21.24), 6.42, 17, 3.48, 0, '#704827', '#ffdf99')
  }
  if (id === 'miami') {
    const p = site(32, 82, 17)
    facadeBox(p, 0, 26, 17, 39, 'deco', '#fbdedb')
    facadeBox(p, 0, 26.08, 4.4, 39.1, 'window', '#908598')
    add('metal', move(p, 1, -20.8), 3.3, 18, 0.4, 4.17, '#a89ba4')
    glow(move(p, 1, -22.91), 3.42, 18, 0.082, 0.073, '#fad9de')
    for (const x of [26, 33, 40]) {
      add('pipe', spot(x, 59.8), 1.62, 0.14, 3.3, 0.14, steel)
      plants.push({ x, z: 48, type: 'palm', h: x === 26 ? 10.5 : 13.6 })
    }
    for (const y of [5, 10, 15, 17]) {
      box(p, y, 27.31, 0.57, 40.58, ice)
      glow(p, y + 0.18, 27.39, 0.26, 40.71, '#35f4fb')
    }
    box(p, 18.7, 14, 4, 28, '#df8c98')
    const q = move(p, -9, -20.59)
    box(q, 13, 5, 23.21, 3.11, '#684060')
    for (const side of [-1, 1]) glow(move(q, 2.42 * side), 13, 0.32, 24, 3.82, '#ff6b93')
    for (let i = 0; i < 5; i++)
      board('OCEAN'[i], move(q, 0, -1.64), 21 - 3.59 * i, 4, 3.6, 0, '#674362', '#ffd5e9')
    for (let i = 0; i < 7; i++) {
      const hut = spot(-28, 45 + i * 62, pi * 0.46)
      for (const s of [-1, 1]) box(move(hut, s * 1.75), 1.1, 0.36, 2.65, 0.35, timber)
      box(hut, 3.02, 5.2, 2.84, 4.81, i % 2 ? '#fc667e' : '#3dd9ce')
      box(hut, 3.72, 5.26, 0.85, 4.95, ink)
      box(hut, 4.74, 6.6, 0.41, 6.57, ice, 0, 0.09)
    }
  }
  if (id === 'calabasas' || id === 'malibu') {
    for (let i = 0; i < 92; i++) {
      const p = at(
        rand() * (first + 274),
        id === 'calabasas' && i % 2 === 0 ? -76 - rand() * 50 : 65 + rand() * 82
      )
      const r = 19 + rand() * 26
      if (!clear(p, r * 1.3)) continue
      add('boulder', p, -6, r, 16 + rand() * 26, r * 1.12, i % 3 ? '#dcc4a0' : '#a79e7c', rand())
      sites.push([p, r * 0.92])
    }
    if (id === 'malibu') {
      for (let i = 0; i < 14; i++) {
        const p = spot(-29 - rand() * 29, 42 + i * 25)
        add('boulder', p, -0.5, 5.5 + rand() * 6, 3 + rand() * 7, 6, '#947960', rand())
      }
      sail(-80, 127, 2.12, 0.96)
      sail(-64, 221, 1.45, -0.77)
    }
  }
  return sites
}
