// All pulse positions span two crank revolutions. Timing and resonances are
// sound-design parameters, not measured firing orders or exhaust dimensions.
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const tau = 2 * Math.PI
const layouts = {
  I4: '0000',
  I6: '000000',
  V6: '010101',
  V8: '01011010',
  V10: '0101010101',
  V12: '010101010101',
  F4: '0110',
  F6: '010101'
}
export function voiceFor(spec) {
  const { id, name } = spec.engine
  const layout =
    spec.engine.layout || (id === 'whipple' ? 'V8' : name.match(/(?:V|I)(?:10|8|6|4)/)?.[0] || 'V6')
  const banks = layouts[layout]
  const litres = Number(name.match(/([0-9.]+)L/)?.[1]) || 7
  const deep = ['suv', 'truck'].includes(spec.body)
  const character = [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 997, 0) / 997
  const bark = (deep ? 0.86 : 1) * (1.38 - 0.085 * litres + 0.18 * character)
  // Approximate anchors from the dominant frequencies in the processed clips.
  const bands = []
  // These engines use the procedural model alone in the portfolio edition.
  if (['vr38', 'vr38n', 'rb26'].includes(id) || ['I4', 'F4'].includes(layout))
    return { layout, banks, bark, character, bands }
  if (layout === 'V12') bands.push(['r8-mid', 2410], ['pull', 6860])
  else if (layout === 'F6') bands.push(['v6', 760], ['dyno', 3070], ['pull', 6780])
  else if (id.startsWith('s58')) bands.push(['v6', 686], ['boost', 5000], ['pull', 7500])
  else if (layout === 'V10') bands.push(['r8-mid', 2769])
  else if (layout === 'V8') {
    if (/^(hemi|trx|hellephant)/.test(id)) bands.push(['ram', 811])
    else if (['coyote', 'raptorr', 'whipple'].includes(id)) bands.push(['mustang', 1875])
    else if (['s63', 'n63b7', 's68'].includes(id)) bands.push(['m6', 1552], ['amg', 2687])
    else if (id === 'lt1' || id === 'lt2') bands.push(['v8', 1200])
    else bands.push(['v8', 1200], ['amg', 2687])
    bands.push(['ford', 4500])
  } else bands.push(['v6', 686], ['dyno', 3200], ['boost', 5000], ['pull', 7500])
  return { layout, banks, bark, character, bands }
}

// A bank contains 24 complete four-stroke cycles at 2400 RPM.
// Each cylinder excites a decaying pressure pulse and a shorter reflection.
// Small variations break up the rigid sustained tone of a periodic oscillator.
function combustion(ctx, voice, bank) {
  const { layout, banks, bark, character } = voice
  const buffer = ctx.createBuffer(1, 57600, 48000)
  const data = buffer.getChannelData(0)
  const count = banks.length
  for (let cycle = 0; cycle < 24; cycle++) {
    for (let i = 0; i < count; i++) {
      if (+banks[i] !== bank) continue
      const delay = layout === 'V10' && i % 2 ? 0.025 : 0
      const angle = i / count + delay
      const pos = Math.round((cycle + angle) * 2400 + bank * 31 + Math.random() * 10)
      const force = 0.72 + 0.26 * Math.random() + 0.11 * Math.sin(i * 7 + character * 5)
      const pitch = bark * (1 + 0.04 * Math.cos(i * 2 + bank))
      let turbulence = 0
      for (let k = 0; k < 1350; k++) {
        const t = k / 48000
        turbulence = 0.64 * turbulence + 0.36 * (Math.random() * 2 - 1)
        const pulse =
          Math.sin(tau * 112 * t * pitch) * Math.exp(-240 * t) +
          0.65 * Math.sin(tau * 307 * t * pitch) * Math.exp(-430 * t) +
          (0.37 * Math.sin(tau * 745 * t * pitch) + turbulence * 0.64) * Math.exp(-720 * t)
        data[(pos + k) % data.length] += force * pulse
        data[(pos + k + 155 + bank * 26) % data.length] -= 0.33 * force * pulse
      }
    }
  }
  return buffer
}

// Imported field recordings may start mid-pulse or have low microphone gain.
// Blend the tail into the head over 35 ms, then loop over the shortened clip.
function prepareLoop(buffer) {
  const fade = Math.min(Math.round(buffer.sampleRate * 0.035), Math.floor(buffer.length / 4))
  const length = buffer.length - fade
  let energy = 0,
    count = 0
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < fade; i++) {
      const mix = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade)
      data[i] = mix * data[i] + (1 - mix) * data[length + i]
    }
    for (let i = 0; i < length; i += 16) {
      energy += data[i] * data[i]
      count++
    }
  }
  return { end: length / buffer.sampleRate, level: clamp(0.17 / Math.sqrt(energy / count + 1e-9), 0.2, 5) }
}

const silent = { volume() {}, update() {}, close() {} }
export function engineAudio(spec, on, custom) {
  if (!on || !globalThis.AudioContext) return silent
  let ctx
  try {
    ctx = new AudioContext()
  } catch {
    return silent
  }
  let closed = false
  const set = (param, value, lag = 0.032) => param.setTargetAtTime(value, ctx.currentTime, lag)
  function gain(dest, level = 0) {
    const bus = ctx.createGain()
    bus.gain.value = level
    bus.connect(dest)
    return bus
  }
  function filter(dest, type, hz, q = 0.7) {
    const fx = ctx.createBiquadFilter()
    fx.type = type
    fx.frequency.value = hz
    fx.Q.value = q
    fx.connect(dest)
    return fx
  }
  function stereo(dest, side) {
    const pan = ctx.createStereoPanner()
    pan.pan.value = side
    pan.connect(dest)
    return pan
  }
  function loop(buffer, dest, offset = 0, end = buffer.duration) {
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    src.loopEnd = end
    const level = gain(dest)
    src.connect(level)
    src.start(0, offset)
    return (rate, volume) => {
      set(src.playbackRate, rate, 0.021)
      set(level.gain, volume)
    }
  }
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -12
  limiter.knee.value = 8
  limiter.ratio.value = 5
  limiter.attack.value = 0.002
  limiter.release.value = 0.12
  const master = gain(ctx.destination, 0.72)
  limiter.connect(master)
  const cabin = filter(limiter, 'lowpass', 14800)
  const out = filter(cabin, 'highpass', 30)
  // Two quiet early reflections off the sides of a city street.
  const returnBus = gain(out)
  const wallBus = []
  for (const side of [-1, 1]) {
    const wall = ctx.createDelay(0.25)
    wall.delayTime.value = side < 0 ? 0.056 : 0.092
    wall.connect(filter(stereo(returnBus, side * 0.77), 'lowpass', 1950))
    wallBus.push(wall)
  }
  const noise = ctx.createBuffer(1, 96000, 48000)
  const random = noise.getChannelData(0)
  for (let i = 0; i < random.length; i++) random[i] = Math.random() * 2 - 1

  function hiss(dest, hz, q) {
    const band = filter(dest, 'bandpass', hz, q)
    const run = loop(noise, band, Math.random())
    return (amount, frequency = hz) => {
      run(1, amount)
      set(band.frequency, frequency)
    }
  }
  function burst(hz, q, strength, decay, pan = 0, delay = 0) {
    const start = ctx.currentTime + delay
    const level = gain(stereo(out, pan))
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.connect(filter(level, 'bandpass', hz, q))
    level.gain.setValueAtTime(0, start)
    level.gain.linearRampToValueAtTime(strength, start + 0.003)
    level.gain.exponentialRampToValueAtTime(0.0001, start + decay)
    src.start(start, Math.random(), decay)
  }
  const voice = voiceFor(spec)
  const motor = gain(out)
  wallBus.forEach(wall => motor.connect(wall))
  const pipes = filter(motor, 'lowpass', 650)
  const dual = voice.banks.includes('1')
  const left = combustion(ctx, voice, 0)
  const banks = [loop(left, dual ? stereo(pipes, -0.36) : pipes)]
  if (dual) banks.push(loop(combustion(ctx, voice, 1), stereo(pipes, 0.36)))
  const samples = []
  const local = /^(blob:|data:audio\/)/i.test(custom?.url) && Number(custom.rpm) > 0
  async function sample(url, rpm, personal = false) {
    try {
      const response = await fetch(url)
      if (!response.ok || closed) return
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      if (closed || !buffer.duration) return
      const { end, level } = personal ? prepareLoop(buffer) : { level: 1 }
      samples.push({ rpm, personal, level, run: loop(buffer, pipes, 0, end) })
    } catch {
      // Native combustion remains available offline or on unsupported codecs.
    }
  }
  for (const [name, rpm] of voice.bands) {
    const file = 'engine-' + name + '.wav'
    sample(globalThis.revlineAssets?.[file] || './art/' + file, rpm)
  }
  if (local) sample(custom.url, Number(custom.rpm), true)

  const road = hiss(out, 205, 0.72),
    wind = hiss(out, 1000, 0.75),
    airLeft = hiss(stereo(out, -0.83), 620, 0.84),
    airRight = hiss(stereo(out, 0.83), 620, 0.84),
    rubber = hiss(out, 1190, 14)
  const intake = hiss(motor, 950, 1.2),
    rattle = hiss(out, 2250, 3)
  const turbo = spec.induction === 'turbo'
  const boosted = turbo || spec.induction === 'supercharged'
  const spool = hiss(motor, 2250, 6)
  const whine = gain(motor)
  const rotor = ctx.createOscillator()
  rotor.connect(whine)
  rotor.start()

  // Two nearest sources. Preserve a voice's position when distances cross.
  // Civilian inline four, Supra and M3 straight six, Mustang V8. Use
  // separate banks for passing sources so they never copy the player.
  const others = [
    { id: 'traffic', name: '2.0L I4' },
    { id: 'b58', name: '3.0L I6' },
    { id: 'coyote', name: '5.0L V8' },
    { id: 's58', name: '3.0L I6' }
  ].map(engine => {
    const profile = voiceFor({ engine })
    const bank = combustion(ctx, profile, 0)
    if (profile.layout === 'V8') {
      const one = bank.getChannelData(0),
        two = combustion(ctx, profile, 1).getChannelData(0)
      for (let i = 0; i < one.length; i++) one[i] = (one[i] + two[i]) * 0.72
    }
    return bank
  })
  const passing = [0, 0.5].map(t => {
    const pan = stereo(out, 0)
    const layers = [...others, left].map(bank => loop(bank, pan, t))
    return {
      pan,
      who: null,
      run(rate, volume, type) {
        for (let i = 0; i < layers.length; i++) layers[i](rate, i === type ? volume : 0)
      }
    }
  })
  function traffic(v, cars) {
    const right = Math.cos(v.yaw),
      forward = Math.sin(v.yaw)
    const close = []
    for (const car of cars) {
      if (car.hidden || car === v) continue
      const dx = car.x - v.x,
        dz = car.z - v.z,
        d = Math.hypot(dx, dz)
      if (d > 0 && d < 48) close.push({ car, dx, dz, d })
    }
    close.sort((a, b) => a.d - b.d)
    close.length = Math.min(close.length, passing.length)
    for (const source of passing) {
      if (!close.some(p => p.car === source.who)) source.who = null
    }
    for (const p of close) {
      const { car, d, dx, dz } = p
      const source = passing.find(s => s.who === car) || passing.find(s => !s.who)
      source.who = car
      const lateral = (dx * right - dz * forward) / d
      const radial =
        ((dx * Math.sin(car.yaw) + dz * Math.cos(car.yaw)) * car.speed -
          (dx * forward + dz * right) * v.speed) /
        d
      const civilian = car.kind === 'civilian'
      const revs = car.rpm || (civilian ? 900 + car.speed * 91 : Math.min(6500, 900 + car.speed * 155))
      set(source.pan.pan, clamp(lateral, -1, 1))
      source.run(
        ((revs / 2400) * 343) / (343 + clamp(radial, -105, 105)),
        ((civilian ? 0.115 : 0.21) * (1 - d / 48)) / (1 + d * 0.14),
        civilian ? 0 : car.spec ? 4 : 1 + (car.index ?? 0)
      )
    }
    for (const source of passing) if (!source.who) source.run(1, 0)
  }

  let prevLoad = 0,
    gear,
    serial
  return {
    update(v, input = {}, cars = [], cockpit = false, city = false, wet = false) {
      if (closed) return
      set(cabin.frequency, cockpit ? 2780 : 14800, 0.065)
      set(returnBus.gain, city ? (cockpit ? 0.045 : 0.115) : 0.009, 0.075)
      const reverse = v.gear < 0 && input.mode !== 'h' && input.mode !== 'sequential'
      const gas = clamp(v.throttle ?? ((reverse ? input.brake : input.throttle) || 0))
      const speed = Math.abs(v.speed)
      const rpm = v.rpm || 800
      const rev = clamp(rpm / spec.redline)
      const load = v.driveCut ? 0 : gas
      const damage = clamp(v.damage || 0)
      const pulse = 1 + (0.003 + damage * 0.014) * Math.sin(ctx.currentTime * 27)
      const limiterCut = rev > 0.996 && Math.sin(ctx.currentTime * 97) > 0
      set(motor.gain, (0.32 + 0.12 * rev + 0.47 * load) * (limiterCut ? 0.42 : v.driveCut ? 0.61 : 1), 0.017)
      set(pipes.frequency, (710 + rev * 1270 + load * 3200) * voice.bark)
      const override = samples.some(s => s.personal)
      let power = 0
      for (const s of samples) {
        s.weight = s.personal ? 1 : override ? 0 : clamp(1 - Math.abs(Math.log2(rpm / s.rpm)) * 0.68)
        power += s.weight * s.weight
      }
      for (const s of samples) {
        const level = s.weight / Math.sqrt(Math.max(0.2, power))
        s.run(clamp(rpm / s.rpm, 0.15, 8), s.level * level * (s.personal ? 1.16 : 1.12))
      }
      for (const run of banks)
        run((rpm / 2400) * pulse, (override ? 0.105 : 0.55 - 0.37 * clamp(power * 1.7)) * (dual ? 0.9 : 1))
      intake(0.05 + load * (0.16 + 0.19 * rev), 660 + voice.bark * rev * 1230)
      const pressure = clamp((rev - 0.17) * 1.5) * load
      spool(boosted ? pressure * (turbo ? 0.23 : 0.13) : 0, 1500 + rev * 1970)
      set(
        rotor.frequency,
        turbo ? 940 + rev * 2670 : rpm * (0.17 + 0.045 * voice.character),
        turbo ? 0.13 : 0.028
      )
      set(whine.gain, boosted ? (turbo ? 0.0085 : 0.045) * pressure : 0, turbo ? 0.11 : 0.03)
      road((wet ? 0.51 : 0.38) * clamp(speed / 50), (wet ? 360 : 120) + speed * 3)
      // Broad stereo rush builds with road speed, independent of shifting.
      const flow = clamp(speed / 59)
      wind(0.25 * flow ** 1.48, 680 + 610 * flow)
      const buffeting = 0.16 * flow ** 1.8
      const bank = clamp((v.ay || 0) * 0.025, -0.27, 0.27)
      airLeft(buffeting * (1 + bank), 310 + 450 * flow)
      airRight(buffeting * (1 - bank), 325 + 485 * flow)
      const slip = Math.max(Math.abs(v.slipFront || 0), Math.abs(v.slipRear || 0))
      const skid = Math.max(
        clamp((slip - 0.055) * 9),
        v.abs ? 0.52 : 0,
        v.traction ? 0.205 : 0,
        input.handbrake ? 0.9 : 0
      )
      rubber(skid * clamp(speed / 6) * 0.97, 1030 + skid * 310 + Math.sin(ctx.currentTime * 33) * 55)
      rattle(damage * (0.045 + 0.17 * rev + 0.06 * Math.sin(ctx.currentTime * 63)))
      if (gear !== undefined && gear !== v.gear) {
        burst(147, 0.9, 1.2, 0.15)
        burst(1400, 1, 0.19, 0.075)
      }
      if (prevLoad - load > 0.55 && rev > 0.45) {
        if (turbo) burst(2700, 1.25, 0.5 * rev, 0.56)
        burst(122, 0.8, 1.3 * rev, 0.21, -0.25, 0.043)
      }
      gear = v.gear
      prevLoad = load
      const hit = v.impact
      if (hit && hit.serial !== serial) {
        serial = hit.serial
        const side = hit.side * 0.72,
          strength = clamp(hit.severity + 0.06 + hit.impact * 0.01)
        burst(hit.end < 0 ? 94 : 123, 0.74, 2 + strength * 6, 0.22 + strength * 0.45, side)
        burst(
          hit.kind === 'barrier' ? 1400 : 760,
          0.65,
          0.24 + strength * 1.45,
          0.18 + strength * 0.32,
          side,
          0.012
        )
        if (strength > 0.28) burst(3350, 1.3, 0.62 * strength, 0.64, side, 0.062)
      }
      traffic(v, cars)
    },
    volume(x) {
      if (closed) return
      set(master.gain, clamp(x) * 0.72, 0.012)
      if (x && ctx.state === 'suspended') ctx.resume().catch(() => {})
    },
    close() {
      if (closed) return
      closed = true
      ctx.close().catch(() => {})
    }
  }
}
