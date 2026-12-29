// Rimsky-Korsakov, Tsar Saltan, Act III. Bessel plate 4849, pp. 159,161–162.
// The jump from rehearsal 156 to 159, octave choices and thinner piano
// voicings are for this game performance. See docs/flight.md.
import { renderPiano } from './classical-piano.mjs'

const notes = []
let time = 0.055,
  bar = 0
const chromatic = [64, 63, 62, 61, 62, 61, 60, 59]
const turn = [64, 63, 62, 61, 60, 65, 64, 63]
const climb = [64, 63, 62, 61, 60, 61, 62, 63]
const step = [60, 61, 62, 63, 64, 65, 64, 62]
const rise = [60, 61, 62, 63, 64, 66, 67, 68]
const higher = (line, semitones) => line.map(key => key + semitones)
const Am = [45, 52, 60],
  E = [52, 56, 59],
  Dm = [53, 57, 62],
  A7 = [52, 55, 57, 61]

// Each group spans one bar in 2/4. A zero holds the preceding key.
function play(line, bass, second, velocity, bpm = 152, offbeat = []) {
  if (line.length !== 8) throw new Error('Expected eight sixteenth-note slots')
  const tick = 15 / (bpm + Math.sin(bar * 0.46) * 1.85)
  line.forEach((key, i) => {
    if (!key) return
    let span = 1
    while (line[i + span] === 0) span++
    const accent = [5, 0, 1, -2, 3, 0, 1, -2][i] + Math.sin(3.89 * bar + 2.72 * i) * 2.7
    notes.push([
      time + tick * i + Math.sin(bar * 8 + i) * 0.0019,
      key,
      tick * (span - 0.1),
      velocity + accent
    ])
  })
  for (const [slot, keys] of [[0, bass], [4, second], ...offbeat]) {
    keys?.forEach((key, i) => {
      notes.push([time + tick * slot + 0.002 * i, key, tick * 1.48, velocity * 0.73 + (i ? 0 : 4)])
    })
  }
  time += tick * 8
  bar++
}

// Printed p.159, rehearsal 156, ending immediately before the Swan's entry.
play(higher(chromatic, 24), [50, 54, 57, 60], null, 100, 144)
play([84, 83, 82, 81, 80, 79, 78, 77], null, null, 91, 145)
play(higher(chromatic, 12), [40, 47, 50, 56], null, 84, 147)
play([72, 71, 70, 69, 68, 67, 66, 65], null, null, 77, 148)
play(chromatic, null, null, 67, 149)
play(chromatic, null, null, 60, 150)

function theme(octave, dynamic) {
  const line = (pattern, offset = 0) => higher(pattern, octave + offset)
  const response = octave ? [42, 50, 57] : E
  play(line(turn), Am, null, dynamic)
  play(line(climb), Am, response, dynamic + 4)
  play(line(turn), Am, null, dynamic + 3)
  play(line(climb), Am, response, dynamic + 7)
  play(line(chromatic), Am, octave ? [52, 55, 62] : [52, 55, 57], dynamic + 10)
  play(line(step), [52, 57], [50, 52, 56, 59], dynamic + 12)
  play(line(chromatic), octave ? [48, 57, 64] : [47, 50, 57], octave ? [52, 55, 62] : [52, 57], dynamic + 10)
  play(line(rise), [52, 57, 60], [50, 52, 56, 59], dynamic + 13)
  play(
    line(turn, 5),
    octave ? [49, 57, 64] : [49, 55, 57],
    octave ? [50, 57, 65] : [50, 53, 57],
    dynamic + 15
  )
  play(line(climb, 5), octave ? [50, 57, 65] : Dm, octave ? [43, 55, 62] : [50, 55, 59], dynamic + 13)
  play(line(turn, 5), octave ? [50, 57, 65] : Dm, null, dynamic + 11)
  play(line(climb, 5), octave ? [50, 57, 65] : Dm, octave ? [43, 55, 62] : [50, 55, 59], dynamic + 14)
  play(line(chromatic, 5), octave ? [50, 57, 65] : Dm, octave ? [42, 55, 62] : [55, 58, 62], dynamic + 12)
  play(line(step, 5), octave ? [45, 53, 62] : Dm, octave ? [43, 49, 52, 57] : A7, dynamic + 11)
  play(
    line(octave ? climb : chromatic, 5),
    octave ? [40, 47, 57] : Dm,
    octave ? [47, 50, 53, 57] : [50, 55, 58],
    dynamic + 14
  )
  play(
    octave ? [81, 83, 84, 86, 88, 89, 88, 87] : line(step, 5),
    octave ? [47, 50, 57] : [50, 53, 57],
    octave ? [45, 48, 54, 57] : [49, 52, 55, 57],
    dynamic + 18
  )
}
theme(0, 57)
// Printed p.161, rehearsal 159. Omit the separate vocal line.
theme(12, 73)

// Printed p.162, the two different endings feed the repeat and rehearsal 160.
const lowerA = [44, 50, 55]
const Gsharp = [52, 56, 59, 60]
const smallRun = [68, 69, 70, 71, 72, 73, 74, 75]
for (let pass = 0; pass < 2; pass++) {
  for (let i = 0; i < 2; i++) {
    play(higher(turn, 24), Am, null, 94 + pass * 3 - i * 2, 157, [[2, [52, 60]]])
    play(higher(climb, 24), Am, lowerA, 89 + pass * 3 + i, 157)
  }
  play([88, 0, 68, 69, 70, 71, 72, 73], Am, [69], 79, 155, [[6, [65]]])
  play([74, 73, 72, 71, 72, 71, 70, 69], [52, 57, 62], [62], 79, 155, [
    [2, [57]],
    [6, [65]]
  ])
  play(smallRun, [52, 60, 69], null, 82, 155)
  play([76, 77, 76, 75, 76, 77, 76, 74], Gsharp, null, 86, 155)
  play([76, 0, 68, 69, 70, 71, 72, 73], [57, 60, 64], [69], 81, 155, [[6, [65]]])
  play([74, 73, 72, 71, 72, 71, 70, 69], [52, 57, 62], [62], 79, 155, [
    [2, [57]],
    [6, [65]]
  ])
  play(smallRun, [52, 60, 69], null, 82, 155)
  play(pass ? [76, 77, 76, 75, 76, 78, 79, 80] : [76, 78, 80, 81, 83, 84, 86, 88], Gsharp, null, 90, 156)
}

// Rehearsal 160. Carry the small clarinet and flute cues on the piano.
play(higher(chromatic, 17), [57, 60, 64], [57, 61, 67], 96, 153)
play([77, 76, 75, 74, 73, 72, 71, 70], [57, 62, 65], null, 89, 152)
play(higher(chromatic, 5), [45, 48, 52], [45, 49, 57], 81, 150)
play([65, 64, 63, 62, 61, 60, 59, 58], [45, 52, 55], null, 72, 148)
play([57, 58, 57, 56, 57, 58, 57, 55], [45, 57], [58], 68, 147, [
  [5, [54]],
  [6, [58]],
  [7, [54]]
])
play([57, 58, 57, 56, 57, 0, null, null], [57], [54], 66, 146, [
  [2, [56]],
  [6, [53]]
])
play([64, 65, 64, 63, 64, 65, 64, 62], [52, 64], [49], 68, 146, [
  [5, [52]],
  [6, [49]],
  [7, [52]]
])
play([64, 65, 64, 63, 64, 0, null, null], [52], [45, 48], 69, 145, [
  [2, [47, 48]],
  [6, [43, 48]]
])
play([67, null, null, null, 52, 53, 54, 55], [45, 52, 57, 60, 64], null, 58, 144)
play([56, 57, 58, 59, 60, 61, 62, 63], null, null, 64, 145)
play([64, 65, 66, 67, 68, 69, 70, 71], [45, 48, 52, 57], null, 73, 149)
play([72, 73, 74, 75, 76, 78, 79, 80], [45, 48, 52, 57], null, 82, 153)
play([81, 0, null, null, null, null, null, null], [45, 48, 52, 57], null, 91, 147)
play([69, null, null, null, null, null, null, null], [57, 60, 64], null, 81, 137)
play([57, null, null, null, null, null, null, null], [33, 45], null, 84, 132)

renderPiano('flight', notes)
