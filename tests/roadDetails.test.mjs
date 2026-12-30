import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cities, crossingHalfLength } from '../src/cities.js'
import { createTrack } from '../src/track.js'
import { brakingBoards, dressRoad } from '../src/roadDetails.js'

const bothLayouts = id => [createTrack(id), createTrack(id, true)]
const roads = cities.flatMap(city => bothLayouts(city.id))

test('braking boards point to the outside of each signed bend at their stated distance', () => {
  for (const track of roads) {
    const signs = brakingBoards(track)
    assert(signs.length > 0, track.city.id)
    for (const { d, side, gap } of signs) {
      const segment = track.pieces.findIndex(p => p.limit > d)
      const approach = track.pieces[segment],
        bend = track.pieces[segment + 1]
      assert.equal(approach.r, 0)
      assert.equal(side, -Math.sign(bend.r))
      assert([50, 100].includes(gap))
      assert(Math.abs(bend.start - d - gap) < 1e-6)
      assert(!track.crossings.some(p => Math.abs(p.d - d) <= crossingHalfLength))
    }
  }
})

test('road details stay off the grid and crossing seams, protect the driving envelope and batch by surface', () => {
  for (const track of [...roads, ...bothLayouts('drag'), ...bothLayouts('circuit')]) {
    const id = track.city?.id || (track.pieces.length ? 'circuit' : 'drag')
    const scene = new T.Scene()
    dressRoad(scene, track, new T.Texture())
    assert.equal(scene.children.length, track.city ? 2 : 1, id)
    const [reflectors, markings] = scene.children
    if (markings) {
      assert.equal(markings.material.depthWrite, false)
      assert.equal(markings.material.map, reflectors.material.map)
    }
    const position = reflectors.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i)
      const { distance, offset } = track.nearest(position.getX(i), -position.getZ(i))
      if (y > 0.03) {
        assert(Math.abs(offset) > track.width / 2 + 3.71, id)
      } else {
        assert(Math.abs(offset) < track.width / 2, id)
        assert(distance > 1.85 && distance < track.length - 1.85, id)
        assert(!track.crossings?.some(p => Math.abs(p.d - distance) < crossingHalfLength))
      }
    }
    for (const m of scene.children) {
      const geometry = m.geometry
      // The same reflector spacing adds triangles linearly with road length.
      assert(geometry.index.count / 3 < track.length * 3.5, id)
      assert(geometry.attributes.position.count < 32768, id)
      for (const attr of Object.values(geometry.attributes)) assert(attr.array.every(Number.isFinite), id)
    }
  }
})
