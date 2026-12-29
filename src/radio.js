import { icon, asset, esc } from './ui.js'
import './radio.css'

const tracks = [
  ['signal', 'Midnight Signal', 'Synthwave'],
  ['tail', 'Afterglow', 'Synthwave'],
  ['apex', 'Apex Vector', 'Drum & bass'],
  ['horizon', 'Slipstream', 'Drum & bass'],
  ['chrome', 'Heat Cycle', 'Rock'],
  ['grit', 'Last Exit', 'Rock'],
  ['flight', 'Flight of the Bumblebee', 'Classical', 'Rimsky-Korsakov · Piano excerpt'],
  ['liszt', 'Hungarian Rhapsody No. 2', 'Classical', 'Liszt · Piano excerpt']
]
const stations = ['Mix', ...new Set(tracks.map(t => t[2]))]
const key = 'revline.radio.v1'
let sound,
  dialog,
  station = 0,
  index = 0,
  volume = 28,
  enabled = false,
  resume = false,
  notice = '',
  request = 0
try {
  const s = JSON.parse(localStorage.getItem(key) || '{}')
  if (Number.isInteger(s.station) && stations[s.station]) station = s.station
  if (Number.isInteger(s.volume) && s.volume >= 0 && s.volume <= 100) volume = s.volume
  if (Number.isInteger(s.index) && list().includes(s.index)) index = s.index
  else index = list()[0]
  resume = s.enabled === true
} catch {
  /* Private sessions can still play music. */
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ enabled, station, index, volume }))
  } catch {
    /* Session only. */
  }
}
function list() {
  return station === 0
    ? [0, 2, 4, 6, 1, 3, 5, 7]
    : tracks.flatMap((t, i) => (t[2] === stations[station] ? [i] : []))
}
export function musicButton(compact = false) {
  return `<button type="button" data-radio="open" class="${compact ? 'iconbtn' : 'btn compact'}" title="Music · Revline Radio" aria-label="Revline Radio" aria-pressed="${enabled}">${icon('Radio', 20)}${compact ? '' : 'Radio'}</button>`
}
function render() {
  document
    .querySelectorAll('[data-radio="open"]')
    .forEach(b => b.setAttribute('aria-pressed', String(enabled)))
  if (!dialog?.open) return
  const [, title, genre, credit] = tracks[index]
  const focus = document.activeElement?.dataset.radio
  dialog.innerHTML = `<div class="radio-panel">
 <div class="line"><h2>${icon('Radio', 24)} Revline Radio</h2><button class="iconbtn" data-radio="close" aria-label="Close radio">${icon('X')}</button></div>
 <div class="radio-stations" role="group" aria-label="Channel">${stations.map((name, i) => `<button data-radio="station-${i}" aria-pressed="${i === station}">${esc(name)}</button>`).join('')}</div>
 <section class="radio-deck" data-channel="${genre}" aria-live="polite">
 <div class="radio-art" aria-hidden="true">${Array.from({ length: 26 }, (_, i) => `<i style="--bar:${10 + Math.abs(Math.sin((i + 1) * (index + 1) * 0.45)) * 80}%;animation-delay:-${i * 0.11}s"></i>`).join('')}</div>
 <small>${notice || (enabled ? 'Now playing' : 'Music off')} · ${esc(genre)}</small>
 <strong>${esc(title)}</strong><small>${credit || 'Revline Originals'}</small>
 <div class="radio-actions">${[
   ['prev', 'SkipBack', 'Previous song'],
   ['play', enabled ? 'Pause' : 'Play', enabled ? 'Turn off music' : 'Play music'],
   ['next', 'SkipForward', 'Next song']
 ]
   .map(
     ([cmd, mark, label]) =>
       `<button aria-label="${label}" title="${label}" data-radio="${cmd}">${icon(mark, 20)}</button>`
   )
   .join('')}</div>
 <progress max="1" value="0" aria-label="Track progress"></progress></section>
 <label>${icon('Volume2', 17)} Music <input aria-label="Music volume" type="range" min="0" max="100" value="${volume}"><output>${volume}%</output></label>
 <div class="radio-list">${list()
   .map(
     (i, k) =>
       `<button data-radio="track-${i}" aria-pressed="${index === i}"><span>0${k + 1}</span>${esc(tracks[i][1])} <small>${esc(tracks[i][2])}</small></button>`
   )
   .join('')}</div>
 <p>Choose a channel to play its songs in rotation. In a race, <kbd>M</kbd> toggles music and <kbd>]</kbd> skips a song.</p></div>`
  if (focus) dialog.querySelector(`[data-radio="${focus}"]`)?.focus({ preventScroll: true })
  progress()
}
function progress() {
  if (dialog?.open && sound?.duration)
    dialog.querySelector('progress').value = sound.currentTime / sound.duration
}
function toggle(on) {
  const seq = ++request
  resume = false
  notice = ''
  enabled = on
  if (!on) sound?.pause()
  else {
    if (!sound) {
      sound = new Audio()
      sound.addEventListener('ended', () => {
        if (enabled) step(1)
      })
      sound.addEventListener('timeupdate', progress)
    }
    const src = asset('radio-' + tracks[index][0] + '.mp3')
    if (sound.getAttribute('src') !== src || sound.error) sound.src = src
    sound.volume = volume / 100
    if (!document.hidden)
      sound.play().catch(() => {
        if (request !== seq) return
        enabled = false
        notice = 'Playback stopped. Try Play or Next'
        save()
        render()
      })
  }
  save()
  render()
}
function step(dir) {
  const items = list()
  index = items[(items.indexOf(index) + dir + items.length) % items.length]
  toggle(true)
}
function open() {
  if (!dialog) {
    dialog = document.createElement('dialog')
    dialog.id = 'radio'
    dialog.setAttribute('aria-label', 'Revline Radio')
    document.body.append(dialog)
    dialog.addEventListener('input', e => {
      volume = e.target.valueAsNumber
      if (sound) sound.volume = volume / 100
      dialog.querySelector('output').textContent = volume + '%'
      save()
    })
    dialog.addEventListener('click', e => {
      const command = e.target.closest('[data-radio]')?.dataset.radio
      if (!command) return
      const [cmd, id] = command.split('-')
      if (cmd === 'close') dialog.close()
      if (cmd === 'play') toggle(!enabled)
      if (cmd === 'next' || cmd === 'prev') step(cmd === 'next' ? 1 : -1)
      if (cmd === 'track') {
        index = +id
        if (sound) sound.currentTime = 0
        toggle(true)
      }
      if (cmd === 'station') {
        station = +id
        index = list()[0]
        toggle(true)
      }
    })
  }
  dialog.showModal()
  render()
  dialog.querySelector('[data-radio=close]').focus()
}
document.addEventListener(
  'click',
  e => {
    if (e.target.closest('[data-radio=open]')) open()
    else if (resume && !e.target.closest('#radio')) toggle(true)
  },
  true
)
document.addEventListener('visibilitychange', () => {
  if (!enabled) return
  if (document.hidden) {
    request++
    sound.pause()
  } else toggle(true)
})
export function radioKey(e) {
  if (dialog?.open) return true
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  if (e.code === 'KeyM') toggle(!enabled)
  else if (e.code === 'BracketRight') step(1)
  else return false
  return true
}
