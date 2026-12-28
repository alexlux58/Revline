// Personal engine loops stay in this browser profile. Never add recordings to a garage export.
import { btn, esc, icon } from './ui.js'
import { engineAudio, voiceFor } from './engineAudio.js'
let db
const key = spec => spec.id + '/' + spec.engine.id
const files = new Map()
function store(mode, operation) {
  db ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('revline-recordings', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('loops')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return db.then(
    database =>
      new Promise((resolve, reject) => {
        const tx = database.transaction('loops', mode)
        const result = operation(tx.objectStore('loops'))
        tx.oncomplete = () => resolve(result.result)
        tx.onabort = () => reject(tx.error)
      })
  )
}
function cache(id, record) {
  if (files.get(id)?.url) URL.revokeObjectURL(files.get(id).url)
  const saved = record
    ? { url: URL.createObjectURL(record.file), rpm: record.rpm, name: record.file.name }
    : null
  files.set(id, saved)
  return saved
}
export async function recording(spec) {
  const id = key(spec)
  if (files.has(id)) return files.get(id)
  const rec = await store('readonly', s => s.get(id)).catch(() => null)
  return files.has(id) ? files.get(id) : cache(id, rec)
}
export function currentLoop(spec) {
  return files.get(key(spec))
}
const bandNames = {
  v6: '3.2 L V6',
  v8: '1974 Corvette',
  amg: 'AMG S63',
  dyno: 'Supra dyno',
  boost: 'Supra dyno',
  pull: 'Supra dyno',
  ram: 'Ram 1500 V8',
  mustang: '1969 Mustang 302',
  ford: 'Ford 5.0 V8',
  m6: 'BMW M6',
  'r8-mid': 'Audi R8'
}
let silence
export function stopPreview() {
  silence?.()
  silence = null
}
export async function soundPanel(spec, modal, dialog) {
  const id = key(spec),
    saved = await recording(spec)
  const sources = [...new Set(voiceFor(spec).bands.map(([band]) => bandNames[band] || band))]
  modal(
    'Engine recording',
    `<div class="loop-settings">
 <div class="kicker">${esc(spec.make + ' ' + spec.model)}</div><h3>${esc(spec.engine.name)}</h3>
 <div class="revtest"><div class="line"><button class="btn" type="button" id="listen" aria-pressed="false">Play engine</button><b id="previewRPM"></b></div>
 <input aria-label="Preview engine speed in RPM" type="range" min="800" max="${spec.redline}" step="50" value="800" id="revs">
 <div class="line"><small>Idle</small><small id="firings"></small><small>${spec.redline} RPM</small></div></div>
 <p>Built-in sound uses ${sources.length ? esc(sources.join(', ')) + ' recordings and ' : ''}simulated engine pulses. It changes with RPM, throttle and load.</p>
 ${saved ? `<div class="line"><b>${esc(saved.name)}</b> ${saved.rpm} RPM</div><audio controls loop src="${saved.url}"></audio>${btn('clearloop', 'Remove recording', 'txt')}` : ''}
 <form class="stack">
 <label class="field">${saved ? 'Replace loop' : 'Add your own engine loop'}<input name="clip" type="file" accept="audio/*" required></label>
 <label class="field">Recording speed in RPM<input name="rpm" type="number" min="450" max="12000" value="${saved?.rpm || 3000}" required></label>
 <small>Use 1–30 seconds of steady engine sound you have permission to use. The recording stays in this browser for this car and engine. No upload.</small>
 <output role="status"></output>
 <button class="btn primary" type="submit">${icon('AudioLines')} Save recording</button>
 </form></div>`
  )
  const form = dialog.querySelector('form')
  const out = form.querySelector('output')
  const revs = dialog.querySelector('#revs')
  const play = dialog.querySelector('#listen')
  const readout = dialog.querySelector('#previewRPM')
  const fires = dialog.querySelector('#firings')
  const cylinders = voiceFor(spec).banks.length
  let mix,
    raf,
    actual = 800,
    last = 0
  function show(rpm) {
    readout.textContent = Math.round(rpm) + ' RPM'
    fires.textContent = ((rpm * cylinders) / 120).toFixed(1) + ' firings / second'
  }
  function step(t) {
    const target = revs.valueAsNumber,
      dt = Math.min(0.1, (t - last) / 1000)
    actual += (target - actual) * (1 - Math.exp(-dt * (target > actual ? 5 : 3)))
    last = t
    mix.update(
      { x: 0, z: 0, yaw: 0, speed: 0, gear: 0, rpm: actual },
      {
        throttle: Math.max(
          0,
          Math.min(1, ((target - 800) / (spec.redline - 800)) * 0.72 + (target - actual) / 1400)
        )
      }
    )
    show(actual)
    raf = requestAnimationFrame(step)
  }
  function stop() {
    cancelAnimationFrame(raf)
    mix?.close()
    mix = null
    play.textContent = 'Play engine'
    play.setAttribute('aria-pressed', 'false')
    show(revs.valueAsNumber)
  }
  show(actual)
  silence = stop
  revs.oninput = () => {
    if (!mix) show(revs.valueAsNumber)
  }
  play.onclick = () => {
    if (mix) {
      stop()
      return
    }
    dialog.querySelector('audio')?.pause()
    mix = engineAudio(spec, true, saved)
    mix.volume(0.66)
    play.textContent = 'Stop engine'
    play.setAttribute('aria-pressed', 'true')
    last = performance.now()
    step(last)
  }
  dialog.querySelector('audio')?.addEventListener('play', stop)

  dialog.querySelector('[data-do="clearloop"]')?.addEventListener('click', async () => {
    try {
      await store('readwrite', s => s.delete(id))
      cache(id, null)
      if (form.isConnected) soundPanel(spec, modal, dialog)
    } catch {
      out.textContent = 'Local storage is unavailable.'
    }
  })
  form.onsubmit = async e => {
    e.preventDefault()
    const file = form.elements.clip.files[0],
      rpm = form.elements.rpm.valueAsNumber
    if (!file || file.size > 16000000) {
      out.textContent = 'Choose an audio clip smaller than 16 MB.'
      return
    }
    const button = form.querySelector('button')
    button.disabled = true
    try {
      const decoder = new OfflineAudioContext(1, 1, 24000)
      const decoded = await decoder.decodeAudioData(await file.arrayBuffer())
      if (decoded.duration < 1 || decoded.duration > 30) {
        out.textContent = 'Choose a clip between 1 and 30 seconds.'
        return
      }
      const record = { file, rpm }
      await store('readwrite', s => s.put(record, id))
      cache(id, record)
      if (form.isConnected) soundPanel(spec, modal, dialog)
    } catch {
      out.textContent = 'Could not save audio. Check browser storage and try a WAV file.'
    } finally {
      button.disabled = false
    }
  }
}
