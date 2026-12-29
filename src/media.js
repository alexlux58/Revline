import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import photos from './photos.json' with { type: 'json' }
const textures = new Map(),
  people = []
export const mediaURL = file => globalThis.revlineAssets?.[file] || './art/' + file
const street = [
  'sand',
  'asphalt',
  'wear',
  'normal',
  'paving',
  'concrete',
  'hills',
  'window',
  'loft',
  'lit',
  'brick',
  'stone',
  'modern',
  'glass',
  'loft-lights',
  'lit-lights',
  'window-rough',
  'brick-rough',
  'stone-rough',
  'modern-rough',
  'glass-rough'
].map(id => 'street-' + id + '.webp')
export function photoTexture(name) {
  const source = textures.get(name)
  if (!source) return null
  const tex = new T.Texture(source)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}
export const personModels = () => people
const tasks = new Map()
function load(file) {
  if (!tasks.has(file)) {
    const img = new Image()
    img.src = mediaURL(file)
    tasks.set(
      file,
      img
        .decode()
        .then(() => textures.set(file, img))
        .catch(e => console.warn('Unavailable artwork', file, e))
    )
  }
  return tasks.get(file)
}
let models
export function preloadMedia(id) {
  if (id === 'garage') return Promise.all([load('street-wear.webp'), load('street-concrete.webp')])
  const loader = new GLTFLoader()
  models ??= Promise.all(
    ['casual-man', 'casual-woman', 'business-woman', 'runner-woman'].map(async (name, i) => {
      try {
        people[i] = await loader.loadAsync(mediaURL(name + '.glb'))
      } catch (e) {
        console.warn('Spectator unavailable', name, e)
      }
    })
  )
  if (id === 'spectators') return models
  const skies = ['clear', 'sunset', 'dusk', 'mist', 'city', 'night', 'day'].map(
    name => 'sky-' + name + '.jpg'
  )
  return Promise.all([
    models,
    ...street.map(load),
    ...skies.map(load),
    id in photos ? load('location-' + id + '.jpg') : null
  ])
}
