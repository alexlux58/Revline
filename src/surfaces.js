import * as T from 'three'
import { photoTexture } from './media.js'

const TAU = Math.PI * 2
export { randomSequence, paint, groundMap, graphics, ORANGE, BLACK, WHITE }

// Each call receives a disposable texture backed by the shared decoded image.
export function surface(id, across = 1, along = 1, data = false) {
  const map = photoTexture('street-' + id + '.webp')
  if (!map) return null
  if (data) map.colorSpace = T.NoColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(across, along)
  map.anisotropy = 8
  return map
}

function randomSequence(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function paint(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function groundMap(grass, drag, random) {
  const asphalt = !grass && surface('asphalt')
  const wear = asphalt && surface('wear')
  const resolution = asphalt ? 2048 : 768
  const map = paint(resolution, resolution, (ctx, w, h) => {
    if (asphalt) {
      // Combine 3 m scans with a larger sheet of surface wear. Mirrored strips
      // keep cracks continuous across the edges without a visible regular grid.
      ctx.fillStyle = '#343537'
      ctx.fillRect(0, 0, w, h)
      ctx.globalAlpha = 0.65
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++) {
          ctx.save()
          ctx.translate(((i + (i % 2)) * w) / 5, ((j + (j % 2)) * h) / 4)
          ctx.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1)
          ctx.drawImage(asphalt.image, 0, 0, w / 5 + 0.5, h / 4 + 0.5)
          ctx.restore()
        }
      if (wear) {
        ctx.globalCompositeOperation = 'overlay'
        ctx.globalAlpha = 0.75
        ctx.drawImage(wear.image, 0, 0, w, h)
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.globalAlpha = 1
    } else {
      const img = ctx.createImageData(w, h)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = 4 * (x + y * w)
          const grain = (random() - 0.5) * (grass ? 38 : 23) + (random() - 0.5) * 17
          const light = grass
            ? 6 * Math.sin((x * TAU) / 384) + 3 * Math.cos((y * TAU) / 128)
            : 2 * Math.cos((x * TAU) / 48)
          const b = grain + light
          img.data[i] = (grass ? 123 : 66) + b
          img.data[i + 1] = (grass ? 142 : 69) + b
          img.data[i + 2] = (grass ? 78 : 73) + b
          img.data[i + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    }
    if (grass) return
    for (let j = 0; j < 220; j++) {
      const x = random() * w
      ctx.fillStyle = 'rgba(215,219,216,.085)'
      ctx.fillRect(x, random() * h, 1 + random() * 3, 2 + random() * 4)
    }
    // Streaks follow the direction of travel rather than world coordinates.
    for (const position of drag ? [0.18, 0.32, 0.68, 0.82] : [0.425, 0.575]) {
      for (let j = 0; j < 220; j++) {
        ctx.fillStyle = drag ? 'rgba(15,15,17,.068)' : 'rgba(15,15,17,.027)'
        const sx = w * position + (random() + random() - 1) * 29
        const sy = random() * h,
          len = 70 + random() * 400
        ctx.fillRect(sx, sy, 1 + random() * 2, len)
        if (sy + len > h) ctx.fillRect(sx, 0, 2, sy + len - h)
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 8
  asphalt?.dispose?.()
  wear?.dispose?.()
  return map
}

const ORANGE = '#ff592c',
  BLACK = '#171c22',
  WHITE = '#f2f1eb'
function graphics(text, width, height) {
  return paint(width, height, (ctx, w, h) => {
    const logo = text === 'REVLINE'
    ctx.fillStyle = BLACK
    ctx.fillRect(0, 0, w, h)
    if (text === '‹' || text === '›') {
      if (text === '‹') {
        ctx.translate(w, 0)
        ctx.scale(-1, 1)
      }
      ctx.fillStyle = '#ffc33e'
      for (const q of [0, 0.45]) {
        ctx.beginPath()
        for (const [x, y] of [
          [0.05, 0.06],
          [0.26, 0.06],
          [0.5, 0.5],
          [0.26, 0.94],
          [0.05, 0.94],
          [0.29, 0.5]
        ])
          ctx.lineTo((x + q) * w, y * h)
        ctx.fill()
      }
      return
    }
    if (logo) {
      ctx.fillStyle = ORANGE
      ctx.fillRect(0, h * 0.94, w, h * 0.06)
      for (const x of [0.16, 0.19, 0.22, 0.76, 0.79, 0.82]) {
        ctx.beginPath()
        ctx.moveTo(w * x, h)
        ctx.lineTo(w * (x + 0.035), 0)
        ctx.lineTo(w * (x + 0.055), 0)
        ctx.lineTo(w * (x + 0.02), h)
        ctx.fill()
      }
    } else {
      ctx.fillStyle = ORANGE
      ctx.fillRect(0, h * 0.87, w, h * 0.13)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 italic ' + Math.round(h * 0.84) + 'px Arial, sans-serif'
    ctx.fillStyle = WHITE
    ctx.fillText(text, w * 0.5, h * 0.525, w * (logo ? 0.46 : 0.86))
  })
}
