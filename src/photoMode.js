import { btn, icon } from './ui.js'

// Orbit around the stopped simulation. Render only on input, including when
// exporting a still. No extra graphics loop runs after returning to the race.
export function openCamera(root, view, plan, player, metric, back) {
  let turn = -0.74,
    tilt = 0.19,
    range = 7,
    drag,
    frame
  const bound = (n, min, max) => Math.max(min, Math.min(max, n))
  const canvas = root.querySelector('canvas')
  const panel = document.createElement('div')
  panel.className = 'camera-bar'
  const hit = player.peakImpact
  const detail = hit
    ? Math.round(100 * player.damage) +
      '% damage · Peak impact Δv ' +
      (hit.deltaV * (metric ? 3.6 : 2.23694)).toFixed(1) +
      (metric ? ' km/h' : ' mph')
    : 'Drag to orbit · Scroll to zoom'
  panel.innerHTML = `<div><b>Photo mode</b><small>${detail}</small></div><label>Zoom<input aria-label="Photo zoom" type="range" min="0" max="100" value="65"></label>${btn('shot', icon('Camera', 17) + ' Save PNG')}${btn('back', 'Back', 'btn primary')}`
  root.append(panel)
  root.classList.add('photo-mode')
  const zoom = panel.querySelector('input')
  const draw = () => {
    frame = null
    view.photo(turn, tilt, range)
  }
  const queue = () => {
    frame ??= requestAnimationFrame(draw)
  }
  const setZoom = f => {
    range = bound(f, 3.5, 13.5)
    zoom.value = (13.5 - range) * 10
    queue()
  }
  const events = new AbortController()
  const opts = { signal: events.signal }
  canvas.addEventListener(
    'pointerdown',
    e => {
      canvas.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turn, tilt }
    },
    opts
  )
  canvas.addEventListener(
    'pointermove',
    e => {
      if (drag?.id !== e.pointerId) return
      turn = drag.turn + (e.clientX - drag.x) * 0.009
      tilt = bound(drag.tilt + (e.clientY - drag.y) * 0.005, -0.03, 1.18)
      queue()
    },
    opts
  )
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null
    },
    opts
  )
  canvas.addEventListener(
    'wheel',
    e => {
      e.preventDefault()
      setZoom(range + e.deltaY * 0.008)
    },
    { ...opts, passive: false }
  )
  zoom.oninput = () => setZoom(13.5 - zoom.valueAsNumber * 0.1)
  panel.querySelector('[data-do=back]').onclick = back
  panel.querySelector('[data-do=shot]').onclick = () => {
    draw()
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = 'Revline-' + plan.id + '-' + player.spec.id + '.png'
    a.click()
  }
  window.addEventListener('resize', queue, opts)
  window.addEventListener(
    'keydown',
    e => {
      if (e.target === zoom || !e.code.startsWith('Arrow')) return
      e.preventDefault()
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') turn += e.code === 'ArrowLeft' ? -0.09 : 0.09
      else tilt = bound(tilt + (e.code === 'ArrowUp' ? 0.05 : -0.05), -0.03, 1.18)
      queue()
    },
    opts
  )
  setZoom(range)
  return () => {
    events.abort()
    cancelAnimationFrame(frame)
    panel.remove()
    root.classList.remove('photo-mode')
  }
}
