export const exoticBodies = {
  r8: {
    source: 3731,
    angle: 180,
    center: [0, -0.413, 0.143],
    scale: [0.914, 0.898, 0.891],
    limit: 105000,
    slots: '- - m - p g b h a b c l l b t t t h i t d a m b b',
    map: ({ name, n }, f) => (/wheel/.test(name) && !name.includes('support') ? '-' : n === 17 ? 'd' : f)
  },
  turboS: {
    source: 3168,
    angle: 180,
    center: [-0.018, 0.892, 0.734],
    scale: [0.479, 0.494, 0.482],
    limit: 148000,
    slots: 'a p c b t t c m t d t t b g g b a m l b m b h b c m h m a a m b',
    map: ({ n, bbox: b }, f) =>
      n >= 32 ? '-' : n === 16 && b.max.z < -2 && b.min.y > 1 ? 'g' : n === 12 && b.min.z > 0 ? 'd' : f
  },
  one1: {
    source: 3374,
    angle: 205.58,
    center: [-0.011, 0.441, 0.042],
    scale: [0.747, 0.739, 0.753],
    limit: 132000,
    slots: 'c b c p c b g b c b -',
    map: ({ name }, f) =>
      /polySurface(231|183)_/.test(name)
        ? '-'
        : /^group2/.test(name)
          ? 't'
          : /^polySurface(65|12|13|7|19|17)_/.test(name)
            ? 'p'
            : /polySurface222/.test(name)
              ? 'l'
              : /pSphere23/.test(name)
                ? 'g'
                : f
  }
}
