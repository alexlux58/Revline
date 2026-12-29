// Public domain. Franz Liszt, Rhapsodie hongroise No 2, Senff (Leipzig, 1851),
// plate 26, printed pp. 10–12. Piano reduction from the Ruth Dana scan, IMSLP #67715.
// Condensed repeats, register changes, a closing F-sharp cadence and dynamics for radio.
import { renderPiano } from './classical-piano.mjs'
const notes = []
let time = 0.12,
  bpm = 149
const oct = n => [n, n + 12]
const F = [42, [54, 58, 61], 37, [54, 58, 61]]
const C = [37, [53, 56, 61], 32, [53, 56, 61]]
const F7 = [42, [52, 58, 61], 37, [52, 58, 61]]
const B = [35, [51, 54, 59], 42, [51, 54, 59]]
const D = [39, [51, 55, 58], 34, [51, 55, 58]]
const G = [44, [51, 56, 59], 39, [51, 56, 59]]
function bar(right, left, level, hold = 0) {
  const step = 60 / bpm / 4
  function hand(seq, weight) {
    for (const [i, n] of seq.entries())
      if (n != null) {
        const at = (i * 8) / seq.length
        const slots = 8 / seq.length
        const accent = at === 0 ? 5 : at === 4 ? 3 : at % 2 === 0 ? 0 : -7
        const pitches = [n].flat()
        pitches.forEach((p, j) =>
          notes.push([
            time + at * step + j * 0.002,
            p,
            hold && i === seq.length - 1 ? hold : step * slots * (at === 4 ? 1.22 : 0.89),
            Math.round(level * weight + accent - (pitches.length - 1 - j) * 5)
          ])
        )
      }
  }
  hand(right, 1)
  hand(left, 0.91)
  time += 8 * step
}
// Tempo giusto, vivace. Accented octaves and clipped offbeat chords.
const theme = [
  [[72, 73, 71, 73], F],
  [[72, 73, 71, 73], F],
  [[72, 73, 70, 73], C],
  [[72, 73, 70, 75], C],
  [[72, 73, 75, 76], F7],
  [[72, 73, 75, 76], F7],
  [[75, 76, 78, 76], B],
  [[75, 76, 78, 76], B]
]
for (const gain of [95, 73]) {
  theme.forEach(([ns, chord], i) => {
    const [a, b, c, d] = ns.map(oct)
    bar([a, null, b, null, c, null, null, d], chord, gain + (i % 2 ? -4 : 2))
  })
}
const fall = [
  [71, 80],
  [68, 78],
  [66, 75],
  [65, 71]
]
for (let i = 0; i < 2; i++) {
  bar(fall, C, 76)
  bar([...fall].reverse(), C, 81)
  bar(fall, C, 86)
  bar([[66, 75], [68, 77], [70, 78], null], F, 89)
}
// Più mosso. Pulsing upper C-sharp over the moving inner voice, in a lower octave.
bpm = 164
const broken = seq => seq.flatMap(n => [n, 85])
for (const gain of [74, 67]) {
  bar(broken([72, 73, 71, 73]), F, gain)
  bar(broken([72, 73, 71, 73]), [54, [66, 70], 49, [66, 70]], gain)
  bar(broken([72, 73, 71, 73]), F, gain)
  bar(broken([72, 73, 71, 73]), [54, [66, 70], 49, [66, 70]], gain)
  bar(broken([70, 73, 78, 73]), F, gain)
  bar(broken([75, 71, 68, 71]), C, gain)
  bar(broken([75, 71, 78, 75]), F, gain)
  bar(broken([73, 70, 69, 70]), [42, [49, 54], 37, [49, 54]], gain)
  bar(broken([73, 70, 78, 73]), F, gain)
}
const runA = [[70, 73], 85, [71, 75], 85, [70, 73], 85, [71, 75], 85]
const runB = [[73, 78], 85, [75, 80], 85, [73, 78], 85, [75, 80], 85]
for (let n = 0; n < 2; n++) {
  bar(runA, [null, 49, null, 52], 78)
  bar(runA, [null, 54, null, 52], 79)
  bar(runB, [null, 54, 53, 52], 82)
  bar(runB, [null, 50, 48, 47], 85)
}
bar(runA, C, 89)
bar([[70, 73], 85, [71, 75], 85, [66, 70, 73], null, null, null], F, 91)
bar(runB, F, 92)
bar([[73, 78], 85, [75, 80], 85, [70, 73, 78], null, null, null], C, 94)
// Printed p. 12, ascending staccato answer, first in single notes, then in harmony.
bpm = 151
for (const doubled of [false, true]) {
  const chords = [F, F, C, C, F7, F7, B, B]
  const phrases = [
    [85, null, 75, null],
    [75, 76, 78, 75],
    [92, null, 75, null],
    [75, 76, 78, 75],
    [75, 76, 78, 80],
    [82, 83, 85, 87],
    [87, 85, 87, 88],
    [90, 88, 90, 87]
  ]
  phrases.forEach((seq, i) => {
    bpm += 2.1
    bar(
      seq.map(n => (doubled && n ? [n - 7, n] : n)),
      chords[i],
      75 + i * 2 + (doubled ? 5 : 0)
    )
  })
}
for (let n = 0; n < 2; n++) {
  bar([87, null, [66, 75], null], B, 100)
  bar(
    [
      [66, 75],
      [68, 77],
      [70, 78],
      [66, 75]
    ],
    B,
    91
  )
  bar([85, null, [65, 73], null], C, 98)
  bar(
    [
      [65, 73],
      [66, 75],
      [68, 77],
      [65, 73]
    ],
    C,
    94
  )
  bar(
    [
      [64, 71],
      [66, 73],
      [68, 75],
      [70, 76]
    ],
    F7,
    89
  )
  bar(
    [
      [68, 75],
      [70, 77],
      [71, 78],
      [73, 80]
    ],
    B,
    96
  )
  bar(
    [
      [73, 80],
      [75, 82],
      [77, 83],
      [78, 85]
    ],
    D,
    98
  )
  bar(
    [
      [77, 83],
      [78, 85],
      [80, 87],
      [77, 83]
    ],
    G,
    101
  )
}
bar([72, 73, 71, 73].map(oct), F, 97)
bar([72, 73, 70, 73].map(oct), C, 98)
bpm = 141
bar([[66, 70, 73], null, [70, 73, 78], null], [30, 42, 37, 49], 104)
bar([null, [73, 78, 82, 85]], [null, [30, 42, 54]], 109, 1.6)
renderPiano('liszt', notes)
