import * as T from 'three'
import { paint, surface, randomSequence } from './surfaces.js'

function masonry(studioWall) {
  const m = paint(2048, 1024, (ctx, w, h) => {
    const rand = randomSequence(619)
    ctx.fillStyle = studioWall ? '#292e35' : '#39393c'
    ctx.fillRect(0, 0, w, h)
    if (studioWall) {
      ctx.font = '900 160px "Barlow Condensed", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#9ca0a9'
      ctx.fillText('01', w * 0.3, h * 0.706)
      ctx.fillText('02', w * 0.7, h * 0.706)
    }
    ctx.globalCompositeOperation = 'overlay'
    for (const [type, n, alpha] of [
      ['concrete', 5, 0.92],
      ['wear', 3, 0.67]
    ]) {
      const tex = surface(type)
      if (!tex) continue
      ctx.globalAlpha = alpha
      for (let x = 0; x < n; x++)
        for (let y = 0; y < Math.ceil(n / 2); y++)
          ctx.drawImage(tex.image, (x * w) / n, (y * w) / n, Math.ceil(w / n), Math.ceil(w / n))
      tex.dispose()
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 50; i++) {
      const x = ((i % 10) * w) / 10,
        y = (Math.floor(i / 10) * h) / 5
      ctx.fillStyle = `rgba(0,0,0,${rand() * 0.18})`
      ctx.fillRect(x, y, w / 10, h / 5)
      ctx.strokeStyle = '#090b1188'
      ctx.strokeRect(x, y, w / 10, h / 5)
      if (studioWall)
        for (const a of [15, 189]) for (const b of [15, 189]) ctx.fillRect(x + a, y + b, 2.8, 2.8)
    }
  })
  return m
}

// A separate studio set for exterior photography. Keep the workshop and lift
// in memory, so returning to the player's exact build and lift state is instant.
export function photoBay() {
  const room = new T.Group()
  room.name = 'Photography stage'
  const floor = new T.Mesh(
    new T.PlaneGeometry(26, 26),
    new T.MeshStandardMaterial({
      color: 0x797888,
      map: masonry(false),
      roughness: 0.53,
      metalness: 0.08,
      bumpMap: surface('wear', 4, 4, true),
      bumpScale: 0.026
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  room.add(floor)
  const wall = new T.MeshStandardMaterial({
    map: masonry(true),
    color: 0xc9cbd2,
    roughness: 0.71,
    bumpMap: surface('concrete', 3, 2, true),
    bumpScale: 0.016
  })
  const metal = new T.MeshStandardMaterial({ color: 0x171a21, metalness: 0.62, roughness: 0.29 })
  const strip = new T.MeshBasicMaterial({ color: 0xff6a22, toneMapped: false })
  const cool = new T.MeshBasicMaterial({ color: 0xeff6ff, toneMapped: false })
  const arc = new T.MeshBasicMaterial({
    map: paint(8, 256, (ctx, w, h) => {
      for (let y = 0; y < h; y++) {
        ctx.fillStyle = `rgba(255,79,11,${0.56 * Math.exp(-Math.abs(y - h / 2) / 15)})`
        ctx.fillRect(0, y, w, 1)
      }
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending
  })
  const unit = new T.BoxGeometry()
  const screen = new T.PlaneGeometry()
  const upright = new T.MeshStandardMaterial({ color: 0x15191e, roughness: 0.48 })
  const pool = new T.MeshBasicMaterial({
    map: paint(256, 256, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
      grad.addColorStop(0, '#ffffff80')
      grad.addColorStop(1, '#b8d6ff00')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.18
  })
  for (let i = 0; i < 4; i++) {
    const side = new T.Group()
    side.rotation.y = (i * Math.PI) / 2
    room.add(side)
    const block = (mat, x, y, z, w, h, d) => {
      const piece = new T.Mesh(d ? unit : screen, mat)
      piece.scale.set(w, h, d || 1)
      piece.position.set(x, y, z)
      side.add(piece)
      return piece
    }
    block(wall, 0, 4, -10.6, 21.21, 8)
    for (const y of [4.04, 4.37]) block(metal, 0, y, -10.25, 21.2, 0.058, 0.08)
    block(metal, 0, 1.34, -10.54, 21.1, 0.118, 0.092)
    block(strip, 0, 1.34, -10.485, 21.1, 0.027, 0.014)
    block(arc, 0, 1.34, -10.444, 21, 1.28)
    block(metal, 0, 0.133, -10.52, 21, 0.254, 0.11)
    for (let j = -2; j <= 2; j++) {
      const x = j * 4.18
      block(upright, x - 2.09, 3, -10.38, 0.205, 6, 0.29)
      for (const a of [-1, 1]) {
        block(metal, x + a * 1.22, 3.87, -10.27, 0.02, 0.33, 0.02)
        block(metal, x - 2.09, 0.67, -10.27, 0.27, 1.34, 0.074)
      }
      block(metal, x, 3.7, -10.28, 3.15, 0.091, 0.37)
      block(cool, x, 3.64, -10.23, 2.88, 0.041, 0.25)
      block(pool, x, 3.37, -10.45, 4.7, 6.4)
      for (let k = 0; k < 3; k++) block(metal, x, 0.5 + k * 0.12, -10.52, 3.95, 0.037, 0.071)
    }
  }
  return room
}
