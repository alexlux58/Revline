// The 570S donor has turned front tires. Remove the complete original
// rolling gear by component before fitting the game’s steering pivots.
export const euroBodies = {
  '570s': {
    source: 3936,
    angle: 180,
    center: [0, -0.279, 0.16],
    scale: [0.918, 0.895, 0.906],
    limit: 108000,
    slots: 'c b r b r m - r - a p c c d w g m b t c l h',
    map: ({ name, n, bbox: b }, f) => {
      const k = Number(name.replace('Object_', ''))
      if ((k >= 18 && k <= 40) || (k >= 146 && k <= 159)) return '-'
      if (n === 14 && b.max.y < 0.21) return 'l'
      if (k === 132) return 'c'
      return f
    }
  },
  svj: {
    source: 3090,
    angle: 180,
    center: [0, 0.341, 0.1145],
    scale: [1.02, 1.016, 1.013],
    limit: 112000,
    slots: '- p c r m - g a l b r a r b a - - - a h - - - - - - l d d t'
  },
  db11: {
    source: 3555,
    angle: 0,
    center: [0, 0.327, 0.018],
    scale: [1, 1.034, 1.001],
    limit: 115000,
    slots:
      'c b a m d l h h h t d d t m - p r i - - - - - b r r - a c b w r b b a a o b m b b b a i r r b a r a',
    map: ({ name, n, bbox: b }, f) =>
      /^(Front|Rear)_(Right|Left)_Wheel/.test(name) ? '-' : n === 30 && b.max.y < 0.69 ? 'l' : f
  }
}
