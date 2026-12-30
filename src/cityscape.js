import * as T from 'three'
import { paint, groundMap, surface, randomSequence, WHITE, BLACK } from './surfaces.js'
import { streetscape, lightCity, move } from './cityArt.js'
import { brakingBoards } from './roadDetails.js'
import { streetFronts } from './frontages.js'
import { landmarks } from './cityLandmarks.js'
import { cityCurb, crossingHeight, crossingHalfLength } from './cities.js'

// Local streetscape palettes and building heights. Stylized districts use the
// same road as physics for all placements.
const themes = {
  la: ['noon', 'glass', '#f56a2b', 32, 121, 'palm', 'low', ['GRAND', 'ARTS', 'MUSEUM']],
  santamonica: ['coast', 'deco', '#009fc5', 9, 23, 'palm', null, ['PIER', 'SURF', 'BEACH CLUB']],
  santabarbara: ['coast', 'villa', '#b34225', 5, 10, 'palm', 'high', ['WHARF', 'HARBOR', 'MERCADO']],
  sf: ['mist', 'stone', '#c54424', 13, 42, 'street', 'low', ['FERRY', 'PORT', 'MARKET']],
  sandiego: ['noon', 'glass', '#216685', 15, 57, 'palm', 'low', ['HARBOR', 'MARINA', 'BAYSIDE']],
  calabasas: ['coast', 'villa', '#98552b', 6, 12, 'oak', 'high', ['OLD TOWN', 'RANCH', 'TRADING CO.']],
  malibu: ['sunset', 'villa', '#e06a39', 5, 10, 'palm', 'high', ['SURF', 'DUME', 'COAST']],
  orlando: ['noon', 'stone', '#00796f', 12, 54, 'palm', null, ['LAKE EOLA', 'PARK', 'GARDEN']],
  miami: ['dusk', 'deco', '#f74a91', 10, 22, 'palm', null, ['OCEAN', 'SOUTH BEACH', 'PARADISE']],
  houston: ['noon', 'glass', '#017b74', 28, 110, 'oak', null, ['DISCOVERY', 'GREEN', 'PLAZA']],
  austin: ['sunset', 'glass', '#ec7937', 20, 69, 'oak', 'low', ['LIVE MUSIC', 'RECORDS', 'ATX']],
  nyc: ['night', 'stone', '#f86b26', 33, 112, 'street', null, ['BROADWAY', 'MIDTOWN', 'THEATRE']],
  boston: ['coast', 'brick', '#9a493c', 11, 24, 'autumn', null, ['BACK BAY', 'BOOKS', 'CAFE']]
}
const pi = Math.PI
const pale = ['#eef0e6', '#e4d7cf', '#c5cbcf', '#b8b7af', '#efdbbe']
const pastels = ['#99f3ed', '#f2ced8', '#efe6b6', '#f8d7b4', '#c3e6fc', '#fccdc1', '#f0e8da']
const panes = ['#d9f0ff', '#b3d7f0', '#add6d5', '#ffefd9', '#9aaeba', '#f9f6fc']

export function decorateCity(scene, track, city = track.city) {
  const { id, water, waterline } = city
  const plants = (scene.userData.plants = [])
  const [sky, style, accent, min, max, tree, hills, stores] = themes[id]
  const theme = { sky, hills, water, arcade: style === 'villa' }
  const rand = randomSequence(3789 + Object.keys(themes).indexOf(id) * 157)
  const pick = arr => arr[Math.floor(rand() * arr.length)]
  const { at, length, pieces } = track
  const half = track.width / 2,
    wall = half + 4
  const street = streetscape(scene, theme, rand)
  const { add, box, board, facadeBox } = street
  // Preserve a view of the opening landmark from the timing gate.
  const sightline = (d, side) =>
    d > 20 && d < (id === 'austin' ? 112 : 78) && (side < 0 || id === 'nyc' || id === 'miami')
  const dark = sky === 'night' || sky === 'dusk'
  lightCity(scene, theme, rand)
  // Avoid intrusions by validating each lot's bounding circle against the entire
  // centreline, including parallel streets and the insides of hairpins.
  function clear(p, r = 0) {
    if (water && p.x < waterline + r) return false
    return Math.abs(track.nearest(p.x, p.z).offset) > wall + r
  }
  function flat(p, w, d, y, color, map, waterSurface = false) {
    const material = waterSurface
      ? new T.MeshStandardMaterial({
          color,
          map,
          roughness: 0.36,
          metalness: 0.26,
          envMapIntensity: 0.42,
          bumpMap: map,
          bumpScale: 0.48
        })
      : new T.MeshLambertMaterial({ color, map: map || null })
    const mesh = new T.Mesh(new T.PlaneGeometry(w, d), material)
    mesh.rotation.x = -pi / 2
    mesh.position.set(p.x, y, -p.z)
    scene.add(mesh)
  }
  const rural = id === 'calabasas' || id === 'malibu',
    park = id === 'houston' || id === 'orlando' || rural
  const beach = ['santamonica', 'miami', 'malibu', 'santabarbara'].includes(id)
  const land = park ? '#829252' : beach ? '#bbab8f' : '#85817c'
  const ground = park ? surface('hills', 71, 71) : surface('paving', 265, 350)
  // Keep the inland extensions inside the fog horizon, without stretching
  // the paving texture or moving the shoreline relative to the road.
  const west = water ? waterline : -1100
  const east = Math.max(...city.corners.map(([x]) => x)) + scene.fog.far + 50
  const groundWidth = Math.max(2500, east - west)
  if (ground) ground.repeat.x *= groundWidth / 2500
  flat({ x: west + groundWidth / 2, z: 100 }, groundWidth, 2900, -0.14, ground ? '#edeae4' : land, ground)
  if (water) {
    const coast = 2 * Math.max(1350, ...city.corners.map(([, z]) => Math.abs(z) + scene.fog.far + 50))
    const waves = paint(512, 512, (ctx, w, h) => {
      ctx.fillStyle = dark ? '#44517f' : sky === 'sunset' ? '#697fa3' : sky === 'mist' ? '#487789' : '#237d99'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = rand() < 0.8 ? '#a3e1ed46' : '#effefc9e'
        ctx.fillRect(rand() * w, rand() * h, rand() * 24 + 2, rand() * 1.3 + 0.4)
      }
    })
    waves.wrapS = waves.wrapT = T.RepeatWrapping
    waves.repeat.set(39, (61 * coast) / 2700)
    flat({ x: waterline - 730, z: 0 }, 1460, coast, -0.27, '#ffffff', waves, true)
    if (beach) {
      const sand = surface('sand', 1.5, (208 * coast) / 2700)
      flat(
        { x: waterline - 9, z: 0 },
        18.1,
        coast,
        -0.16,
        sand ? new T.Color(1.62, 1.41, 1.26) : '#e1cfad',
        sand
      )
      flat({ x: waterline - 19, z: 0 }, 3, coast, -0.2, '#9bcdd1', waves)
    }
  }
  // Four lanes. Markings are painted into the asphalt at fixed intervals, with
  // world-space UV lengths to prevent texture stretching on dissimilar circuits.
  const asphalt = groundMap(false, false, rand)
  const ctx = asphalt.image.getContext('2d'),
    size = asphalt.image.width
  const count = Math.round(length / 12)
  const px = size / 16
  for (const lane of [0.125, 0.375, 0.625, 0.875])
    for (const k of [-0.043, 0.043]) {
      const u = size * (lane + k)
      const line = ctx.createLinearGradient(u - px * 0.43, 0, u + px * 0.43, 0)
      line.addColorStop(0, '#13161900')
      line.addColorStop(0.5, '#14182024')
      line.addColorStop(1, '#13161900')
      ctx.fillStyle = line
      ctx.fillRect(u - px * 0.43, 0, px * 0.86, size)
    }
  for (const x of [0.25, 0.5, 0.75]) {
    ctx.fillStyle = '#f8f6dfdf'
    ctx.fillRect(x * size - px * 0.062, 0, px * 0.124, size * 0.256)
    ctx.fillStyle = '#fef2c7'
    ctx.fillRect(x * size - px * 0.052, size * 0.58, px * 0.104, px * 0.09)
  }
  for (const x of [0.021, 0.979]) {
    ctx.fillStyle = x < 0.5 ? '#deb154' : '#edead9'
    ctx.fillRect(x * size - px * 0.062, 0, px * 0.124, size)
  }
  // Break up paint edges and leave thin spots in each line.
  const chips = randomSequence(4084)
  for (const x of [0.021, 0.25, 0.5, 0.75, 0.979]) {
    for (let i = 0; i < 1250; i++) {
      ctx.fillStyle = chips() > 0.5 ? '#2222257d' : '#46494950'
      ctx.fillRect(
        x * size + (chips() - 0.5) * px * 0.138,
        chips() * size,
        chips() * px * 0.028,
        1 + chips() * px * 0.052
      )
    }
  }
  for (const x of [0, 1]) {
    const grad = ctx.createLinearGradient(size * x, 0, size * (x ? 0.917 : 0.083), 0)
    grad.addColorStop(0, '#111519a6')
    grad.addColorStop(1, '#21222300')
    ctx.fillStyle = grad
    ctx.fillRect((x ? 0.917 : 0) * size, 0, size * 0.083, size)
  }
  function ribbon(start, end, color, tex = null, y = 0, road = false) {
    const v = [],
      uv = [],
      idx = [],
      n = Math.ceil(length / 2.1)
    let stations = Array.from({ length: n + 1 }, (_, i) => ({ d: (length * i) / n, height: y }))
    if (road) {
      // Resolve the narrow raised seams while keeping the regular spacing
      // on the long straights. Anchor the road texture by distance.
      stations = stations.filter(s => !track.crossings.some(p => Math.abs(s.d - p.d) <= crossingHalfLength))
      for (const { d } of track.crossings)
        for (let j = -4; j <= 4; j++) {
          const delta = (crossingHalfLength * j) / 4
          stations.push({ d: d + delta, height: y + crossingHeight(delta) / 1000 })
        }
      stations.sort((a, b) => a.d - b.d)
    }
    for (const [i, { d, height }] of stations.entries()) {
      const a = at(d, start),
        b = at(d, end)
      v.push(a.x, height, -a.z, b.x, height, -b.z)
      uv.push(0, (d * count) / length, 1, (d * count) / length)
      const k = i * 2
      if (i + 1 < stations.length) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mat = road
      ? new T.MeshStandardMaterial({
          color,
          map: tex,
          normalMap: surface('normal', 5, 4, true),
          normalScale: new T.Vector2(0.27, 0.27),
          roughness: dark ? 0.57 : 0.86,
          metalness: 0.02
        })
      : new T.MeshLambertMaterial({ color, map: tex })
    const groundMesh = new T.Mesh(g, mat)
    if (road) scene.userData.asphalt = groundMesh
    scene.add(groundMesh)
  }
  ribbon(-half, half, '#ffffff', asphalt, 0, true)
  for (let d = 42; d < length; d += 59 + chips() * 67) {
    add('service', at(d, (chips() < 0.5 ? -1 : 1) * (1.7 + chips() * 4.75)), 0.009, 1, 1, 1)
  }
  const markers = brakingBoards(track)
  const sides = [-1, 1],
    ivory = '#d5d6d1',
    iron = '#343f4a',
    chalk = '#f2f0e1'
  const paving = surface('paving', 2, 4)
  const apron = surface('asphalt', 1, 3)
  for (const side of sides) {
    const shoulder = (half + 2) * side,
      walk = (wall + 3) * side
    ribbon(shoulder - 2.09, shoulder + 2.09, apron ? '#ecebe6' : '#777773', apron, -0.018)
    ribbon(walk - 3.2, walk + 3.2, paving ? '#fffdfa' : '#b5afa8', paving, 0.075)
    const n = Math.ceil(length / 5)
    for (let i = 0; i < n; i++) {
      const ds = length / n,
        d = (i + 0.5) * ds
      const r = pieces.find(q => q.limit > d).r
      const span = x => ds * (1 - (r ? x / r : 0)) + 0.066
      const p = at(d, wall * side)
      const coast = water && p.x < waterline + 12
      const tint = ['#f3f1ed', '#e9e7e3', '#efefed', '#ebedea', '#dadbd9'][i % 5]
      const edge = side * (half + cityCurb.width / 2)
      const curbTop = cityCurb.heightMM / 1000
      add(
        'block',
        at(d, edge),
        (curbTop - 0.018) / 2,
        cityCurb.width,
        curbTop + 0.018,
        span(edge) - 0.074,
        ivory
      )
      if (i % 9 === 6) {
        const drain = at(d, edge + side * 0.4)
        add('metal', drain, 0.006, 0.45, 0.036, 0.76, '#313333')
        for (let j = -3; j <= 3; j++) box(move(drain, 0, j * 0.094), 0.029, 0.415, 0.014, 0.023, '#85817c')
      }
      // Low sea wall provides a clear view of the water. Street walls keep a
      // continuous silhouette for players approaching corners at speed.
      if (coast) {
        add('block', p, 0.2, 0.53, 0.48, span(side * wall), tint)
        add('pipe', p, 0.75, 0.046, 0.95, 0.046, iron)
        for (const y of [0.75, 1.06]) add('metal', p, y, 0.074, 0.067, span(side * wall), iron)
      } else {
        add('barrier', p, 0, 1, 1, span(side * wall) - 0.074, tint)
        if (i % 3 === 0) {
          add('metal', move(p, -side * 0.16), 0.78, 0.034, 0.162, 0.35, '#343436')
          add('paint', move(p, -side * 0.18), 0.78, 0.02, 0.094, 0.29, side < 0 ? '#d79230' : '#d5d3c8')
        }
      }
    }
    // Aluminum lamp standards and warm light on the asphalt at night.
    for (let d = 10; d < length; d += 41) {
      const p = at(d, side * (wall + 1.22))
      if (
        !clear(p, 0.21) ||
        sightline(d, side) ||
        markers.some(m => m.side === side && Math.abs(m.d - d) < 2.5)
      )
        continue
      add('pipe', p, 4.28, 0.093, 8.6, 0.093, '#8e9292')
      add('pipe', p, 0.48, 0.18, 0.98, 0.18, '#545758')
      add('block', p, 0.18, 0.44, 0.36, 0.44, ivory)
      add('metal', move(p, -side * 1.28), 8.6, 2.75, 0.104, 0.16, '#959da4')
      add('metal', move(p, -side * 0.72), 8.28, 1.55, 0.078, 0.075, '#94989f', 0, -side * 0.39)
      box(move(p, -side * 2.65), 8.51, 0.98, 0.18, 0.4, iron)
      add('paint', move(p, -side * 2.65), 8.39, 0.91, 0.1, 0.37, '#fff6cd')
      if (dark) add('pool', move(p, -side * 5.8), 0.033, 7.2, 1, 11, '#f6ddaf')
    }
  }

  function signal(d, streetName) {
    const p = at(d)
    for (const side of sides) {
      const x = side * (wall + 0.55)
      add('pipe', at(d, x), 3.58, 0.132, 7.24, 0.132, '#6d7479')
      add('pipe', at(d, x), 0.6, 0.214, 1.22, 0.214, '#545c60')
      box(at(d, x * 0.61), 7.04, Math.abs(x) * 0.78, 0.18, 0.17, iron)
      for (const lane of [3.95, 7.4]) {
        const q = move(p, side * lane)
        box(q, 6.38, 0.51, 1.34, 0.39, '#b28d48')
        box(move(q, 0, -0.225), 6.38, 0.465, 1.29, 0.075, '#161a19')
        for (let i = 0; i < 3; i++) {
          const y = 6.77 - 0.39 * i
          add('round', move(q, 0, -0.297), y, 0.173, 0.13, 0.173, '#161a19', 0, 0, pi / 2)
          add(
            'lens',
            move(q, 0, -0.368),
            y,
            0.129,
            0.018,
            0.129,
            i === 2 ? '#4bffbb' : '#262827',
            0,
            0,
            pi / 2
          )
        }
      }
      const q = move(p, side * 9.94)
      box(q, 6.35, 4.25, 1.19, 0.13, '#3e4751')
      board(streetName, move(q, 0, -0.08), 6.35, 4.2, 1.14)
    }
    const rise = crossingHeight(0) / 1000
    for (const sign of sides) {
      const seam = move(p, 0, sign * (crossingHalfLength + 0.06))
      add('paint', seam, 0.004, track.width, 0.008, 0.11, '#242526')
      const pitch = -sign * Math.atan(rise / crossingHalfLength)
      for (let i = 0; i < 17; i++)
        add(
          'paint',
          move(p, i * 0.91 - 7.28, sign * 0.72),
          0.009 + rise / 2,
          0.45,
          0.012,
          1.44,
          '#a8a9a5',
          0,
          0,
          pitch
        )
    }
  }
  for (const { d, road } of track.crossings) signal(d, road)
  for (const part of pieces) {
    if (part.r) {
      const outer = -Math.sign(part.r)
      for (let d = part.start + 5; d < part.limit; d += 14) {
        const p = at(d, outer * (wall + 1.68))
        box(p, 1.1, 0.12, 2.15, 0.12, iron)
        const angle = -outer * 0.47
        box(p, 2.21, 3.16, 1.61, 0.12, BLACK, angle)
        board(part.r > 0 ? '›' : '‹', move(p, 0, -0.09), 2.21, 3.12, 1.54, angle)
      }
    }
  }
  // Checkered grid and a bespoke city timing gate.
  const cols = 32
  for (let i = 0; i < cols; i++)
    for (let j = -1; j < 2; j++)
      add(
        'paint',
        at(j * 0.5, (i + 0.5) * 0.5 - half),
        0.015,
        0.501,
        0.013,
        0.505,
        (i + j) % 2 ? chalk : BLACK
      )
  // Box truss spanning the checker line. The two faces are cross-braced
  // every 1.6 m and bolted through weighted feet outside the driving area.
  const steel = '#a6acb0'
  const leg = wall + 0.91
  const span = leg * 2
  for (const z of [-0.46, 0.46]) {
    for (const y of [5.95, 7.5]) add('metal', at(z), y, span + 0.94, 0.138, 0.138, steel)
    for (let i = 0; i <= 16; i++) {
      const x = -leg + (span * i) / 16
      add('metal', at(z, x), 6.725, 0.095, 1.55, 0.095, steel)
      if (i < 16)
        add(
          'metal',
          at(z, x + span / 32),
          6.725,
          Math.hypot(1.55, span / 16),
          0.084,
          0.084,
          steel,
          0,
          (i % 2 ? 1 : -1) * Math.atan2(1.55, span / 16)
        )
      for (const y of [5.95, 7.5]) if (z < 0) add('metal', at(0, x), y, 0.094, 0.094, 0.98, steel)
    }
  }
  for (const side of sides) {
    const x = side * leg
    add('block', at(0, x), 0.46, 1.33, 0.94, 1.56, ivory)
    for (const z of [-0.46, 0.46]) {
      for (const edge of [-0.43, 0.43]) add('metal', at(z, x + edge), 3.72, 0.118, 7.54, 0.118, steel)
      for (let i = 0; i < 7; i++) {
        const y = 1.36 + i * 0.94
        add('metal', at(z, x), y, 1.27, 0.073, 0.073, steel, 0, i % 2 ? 0.83 : -0.83)
        add('metal', at(0, x + z), y + 0.4, 0.091, 0.078, 0.98, steel)
      }
    }
    for (let i = 0; i < 3; i++) add('paint', at(-0.806, x), 0.28 + i * 0.17, 0.92, 0.086, 0.045, accent)
  }
  box(at(-0.555), 6.73, 15.55, 1.48, 0.16, BLACK)
  board('REVLINE', at(-0.65, -4.46), 6.73, 6.48, 1.21)
  board(city.name.toUpperCase(), at(-0.65, 3.26), 6.73, 8.79, 1.25, 0, '#1e252b')
  for (const x of [-10.6, 10.6]) {
    box(at(-0.57, x), 6.68, 2.83, 0.85, 0.19, BLACK)
    for (let k = -2; k <= 2; k++)
      add('lens', at(-0.72, x + k * 0.51), 6.68, 0.176, 0.107, 0.176, '#53efac', 0, 0, pi / 2)
  }

  const detail = randomSequence((8713 + length) | 0)
  const { storefront, finish } = streetFronts(scene, street, style, stores, accent, dark, 8747 + length)
  const district = { scene, city, rand, at, plants, first: pieces[0].limit, clear, ...street, storefront }
  const reserved = landmarks(district)
  const occupied = (p, r) => reserved.some(([q, s]) => Math.hypot(p.x - q.x, p.z - q.z) < s + r)
  const lots = []
  function tower(p, w, d, h, kind, side = 0) {
    const roadside = side !== 0
    const business = kind === 'glass' || kind === 'stone'
    const variant = business && rand() < 0.38 ? pick(['modern', 'window']) : kind
    const palette = kind === 'glass' ? panes : kind === 'deco' ? pastels : pale
    const tint = pick(palette)
    const base = roadside ? 4.1 : -0.16
    const stepped = business && h > 36 && rand() < 0.53
    const ledge = stepped ? h * 0.68 : h
    facadeBox(p, base, w, ledge - base, d, variant, tint)
    if (stepped) {
      box(p, ledge, w + 0.34, 0.36, d + 0.32, iron)
      facadeBox(p, ledge, w * 0.79, h - ledge, d * 0.84, variant, tint)
    }
    const roofW = stepped ? w * 0.79 : w,
      roofD = stepped ? d * 0.84 : d
    box(p, h, roofW + 0.23, 0.3, roofD + 0.23, kind === 'brick' ? '#886c5b' : '#939794')
    if (business) {
      add('metal', p, h + 1.55, roofW * 0.57, 3.1, roofD * 0.46, '#787e84')
      for (const i of [-1, 1]) {
        const fan = move(p, i * roofW * 0.16)
        add('pipe', fan, h + 3.46, 1.02, 0.87, 1.02, '#b9bcb7')
        add('pipe', fan, h + 3.96, 0.85, 0.14, 0.85, '#3d4449')
      }
      if (rand() < 0.2) add('pipe', p, h + 6, 0.077, 10, 0.077, '#787c79')
    }
    if (!roadside) return
    const face = (-side * w) / 2
    box(p, 1.97, w - 1.88, 4.25, d - 1.86, '#332f2c')
    add('block', p, 4.08, w + 0.13, 0.31, d + 0.14, '#b9b7b1')
    const frontage = move(p, face)
    frontage.yaw += (side * pi) / 2
    const shop = storefront(frontage, d - 0.27, true, h)
    storefront(move(p, 0, -d / 2), w - 0.42, false, h, shop)
    add('block', move(p, 0, d / 2 - 0.48), 1.97, w - 0.23, 4.22, 1, '#918d87')
    if (business) {
      for (const i of [-1, 1])
        add('metal', move(p, face, i * (d / 2 - 0.17)), ledge * 0.5, 0.25, ledge, 0.26, '#92999e')
      if (h > 28 && rand() < 0.5) {
        const lip = Math.min(ledge - 1, 14.9)
        add('block', p, lip, w + 0.38, 0.47, d + 0.42, '#a8a69c')
        add('metal', p, lip + 0.27, w + 0.53, 0.04, d + 0.56, '#7f898b')
      }
    } else if (kind === 'villa') {
      // Gable ends meet both roof planes without gaps on the narrow streets.
      const slope = 0.23,
        half = w * 0.25,
        rise = half * Math.tan(slope)
      for (const k of sides)
        box(
          move(p, k * half),
          h + rise,
          (half * 2 + 0.66) / Math.cos(slope),
          0.32,
          d + 1.1,
          '#a94e35',
          0,
          -slope * k
        )
      add('gable', p, h, w, rise * 2, d, '#e7d2a6')
      box(p, h + rise * 2, 0.23, 0.29, d + 1.16, '#82412c')
    } else if (kind === 'deco') {
      const glow = dark ? pick(['#68f7f6', '#ff709d', '#ffe9c4']) : accent
      box(p, h + 1, w * 0.62, 2, d * 0.52, tint)
      // Stepped eyebrows and a projecting fluted fin echo the street's
      // theatre marquees, with bulbs set just inside the metallic rail.
      for (const dy of [0, -0.44]) {
        box(p, h + dy, w + 0.92, 0.162, d + 0.96, ivory)
        add('paint', move(p, face - side * 0.47), h + dy, 0.052, 0.088, d + 0.95, glow)
      }
      const mast = move(frontage, -d * 0.32, -0.34)
      for (const i of [-1, 0, 1]) {
        const height = h - base + (i === 0 ? 2.72 : 1.85)
        box(move(mast, i * 0.39), base + height * 0.5, 0.325, height, 0.89, ivory)
        if (dark) add('paint', move(mast, i * 0.39, -0.46), base + height * 0.5, 0.083, height, 0.06, glow)
      }
    }
    const floorCount = Math.max(1, Math.round((ledge - base) / (kind === 'brick' ? 3.16 : 3.62)))
    const floor = (ledge - base) / floorCount
    if (kind === 'brick') {
      const stone = detail() < 0.5 ? '#aa977d' : '#ae886f'
      // Belt courses, limestone cornices, brick chimneys and a wrought
      // iron escape stair offset to one side of the street elevation.
      for (const rise of [-0.59, -0.33, 0.21]) box(p, h + rise, w + 0.66, 0.16, d + 0.64, stone)
      for (const k of sides)
        add('block', move(p, k * w * 0.28, d * 0.27), h + 0.88, 0.91, 2.1, 1.07, '#914928')
      if (detail() > 0.48) {
        for (let i = 0; i < floorCount; i++) {
          const y = base + i * floor
          box(move(frontage, 0, -0.15), y, d + 0.1, 0.127, 0.37, stone)
        }
        return
      }
      const ironwork = '#3f3935'
      const shift = d * 0.165
      for (let i = 0; i < floorCount; i++) {
        const q = move(frontage, shift, -0.76)
        const y = base + i * floor + 0.43
        add('metal', q, y, 4.35, 0.154, 1.62, ironwork)
        add('metal', move(q, 0, -0.78), y + 0.94, 4.34, 0.079, 0.08, ironwork)
        for (const k of [-2, -1, 0, 1, 2])
          add('metal', move(q, k * 1.05, -0.78), y + 0.5, 0.051, 1, 0.051, ironwork)
        if (i > 0) {
          const roll = (i % 2 ? 1 : -1) * Math.atan2(floor, 3.6)
          const diagonal = Math.hypot(floor, 3.6)
          for (const offset of [-0.25, 0.25])
            add('metal', move(q, 0, offset), y - floor / 2, diagonal, 0.134, 0.065, ironwork, 0, roll)
          add('metal', move(q, 0, -0.27), y - floor / 2 + 0.86, diagonal, 0.073, 0.071, ironwork, 0, roll)
        }
      }
    } else if (!business && floorCount > 1) {
      const span = d * (detail() < 0.35 ? 0.52 : 0.38)
      const shift = kind === 'deco' ? d * 0.045 : (d - span) * (0.5 - detail()) * 0.92
      const rails = kind === 'villa' ? '#443e39' : '#888f90'
      for (let i = 1; i < Math.min(7, floorCount); i++) {
        const q = move(frontage, shift, -0.69)
        const y = base + floor * i
        add('block', q, y, span, 0.23, 1.56, ivory)
        add('metal', move(q, 0, -0.72), y + 0.98, span, 0.073, 0.087, rails)
        add('metal', move(q, 0, -0.72), y + 0.48, span, 0.052, 0.061, rails)
        for (const k of [-1, 0, 1])
          add('metal', move(q, k * (span / 2 - 0.05), -0.72), y + 0.5, 0.055, 1.01, 0.055, rails)
        for (const k of sides)
          add('metal', move(q, k * (span / 2 - 0.05)), y + 0.98, 0.064, 0.078, 1.5, rails)
      }
    } else if (business) {
      const metal = detail() < 0.47 ? '#b6bbc0' : '#596669'
      if (detail() < 0.37) {
        // Corner spandrels and a three-storey glass or masonry podium.
        const top = Math.min(ledge, base + floor * 3)
        if (ledge > top) {
          facadeBox(p, base, w + 0.67, top - base, d + 0.74, variant === 'glass' ? 'stone' : 'glass', tint)
          box(p, top, w + 1.12, 0.26, d + 1.14, metal)
        }
        for (let i = 4; i < floorCount; i += 3)
          add('metal', p, base + floor * i, w + 0.52, 0.21, d + 0.55, metal)
      } else {
        const n = 3 + Math.floor(detail() * 5)
        const broad = detail() < 0.35
        for (let i = 0; i <= n; i++) {
          const q = move(frontage, (i / n - 0.5) * (d - 0.64))
          add('metal', q, (ledge + base) / 2, broad ? 0.42 : 0.17, ledge - base, broad ? 0.97 : 0.69, metal)
        }
        if (broad || dark) {
          const q = move(frontage, d * 0.28, -0.48)
          box(q, (ledge + base) / 2, 1.29, ledge - base, 0.83, metal)
          if (dark) add('paint', move(q, 0, -0.43), (ledge + base) / 2, 0.105, ledge - base, 0.09, '#edd4a6')
        }
      }
    }
  }
  for (const side of sides)
    for (const piece of pieces) {
      if (piece.r) {
        if (side === -Math.sign(piece.r) && piece.limit - piece.start > 37) {
          const p = at((piece.start + piece.limit) / 2, side * 33)
          if (clear(p, 17) && !occupied(p, 18)) {
            tower(p, 19, 21, min + rand() * (max - min) * 0.5, style, side)
            lots.push([p, 16])
          }
        }
        continue
      }
      for (let d = piece.start + 11; d < piece.limit - 9; ) {
        const depth = Math.min(piece.limit - d - 1, 14 + rand() * 7),
          w = 11 + rand() * 10
        const p = at(d, side * (wall + 6.5 + w / 2))
        const r = Math.hypot(w, depth) / 2 + 0.85
        if (
          clear(p, r) &&
          !sightline(d, side) &&
          !occupied(p, r) &&
          (!rural || rand() < 0.61) &&
          !(id === 'houston' && side < 0 && d < 245)
        ) {
          const kind = style === 'glass' && rand() < 0.28 ? 'stone' : style
          tower(p, w, depth, min + rand() * (max - min), kind, side)
          lots.push([p, r])
        }
        d += depth + (rural ? 28 : 4) + rand() * 9
      }
    }
  // Fill the corners around each large curve. The reservations avoid
  // hiding a landmark, covering water or closing a gap used by a parallel road.
  const available = (p, r) =>
    clear(p, r) &&
    !occupied(p, r) &&
    !lots.some(([q, radius]) => Math.hypot(p.x - q.x, p.z - q.z) < radius + r)
  for (const piece of pieces) {
    if (!piece.r) continue
    const outer = -Math.sign(piece.r)
    for (const side of sides) {
      for (let d = piece.start + 5; d < piece.limit; d += side === outer ? 25 : 33) {
        const p = at(d, side * (wall + 14))
        if (sightline(d, side)) continue
        if (!park && side === outer && available(p, 11) && detail() < 0.71) {
          // Set low blocks against the high-rise skyline. A stepped parapet
          // and a recessed portico face drivers as the road comes round.
          const h = style === 'villa' ? 7.5 : 11 + detail() * 13
          const kind = style === 'glass' ? 'stone' : style
          const front = move(p, -side * 6)
          front.yaw += (side * pi) / 2
          facadeBox(p, 3.7, 12, h - 3.7, 16, kind, pale[Math.floor(detail() * pale.length)])
          box(p, h, 12.5, 0.35, 16.5, '#7d7e78')
          box(p, 1.8, 10, 3.82, 15, '#3e4141')
          add('block', p, 3.8, 12.74, 0.49, 16.74, ivory)
          for (const k of [-1, 0, 1]) add('shop1', move(front, k * 5, 0.77), 1.83, 5, 3.66, 1, '#ccbfb3')
          for (const k of [-3, -1, 1, 3]) add('block', move(front, k * 2.5), 1.8, 0.84, 3.6, 1.74, '#b4b1a7')
          lots.push([p, 11])
          continue
        }
        if (!available(p, 6.4)) continue
        add('block', p, 0.27, 6.8, 0.78, 10.9, '#bcbab0')
        box(p, 0.67, 6.46, 0.04, 10.46, '#62613b')
        add('shade', p, -0.128, 12, 1, 15)
        for (const k of sides) plant(move(p, k, 2.41 * k), tree, 8.6 + detail() * 4.2)
        lots.push([p, 6.4])
      }
    }
  }
  for (let i = 0; i < (rural ? 60 : 260); i++) {
    const d = rand() * length
    const p = at(d, (rand() > 0.55 ? -1 : 1) * (59 + rand() * 183))
    const w = 17 + rand() * 30,
      b = 18 + rand() * 26,
      r = Math.hypot(w, b) / 2
    if (
      !clear(p, r) ||
      occupied(p, r) ||
      lots.some(([q, g]) => Math.hypot(p.x - q.x, p.z - q.z) < g + r * 0.92)
    )
      continue
    lots.push([p, r])
    p.yaw = (Math.round(p.yaw / (pi / 2)) * pi) / 2
    const h = (rural ? 18 : style === 'villa' ? 19 : style === 'deco' ? 55 : 145) * (0.21 + rand() * 0.87)
    tower(p, w, b, h, rural || style === 'villa' ? 'villa' : rand() < 0.61 ? 'glass' : 'stone')
  }
  function plant(p, type, h) {
    plants.push({ x: p.x, z: p.z, type, h })
  }
  for (const side of sides) {
    for (let d = 1; d < length; d += (tree === 'palm' ? 16 : 20) + rand() * 13) {
      const p = at(d, side * (wall + 3.45))
      if (!clear(p, 2) || sightline(d, side) || occupied(p, 1.55)) continue
      plant(p, tree, tree === 'palm' ? 8 + rand() * 7 : 6 + rand() * 5)
    }
    for (let d = 27; d < length; d += 37) {
      const p = at(d, side * (wall + 2.55))
      if (!clear(p, 1.65) || occupied(p, 1.55)) continue
      // Slatted benches and powder-coated waste bins set back from the barriers.
      for (let i = -2; i <= 2; i++) box(move(p, i * 0.126), 0.59, 0.116, 0.055, 2.12, '#876147')
      for (const end of [-1, 1]) add('metal', move(p, 0, 0.79 * end), 0.31, 0.56, 0.55, 0.088, iron)
      for (let i = 0; i < 3; i++) box(move(p, side * 0.28), 0.77 + 0.134 * i, 0.081, 0.123, 2.12, '#876147')
      const bin = move(p, 0, 1.98)
      add('pipe', bin, 0.56, 0.325, 1, 0.325, iron)
      add('pipe', bin, 1.06, 0.36, 0.09, 0.36, '#7f8588')
      add('pipe', bin, 1.11, 0.23, 0.02, 0.23, '#121417')
    }
  }
  if (park || tree === 'autumn') {
    for (let i = 0; i < 360; i++) {
      const p = at(rand() * length, (rand() > 0.5 ? -1 : 1) * (26 + rand() * 93))
      if (available(p, 4)) plant(p, tree === 'palm' ? 'oak' : tree, 6 + rand() * 12)
    }
  }
  finish()
  street.flush()
}
