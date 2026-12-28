import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { cities } from '../src/cities.js'
import { createTrack } from '../src/track.js'

// Exercise the complete street placement and batching in Node. The browser
// smoke check separately renders the actual shop art with the scanned maps.
test('Each city shares one sign atlas, keeps all shop faces behind the barrier and produces finite batches', t => {
  const context = new Proxy(
    {},
    {
      get(_, key) {
        if (key === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) })
        return () => ({ addColorStop() {} })
      }
    }
  )
  const previous = globalThis.document
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => {
    if (previous === undefined) delete globalThis.document
    else globalThis.document = previous
  })
  for (const { id } of cities) {
    const scene = new Scene(),
      track = createTrack(id)
    track.decorate(scene)
    const signs = scene.children.filter(m => m.name === 'District shop signs')
    assert.equal(signs.length, 1, id)
    const { position, uv } = signs[0].geometry.attributes
    assert(position.count >= 12, id)
    assert.equal(position.count, uv.count)
    assert(uv.array.every(v => v > 0 && v < 1))
    for (let i = 0; i < position.count; i++) {
      const { offset } = track.nearest(position.getX(i), -position.getZ(i))
      assert(Math.abs(offset) > track.width / 2 + 4, id + ' shop sign intersects a barrier')
    }
    for (const mesh of scene.children) {
      if (mesh.isInstancedMesh) assert(mesh.instanceMatrix.array.every(Number.isFinite), id)
      if (mesh.geometry) assert(mesh.geometry.attributes.position.array.every(Number.isFinite), id)
    }
  }
})
