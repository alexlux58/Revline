import { paint, randomSequence, surface } from './surfaces.js'

const accent = '#ff5424',
  ivory = '#f4f5f2'
const type = (c, value, x, y, size, width, color = ivory, align = 'center', italic = false) => {
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'middle'
  c.font = (italic ? 'italic ' : '') + '900 ' + size + 'px Arial, sans-serif'
  c.fillText(value, x, y, width)
}
function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function circle(c, x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}
function falloff(c, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  rect(c, g, -1, -1, 2, 2)
  c.restore()
}
function tile(c, id, x, y, alpha) {
  const tex = surface(id)
  if (!tex) return
  c.save()
  c.globalAlpha = alpha
  for (let i = 0; i < x; i++)
    for (let j = 0; j < y; j++) {
      c.save()
      c.translate((i + (i % 2)) / x, (j + (j % 2)) / y)
      c.scale((i % 2 ? -1 : 1) / x, (j % 2 ? -1 : 1) / y)
      c.drawImage(tex.image, 0, 0, 1.001, 1.001)
      c.restore()
    }
  c.restore()
  tex.dispose()
}
export function garageFloor(tint) {
  return paint(3072, 2560, (c, w, h) => {
    const rand = randomSequence(2026)
    c.scale(w, h)
    rect(c, '#515862', 0, 0, 1, 1)
    tile(c, 'concrete', 6, 5, 0.41)
    c.globalCompositeOperation = 'overlay'
    tile(c, 'wear', 4, 4, 0.68)
    c.globalCompositeOperation = 'source-over'
    c.scale(1 / 24, 1 / 20)
    c.translate(12, 10)
    for (let i = -12; i < 12; i += 4) {
      for (let j = -10; j < 10; j += 4) {
        rect(c, 'rgba(8,11,16,' + rand() * 0.075 + ')', i, j, 4, 4)
        rect(c, '#23293588', i, j, 0.014, 4)
        rect(c, '#23293588', i, j, 4, 0.014)
        rect(c, '#edeee966', i + 0.014, j, 0.008, 4)
        rect(c, '#edeee966', i, j + 0.014, 4, 0.008)
      }
    }
    for (const s of [-1, 1]) {
      for (const z of [-9, 9]) falloff(c, 6 * s, z, 7, 1.7, '#0000008c')
      falloff(c, 12 * s, 0, 3, 20, '#090a12bb')
    }
    for (const [i, x] of [7, 0, -7].entries()) {
      for (const s of [-1, 1]) {
        falloff(c, x + s * 2.15, 0, 2.4, 7, tint + '39')
        for (const v of [-1, 1]) {
          rect(c, '#ecefe1b0', x + s * 2.12, 3.43 * v, -0.06 * s, -1 * v)
          rect(c, '#ecefe1b0', x + s * 2.12, 3.43 * v, -0.64 * s, -0.06 * v)
        }
        rect(c, x === 0 ? '#fa4921c9' : '#e4e9ed77', x + s * 2.12, -2.33, -0.06 * s, 4.66)
        for (let t = 0; t < 170; t++)
          rect(c, '#1e1e2110', x + s * (0.68 + rand() * 0.28), rand() * 8 - 7, 0.009, 0.15 + rand() * 2)
      }
      c.save()
      c.translate(x, -3.52)
      c.rotate(Math.PI)
      type(c, 'BAY   0' + (i + 1), 0, 0, 0.33, 1.4, '#f5f3e6aa', 'center', true)
      c.restore()
    }
    for (let j = 0; j < 2300; j++) {
      const x = rand() * 24 - 12,
        y = rand() * 20 - 10
      circle(c, x, y, rand() * 0.022, '#211f221e')
    }
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalCompositeOperation = 'multiply'
    tile(c, 'wear', 2, 2, 0.28)
  })
}
export function wallFinish(tint) {
  return paint(2048, 1024, (c, w, h) => {
    c.scale(w, h)
    rect(c, '#555e67', 0, 0, 1, 1)
    c.globalCompositeOperation = 'overlay'
    tile(c, 'concrete', 4, 2, 0.87)
    tile(c, 'wear', 2, 1, 0.35)
    c.globalCompositeOperation = 'source-over'
    rect(c, '#13172265', 0, 0.64, 1, 0.36)
    rect(c, '#e63815', 0, 0.66, 1, 0.014)
    rect(c, '#f2642e', 0, 0.68, 1, 0.004)
    for (let i = 0; i < 4; i++) {
      const x = (i + 0.5) / 4
      falloff(c, x, 0.34, 0.132, 0.63, tint + '66')
      falloff(c, x, 0.19, 0.078, 0.18, '#ffffff77')
    }
    for (let i = 0; i < 8; i++) {
      rect(c, '#14171f44', i / 8, 0, 0.001, 1)
      for (let j = 0; j < 3; j++) {
        rect(c, '#14171f44', i / 8, j / 3, 0.125, 0.0015)
        for (const u of [0.009, 0.116])
          for (const v of [0.025, 0.308]) circle(c, i / 8 + u, j / 3 + v, 0.0018, '#0e101877')
      }
    }
    const grad = c.createLinearGradient(0, 0, 0, 1)
    grad.addColorStop(0, '#030406b8')
    grad.addColorStop(0.28, '#07091000')
    grad.addColorStop(0.75, '#080b1212')
    grad.addColorStop(1, '#06070ae0')
    rect(c, grad, 0, 0, 1, 1)
  })
}
export function brand(name) {
  return paint(1536, 480, (c, w, h) => {
    rect(c, '#11161d', 0, 0, w, h)
    for (let i = 0; i < w; i += 6) rect(c, '#343a4422', i, 0, 1, h)
    c.save()
    c.transform(1, 0, -0.36, 1, 0, 0)
    for (let i = 0; i < 3; i++) rect(c, ['#a52b17', '#ee3715', accent][i], 182 + i * 72, 72, 51, 206)
    c.restore()
    type(c, 'REVLINE', 879, 190, 288, 1075, ivory, 'center', true)
    type(c, name.toUpperCase(), w / 2, 378, 78, 1024, '#c5cdd6')
    for (const x of [76, w - 196]) rect(c, accent, x, 372, 120, 7)
  })
}
export function label(text, num) {
  return paint(1024, 172, (c, w, h) => {
    rect(c, '#13171d', 0, 0, w, h)
    rect(c, accent, 0, 0, 150, h)
    type(c, num, 75, h / 2 + 5, 92, 120, '#121519', 'center', true)
    type(c, text.toUpperCase(), 192, h / 2 + 6, 98, 790, ivory, 'left')
    if (text === 'Race') {
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) rect(c, ivory, 714 + i * 29, 28 + j * 29, 29, 29)
    } else if (text.length < 12) {
      c.transform(1, 0, -0.35, 1, 0, 0)
      for (let i = 0; i < 3; i++) rect(c, '#84909e', 928 + i * 29, 43, 16, 86)
    }
  })
}
export function display(training) {
  return paint(1024, 520, (c, w, h) => {
    rect(c, '#101820', 0, 0, w, h)
    for (let i = 0; i < w; i += 28) rect(c, '#33404a99', i, 0, 1, h)
    for (let i = 0; i < h; i += 28) rect(c, '#33404a99', 0, i, w, 1)
    rect(c, '#1d252e', 0, 0, w, 72)
    type(c, 'REVLINE', 36, 38, 44, 186, ivory, 'left', true)
    type(
      c,
      training ? 'POWERTRAIN   /   LESSON 01' : 'DYNO   /   LIVE DATA',
      984,
      38,
      26,
      620,
      accent,
      'right'
    )
    if (training) {
      type(c, 'THE FOUR', 55, 177, 84, 442, ivory, 'left')
      type(c, 'STROKES', 55, 256, 84, 442, ivory, 'left')
      type(c, 'INTAKE    /    COMPRESSION', 55, 372, 32, 448, accent, 'left')
      type(c, 'POWER    /    EXHAUST', 55, 417, 32, 448, ivory, 'left')
      for (let i = 0; i < 4; i++) {
        const x = 612 + 100 * i,
          y = [199, 305, 217, 279][i]
        rect(c, '#a9bbc7', x - 41, 130, 82, 220)
        rect(c, '#101820', x - 35, 139, 70, 211)
        rect(c, ['#45b5dd', '#4094dd', '#ff531c', '#ac7455'][i], x - 35, 139, 70, y - 139)
        rect(c, '#d0e3ee', x - 32, y, 64, 36)
        rect(c, '#8e98a1', x - 8, y + 25, 16, 370 - y)
        circle(c, x, 385, 22, ivory)
        circle(c, x, 385, 15, '#101820')
        type(c, '0' + (i + 1), x, 457, 24, 60)
      }
    } else {
      for (let i = 0; i < 2; i++) {
        c.strokeStyle = i ? '#49d7f0' : accent
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(51, 435 - i * 135)
        c.bezierCurveTo(340, 370 - i * 214, 500, 126 + i * 54, 730, 132 + i * 117)
        c.lineTo(900, 190 + i * 140)
        c.stroke()
      }
      type(c, 'POWER   /   hp', 40, 101, 23, 250, accent, 'left')
      type(c, 'TORQUE   /   lb-ft', 251, 101, 23, 250, '#49d7f0', 'left')
      for (let i = 1; i < 9; i++) type(c, i * 1000, 56 + (i - 1) * 126, 488, 24, 90)
    }
  })
}
export function softShade() {
  return paint(128, 128, c => falloff(c, 64, 64, 64, 64, '#000000'))
}

// A few smudges and subtle edge highlights break up the powder coat.
export function enamel() {
  return paint(256, 256, (c, w, h) => {
    rect(c, '#f3f5f8', 0, 0, w, h)
    c.scale(w, h)
    c.globalCompositeOperation = 'multiply'
    tile(c, 'wear', 1, 1, 0.15)
    c.globalCompositeOperation = 'source-over'
    const g = c.createLinearGradient(0, 0, 0, 1)
    g.addColorStop(0, '#00000033')
    g.addColorStop(0.27, '#00000000')
    g.addColorStop(1, '#00000025')
    rect(c, g, 0, 0, 1, 1)
    c.strokeStyle = '#ffffffab'
    c.lineWidth = 0.009
    c.strokeRect(0, 0, 1, 1)
  })
}
export function spill() {
  return paint(128, 128, c => falloff(c, 64, 64, 64, 64, '#ffffff'))
}
export function keyboard() {
  return paint(512, 280, (c, w, h) => {
    rect(c, '#292e35', 0, 0, w, h)
    for (let i = 0; i < 15; i++)
      for (let j = 0; j < 5; j++) {
        const x = 18 + i * 32,
          y = 18 + j * 32
        rect(c, '#10151b', x, y, 28, 27)
        rect(c, '#d2d6d9', x + 8, y + 7, 6, 4)
      }
    rect(c, '#10151b', 177, 151, 160, 26)
    rect(c, '#41454a', 159, 189, 180, 83)
  })
}
