import { euroBodies } from './euro-recipes.mjs'
import { japanBodies } from './japan-recipes.mjs'
import { exoticBodies } from './exotic-recipes.mjs'
// Rotate each authored model to face -Z. Origins are the midpoints of
// the four original wheel hubs. Mesh slots are mapped to new paint finishes.
export const bodies = {
  ...euroBodies,
  ...japanBodies,
  ...exoticBodies,
  challenger: {
    source: 1138,
    angle: 180,
    center: [0, 0.362, -0.347],
    scale: [1, 0.99, 0.998],
    limit: 187000,
    slots: '- - - - b b l a h m p g b c t b - m d m b - - -',
    map: ({ n, bbox: b, g }, f) =>
      n === 19 && b.min.z < 0
        ? '-'
        : n === 18 && b.min.z < 0 && b.max.z < 0
          ? 'o'
          : n === 16 && b.min.y > 0.9
            ? 'c'
            : (n === 19 && g.index.count > 20000) || (n === 4 && g.index.count > 100000)
              ? '-'
              : f
  },
  gtr: {
    source: 1500,
    angle: 180,
    center: [0, 1.586, 4.5],
    scale: [0.51, 0.53, 0.532],
    limit: 112000,
    slots: 'p r b g c r m - c b d c g m h - - -',
    map: ({ n, bbox: b }, f) =>
      n === 4 && b.min.z > 8 && b.min.y > 2.7
        ? '-'
        : n === 3 && b.min.y < 2.1
          ? 'l'
          : n === 3 && b.max.x > 1.8
            ? 'm'
            : f
  },
  supra: {
    source: 638,
    angle: 180,
    center: [0.000099, 0.003428, 0],
    scale: [99, 99.4, 100],
    limit: 152000,
    slots:
      'r c r b c c r a r a b r a m g l r b a r r i c b b i r a i r b w d d t b r a a h c p r c b d a c d b c m r b t c r r - - - - - r b a h r m'
  },
  charger: {
    source: 855,
    angle: -90,
    center: [0, 2.606, -5.028],
    scale: [0.791, 0.798, 0.781],
    limit: 110000,
    slots: 'a a a c - - - - p - c g t m r l c h b g d c r a a',
    map: ({ n, g }, f) => (n === 8 && g.index.count === 53504 * 3 ? '-' : f)
  },
  skyline: {
    source: 1284,
    angle: 180,
    center: [-1.771, 0.5, -0.7845],
    scale: [1.4, 1.4, 1.391],
    limit: 52000,
    slots: 'l p g b a m c b t - b - c d a'
  },
  m3: {
    source: 1236,
    angle: 90,
    center: [36.586, 82.78, 77.204],
    scale: [0.0419, 0.0403, 0.04115],
    limit: 135000,
    slots: 'a b c p m - w c r r r r c a m b d b - t h a',
    map: ({ n, bbox: b }, f) => (n === 18 && b.min.y > 87 ? 'b' : f),
    trimWheels: true
  },
  m5: {
    source: 1063,
    angle: 180,
    center: [18.455, 5.675, -3.117],
    scale: [0.259, 0.257, 0.2518],
    limit: 142000,
    slots: 'h a p c b c b a c - c - m r b h r l l m t - a c',
    map: ({ n, bbox: b }, f) => (n === 18 && b.min.y > 7.3 ? 'w' : f),
    trimWheels: true,
    span: 1.491
  },
  mustang: {
    source: 1388,
    angle: 180,
    center: [0, 21.825, -29.34],
    scale: [0.0155, 0.0166, 0.01624],
    limit: 105000,
    slots: 'p a c b m a c t h l g m - - -',
    trimWheels: true,
    span: 1.36
  },
  viper: {
    source: 1572,
    angle: 90,
    center: [0, 2.39, 0],
    scale: [0.103, 0.103, 0.1031],
    limit: 50000,
    slots: 'r a h r h a c p b c l t c g g g - - b b b c b a b a - - b g'
  },
  m4: {
    source: 480,
    angle: 180,
    center: [0.75, 30.64, -15.04],
    scale: [0.0112, 0.0109, 0.01108],
    limit: 133000,
    slots: 'p w c b b a m a r b r t a d l c c w m h a m h a r h',
    map: ({ n }, f) => (n >= 47 && n <= 52 ? '-' : n === 53 ? 'm' : f || 'r'),
    trimWheels: true
  },
  m2: {
    source: 746,
    angle: 180,
    center: [0, -0.084, -0.019],
    scale: [4.63, 4.41, 4.57],
    limit: 108000,
    slots: '- p - t c g a',
    map: ({ n, bbox: b }, f) => (n === 5 && b.max.y < 0.07 ? 'l' : f)
  },
  camaro: {
    source: 1313,
    angle: 180,
    center: [0.0515, -0.084, -0.1745],
    scale: [0.983, 1.005, 0.971],
    limit: 108000,
    slots: 'h t g c b p b -',
    map: ({ name }, f) => (/Spoiler|FrontSplitter|Canard|DivePlane/.test(name) ? '-' : f)
  },
  corvette: {
    source: 1273,
    angle: 180,
    center: [0, 0.349, 0.094],
    scale: [1, 1, 1],
    limit: 77000,
    slots: 'r p g c',
    map: ({ name }, f) => {
      if (/^(Rim_|Tire_|Bolt_|Brake)/.test(name)) return '-'
      if (/^Rear_headlight/.test(name)) return 't'
      if (/^Front_headlight001/.test(name)) return 'h'
      if (/^Front_headlight/.test(name)) return 'l'
      if (/lattice|bump_vipes|bump_wings|Circle_low|Side_windows_body|Front_bumper_low/.test(name)) return 'c'
      if (/Mirror_back/.test(name)) return 'm'
      return f
    }
  },
  amg: {
    source: 701,
    angle: 180,
    center: [0, 32.25, -8.6],
    scale: [0.986, 0.994, 1.008].map(n => n * 0.01),
    limit: 156000,
    slots: 'b a c p m b r b r b c c b a c b b r b b r b b b w m h w t - t a c',
    map: ({ n, bbox: b, name }, f) => {
      if ((n >= 33 && n <= 40) || (/^Object_\d+$/.test(name) && +name.split('_')[1] < 276)) return '-'
      if ((n === 24 || n === 27) && b.max.y < 93) return 'l'
      return f || 'r'
    }
  }
}
