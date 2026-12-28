// Physics uses +z as north. Three.js uses -z.
import * as T from 'three'
import { paint, graphics, surface, randomSequence } from './surfaces.js'

const tau = 2 * Math.PI,
  white = '#ffffff'
export function move(p, right = 0, ahead = 0) {
  const a = p.yaw || 0,
    c = Math.cos(a),
    s = Math.sin(a)
  return { x: p.x + c * right + s * ahead, z: p.z - s * right + c * ahead, yaw: a }
}

const skies = {
  noon: ['#1b609d', '#75b8e9', '#fff3d8', '#e9e4d4', '#fdf2d3', 1.95, 1.75],
  coast: ['#196497', '#77c4e8', '#ffefcb', '#cdd8d4', '#ffebc2', 2.32, 1.42],
  mist: ['#5c748a', '#aec1d1', '#f9eee2', '#cfdbdf', '#f9e6cf', 1.65, 1.8],
  sunset: ['#34305c', '#ab80b0', '#ffbf88', '#f4b696', '#ffbb80', 2.3, 1.45],
  dusk: ['#222549', '#515a9c', '#ffa382', '#d69499', '#f69f78', 1.7, 1.32],
  night: ['#080b1f', '#182544', '#556995', '#3d4968', '#abc9ff', 1.25, 1.05]
}
export function lightCity(scene, theme, rand) {
  scene.userData.sky = theme.sky
  const [top, center, base, haze, warm, power, ambient] = skies[theme.sky]
  const tex = paint(2048, 1024, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    for (const [t, c] of [
      [0, top],
      [0.3, top],
      [0.432, center],
      [0.5, base],
      [0.507, haze],
      [0.59, '#475058'],
      [0.88, '#111827']
    ])
      sky.addColorStop(t, c)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    const day = theme.sky !== 'night'
    // Default camera points north, at u=.25. Keep sunlight off the sightline.
    const sunX = w * 0.2,
      sunY = h * (theme.sky === 'sunset' || theme.sky === 'dusk' ? 0.463 : 0.405)
    const sun = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, day ? 198 : 85)
    for (const [t, c] of [
      [0, '#ffffe9'],
      [0.062, '#ffffea'],
      [0.071, day ? '#fff4cfe6' : '#c6dafa55'],
      [0.32, day ? '#ffdca658' : '#c3d9f31c'],
      [1, '#ffedcc00']
    ])
      sun.addColorStop(t, c)
    ctx.fillStyle = sun
    ctx.fillRect(0, 0, w, h / 2)
    if (!day) {
      ctx.fillStyle = '#ffffffaa'
      for (let i = 0; i < 520; i++) ctx.fillRect(rand() * w, rand() * 465, 1.1, 1.1)
    }
    for (let i = 0; i < 68; i++) {
      const x = rand() * w,
        y = 306 + rand() * 170,
        b = 24 + rand() * 73
      ctx.fillStyle = day ? 'rgba(255,255,255,.065)' : 'rgba(177,193,227,.03)'
      for (let j = 0; j < 28; j++) {
        const a = (rand() - 0.5) * 2
        for (const dx of [-w, 0, w]) {
          ctx.beginPath()
          ctx.ellipse(
            x + a * b + dx,
            y - (1 - a * a) * rand() * 13,
            b * (0.1 + 0.3 * rand()),
            1 + b * 0.08 * rand(),
            -0.052,
            0,
            tau
          )
          ctx.fill()
        }
      }
    }
    if (theme.hills) {
      for (let row = 0; row < 4; row++) {
        ctx.fillStyle = ['#8e9da7', '#879a9e', '#768881', '#65786b'][row]
        ctx.beginPath()
        ctx.moveTo(0, 540)
        for (let i = 0; i <= 192; i++) {
          const a = (i / 192) * tau
          const h =
            (55 + 19 * Math.cos(4 * a + row) + 10 * Math.sin(15 * a + row * 0.6) + 5 * Math.sin(31 * a)) *
            (theme.hills === 'high' ? 1.56 : 0.83)
          // Keep the ocean horizon visible at the west edge.
          ctx.lineTo(
            (w * i) / 192,
            513 - Math.max(0, (h - row * 13 + rand() * 6) * (theme.water ? Math.min(1, 1 + Math.cos(a)) : 1))
          )
        }
        ctx.lineTo(w, 540)
        ctx.fill()
      }
      const fog = ctx.createLinearGradient(0, 403, 0, 525)
      fog.addColorStop(0, '#fff9cf00')
      fog.addColorStop(1, haze + 'cc')
      ctx.fillStyle = fog
      ctx.fillRect(0, 403, w, 125)
    }
  })
  tex.mapping = T.EquirectangularReflectionMapping
  scene.background = scene.environment = tex
  scene.environmentIntensity = theme.sky === 'night' ? 0.45 : 0.72
  scene.fog = new T.Fog(haze, theme.sky === 'mist' ? 65 : 110, theme.hills ? 475 : 660)
  const sun = new T.DirectionalLight(warm, power * 1.58)
  sun.position.set(-89, 95, -41)
  scene.add(
    sun,
    new T.HemisphereLight(theme.sky === 'night' ? '#bac9ff' : '#dbe8ff', '#9e9690', ambient * 0.68)
  )
}

// Windows, floor slabs, storefront trim and vertical fins are baked into repeatable
// facade maps. UVs track building dimensions so floor heights stay consistent.
function facade(style, lit, random) {
  const tex = paint(512, 512, (ctx, w, h) => {
    const glass = style === 'glass',
      brick = style === 'brick',
      deco = style === 'deco'
    const sw = w / 8,
      sh = h / 6
    ctx.fillStyle = brick ? '#824735' : deco ? '#fff1d8' : glass ? '#50687b' : '#d4d5d1'
    ctx.fillRect(0, 0, w, h)
    if (brick) {
      for (let i = 0; i < 137; i++) {
        for (let j = -1; j < 48; j++) {
          ctx.fillStyle = 'rgba(255,213,159,' + random() * 0.18 + ')'
          ctx.fillRect((j + (i % 2) / 2) * 11, i * 3.75, 10, 3)
        }
      }
    }
    for (let i = 0; i < 6; i++) {
      const y = i * sh
      ctx.fillStyle = brick ? '#60322755' : '#37435938'
      ctx.fillRect(0, y, w, 9)
      if (deco) {
        ctx.fillStyle = '#ff9a77'
        ctx.fillRect(0, y, w, 4)
      }
      for (let j = 0; j < 8; j++) {
        const x = j * sw,
          gap = glass ? 2 : brick ? 16 : 10,
          off = glass ? 4 : 15
        const width = sw - 2 * gap,
          height = sh - 2 * off
        const light = lit && random() < 0.42
        // Recessed reveal, sill and an offset shadow from the sun hood.
        ctx.fillStyle = '#231d1845'
        ctx.fillRect(x + gap - 3, y + off - 3, width + 6, height + 7)
        const grad = ctx.createLinearGradient(0, y + off, 0, y + off + height)
        grad.addColorStop(0, light ? '#ffde95' : glass ? '#334762' : '#182535')
        grad.addColorStop(0.24, light ? '#fff4bc' : glass ? '#60809a' : '#314051')
        grad.addColorStop(0.68, light ? '#dc9462' : glass ? '#88aabd' : '#637481')
        grad.addColorStop(1, light ? '#905741' : '#283d46')
        ctx.fillStyle = grad
        ctx.fillRect(x + gap, y + off, width, height)
        ctx.fillStyle = '#182d4470'
        ctx.fillRect(x + gap, y + off, width, 3)
        if (random() < 0.4) {
          const blind = height * (0.14 + 0.74 * random())
          ctx.fillStyle = light ? '#472b296a' : '#eee4cd5a'
          ctx.fillRect(x + gap, y + off, width, blind)
          ctx.fillStyle = '#16141366'
          for (let row = 1; row < blind; row += 2.6) ctx.fillRect(x + gap, y + off + row, width, 0.85)
        }
        if (!glass && random() < 0.42) {
          ctx.fillStyle = light ? '#fff8cd93' : '#c3c1b936'
          for (let k = 0; k < 4; k++) ctx.fillRect(x + gap + 2 + k * 2.8, y + off, 2, height)
        }
        ctx.fillStyle = glass ? '#c1d6db80' : '#aeac9e'
        if (!glass || j % 2 === 0) ctx.fillRect(x + gap, y + off + height * 0.43, width, 2)
        if (!brick) ctx.fillRect(x + sw * 0.5, y + off, 1.4, height)
        if (!glass) {
          ctx.fillStyle = brick ? '#ead0a9' : '#c9bdb0'
          ctx.fillRect(x + gap - 5, y + sh - off, width + 10, 4)
          ctx.fillStyle = '#10142648'
          ctx.fillRect(x + gap - 5, y + sh - off + 4, width + 10, 4)
        }
      }
    }
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

// Number of real window bays and storeys per tile. Match geometry to those
// counts so a short storefront never gets a skyscraper's window density.
const modules = {
  glass: [8, 12, 2.65],
  modern: [12, 12, 2.9],
  stone: [16, 12, 2.22],
  brick: [6, 6, 3.1],
  loft: [32, 32, 2.9],
  lit: [12, 12, 3.35],
  window: [14, 8, 1.88],
  deco: [8, 6, 2.5],
  villa: [8, 6, 2.5]
}

function wallMaterial(style, dark, random) {
  const lit = style === 'loft' || style === 'lit'
  const scanned = style !== 'villa' && style !== 'deco' && surface(style)
  if (!scanned) {
    const map = facade(style, dark, random)
    return new T.MeshStandardMaterial({
      map,
      vertexColors: true,
      roughness: 0.7,
      emissive: dark ? '#695948' : '#15191d',
      emissiveMap: map
    })
  }
  const glass = style === 'window' || style === 'glass'
  return new T.MeshStandardMaterial({
    vertexColors: true,
    map: scanned,
    roughnessMap: lit ? null : surface(style + '-rough', 1, 1, true),
    roughness: lit ? 0.48 : 0.97,
    metalness: glass ? 0.34 : 0.06,
    emissiveMap: lit ? surface(style + '-lights') : null,
    emissive: lit ? '#fff3de' : '#000000',
    emissiveIntensity: lit ? (style === 'lit' ? 0.86 : 1.53) : 0,
    envMapIntensity: glass ? 0.84 : 0.47
  })
}

// A cast traffic barrier has a wide base, a sloped foot and a narrow cap.
// Extrude once and reuse its profile around the street circuit.
function barrier() {
  const shape = new T.Shape()
  shape.moveTo(-0.37, 0)
  for (const [x, y] of [
    [0.37, 0],
    [0.37, 0.12],
    [0.165, 0.41],
    [0.12, 0.94],
    [0.098, 0.963],
    [-0.098, 0.963],
    [-0.12, 0.94],
    [-0.165, 0.41],
    [-0.37, 0.12]
  ])
    shape.lineTo(x, y)
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
  const { position: v, uv } = g.attributes
  for (let i = 0; i < v.count; i++) uv.setXY(i, v.getZ(i) * 1.95 + v.getX(i) * 0.28, v.getY(i) * 0.52)
  return g
}

// Display windows are set into solid piers. A perspective interior behind
// each pane adds a lit ceiling, shelving and furniture without individual
// geometry for every bottle, chair or lamp along the course.
function shopWindow(index, night) {
  const random = randomSequence(728 + index * 23)
  return paint(1024, 512, (ctx, w, h) => {
    const tint = ['#9f7350', '#776455', '#93a2a5', '#5b3931'][index]
    const quad = (points, color) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      ctx.fill()
    }
    const glow = (x, y, size, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, size)
      g.addColorStop(0, color)
      g.addColorStop(1, '#f8bb6d00')
      ctx.fillStyle = g
      ctx.fillRect(x - size, y - size, size * 2, size * 2)
    }
    ctx.fillStyle = tint
    ctx.fillRect(0, 0, w, h)
    quad(
      [
        [0, 0],
        [w, 0],
        [w - 150, 136],
        [150, 136]
      ],
      '#524037'
    )
    quad(
      [
        [0, h],
        [w, h],
        [w - 150, 339],
        [150, 339]
      ],
      '#937960'
    )
    for (let i = 0; i < 6 && index !== 2; i++) {
      const x = 54 + 156 * i
      glow(x, 160, 111, '#ffd388b8')
      ctx.fillStyle = '#362b26'
      ctx.fillRect(x, 172, 136, 170)
      for (let row = 0; row < 4; row++) {
        const y = 204 + row * 38
        ctx.fillStyle = '#b78857'
        ctx.fillRect(x, y, 136, 6)
        for (let k = 0; k < 12; k++) {
          ctx.fillStyle = ['#debf87', '#724829', '#926947', '#cfbeb0', '#617061'][Math.floor(random() * 5)]
          ctx.fillRect(x + 4 + 10 * k, y, 6 + 3 * random(), -9 - random() * 21)
        }
      }
    }
    if (index === 2) {
      // A cool-lit gallery and display plinths.
      for (let i = 0; i < 3; i++) {
        const x = 120 + i * 303
        ctx.fillStyle = '#d4dedf'
        ctx.fillRect(x, 163, 165, 139)
        ctx.fillStyle = ['#634132', '#877451', '#354d57'][i]
        ctx.fillRect(x + 10, 174, 145, 116)
        ctx.fillStyle = ['#bc7354', '#d7b771', '#709b9b'][i]
        ctx.beginPath()
        ctx.arc(x + 72, 224, 40, 0, tau)
        ctx.fill()
        glow(x + 80, 153, 108, '#fffceccd')
        ctx.fillStyle = '#f4edd6'
        ctx.fillRect(x + 55, 97, 50, 6)
        ctx.fillStyle = '#d6d0bf'
        ctx.fillRect(x - 47, 305, 93, 104)
        ctx.fillStyle = '#423934'
        ctx.beginPath()
        ctx.ellipse(x - 1, 278, 17, 28, -0.21, 0, tau)
        ctx.fill()
      }
    } else if (index === 3) {
      // Backlit shelving and a separate upholstered seating area.
      ctx.fillStyle = '#171514'
      ctx.fillRect(387, 109, 250, 115)
      ctx.fillStyle = '#292524'
      for (let i = 0; i < 12; i++) {
        ctx.fillRect(398, 120 + i * 8, 96, 4)
        ctx.fillRect(516, 120 + i * 8, 109, 4)
      }
      for (let i = 0; i < 3; i++) {
        const x = 56 + i * 330
        glow(x + 116, 193, 147, '#ff9e44d2')
        ctx.fillStyle = '#752e1e'
        ctx.fillRect(x, 294, 253, 121)
        ctx.fillStyle = '#9e5640'
        ctx.fillRect(x, 358, 253, 29)
        ctx.fillStyle = '#302523'
        ctx.fillRect(x + 125, 324, 11, 133)
        ctx.fillStyle = '#b08460'
        ctx.fillRect(x + 33, 324, 194, 10)
        ctx.fillStyle = '#f8ca7a'
        ctx.fillRect(x + 126, 284, 11, 40)
        glow(x + 131, 268, 60, '#ffa44fee')
      }
    } else if (index === 1) {
      for (let i = 0; i < 4; i++) {
        const x = 160 + 222 * i
        ctx.fillStyle = '#231e1a'
        ctx.fillRect(x, 0, 4, 142)
        quad(
          [
            [x - 9, 133],
            [x + 9, 133],
            [x + 44, 167],
            [x - 44, 167]
          ],
          '#251e1b'
        )
        glow(x, 177, 115, '#ffb56fe6')
        ctx.fillStyle = '#fff1bf'
        ctx.fillRect(x - 37, 166, 74, 7)
      }
      ctx.fillStyle = '#63402a'
      ctx.fillRect(122, 293, 790, 116)
      ctx.fillStyle = '#e4b76e'
      ctx.fillRect(115, 283, 804, 15)
      for (let i = 0; i < 6; i++) {
        const x = 190 + 128 * i
        ctx.fillStyle = '#231d1a'
        ctx.fillRect(x - 5, 348, 10, 105)
        ctx.fillRect(x - 38, 341, 76, 12)
        ctx.fillRect(x - 27, 445, 54, 6)
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const x = 110 + 204 * i
        ctx.fillStyle = '#fff5d9'
        ctx.fillRect(x - 79, 64, 158, 9)
        glow(x, 95, 119, '#ffeed08a')
      }
      for (let i = 0; i < 4; i++) {
        const x = 86 + i * 241
        ctx.fillStyle = '#a4896e'
        ctx.fillRect(x, 252, 144, 136)
        ctx.fillStyle = '#f5dbb2'
        ctx.fillRect(x - 7, 246, 158, 10)
        ctx.fillStyle = '#372d25'
        ctx.fillRect(x + 34, 176, 76, 69)
        glow(x + 72, 173, 94, '#ffdda79e')
      }
    }
    const glass = ctx.createLinearGradient(0, 0, 107, 493)
    glass.addColorStop(0, night ? '#0b152341' : '#273948aa')
    glass.addColorStop(0.55, night ? '#0d162a10' : '#7387914a')
    glass.addColorStop(1, '#0e141ace')
    ctx.fillStyle = glass
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 14; i++) {
      const x = random() * w
      ctx.fillStyle = night ? '#fff6cc09' : '#d3e3f30c'
      ctx.fillRect(x, 0, 17 + random() * 95, h)
    }
    for (let j = 0; j < 5; j++) {
      const x = j * 253
      ctx.fillStyle = '#141919'
      ctx.fillRect(x, 0, 13, h)
      ctx.fillStyle = '#73726b'
      ctx.fillRect(x, 0, 3, h)
    }
    ctx.fillStyle = '#1d2528'
    for (const y of [0, 82, 474]) ctx.fillRect(0, y, w, y > 400 ? 38 : 13)
  })
}

// One instanced stucco arch per bay. Keep the opening broad enough to
// reveal the display and the thickness of the arcade in a grazing view.
function arcadeArch() {
  const s = new T.Shape()
  s.moveTo(-0.5, 0)
  s.lineTo(-0.5, 1)
  s.lineTo(0.5, 1)
  s.lineTo(0.5, 0)
  s.lineTo(0.46, 0)
  s.bezierCurveTo(0.45, 1.1, -0.45, 1.1, -0.46, 0)
  s.closePath()
  return new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 12 })
}

export function streetscape(scene, theme, random) {
  const batches = new Map(),
    walls = new Map()
  const dark = theme.sky === 'night' || theme.sky === 'dusk'
  const shaded = new T.MeshLambertMaterial({ flatShading: true })
  const bright = new T.MeshBasicMaterial({ toneMapped: false })
  const concrete = surface('concrete')
  const ceramic = new T.MeshStandardMaterial({
    map: concrete,
    roughness: 0.93,
    color: concrete ? new T.Color(2.15, 2.32, 2.64) : new T.Color(white)
  })
  const metal = new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.36 })
  const sail = new T.BufferGeometry().setFromPoints([
    new T.Vector3(0, 0, 0.26),
    new T.Vector3(0, 1, 0.26),
    new T.Vector3(0, 0, 4.8)
  ])
  sail.computeVertexNormals()
  const shapes = {
    box: [new T.BoxGeometry(), shaded],
    shade: [
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: paint(64, 64, (ctx, w, h) => {
          const gradient = ctx.createLinearGradient(0, 0, 0, h)
          gradient.addColorStop(0, '#10131a00')
          gradient.addColorStop(0.45, '#10131ac4')
          gradient.addColorStop(0.69, '#10131a4d')
          gradient.addColorStop(1, '#10131a00')
          ctx.fillStyle = gradient
          ctx.fillRect(0, 0, w, h)
          const edge = ctx.createLinearGradient(0, 0, w, 0)
          for (const [k, c] of [
            [0, '#0000'],
            [0.12, '#000'],
            [0.88, '#000'],
            [1, '#0000']
          ])
            edge.addColorStop(k, c)
          ctx.globalCompositeOperation = 'destination-in'
          ctx.fillStyle = edge
          ctx.fillRect(0, 0, w, h)
        }),
        depthWrite: false,
        transparent: true,
        opacity: 0.79
      })
    ],
    paint: [new T.BoxGeometry(), bright],
    cone: [new T.ConeGeometry(1, 1, 8), shaded],
    crown: [new T.IcosahedronGeometry(), shaded],
    round: [new T.CylinderGeometry(1, 1, 1, 12), shaded],
    lens: [new T.CylinderGeometry(1, 1, 1, 10), bright],
    barrier: [barrier(), ceramic],
    metal: [new T.BoxGeometry(), metal],
    pipe: [new T.CylinderGeometry(1, 1, 1, 8), metal],
    block: [new T.BoxGeometry(), ceramic],
    boulder: [
      new T.DodecahedronGeometry(1, 1),
      new T.MeshLambertMaterial({ map: surface('hills'), flatShading: true })
    ],
    sail: [sail, new T.MeshLambertMaterial({ side: T.DoubleSide })],
    service: [
      new T.CircleGeometry(0.43, 22).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({
        roughness: 0.53,
        metalness: 0.44,
        map: paint(256, 256, ctx => {
          ctx.fillStyle = '#292b2d'
          ctx.fillRect(0, 0, 256, 256)
          for (const r of [112, 97, 88, 59, 20]) {
            ctx.beginPath()
            ctx.arc(128, 128, r, 0, tau)
            ctx.lineWidth = 6
            ctx.strokeStyle = '#727070'
            ctx.stroke()
          }
          for (let i = 0; i < 24; i++) {
            const a = (tau * i) / 24
            ctx.beginPath()
            ctx.moveTo(128 + Math.cos(a) * 22, 128 + Math.sin(a) * 22)
            ctx.lineTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86)
            ctx.lineWidth = 3
            ctx.stroke()
          }
        })
      })
    ]
  }
  if (theme.arcade) {
    shapes.arch = [arcadeArch(), shaded]
    const roof = new T.Shape()
    roof.moveTo(-0.5, 0)
    roof.lineTo(0, 1)
    roof.lineTo(0.5, 0)
    roof.closePath()
    shapes.gable = [
      new T.ExtrudeGeometry(roof, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
      shaded
    ]
  }
  if (dark) {
    const pool = paint(128, 128, ctx => {
      const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      gradient.addColorStop(0, '#ffffffff')
      gradient.addColorStop(0.43, '#ffffff99')
      gradient.addColorStop(1, '#ffffff00')
      ctx.fillStyle = gradient
      ctx.fillRect(0, 0, 128, 128)
    })
    shapes.pool = [
      new T.PlaneGeometry().rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        map: pool,
        transparent: true,
        depthWrite: false,
        opacity: 0.12,
        blending: T.AdditiveBlending
      })
    ]
  }
  const transform = new T.Object3D(),
    color = new T.Color()
  for (let i = 0; i < 4; i++) {
    const shop = shopWindow(i, dark)
    shapes['shop' + i] = [
      new T.PlaneGeometry(),
      new T.MeshStandardMaterial({
        map: shop,
        metalness: 0.19,
        roughness: 0.22,
        envMapIntensity: dark ? 0.52 : 1.13,
        emissiveMap: shop,
        emissive: dark ? '#fff8eb' : '#e5eeff',
        emissiveIntensity: dark ? 0.81 : 0.24
      })
    ]
  }
  function add(kind, p, y, w, h, d, tint = white, angle = 0, roll = 0, pitch = 0) {
    if (!batches.has(kind)) batches.set(kind, [])
    transform.position.set(p.x, y, -p.z)
    transform.rotation.set(pitch, angle - (p.yaw || 0), roll, 'YXZ')
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    batches.get(kind).push([transform.matrix.clone(), color.set(tint).clone()])
  }
  function box(...args) {
    add('box', ...args)
  }
  function board(text, p, y, w, h, angle = 0, background = '#156454', ink = white) {
    const key = '@' + text + background + ink
    if (!shapes[key]) {
      const special = ['‹', '›', 'REVLINE'].includes(text)
      const height = Math.round((512 * h) / w)
      const map = special
        ? graphics(text, 512, height)
        : paint(512, height, (ctx, b, l) => {
            ctx.fillStyle = background
            ctx.fillRect(0, 0, b, l)
            if (l > b) {
              const gold = ctx.createLinearGradient(0, 0, b, l)
              gold.addColorStop(0, '#f6ba74')
              gold.addColorStop(0.5, '#f9d39a')
              gold.addColorStop(1, '#d2874a')
              ctx.strokeStyle = gold
              for (const pad of [12, 18]) ctx.strokeRect(pad, pad, b - pad * 2, l - pad * 2)
              for (let i = 0; i < 72; i++) {
                ctx.beginPath()
                ctx.moveTo(b * 0.5, l * 0.34)
                ctx.lineTo(
                  b * 0.5 + 197 * Math.cos((i * tau) / 72),
                  l * 0.34 + 197 * Math.sin((i * tau) / 72)
                )
                ctx.lineWidth = i % 3 ? 1 : 6
                ctx.stroke()
              }
              ctx.fillStyle = gold
              ctx.beginPath()
              ctx.arc(b * 0.5, l * 0.34, 109, 0, tau)
              ctx.fill()
              ctx.fillStyle = background
              ctx.beginPath()
              ctx.arc(b * 0.56, l * 0.33, 94, 0, tau)
              ctx.fill()
              ctx.fillStyle = ink
              ctx.textAlign = 'center'
              ctx.font = 'bold 104px Georgia'
              ctx.fillText(text, b * 0.5, l * 0.72, b * 0.86)
              ctx.font = '32px Georgia'
              ctx.fillText('N E W   Y O R K', b * 0.5, l * 0.87)
              return
            }
            ctx.lineWidth = 3
            ctx.strokeStyle = ink
            if (background === '#156454') ctx.strokeRect(6, 6, b - 12, l - 12)
            ctx.textBaseline = 'middle'
            ctx.textAlign = 'center'
            ctx.font = 'bold ' + Math.round(l * (text.length > 1 ? 0.55 : 0.85)) + 'px Arial,sans-serif'
            ctx.fillStyle = ink
            ctx.fillText(text, b * 0.5, l * 0.54, b * 0.91)
          })
      shapes[key] = [new T.PlaneGeometry(), new T.MeshBasicMaterial({ map, toneMapped: false })]
    }
    add(key, p, y, w, h, 1, white, angle)
  }
  function facadeBox(p, base, w, h, d, kind, tint) {
    if (dark && ['stone', 'glass', 'modern'].includes(kind)) {
      const variant = Math.floor(Math.abs(p.x) * 1.7 + Math.abs(p.z) * 1.3) % 8
      if (variant > 0) kind = variant > 4 ? 'loft' : 'lit'
    }
    const [bays, floors, bayWidth] = modules[kind]

    if (!walls.has(kind)) walls.set(kind, { v: [], uv: [], idx: [], col: [] })
    const { v, uv, idx, col } = walls.get(kind),
      points = [
        move(p, -w / 2, -d / 2),
        move(p, w / 2, -d / 2),
        move(p, w / 2, d / 2),
        move(p, -w / 2, d / 2)
      ]
    color.set(tint)
    if (!['villa', 'deco'].includes(kind)) color.multiplyScalar(kind === 'glass' ? 1.76 : 1.23)
    const n = Math.max(1, Math.round(h / (kind === 'brick' ? 3.16 : 3.62)))
    for (let i = 0; i < 4; i++) {
      const a = points[i],
        b = points[(i + 1) % 4],
        start = v.length / 3
      const span = Math.max(1, Math.round((i % 2 ? d : w) / bayWidth)) / bays
      const u = ((Math.floor(Math.abs(p.x + p.z)) + i) % bays) / bays
      const t = ((Math.floor(Math.abs(p.z)) + i) % floors) / floors
      // The sky is occluded between towers. Bake a cooler base, sunlit
      // upper storeys and a narrow shadow just below the parapet into
      // vertex colours. Extra rings keep gradients independent of UVs.
      const bottom = base < 5
      const shade = bottom ? (base < 0.5 ? 0.45 : 0.63) : 0.83
      function ring(rise, value) {
        const index = v.length / 3,
          y = base + rise
        const row = t + ((rise / h) * n) / floors
        v.push(a.x, y, -a.z, b.x, y, -b.z)
        uv.push(u, row, u + span, row)
        for (let k = 0; k < 2; k++)
          col.push(color.r * value, color.g * (0.955 * value + 0.045), color.b * (0.89 * value + 0.11))
        if (index > start) idx.push(index - 2, index - 1, index + 1, index + 1, index, index - 2)
      }
      ring(0, shade)
      if (h > 8) ring(Math.min(h * 0.31, 8), 0.89)
      ring(Math.max(h * 0.77, h - 0.58), 1.04)
      ring(h, 0.58)
    }
  }
  function flush() {
    for (const [style, { v, uv, idx, col }] of walls) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      scene.add(new T.Mesh(g, wallMaterial(style, dark, random)))
    }
    for (const [kind, arr] of batches) {
      const mesh = new T.InstancedMesh(...shapes[kind], arr.length)
      arr.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      scene.add(mesh)
    }
  }
  return { add, box, facadeBox, board, flush }
}
