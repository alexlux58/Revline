import * as T from 'three'
import { cityCurb, crossingHalfLength } from './cities.js'
import { paint, randomSequence } from './surfaces.js'

// Two static batches per route. The reflectors and board faces share an
// atlas with the faded markings. All additions are decorative; the route,
// kerb profile and signal crossing heights still come from the track.
const tile = { solid: 0, hundred: 1, fifty: 2, arrow: 3, patch: 4, seam: 5, rubber: 6, paint: 7 }

function roadAtlas() {
  const random = randomSequence(3915)
  return paint(1024, 512, ctx => {
    function cell(index, draw) {
      ctx.save()
      ctx.translate((index % 4) * 256, Math.floor(index / 4) * 256)
      ctx.beginPath()
      ctx.rect(0, 0, 256, 256)
      ctx.clip()
      draw()
      ctx.restore()
    }
    function chips(count) {
      ctx.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < count; i++) {
        ctx.globalAlpha = 0.3 + random() * 0.7
        ctx.fillRect(random() * 256, random() * 256, random() * 5, random() * 2.6)
      }
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, 256, 256)
    for (const value of [100, 50])
      cell(value === 100 ? tile.hundred : tile.fifty, () => {
        ctx.fillStyle = '#171a1e'
        ctx.fillRect(0, 0, 256, 256)
        ctx.fillStyle = '#f6f5e9'
        ctx.fillRect(12, 16, 232, 224)
        ctx.fillStyle = '#ec4b26'
        ctx.fillRect(12, 16, 232, 22)
        ctx.fillStyle = '#131316'
        ctx.textAlign = 'center'
        ctx.font = '900 172px Arial, sans-serif'
        ctx.fillText(String(value), 111, 196, 177)
        ctx.font = 'bold 60px Arial, sans-serif'
        ctx.fillText('m', 219, 196, 28)
      })
    cell(tile.arrow, () => {
      ctx.fillStyle = '#f2efe0c9'
      ctx.beginPath()
      for (const [x, y] of [
        [128, 10],
        [242, 124],
        [149, 97],
        [149, 246],
        [107, 246],
        [107, 97],
        [14, 124]
      ])
        ctx.lineTo(x, y)
      ctx.fill()
      chips(2600)
    })
    cell(tile.patch, () => {
      // Repaved section with a tar joint around a rough-cut perimeter.
      ctx.fillStyle = '#1d1d204f'
      ctx.strokeStyle = '#11121565'
      ctx.beginPath()
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 50; j++) ctx.lineTo(12 + j * 4.64, 12 + random() * 6)
        ctx.translate(256, 0)
        ctx.rotate(Math.PI / 2)
      }
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 3.6
      ctx.stroke()
      chips(3500)
    })
    cell(tile.seam, () => {
      // A narrow filled crack with branching repairs and an irregular edge.
      ctx.strokeStyle = '#15171a94'
      for (let k = 0; k < 4; k++) {
        ctx.beginPath()
        let x = 115 + random() * 26
        for (let i = 0; i < 55; i++) {
          x += (random() - 0.5) * 10 + (k === 0 ? 0 : (k % 2 ? 1 : -1) * 1.45)
          ctx.lineTo(x, k === 0 ? 8 + i * 4.43 : 64 * k + i * 0.8)
        }
        ctx.lineWidth = k === 0 ? 7 : 2.5
        ctx.stroke()
      }
    })
    cell(tile.rubber, () => {
      for (let i = 0; i < 340; i++) {
        const x = 128 + (random() + random() - 1) * 110
        ctx.fillStyle = '#0e10130b'
        ctx.fillRect(x, 12 + random() * 94, 1 + random() * 5, 48 + random() * 88)
      }
    })
    cell(tile.paint, () => {
      ctx.fillRect(0, 0, 256, 256)
      chips(1800)
    })
  })
}

// A point in a local frame aligned to the road. The front of each sign
// faces approaching traffic. Its rear is a blank metal plate.
function frame(p, angle = 0) {
  const s = Math.sin(p.yaw + angle),
    c = Math.cos(p.yaw + angle)
  return (x, y, d = 0) => [p.x + c * x + s * d, y, -p.z + s * x - c * d]
}

function batch() {
  const position = [],
    color = [],
    uv = [],
    index = []
  const rgb = new T.Color()
  function quad(a, b, c, d, tint, id = tile.solid) {
    const n = position.length / 3
    position.push(...a, ...b, ...c, ...d)
    rgb.set(tint)
    for (let i = 0; i < 4; i++) color.push(rgb.r, rgb.g, rgb.b)
    const x = id % 4,
      y = 1 - Math.floor(id / 4)
    const gap = id === tile.solid ? 0.42 : 0.022
    const l = (x + gap) / 4,
      r = (x + 1 - gap) / 4,
      t = (y + 1 - gap) / 2,
      f = (y + gap) / 2
    uv.push(l, f, r, f, r, t, l, t)
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function flush(scene, map, ground) {
    if (!index.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    if (ground) g.computeVertexNormals()
    const material = ground
      ? new T.MeshLambertMaterial({
          map,
          vertexColors: true,
          transparent: true,
          opacity: 0.74,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -0.8,
          polygonOffsetUnits: -1
        })
      : new T.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false })
    const mesh = new T.Mesh(g, material)
    mesh.name = ground ? 'Road paint and repairs' : 'Reflectors and braking boards'
    mesh.receiveShadow = ground
    if (ground) mesh.renderOrder = -1
    scene.add(mesh)
  }
  return { quad, flush }
}

export function brakingBoards(track) {
  const result = []
  if (!track.city) return result
  track.pieces.forEach((bend, i) => {
    if (!bend.r || Math.abs(bend.r) > 108 || (bend.limit - bend.start) / Math.abs(bend.r) < 0.62) return
    const approach = track.pieces[i - 1]
    for (const gap of [100, 50]) {
      const d = bend.start - gap
      if (d < approach.start + 9 || track.crossings.some(c => Math.abs(c.d - d) < 1.7)) continue
      result.push({ d, side: -Math.sign(bend.r), gap })
    }
  })
  return result
}

export function dressRoad(scene, track, map = track.city ? roadAtlas() : null) {
  const { at, length, city, pieces } = track
  const half = track.width / 2,
    wall = half + 4
  const solid = batch(),
    paintBatch = batch()
  const q = solid.quad
  const dark = ['night', 'dusk'].includes(scene.userData.sky)
  const random = randomSequence(Math.round(length * 127))
  const clear = (d, span = 0) =>
    d > 2 + span &&
    length - d > 2 + span &&
    !track.crossings?.some(c => Math.abs(c.d - d) < crossingHalfLength + span + 0.65)
  function decal(p, w, h, y, tint, index, shear = 0) {
    const a = w / 2,
      b = h / 2,
      x = shear / 2
    paintBatch.quad(p(-a, y, -b - x), p(a, y, -b + x), p(a, y, b + x), p(-a, y, b - x), tint, index)
  }
  function stud(p, warm) {
    // Sloped prismatic lens and darker rear housing. The lens remains
    // visible in shadow or under headlamps at shallow viewing angles.
    const a = p(-0.085, 0.002, -0.095),
      b = p(0.085, 0.002, -0.095),
      c = p(0.073, 0.026, 0.016),
      d = p(-0.073, 0.026, 0.016)
    q(a, b, c, d, warm ? '#ffb02f' : dark ? '#fff7d8' : '#fffdeb')
    q(d, c, p(0.086, 0.002, 0.095), p(-0.086, 0.002, 0.095), warm ? '#b5873e' : '#aaacaa')
  }
  const n = Math.round(length / 12)
  for (let i = 0; i < n; i++) {
    // Match the lane paint's repeating distance, including across the lap seam.
    const d = ((i + 0.414) * length) / n
    if (city && clear(d)) for (const x of [-half / 2, 0, half / 2]) stud(frame(at(d, x)), false)
    for (const side of [-1, 1]) {
      const edge = side * (half - (city ? 0.53 : 0.48))
      if (clear(d)) stud(frame(at(d, edge)), side < 0)
      const next = d + length / (2 * n)
      if (clear(next)) stud(frame(at(next, edge)), side < 0)
    }
  }

  function plate(p, y, w, h, tint, index = tile.solid, z = 0) {
    const a = w / 2,
      b = y + h
    q(p(-a, y, z), p(a, y, z), p(a, b, z), p(-a, b, z), tint, index)
  }
  const boards = brakingBoards(track)
  for (const { d, side, gap } of boards) {
    const p = at(d, side * (wall + 1.18))
    const point = frame(p, side * 0.28)
    plate(point, 0.08, 0.13, 2, '#60686c')
    plate(point, 1.16, 2.08, 1.12, '#ffffff', gap === 100 ? tile.hundred : tile.fifty, -0.05)
    q(point(1.04, 1.16), point(-1.04, 1.16), point(-1.04, 2.28), point(1.04, 2.28), '#818587')
  }

  if (city) {
    // Delineator tabs above the crash wall pass at regular intervals.
    // Spacing halves on outside bends, reinforcing the direction of travel.
    const count = Math.ceil(length / 5)
    const step = length / count
    const curbPaint = city.state === 'CA' ? '#d74636' : city.state === 'FL' ? '#f1c451' : '#dc9c38'
    for (let i = 0; i < count; i++) {
      const d = (i + 0.5) * step
      const bend = pieces.find(piece => d < piece.limit).r
      const crossing = track.crossings.find(c => Math.abs(c.d - d) < 12)
      for (const side of [-1, 1]) {
        const x = side * (half + cityCurb.width / 2)
        const span = step * (1 - (bend ? x / bend : 0)) - 0.046
        if (crossing || (bend && side === Math.sign(bend))) {
          const color = !crossing && i % 2 ? '#edebe0' : curbPaint
          const point = frame(at(d, x))
          const h = cityCurb.heightMM / 1000
          decal(point, cityCurb.width - 0.008, span, h + 0.001, color, tile.paint)
          const a = -side * (cityCurb.width / 2 + 0.002)
          paintBatch.quad(
            point(a, 0, (span / 2) * side),
            point(a, 0, (-span / 2) * side),
            point(a, h, (-span / 2) * side),
            point(a, h, (span / 2) * side),
            color,
            tile.paint
          )
        }
        const outside = bend && side === -Math.sign(bend)
        const where = at(d, side * wall)
        const coast = city.water && where.x < city.waterline + 12
        // Painted metal joint covers break up the long concrete retaining
        // walls. Align each with its own barrier segment, including on bends.
        if (!coast) {
          const p = frame(where)
          const end = (step * (1 - (bend ? (side * wall) / bend : 0))) / 2
          const front = -side * 0.178
          const rear = -side * 0.133
          const t = i % 4 === 1 ? 0.19 : 0.052
          paintBatch.quad(
            p(front, 0.42, side * (end - 0.04)),
            p(front, 0.42, side * (end - t - 0.04)),
            p(rear, 0.925, side * (end - t - 0.04)),
            p(rear, 0.925, side * (end - 0.04)),
            i % 4 === 1 ? (side < 0 ? '#fca534' : '#fffdf0') : '#332d2b',
            tile.paint
          )
        }
        if (
          i % (outside ? 2 : 4) !== 1 ||
          !clear(d, 2) ||
          boards.some(b => b.side === side && Math.abs(b.d - d) < 3)
        )
          continue
        const y = coast ? 1.02 : 0.92
        const p = frame(where, side * 0.4)
        plate(p, y, 0.17, 0.63, dark ? '#b5b9bd' : '#d2d4d1')
        plate(p, y + 0.19, 0.17, 0.395, '#232a32', tile.solid, -0.008)
        plate(p, y + 0.25, 0.116, 0.278, side < 0 ? '#ffb035' : '#fff3da', tile.solid, -0.016)
        q(p(0.085, y), p(-0.085, y), p(-0.085, y + 0.63), p(0.085, y + 0.63), '#787d7c')
      }
    }
    // Stop bars and hatched shoulders join the existing raised crosswalks.
    for (const [i, { d }] of track.crossings.entries()) {
      decal(frame(at(d - 4)), track.width - 0.91, 0.37, 0.004, '#e7e5cf', tile.paint)
      for (const side of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          decal(
            frame(at(d - 11 + j * 3.15, side * (half + 1.91))),
            2.97,
            0.21,
            -0.013,
            side < 0 ? '#eabc6a' : '#ddddda',
            tile.paint,
            side * 2.61
          )
        }
        // Faded straight-ahead stencils are only used on through streets.
        if (i % 2 === 0 && pieces.some(p => !p.r && p.start < d - 38 && p.limit > d + 45))
          decal(frame(at(d - 21, side * 2)), 1.48, 5.1, 0.003, '#e4e1d2', tile.arrow)
      }
    }
    // Vary repair locations by route. Keep the start grid, raised seams,
    // painted stripes and the original service covers legible.
    for (let d = 11; d < length; d += 12 + random() * 20) {
      if (!clear(d, 5)) continue
      const lane = Math.floor(random() * 4) * 4 - 6
      if (random() < 0.45) {
        decal(
          frame(at(d, lane + random() * 0.8 - 0.4), random() * 0.1 - 0.05),
          1.25 + random() * 1.3,
          2 + random() * 5,
          0.002,
          '#ffffff',
          tile.patch
        )
      } else {
        decal(
          frame(at(d, lane / 3), Math.PI / 2 + (random() - 0.5) * 0.5),
          1.75,
          6 + random() * 6,
          0.002,
          '#ffffff',
          tile.seam
        )
      }
    }
    for (const part of pieces) {
      if (!part.r || Math.abs(part.r) > 98) continue
      // Old rubber on the loaded side of the racing line.
      for (let d = part.start - 15; d < part.limit - 6; d += 10) {
        if (!clear(d, 6)) continue
        const t = Math.max(-0.08, (d - part.start) / (part.limit - part.start))
        const x = Math.sign(part.r) * (Math.sin(t * Math.PI) * 6.6 - 3.3)
        const yaw = 0.13 * Math.cos(t * Math.PI) * Math.sign(part.r)
        for (const edge of [-0.78, 0.78])
          decal(frame(at(d, x + edge), yaw), 0.82, 12, 0.002, '#ffffff', tile.rubber)
      }
    }
  }
  solid.flush(scene, map, false)
  paintBatch.flush(scene, map, true)
}
