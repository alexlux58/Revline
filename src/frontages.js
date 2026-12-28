import * as T from 'three'
import { move } from './cityArt.js'
import { paint, randomSequence } from './surfaces.js'

// A single sheet and draw call for the district's shop signs, projecting
// marquees and lobby art. All shop names and designs are fictional.
const fonts = [
  'bold 62px Georgia',
  'italic 800 71px "Barlow Condensed"',
  'bold 58px Arial',
  'bold 61px Georgia'
]
const pi = Math.PI
const iron = '#303a42'
const pair = [-1, 1]
function tenants(words, accent) {
  const [street, area, district] = words
  return [
    // name, vertical sign, fascia, lettering, window display
    [street + ' HOTEL', 'HOTEL', '#253445', '#ffe5a6', 2],
    [street + ' PLAZA', 'PLAZA', '#273436', '#efeee0', 2],
    [area + ' CAFÉ', 'CAFÉ', '#294a42', '#fff5dc', 1],
    ['CASA LUNA', 'LUNA', '#9e452f', '#ffeacb', 3],
    [district, 'OPEN', '#e9dfc8', '#2c4145', 0],
    ['MOTOR WORKS', 'AUTO', '#24323b', '#ffb052', 0],
    ['PAPER & INK', 'BOOKS', '#734539', '#ffdfb7', 0],
    ['ATELIER', 'ART', accent, '#fff6e6', 2],
    [street + ' MARKET', 'DELI', '#285444', '#fff5da', 0],
    ['SOUND 45', 'VINYL', '#542733', '#ff9c6f', 0],
    ['LIDO', 'LIDO', '#e2caab', '#54292c', 3],
    ['Nº 24', 'BAR', '#312d39', '#f6cfa0', 3],
    ['MERIDIAN', 'INN', '#2c3445', '#ffdbc3', 2],
    ['FORUM', 'CLUB', accent, '#fff8ee', 2],
    ['ROASTERY', 'COFFEE', '#272728', '#f3e0cd', 1],
    ['PALOMA', 'DINER', '#923b32', '#fff4ca', 3]
  ]
}
function signage(scene, shops, dark) {
  const vertices = [],
    uv = [],
    indices = []
  const map = paint(1024, 2048, (c, w, h) => {
    c.fillStyle = '#141920'
    c.fillRect(0, 0, w, h)
    for (const [i, [name, blade, bg, fg]] of shops.entries()) {
      const ink = i % 4
      const text = (word, x, y, font, max) => {
        c.font = font
        c.fillStyle = fg
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        if (dark) {
          c.shadowBlur = 10
          c.shadowColor = fg + '77'
        }
        c.fillText(word, x, y, max)
        c.shadowBlur = 0
      }
      c.save()
      c.translate((i % 2) * 512, Math.floor(i / 2) * 128)
      c.fillStyle = bg
      c.fillRect(0, 0, 512, 128)
      c.strokeStyle = fg
      c.fillStyle = fg
      c.lineWidth = 2
      if (!ink || ink === 3) c.strokeRect(10, 10, 492, 108)
      if (ink === 1) {
        for (let k = 0; k < 3; k++) c.fillRect(24, 40 + 20 * k, 50 - 10 * k, 9)
        text(name, 286, 62, fonts[ink], 381)
      } else {
        if (ink === 2)
          for (const x of [27, 485]) {
            c.beginPath()
            c.arc(x, 64, 5, 0, 2 * pi)
            c.fill()
          }
        text(name, 256, 67, fonts[ink], ink === 2 ? 404 : 444)
      }
      const grad = c.createLinearGradient(0, 0, 0, 128)
      grad.addColorStop(0, '#ffffff2e')
      grad.addColorStop(0.36, '#ffffff00')
      grad.addColorStop(1, '#00000040')
      c.fillStyle = grad
      c.fillRect(0, 0, 512, 128)
      c.restore()
      c.save()
      c.translate((i % 8) * 128, 1024 + Math.floor(i / 8) * 512)
      c.fillStyle = bg
      c.fillRect(0, 0, 128, 512)
      c.lineWidth = 4
      c.strokeStyle = fg
      c.strokeRect(10, 10, 108, 492)
      const step = Math.min(90, 450 / blade.length)
      for (const [j, char] of [...blade].entries())
        text(
          char,
          64,
          259 + step * (j - (blade.length - 1) / 2),
          'bold ' + Math.floor(step * 0.91) + 'px ' + (ink % 2 ? 'Arial' : 'Georgia'),
          91
        )
      c.restore()
    }
  })
  function sign(p, y, width, height, i, blade = false) {
    const left = move(p, -width / 2),
      right = move(p, width / 2)
    const a = y - height / 2,
      b = y + height / 2,
      k = vertices.length / 3
    vertices.push(left.x, a, -left.z, right.x, a, -right.z, right.x, b, -right.z, left.x, b, -left.z)
    const x = blade ? (i % 8) * 128 : (i % 2) * 512
    const top = blade ? 1024 + Math.floor(i / 8) * 512 : Math.floor(i / 2) * 128
    const u = (x + 3) / 1024,
      v = 1 - (top + 3) / 2048
    const end = (x + (blade ? 125 : 509)) / 1024,
      bottom = 1 - (top + (blade ? 509 : 125)) / 2048
    uv.push(u, bottom, end, bottom, end, v, u, v)
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  function finish() {
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ map, toneMapped: false }))
    mesh.name = 'District shop signs'
    scene.add(mesh)
  }
  return { sign, finish }
}

export function streetFronts(scene, street, style, words, accent, dark, seed) {
  const { add, box } = street
  const rng = randomSequence(seed)
  const shops = tenants(words, accent)
  const { sign, finish } = signage(scene, shops, dark)
  const glass = ['#d3e0df', '#b4c3c5', '#c2d0d7', '#dbbe9c']
  const business = ['glass', 'stone'].includes(style)
  // Vary shop type and size along each block. Reuse each building's treatment
  // around its street corner, without introducing a second front entrance.
  const queue = business
    ? [1, 5, 2, 12, 7, 8, 13, 3, 6, 0, 14, 11, 9, 4, 15, 10]
    : style === 'deco'
      ? [0, 10, 12, 4, 15, 3, 11, 2, 7, 8, 13, 6, 5, 14, 1, 9]
      : [6, 3, 8, 2, 4, 14, 12, 9, 7, 0, 10, 15, 1, 11, 5, 13]

  let n = Math.floor(rng() * queue.length)
  function storefront(p, width, entry = true, h = 12, index) {
    const id = index ?? queue[n++ % queue.length]
    const [, , color, light, display] = shops[id]
    const lobby = [0, 1, 12, 13].includes(id)
    const cafe = [1, 3].includes(display)
    const brick = style === 'brick'
    const arcade = style === 'villa'
    const plaster = style === 'deco' || arcade
    const stone = brick ? '#ae8766' : plaster ? '#ebddbf' : lobby ? '#9fa9ac' : '#b3aea1'
    const frame = brick ? '#31292a' : lobby ? '#5a6165' : '#2c383b'
    const depth = entry ? (lobby ? 2.08 : cafe ? 1.74 : 1.22) : 0.87
    const count = width > 14 ? 3 : 2,
      span = width / count
    const xOf = i => span * (i + 0.5) - width / 2
    const paneHeight = lobby ? 3.66 : 3.23
    const base = 0.13
    const center = entry ? Math.floor(count / 2) : -1
    const shade = dark ? '#ffffff' : glass[id % 4]
    const openCafe = cafe && !arcade
    // Set the entrance back from the display windows. Sheltered thresholds,
    // return faces, doors and pulls are separate geometry for parallax.
    for (let i = 0; i < count; i++) {
      const x = xOf(i)
      const door = i === center
      const inset = door ? 0.76 : 0.25
      const panel = door ? 2 : i === 0 && display === 2 ? 3 : display
      add('shop' + panel, move(p, x, inset), base + paneHeight / 2, span - 0.09, paneHeight, 1, shade)
      if (door) {
        for (const s of pair) {
          add('metal', move(p, x + s * 0.95, inset - 0.065), 1.46, 0.084, 2.76, 0.13, frame)
          add('metal', move(p, x + s * 0.12, inset - 0.14), 1.37, 0.046, 0.74, 0.07, light)
        }
        add('metal', move(p, x, inset - 0.03), 2.84, 1.98, 0.085, 0.15, frame)
        box(move(p, x, -0.08), 0.085, span - 0.21, 0.14, 1.84, '#767478')
      }
      if (arcade) add('arch', move(p, x, -0.3), 2.22, span, 1.48, 0.59, stone)
      if (openCafe || (!lobby && !arcade && id % 3 === 0)) {
        const slope = cafe ? 0.31 : 0.16
        const awning = move(p, x, -depth * 0.48)
        const hem = move(p, x, -depth - 0.07)
        box(awning, 3.39, span - 0.27, 0.098, depth + 0.28, color, 0, 0, slope)
        const y = 3.24 - (Math.sin(slope) * depth) / 2
        box(hem, y, span - 0.28, 0.32, 0.084, color)
        if (id % 2 === 0)
          for (let stripe = -2; stripe <= 2; stripe++)
            box(move(hem, stripe * span * 0.165, -0.046), y, span * 0.063, 0.307, 0.014, '#efd8ae')
      }
    }
    for (let i = 0; i <= count; i++) {
      const q = move(p, i * span - width / 2, 0.29)
      add(
        lobby ? 'metal' : 'block',
        q,
        2.04,
        arcade ? 0.55 : lobby ? 0.22 : 0.34,
        4.08,
        1.13,
        lobby ? frame : stone
      )
      if (!lobby) add('block', q, 0.32, 0.49, 0.63, 1.25, '#7c7d76')
    }
    add('block', move(p, 0, 0.09), 3.97, width + 0.55, 0.44, 1.56, stone)
    if (!lobby) add('metal', move(p, 0, -0.08), 3.67, width + 0.12, 0.76, 0.38, frame)
    if (!entry) return id

    const x = xOf(center)
    const canopy = lobby ? Math.min(width - 2 * Math.abs(x) - 0.16, 9.6) : width + 0.08
    const offset = lobby ? x : 0
    if (lobby || (!arcade && !openCafe && id % 3 !== 0)) {
      const cap = move(p, offset, -depth * 0.48)
      add('metal', cap, 3.28, canopy, 0.24, depth + 0.38, lobby ? frame : color)
      add(
        'paint',
        move(cap, 0, -depth * 0.22),
        3.149,
        canopy * 0.85,
        0.025,
        0.096,
        dark ? '#ffd797' : '#bcb495'
      )
      if (lobby)
        for (const s of pair) {
          const pillar = move(p, x + s * (canopy / 2 - 0.19), -depth + 0.05)
          add('pipe', pillar, 1.65, 0.11, 3.13, 0.11, stone)
          add('pipe', pillar, 0.31, 0.19, 0.48, 0.19, frame)
        }
    }
    const signWidth = Math.min(6.8, width * 0.61, canopy - 0.16)
    const signY = lobby ? 3.68 : 3.79
    const fascia = move(p, offset, lobby ? -depth - 0.135 : -0.72)
    box(fascia, signY, signWidth, 0.96, 0.16, frame)
    sign(move(fascia, 0, -0.092), signY, signWidth - 0.09, 0.89, id)
    // Raised blades face approaching traffic on both sides of the boulevard.
    if (h > 9.1 && (lobby || id % 3 === 2)) {
      const hotel = lobby && style === 'deco'
      const length = hotel ? Math.min(8.5, h - 4.4) : 4.12
      const y = 4.57 + length / 2,
        w = length * 0.26
      const anchor = move(p, width * 0.38)
      for (const s of pair)
        add('metal', move(anchor, 0, -0.6), y + s * (length * 0.43), 0.095, 0.105, 1.24, iron)
      const mount = move(anchor, 0, -0.61 - w * 0.5)
      add('metal', mount, y, 0.34, length + 0.11, w + 0.11, iron)
      for (const s of pair) {
        const panel = move(mount)
        panel.yaw += (s * pi) / 2
        sign(move(panel, 0, -0.18), y, w, length, id, true)
      }
      if (dark) add('paint', move(mount, 0, -w * 0.5 - 0.07), y, 0.11, length, 0.08, light)
    }
    add('shade', move(p, 0, -0.54), 0.083, width + 1.8, 1, 3.9)
    if (dark) add('pool', move(p, offset, -1.9), 0.097, canopy, 1, 5.7, lobby ? '#ecdec8' : '#ffc071')
    return id
  }
  return { storefront, finish }
}
