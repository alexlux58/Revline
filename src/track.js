import { fillGrandstands } from './grandstand.js'
import { cityPath } from './cities.js'
import { decorateCity } from './cityscape.js'
import { dressRoad } from './roadDetails.js'
import { randomSequence, paint, surface, groundMap, graphics, ORANGE, BLACK, WHITE } from './surfaces.js'
import * as T from 'three'

// Physics +z is forward, world -z is forward. All path distances are in metres.
const PI = Math.PI
const TAU = 2 * PI
const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
const mod = (v, n) => ((v % n) + n) % n

function circuitPath(extended) {
  const pieces = []
  let length = 0,
    end = { x: 0, z: 0, yaw: 0 }
  function add(len, r = 0) {
    const { x, z, yaw } = end
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      start = length
    function sample(d, offset = 0) {
      const t = r ? yaw + d / r : yaw
      const u = Math.sin(t),
        v = Math.cos(t)
      return {
        x: x + (r ? r * (cos - v) : d * sin) + offset * v,
        z: z + (r ? r * (u - sin) : d * cos) - offset * u,
        yaw: t
      }
    }
    end = sample(len)
    const last = end
    function project(px, pz) {
      const along = (px - x) * sin + (pz - z) * cos
      const right = (px - x) * cos - (pz - z) * sin
      if (!r) return clamp(along, 0, len)
      const d = r * Math.atan2(along / r, 1 - right / r)
      if (d >= 0 && d <= len) return d
      return (px - x) ** 2 + (pz - z) ** 2 <= (px - last.x) ** 2 + (pz - last.z) ** 2 ? 0 : len
    }
    length += len
    pieces.push({ start, limit: length, r, sample, project })
  }
  function turn(degrees, radius) {
    add(((Math.abs(degrees) * PI) / 180) * radius, Math.sign(degrees) * radius)
  }
  add(140)
  turn(90, 90)
  add(80)
  turn(-40, 74)
  turn(130, 80)
  add(270)
  if (extended) {
    // Branch after the pit straight. A pair of opposite bends takes the
    // back straight farther out while preserving the original return heading.
    turn(-70, 80)
    add(250)
    turn(70, 91)
    add(155)
  }
  turn(90, 105)
  add(end.x - 80)
  turn(90, 80)
  add(-end.z)

  function at(d, offset = 0) {
    d = mod(d, length)
    const p = pieces.find(piece => d < piece.limit)
    return p.sample(d - p.start, offset)
  }
  function nearest(x, z) {
    let best = Infinity,
      distance = 0,
      offset = 0,
      yaw = 0
    for (const piece of pieces) {
      const d = piece.project(x, z)
      const point = piece.sample(d)
      const dx = x - point.x,
        dz = z - point.z
      const sq = dx * dx + dz * dz
      if (sq >= best) continue
      best = sq
      distance = (piece.start + d) % length
      yaw = point.yaw
      offset = dx * Math.cos(yaw) - dz * Math.sin(yaw)
    }
    return { distance, offset, yaw }
  }
  return { length, width: 15, at, nearest, pieces }
}

export function createTrack(type, extended = false) {
  if (type !== 'drag' && type !== 'circuit') {
    const track = cityPath(type, extended)
    track.decorate = scene => {
      decorateCity(scene, track, track.city)
      dressRoad(scene, track)
    }
    return track
  }
  const drag = type === 'drag'
  const track = drag
    ? {
        length: extended ? 804.672 : 402.336,
        width: 12,
        pieces: [],
        at: (distance, offset = 0) => ({ x: offset, z: distance, yaw: 0 }),
        nearest: (x, z) => ({ distance: z, offset: x, yaw: 0 })
      }
    : circuitPath(extended)
  track.decorate = scene => {
    decorate(scene, track, drag, extended)
    dressRoad(scene, track)
  }
  return track
}

function mountainSky(random) {
  const sky = paint(3072, 1536, (ctx, w, h) => {
    const horizon = h / 2
    const colors = ctx.createLinearGradient(0, 0, 0, h)
    for (const [offset, color] of [
      [0, '#16476c'],
      [0.27, '#569cd0'],
      [0.42, '#a2d0ec'],
      [0.5, '#fff3d6'],
      [0.53, '#68685b'],
      [0.8, '#343432'],
      [1, '#1c2226']
    ])
      colors.addColorStop(offset, color)
    ctx.fillStyle = colors
    ctx.fillRect(0, 0, w, h)
    const sun = ctx.createRadialGradient(515, 555, 3, 515, 555, 300)
    sun.addColorStop(0, '#fffff8')
    sun.addColorStop(0.08, '#fff8ddda')
    sun.addColorStop(0.25, '#fff6d94c')
    sun.addColorStop(1, '#fffde400')
    ctx.fillStyle = sun
    ctx.fillRect(0, 0, w, horizon)
    // Layered, wind-stretched high clouds.
    for (let i = 0; i < 54; i++) {
      const x = random() * w,
        y = 360 + random() * 345,
        size = 24 + random() * 90
      for (let j = 0; j < 36; j++) {
        const a = random() * 2 - 1,
          radius = size * (0.13 + random() * 0.38)
        ctx.fillStyle = 'rgba(255,255,251,.065)'
        for (const k of [-w, 0, w]) {
          ctx.beginPath()
          ctx.ellipse(
            x + k + a * size,
            y - (1 - a * a) * random() * 15,
            radius,
            radius * 0.21,
            -0.065,
            0,
            TAU
          )
          ctx.fill()
        }
      }
    }
    // Broad broken rock faces. Wrap each polygon at the panorama seam.
    function rock(fill, ...vertices) {
      ctx.fillStyle = fill
      for (const dx of [-w, 0, w]) {
        ctx.beginPath()
        for (const p of vertices) ctx.lineTo(p.x + dx, p.y)
        ctx.fill()
        ctx.strokeStyle = fill
        ctx.lineWidth = 0.85
        ctx.stroke()
      }
    }
    for (let i = 0; i < 4; i++) {
      const waves = [5, 12, 23, 51, 81, 115].map((n, j) => [n, random() * TAU, 0.76 ** i * 27 * 0.67 ** j])
      function ridge(x) {
        let y = horizon - 109 + i * 29
        for (const [n, phase, a] of waves) y += a * Math.sin((n * TAU * x) / w + phase)
        return y
      }
      const profile = Array.from({ length: 192 }, (_, k) => {
        const x = ((k + random() * 0.6) * w) / 192
        return { x, y: ridge(x) + (random() - 0.5) * 11 }
      })
      const foot = profile.map(({ x }) => ({ x: x - 58 + random() * 20, y: 810 }))
      profile.push({ ...profile[0], x: profile[0].x + w })
      foot.push({ ...foot[0], x: foot[0].x + w })
      function tint(value) {
        const l = 122 - 26 * i + value
        return 'rgb(' + l + ',' + (l + 31) + ',' + (l + 55 - i * 11) + ')'
      }
      for (let j = 0; j < 192; j++) {
        const a = profile[j],
          b = profile[j + 1],
          c = foot[j],
          d = foot[j + 1]
        const slope = clamp((a.y - b.y) / (b.x - a.x), -1, 1)
        const shade = slope * (22 - i * 3)
        const tip = { x: (a.x + b.x) / 2 - 15 + random() * 18, y: Math.max(a.y, b.y) + 8 + random() * 40 }
        rock(tint(shade), a, b, d, c, a)
        rock(tint(shade + 12), a, tip, c, a)
        rock(tint(shade - 11), b, tip, d, b)
        if (!i && Math.min(a.y, b.y) < 658) {
          const edge = { x: (a.x + b.x) * 0.5 - 10, y: Math.max(a.y, b.y, 650) + random() * 13 }
          rock(slope > 0.05 ? '#f2f1e8' : '#afc8d8', a, b, edge, a)
          rock(slope > 0.05 ? '#cbddea' : '#a1bbcf', b, edge, { x: b.x + 4, y: b.y + 7 }, b)
        }
      }
    }
    for (let x = 0; x < w; x += 2) {
      const y = 752 + Math.sin((x * TAU) / 192) * 5 + random() * 7
      rock('#394f48', { x, y }, { x: x + 5, y: 785 }, { x: x - 5, y: 785 }, { x, y })
    }
    const haze = ctx.createLinearGradient(0, 635, 0, 795)
    haze.addColorStop(0, '#eff5f900')
    haze.addColorStop(1, '#d1dfddaa')
    ctx.fillStyle = haze
    ctx.fillRect(0, 615, w, 188)
  })
  sky.mapping = T.EquirectangularReflectionMapping
  return sky
}

// One instanced mesh per shape/material covers all repetitions around the course.
function batches(scene) {
  const batches = new Map()
  const shaded = new T.MeshLambertMaterial({ flatShading: true })
  const unlit = new T.MeshBasicMaterial()
  const concrete = surface('concrete')
  const casting = concrete
    ? new T.MeshLambertMaterial({ map: concrete, color: new T.Color(3.35, 3.63, 4.05) })
    : shaded
  const cube = new T.BoxGeometry()
  const objects = {
    box: [cube, shaded],
    paint: [cube, unlit],
    wall: [cube, casting]
  }
  const transform = new T.Object3D(),
    color = new T.Color()
  function put(kind, p, y, w, h, d, tint, yaw = 0, roll = 0) {
    if (!batches.has(kind)) {
      if (!objects[kind]) {
        const label = kind.slice(1)
        const map = graphics(label, label === 'REVLINE' ? 1024 : 256, label === 'REVLINE' ? 128 : 144)
        objects[kind] = [new T.PlaneGeometry(), new T.MeshBasicMaterial({ map })]
      }
      batches.set(kind, [])
    }
    transform.position.set(p.x, y, -p.z)
    transform.rotation.set(0, -p.yaw + yaw, roll, 'YXZ')
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    batches.get(kind).push([transform.matrix.clone(), color.set(tint).clone()])
  }
  function flush() {
    for (const [kind, entries] of batches) {
      const mesh = new T.InstancedMesh(...objects[kind], entries.length)
      entries.forEach(([matrix, tint], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint)
      })
      scene.add(mesh)
    }
  }
  return { put, flush }
}

function decorate(scene, track, drag, extended) {
  const { at, width, length, pieces } = track
  const half = width / 2,
    wall = half + 4
  const start = drag ? -110 : 0,
    end = drag ? length + 210 : length
  const fenced = d => drag || d < 112 || d > length - 85 || (d > 615 && d < 791)
  const random = randomSequence(2237)
  const { put, flush } = batches(scene)

  const sky = mountainSky(randomSequence(23190))
  scene.background = scene.environment = sky
  scene.environmentIntensity = 0.72
  scene.fog = new T.Fog('#ccd6d0', 175, 560)
  scene.add(new T.HemisphereLight(0xe8f3ff, 0x8895a3, 1.65))
  const sun = new T.DirectionalLight(0xfff0d8, 2.12)
  sun.position.set(-65, 90, -42)
  scene.add(sun)

  const grass = surface('hills') || groundMap(true, false, random)
  // Keep run-off and sightlines on the ground plane through the fog distance.
  const size = extended ? 2400 : 1800
  grass.repeat.setScalar((size * 92) / 1800)
  const ground = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshLambertMaterial({ map: grass }))
  ground.rotation.x = -PI / 2
  if (extended) ground.position.set(drag ? 0 : 330, -0.055, drag ? -length / 2 : 165)
  else ground.position.set(130, -0.055, -135)
  scene.add(ground)
  function strip(from, to, elevation, tint, map = null) {
    const verts = [],
      uv = [],
      indices = []
    const count = Math.ceil((end - start) / 1.7)
    for (let i = 0; i <= count; i++) {
      const dist = start + ((end - start) * i) / count
      const a = at(dist, from),
        b = at(dist, to)
      verts.push(a.x, elevation, -a.z, b.x, elevation, -b.z)
      uv.push(0, dist / 11, 1, dist / 11)
      if (i < count) {
        const n = i * 2
        indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    scene.add(new T.Mesh(geometry, new T.MeshLambertMaterial({ color: tint, map })))
  }
  strip(-half, half, 0, '#ffffff', groundMap(false, drag, random))
  if (drag) strip(-0.08, 0.08, 0.009, WHITE)
  // The worn surface of the safety apron runs past the car near the
  // edge of the frame. Keep it continuous through corners and run-off.
  const apronMap = surface('wear', 1, 2.7)
  const kerbMap = drag ? null : surface('asphalt', 1, 6)
  for (const side of [-1, 1]) {
    const edge = side * (half - 0.26)
    strip(edge - 0.095, edge + 0.095, 0.01, WHITE)
    const apron = side * (half + 2.05)
    strip(
      apron - 2.25,
      apron + 2.25,
      -0.026,
      drag ? (apronMap ? '#e8e4d9' : '#77787a') : apronMap ? '#9ef5d8' : '#638977',
      apronMap
    )
    if (!drag) {
      strip(
        side * (half + 1.9) - 0.8,
        side * (half + 1.9) + 0.8,
        -0.017,
        kerbMap ? '#64e4cd' : '#348377',
        kerbMap
      )
      const count = Math.ceil(length / 2.25 / 2) * 2
      for (let i = 0; i < count; i++) {
        const ds = length / count
        put(
          'box',
          at((i + 0.5) * ds, side * (half + 0.55)),
          0.005,
          1.11,
          0.066,
          ds + 0.04,
          i % 2 ? '#d63829' : '#f6f4ed'
        )
      }
    }
    const count = Math.ceil((end - start) / 3.9)
    for (let i = 0; i < count; i++) {
      const ds = (end - start) / count,
        d = start + (i + 0.5) * ds
      const p = at(d, wall * side)
      const part = i % 16
      const tint = part < 5 ? BLACK : part === 5 || part === 15 ? ORANGE : WHITE
      const r = pieces.find(piece => d < piece.limit)?.r
      const span = ds * (1 - (r ? (side * wall) / r : 0)) + 0.09
      put('wall', p, 0.54, 0.44, 1.16, span, tint)
      put('box', p, 0.12, 0.64, 0.34, span, '#373e42')
      if (i % 2 === 0 && part !== 2) {
        const marker = at(d, side * (wall - 0.23))
        put('box', marker, 0.88, 0.048, 0.24, 0.46, '#242523')
        put('paint', at(d, side * (wall - 0.26)), 0.88, 0.022, 0.139, 0.34, side < 0 ? '#ffb748' : '#fff9dc')
      }
      if (part === 2)
        put('@REVLINE', at(d, side * (wall - 0.25)), 0.72, 5.8, 0.72, 1, WHITE, (-side * PI) / 2)
      if (fenced(d)) {
        put('box', p, 2.08, 0.072, 2.14, 0.09, '#495058')
        for (const y of [1.65, 2.43, 3.08]) put('box', p, y, 0.039, 0.028, span, '#798186')
      }
    }
    for (let d = 4; d < (drag ? length + 50 : length); d += 51) {
      const p = at(d, side * (wall + 1.2))
      put('box', p, 5.15, 0.15, 10.3, 0.15, '#565e68')
      put('box', p, 10.25, 1.9, 0.15, 0.22, '#495057')
      put('box', at(d, side * (wall + 0.47)), 10.18, 0.62, 0.26, 0.58, BLACK)
      put('paint', at(d, side * (wall + 0.47)), 10.028, 0.58, 0.05, 0.48, '#fcf7ec')
    }
  }

  function sign(d, side, label, offset = wall + 1) {
    const p = at(d, side * offset)
    // Keep the distance and turn boards legible above the safety wires.
    const h = fenced(d) ? 4.26 : 2.62
    put('box', p, h / 2, 0.095, h, 0.095, '#68717b')
    put('box', p, h, 2.9, 1.73, 0.14, BLACK)
    put('@' + label, at(d - 0.09, side * offset), h, 2.85, 1.65, 1, WHITE)
  }
  if (!drag) {
    for (const [i, piece] of pieces.entries()) {
      if (!piece.r) continue
      const outside = -Math.sign(piece.r)
      for (let d = piece.start + 16; d < piece.limit; d += 20) sign(d, outside, piece.r > 0 ? '›' : '‹')
      const approach = pieces[i - 1]
      if (!approach.r && approach.limit - approach.start > 100) {
        for (const gap of [50, 100]) sign(piece.start - gap, outside, String(gap))
      }
    }
  } else {
    for (let d = 100; d < length - 20; d += 100) {
      // Show the original finish precisely at halfway on the longer strip.
      for (const side of [-1, 1]) {
        if (d === 400) sign(length / 2, side, '¼ MI')
        else sign(d, side, d + ' m')
      }
    }
    // Split timing emitters recessed into each wall of the drag strip.
    for (const d of [18.288, length / 4, length / 2, length * 0.75, length]) {
      for (const side of [-1, 1]) {
        const p = at(d, side * (wall - 0.23))
        put('wall', p, 0.478, 0.056, 0.36, 0.81, '#191e21')
        put('paint', at(d, side * (wall - 0.268)), 0.415, 0.022, 0.116, 0.53, '#ff733d')
        put('paint', at(d, side * (wall - 0.268)), 0.582, 0.022, 0.063, 0.62, '#e9e6de')
        put('paint', at(d, side * (half + 1.74)), -0.016, 3.46, 0.008, 0.112, '#dddcd5')
      }
    }
  }

  function checker(d) {
    const cols = Math.round(width / 0.51),
      size = width / cols
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < cols; i++)
        put(
          'paint',
          at(d + (j - 1) * size, -half + (i + 0.5) * size),
          0.012,
          size,
          0.008,
          size,
          (j + i) % 2 ? '#ebebe6' : '#1e2125'
        )
  }
  checker(0)
  if (drag) checker(length)
  for (let i = 0; i < (drag ? 2 : 16); i++) {
    const d = -2.6 - (drag ? 0 : i * 5.7),
      x = (i % 2 ? 1 : -1) * 3
    put('paint', at(d, x), 0.009, 3, 0.01, 0.13, WHITE)
    for (const side of [-1, 1]) put('paint', at(d - 0.52, x + side * 1.45), 0.009, 0.1, 0.01, 1.1, WHITE)
  }

  function bridge(d) {
    const span = 2 * wall + 2.8
    put('box', at(d), 6.75, span, 2.9, 1.15, BLACK)
    put('@REVLINE', at(d - 0.6), 6.75, span, 2.9, 1, WHITE)
    put('paint', at(d - 0.62), 8.13, span, 0.2, 0.14, ORANGE)
    for (const side of [-1, 1]) {
      for (const k of [-0.84, 0.84]) put('box', at(d + k, side * (wall + 0.75)), 3, 0.42, 6, 0.48, BLACK)
      put('box', at(d, side * (wall + 0.75)), 2.76, 0.74, 5.52, 2.24, ORANGE)
      for (let i = 0; i < 4; i++)
        put(
          'box',
          at(d - 1.14, side * (wall + 0.75)),
          1.8 + i * 0.52,
          0.94,
          0.25,
          0.06,
          BLACK,
          0,
          -0.32 * side
        )
    }
  }
  bridge(19)
  if (drag) bridge(length)
  else bridge(698)

  function flags(d, side, count) {
    for (let i = 0; i < count; i++) {
      const distance = d + i * 5.8
      const x = side * (wall + 2.3)
      put('box', at(distance, x), 3.42, 0.07, 6.84, 0.07, BLACK)
      const tint = i % 2 ? ORANGE : BLACK
      const p = at(distance, x + side * 0.55)
      put('box', p, 4.88, 1.07, 3.76, 0.05, tint, 0.54 * side)
      for (let k = 0; k < 3; k++)
        put(
          'paint',
          at(distance - 0.075, x + side * 0.55),
          5.66 + k * 0.22,
          0.88,
          0.105,
          0.045,
          WHITE,
          0.54 * side,
          0.2
        )
    }
  }
  flags(24, 1, 10)
  flags(drag ? length - 87 : 588, -1, 7)

  const spectators = []
  function grandstand(d, side, rows) {
    for (let i = 0; i < rows; i++) {
      const center = d + i * 8
      const outer = side * (wall + 14.6)
      put('box', at(center, outer), 4.65, 0.2, 9.3, 0.3, '#46515a')
      put('box', at(center, side * (wall + 8.45)), 9.48, 14.45, 0.34, 8.03, '#e7e7df', 0, -0.065 * side)
      put('box', at(center, side * (wall + 1.23)), 9.93, 0.19, 0.5, 7.99, i % 4 === 0 ? ORANGE : BLACK)
      put('box', at(center, side * (wall + 8.75)), 8.95, 13.0, 0.2, 0.17, '#41474a')
      for (let row = 0; row < 8; row++) {
        const y = 1.1 + row * 0.63,
          x = side * (wall + 3.15 + row * 1.48)
        put('box', at(center, x), y / 2, 1.5, y, 8.04, '#39454d')
        put('box', at(center, x), y + 0.1, 1.28, 0.16, 8, '#838a90')
        // Leave aisles between bays and stagger each tier for a clear sightline.
        for (let j = 0; j < 8; j++) {
          if (random() < 0.27) continue
          const p = at(center - 3.17 + j * 0.86 + 0.13 * (row % 2) + random() * 0.08, x)
          spectators.push({ p, side, y: y + 0.18 })
        }
      }
    }
  }
  grandstand(-32, -1, 15)
  grandstand(drag ? length - 61 : 681, 1, 10)
  function pits(d, side, rows) {
    for (let i = 0; i < rows; i++) {
      const center = d + i * 8
      const front = side * (wall + 6)
      put('wall', at(center, front + side * 5), 4.55, 10, 9.15, 8, '#d6d6cb')
      put('box', at(center, front), 2.03, 0.2, 4.1, 6.64, '#2a333b')
      for (const y of [4.7, 8.7]) put('box', at(center, front), y, 2.5, 0.35, 8, BLACK)
      put('box', at(center, front), 4.38, 1.7, 0.34, 8, ORANGE)
      put('box', at(center, front), 6.8, 0.16, 2.65, 7.93, '#3b596a')
      for (let k = 0; k < 5; k++) put('box', at(center - 3.94 + k * 1.6, front), 6.78, 0.31, 2.8, 0.11, BLACK)
      if (i % 3 === 0)
        put('@REVLINE', at(center, front - side * 1.32), 4.69, 6.7, 0.81, 1, WHITE, (-side * PI) / 2)
    }
  }
  pits(-39, 1, 13)
  if (!drag) pits(620, -1, 9)

  fillGrandstands(scene, spectators)
  const plants = (scene.userData.plants ??= [])
  // Keep trees out of the pit buildings and the full grandstand footprint.
  const trees = (drag ? 470 : 690) * (extended ? 1.65 : 1)
  for (let i = 0; i < trees; i++) {
    const along = drag ? -60 + random() * (extended ? length + 268 : 670) : random() * length
    const side = random() < 0.5 ? 1 : -1
    const gap = 7 + random() ** 1.5 * 86
    if (gap < 24 && (along < 100 || along > length - 100 || (!drag && along > 570 && along < 775))) continue
    const p = at(along, side * (wall + gap))
    if (!drag && Math.abs(track.nearest(p.x, p.z).offset) < wall + 6) continue
    plants.push({ x: p.x, z: p.z, h: 6 + random() * 10, type: random() < 0.65 ? 'oak' : 'street' })
  }
  flush()
}
