// Hub midpoints in donor units. Revline supplies the wheels and brakes.
export const japanBodies = {
  miata: {
    source: 3774,
    angle: 180,
    center: [-160.831, 64.861, -95.181],
    scale: [0.01508, 0.0157, 0.0146],
    limit: 64000,
    slots: 'p c a m g g b m l - - -'
  },
  nsx: {
    source: 3074,
    angle: 180,
    center: [0, 0.7195, -0.8915],
    scale: [1.463, 1.466, 1.477],
    limit: 66000,
    slots: 'b p g b c t b l b m b - - - - m a b g l'
  },
  gt86: {
    source: 3864,
    angle: 180,
    center: [0, 0.196, -0.014],
    scale: [1.619, 1.709, 1.632],
    limit: 96000,
    slots: 'p l t b b a c - -'
  },
  z370: {
    source: 4011,
    angle: 180,
    center: [-11.974, 3.93, 24.73],
    scale: [0.0845, 0.084, 0.0857],
    limit: 78000,
    slots: 'b l t d b m l m a c g p m m t c c b'
  }
}
