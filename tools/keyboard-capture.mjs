// Record the keyboard test with the actual HUD, game loop and engine sound.
// Use an empty scratch folder in TAPE_DIR. FFmpeg combines the local frames.
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
export function recording(dir) {
  let frame = 0
  return {
    async init(page) {
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.addInitScript(() => {
        const ctx = new OfflineAudioContext(2, 22 * 48000, 48000)
        window.AudioContext = function () {
          return ctx
        }
        const jobs = [],
          decode = ctx.decodeAudioData.bind(ctx)
        ctx.decodeAudioData = b => {
          const job = decode(b)
          jobs.push(job)
          return job
        }
        let render
        window.recordFrame = async n => {
          if (!n) {
            for (let k = 0; k < 150 && jobs.length < 5; k++) await new Promise(r => setTimeout(r, 10))
            await Promise.all(jobs)
            if (jobs.length < 5) throw Error('Expected the GT-R audio bands')
          }
          const report = await window.driveFrames(1, 24)
          const stop = ctx.suspend((n + 1) / 24)
          if (!n) render = ctx.startRendering()
          else await ctx.resume()
          await stop
          return report
        }
        window.getAudio = async () => {
          await ctx.resume()
          const buffer = await render,
            raw = new Int16Array(buffer.length * 2)
          for (let k = 0; k < 2; k++)
            buffer
              .getChannelData(k)
              .forEach((x, i) => (raw[i * 2 + k] = Math.round(Math.max(-1, Math.min(x, 1)) * 32767)))
          return new Uint8Array(raw.buffer).toBase64()
        }
      })
    },
    async frames(page, count) {
      let report
      for (let i = 0; i < count * 4; i++) {
        report = await page.evaluate(n => window.recordFrame(n), frame)
        if (frame % 48 === 0) console.log('Frame', frame, report)
        await page.screenshot({
          type: 'jpeg',
          quality: 94,
          path: join(dir, 'frame' + String(frame++).padStart(4, '0') + '.jpg')
        })
      }
      return report
    },
    async finish(page) {
      const data = await page.evaluate(() => window.getAudio())
      await writeFile(join(dir, 'drive.pcm'), Buffer.from(data, 'base64'))
      execFileSync(
        process.env.FFMPEG || 'ffmpeg',
        [
          '-v',
          'error',
          '-y',
          '-framerate',
          '24',
          '-i',
          'frame%04d.jpg',
          '-f',
          's16le',
          '-ar',
          '48000',
          '-ac',
          '2',
          '-i',
          'drive.pcm',
          '-ss',
          '2',
          '-t',
          String(frame / 24 - 2),
          '-pix_fmt',
          'yuv420p',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '18',
          '-af',
          'afade=t=in:st=0:d=0.15,afade=t=out:st=19:d=0.3',
          '-c:a',
          'aac',
          '-b:a',
          '192k',
          '-movflags',
          '+faststart',
          'keyboard.mp4'
        ],
        { cwd: dir }
      )
    }
  }
}
