// Offline piano for the historical editions listed in docs. Runs offline, with the optional built-in macOS instrument.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Buffer } from 'node:buffer'

const rate = 44100
const tau = Math.PI * 2

// Struck strings have stretched overtones. A pair of slightly detuned modes
// per partial produces beats. Upper partials decay faster than lower ones.
function strike(key, strength, seconds) {
  const hz = 440 * 2 ** ((key - 69) / 12)
  const n = Math.ceil(rate * seconds)
  const samples = new Float32Array(n)
  const stiffness = 0.00015 + 0.00021 * (hz / 550) ** 1.65 + 0.00013 * (80 / hz) ** 2
  const count = Math.min(49, Math.floor(12800 / hz))
  const brightness = 0.42 + strength * 0.58
  for (let p = 1; p <= count; p++) {
    const frequency = p * hz * Math.sqrt((1 + stiffness * p ** 2) / (1 + stiffness))
    if (frequency >= 14400) break
    // The soundboard resonates unevenly across the keyboard, so no two
    // notes have exactly the same spectrum or phase at the microphone.
    const board = 1 + 0.21 * Math.sin(frequency / 88) + 0.16 * Math.sin(frequency / 39)
    const weight =
      board *
      ((Math.sin((Math.PI * p) / 8.1) * 2.55) / p ** 1.12) *
      (0.29 + 0.71 * Math.min(1, frequency / 201)) *
      (0.79 + 0.42 * Math.exp(-(((frequency - 480) / 195) ** 2))) *
      Math.exp(-frequency / (3400 * brightness) - (p - 1) / (13 * brightness))
    const decay = 0.58 + hz / 800 + p * 0.13 + (frequency / 1280) ** 2
    for (const detune of [-0.00084, 0.00084]) {
      const step = (tau * frequency * (1 + detune)) / rate
      const damping = Math.exp((-decay * (detune > 0 ? 1.35 : 0.85)) / rate)
      const coefficient = 2 * Math.cos(step) * damping
      const damping2 = damping * damping
      const end = Math.min(n, Math.ceil((rate * 9) / decay))
      const phase = 1.9 * Math.sin(frequency / 135) + (detune > 0 ? 0.7 : -0.7)
      const amplitude = weight * (detune > 0 ? 0.4 : 0.6)
      let prev = Math.sin(phase - step) * amplitude
      let x = Math.sin(phase) * amplitude
      for (let i = 0; i < end; i++) {
        samples[i] += x
        const next = coefficient * x - damping2 * prev
        prev = x
        x = next
      }
    }
  }
  // Very short broadband hammer noise, deterministic per key for reproducible exports.
  let seed = 1234 + key
  let thump = 0,
    previous = 0,
    body = 0
  for (let i = 0; i < Math.min(rate / 5, n); i++) {
    const t = i / rate
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    thump = 0.83 * thump + 0.17 * (seed / 2147483648 - 1)
    previous += 0.21 * (thump - previous)
    body += 0.045 * (previous - body)
    const strikeNoise = 3.5 * body + 1.27 * (previous - body) + 0.37 * thump
    const hammer = Math.sin(tau * (132 - 830 * t) * t) * Math.exp(-t * 132)
    samples[i] =
      (1 - Math.exp(-t * 1210)) *
      (samples[i] * (1 + 0.74 * Math.exp(-t * 56)) + 1.3 * strikeNoise * Math.exp(-t * 140) + 0.52 * hammer)
  }
  return samples
}

function room(left, right) {
  const mono = Float32Array.from(left, (x, i) => (x + right[i]) / 2)
  // Early wall reflections followed by independent damped delay lines.
  for (const [channel, delays] of [
    [left, [739, 1357, 2309, 2621, 3079, 3469]],
    [right, [941, 1493, 2161, 2749, 3179, 3559]]
  ]) {
    for (const [k, delay] of delays.entries()) {
      const line = new Float32Array(delay)
      let filtered = 0
      for (let i = 0; i < mono.length; i++) {
        const slot = i % delay
        filtered += 0.63 * (line[slot] - filtered)
        line[slot] = mono[i] + (k < 2 ? 0 : 0.69) * filtered
        channel[i] += (k === 0 ? 0.122 : 0.073) * filtered
      }
    }
  }
}

// Each note is [onset in seconds, MIDI key, duration in seconds, velocity 1…127].
export function renderPiano(id, notes) {
  if (!/^[a-z0-9-]+$/.test(id) || !notes.length) throw new Error('Missing name or notes')
  let end = 0
  const longest = new Map()
  for (const [start, key, duration, velocity] of notes) {
    if (!(start >= 0 && key >= 21 && key <= 108 && duration > 0 && velocity > 0 && velocity <= 127)) {
      throw new Error(`Invalid note ${[start, key, duration, velocity]}`)
    }
    end = Math.max(end, start + duration)
    longest.set(key, Math.max(longest.get(key) || 0, duration + 0.55))
  }
  const size = Math.ceil(rate * (end + 1.42))
  const left = new Float32Array(size)
  const right = new Float32Array(size)
  if (process.env.APPLE_PIANO === '1') {
    const events = notes
      .flatMap(([t, key, duration, velocity]) => [
        [Math.round(t * rate), key, Math.round(velocity)],
        [Math.round((t + duration) * rate), key, 0]
      ])
      .sort((a, b) => a[0] - b[0])
    events.push([size, 60, 0])
    const backend = fileURLToPath(new URL('./classical-piano.swift', import.meta.url))
    const audio = execFileSync('swift', [backend], {
      input: JSON.stringify(events),
      maxBuffer: size * 8 + 4096
    })
    if (audio.length !== size * 8) throw new Error('Incomplete piano render')
    for (let i = 0; i < size; i++) {
      left[i] = audio.readFloatLE(i * 8)
      right[i] = audio.readFloatLE(i * 8 + 4)
    }
  } else {
    const keys = new Map()
    for (const [start, key, duration, velocity] of notes) {
      const layer = velocity >= 79 ? 1 : 0.5
      const name = key + '/' + layer
      if (!keys.has(name)) keys.set(name, strike(key, layer, longest.get(key)))
      const dry = keys.get(name)
      const offset = Math.round(start * rate)
      const release = Math.round(duration * rate)
      const length = Math.min(dry.length, release + Math.floor(rate * 0.55))
      const fall = Math.exp(-(key < 45 ? 16 : key < 76 ? 23 : 13) / rate)
      const pan = Math.min(0.75, Math.max(0.25, 0.5 + (key - 60) / 150))
      const gl = Math.sqrt(1 - pan)
      const gr = Math.sqrt(pan)
      let gain = (velocity / 100) ** 1.48 * (key > 74 ? 1 - (key - 74) * 0.013 : 1)
      for (let i = 0; i < length; i++) {
        if (i >= release) gain *= fall
        left[offset + i] += dry[i] * gain * gl
        right[offset + i] += dry[i] * gain * gr
      }
    }
  }
  room(left, right)
  const pcm = Buffer.alloc(size * 8)
  for (let i = 0; i < size; i++) {
    const fade = Math.min(1, (size - i - 1) / (0.38 * rate))
    pcm.writeFloatLE(left[i] * 0.12 * fade, i * 8)
    pcm.writeFloatLE(right[i] * 0.12 * fade, i * 8 + 4)
  }
  const file = fileURLToPath(new URL(`../public/art/radio-${id}.mp3`, import.meta.url))
  execFileSync(
    process.env.FFMPEG || 'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-af',
      'loudnorm=I=-16:TP=-1.5:LRA=11',
      '-ar',
      String(rate),
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '128k',
      file
    ],
    { input: pcm }
  )
  console.log(`${id} · ${notes.length} notes · ${(size / rate).toFixed(2)} s`)
}
