// Make a review clip from the game simulation at fixed time steps. Requires
// the dev server and an FFmpeg binary with libx264. No external media.
import { chromium } from 'playwright'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const ff = process.env.FFMPEG || 'ffmpeg',
  fps = 60
const dir = mkdtempSync(join(tmpdir(), 'revline-review-'))
const clips = [
  { city: 'la', id: 'gtr', time: 4.5, mode: 0, lead: 0.1 },
  { city: 'santamonica', id: 'supra', time: 3.75, mode: 3, lead: 1.8 },
  { city: 'sf', id: 'm3', time: 5.25, mode: 3, lead: 0.5, turn: true },
  { city: 'nyc', id: 'gtr', time: 4.5, mode: 3, lead: 1, wet: true },
  { city: 'miami', id: 'hellcat', time: 4.5, mode: 0, lead: 2.75, hit: true }
]
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader']
})
let movie
try {
  console.log('Review directory', dir)
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/frame.html', r =>
    r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><body style="margin:0;background:black"><div id="root" style="height:100vh"><div class="hudui" style="display:none"></div></div>'
    })
  )
  await page.goto('http://127.0.0.1:5173/frame.html')
  const raw = join(dir, 'launch.pcm'),
    video = join(dir, 'shots.mp4')
  const segments = []
  movie = spawn(
    ff,
    [
      '-v',
      'error',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-framerate',
      String(fps),
      '-i',
      '-',
      '-an',
      '-vcodec',
      'libx264',
      '-crf',
      '18',
      '-preset',
      'veryfast',
      '-pix_fmt',
      'yuv420p',
      video
    ],
    { stdio: ['pipe', 'ignore', 'inherit'] }
  )
  const done = once(movie, 'close')
  for (const clip of clips) {
    console.log('Rendering', clip.city)
    const frames = clip.time * fps
    await page.evaluate(
      async ({ clip, frames, fps }) => {
        const { preloadMedia } = await import('/src/media.js')
        await preloadMedia(clip.city)
        const { createHeat } = await import('/src/heat.js')
        const { specFor } = await import('/src/catalog.js')
        const { carById } = await import('/src/economy.js')
        const { setup, racePlan } = await import('/src/events.js')
        const { createView } = await import('/src/view.js')
        const { engineAudio, voiceFor } = await import('/src/engineAudio.js')
        const spec = specFor(carById(clip.id)),
          plan = racePlan(
            setup({ id: clip.city, level: 2, wet: clip.wet, mode: clip.hit || clip.turn ? 'solo' : 'ai' }),
            spec
          )
        const heat = createHeat(spec, plan, false),
          { player: p, cars } = heat
        const root = document.querySelector('#root')
        const ctx = new OfflineAudioContext(2, clip.time * 48000, 48000)
        window.AudioContext = function () {
          return ctx
        }
        const decoded = [],
          decode = ctx.decodeAudioData.bind(ctx)
        ctx.decodeAudioData = b => {
          const result = decode(b)
          decoded.push(result)
          return result
        }
        const audio = engineAudio(spec, true)
        for (let t = 0; t < 150 && decoded.length < voiceFor(spec).bands.length; t++)
          await new Promise(r => setTimeout(r, 10))
        await Promise.all(decoded)
        let input
        function drive(frame) {
          input = {
            mode: 'auto',
            throttle: clip.hit && frame / fps > 1.94 ? 0 : 1,
            steer: clip.hit && frame / fps > 1 ? 1 : 0
          }
          if (clip.hit && frame / fps > 2.45) input.brake = 0.8
          if (clip.turn) {
            const q = plan.track.at(heat.progress + 9 + 0.45 * p.speed)
            const steer = Math.sin(Math.atan2(q.x - p.x, q.z - p.z) - p.yaw) * (0.73 + 0.001 * p.speed ** 2)
            input = {
              mode: 'auto',
              wheel: true,
              steer: Math.max(-1, Math.min(1, steer)),
              throttle: Math.max(0, Math.min(1, (21 - p.speed) * 0.65)),
              brake: Math.max(0, Math.min(1, (p.speed - 21) * 0.7))
            }
          }
          heat.tick(input)
        }
        for (let t = 0; t < Math.round((3 + clip.lead) * 120); t++) drive(0)
        if (clip.turn) {
          const aim = plan.track.pieces.find(s => s.r).start - 22
          while (heat.progress < aim && heat.elapsed < 70) drive(0)
        }
        const view = createView(root, plan.track, p, cars, false, false, clip.mode, clip.wet)
        const canvas = root.querySelector('canvas')
        window.getShot = n => {
          for (let i = 0; i < 120 / fps; i++) drive(n)
          view.draw(1 / fps, input)
          const v = { ...p },
            control = { ...input }
          const others = cars.map(({ x, z, yaw, speed, kind, index }) => ({ x, z, yaw, speed, kind, index }))
          function play() {
            audio.update(v, control, others, clip.mode === 3, true, clip.wet)
            if (n === frames - 5) audio.volume(0)
          }
          if (!n) play()
          else
            ctx.suspend(n / fps).then(() => {
              play()
              return ctx.resume()
            })
          return canvas.toDataURL('image/jpeg', 0.958).split(',')[1]
        }
        window.endShot = async () => {
          const out = await ctx.startRendering()
          const bytes = new Uint8Array(out.length * 4)
          const buf = new DataView(bytes.buffer)
          for (let c = 0; c < 2; c++)
            out
              .getChannelData(c)
              .forEach((v, i) =>
                buf.setInt16(i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true)
              )
          view.dispose()
          canvas.remove()
          root.querySelector('.hudui').replaceChildren()
          return { audio: bytes.toBase64(), damage: p.damage, distance: heat.progress }
        }
      },
      { clip, frames, fps }
    )
    for (let i = 0; i < frames; i++) {
      const data = await page.evaluate(n => window.getShot(n), i)
      const frame = Buffer.from(data, 'base64')
      if (i % fps === 0) {
        console.log(clip.city, i, frames)
        writeFileSync(join(dir, clip.city + i + '.jpg'), frame)
      }
      if (!movie.stdin.write(frame)) await once(movie.stdin, 'drain')
    }
    const r = await page.evaluate(() => window.endShot())
    console.log('Distance', r.distance, 'damage', r.damage)
    segments.push(Buffer.from(r.audio, 'base64'))
  }
  movie.stdin.end()
  const [exit] = await done
  if (exit !== 0 || errors.length) throw new Error('Video encode failed ' + errors.join())
  writeFileSync(raw, Buffer.concat(segments))
  execFileSync(ff, [
    '-v',
    'error',
    '-i',
    video,
    '-f',
    's16le',
    '-ar',
    '48000',
    '-ac',
    '2',
    '-i',
    raw,
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-y',
    fileURLToPath(new URL('../docs/previews/drive.mp4', import.meta.url))
  ])
  console.log('Clip saved')
} finally {
  movie?.stdin.end()
  await browser.close()
}
