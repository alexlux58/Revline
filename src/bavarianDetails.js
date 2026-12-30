// Styling envelopes relative to the front bumper. Real wheelbases and the
// loaded tire radius are supplied by specFor. Width excludes the mirrors.
export const bavarianDetails = {
  b7: {
    rim: [20, 20, 0, 0, 0.008, 0.006, 0xd1d6db, 0x434850],
    fit: [20, 20, 255, 295],
    shape: [5.268, 1.902, 1.478, 1.026, 0.289, 0.458, 0.674, 0.865],
    nose: 2.498,
    note: [
      'G12 ALPINA B7 xDrive',
      'Look for the long rear doors, bright vertical grille bars, fine coachlines and 20-spoke wheels. The body contours, badges and trim are modeled approximations.'
    ]
  },
  x6m: {
    rim: [21, 5, 0.193, 0.037, 0.017, 0.011, 0xa0a7b3, 0x171a1f],
    fit: [21, 22, 295, 315],
    shape: [4.948, 2.019, 1.694, 1.19, 0.28, 0.475, 0.575, 0.929],
    nose: 2.413,
    note: [
      'F96 X6 M Competition',
      'The sloping roof meets a short deck above four exhaust outlets. Slim arrow lights and black horizontal grille bars distinguish the facelift. The cabin and body details are simplified.'
    ]
  }
}
