import { validateSave } from './saveFormat.js'

// The portable game and the launcher have different storage. Opening the
// account panel alone never contacts the launcher or transfers a save.
const origin = 'http://127.0.0.1:43871'
export function openLauncher(view, copy) {
  if (!copy) {
    window.open(origin + '/#' + (view === 'create' ? 'fresh' : view), '_blank', 'noopener')
    return
  }
  const token = crypto.randomUUID()
  const target = window.open(origin + '/#guest-' + token, '_blank')
  if (!target) throw Error('Allow this pop-up or download your guest backup to transfer it manually.')
  const stop = () => window.removeEventListener('message', ready)
  const timer = setTimeout(stop, 45000)
  function ready(e) {
    if (
      e.source !== target ||
      e.origin !== origin ||
      e.data?.type !== 'revline-ready' ||
      e.data.token !== token
    )
      return
    clearTimeout(timer)
    stop()
    target.postMessage({ type: 'revline-guest', token, state: copy }, origin)
  }
  window.addEventListener('message', ready)
}

export function receiveGuest() {
  const route = location.hash.slice(1)
  if (!['login', 'create', 'fresh'].includes(route) && !/^guest-[0-9a-f-]{36}$/.test(route)) return
  history.replaceState(null, '', location.pathname)
  if (route === 'fresh') return { view: 'create', fresh: true }
  if (!route.startsWith('guest-')) return { view: route }
  const token = route.slice(6)
  const source = window.opener
  if (!source) return { view: 'missing' }
  return new Promise(resolve => {
    function finish(value) {
      clearTimeout(timer)
      window.removeEventListener('message', receive)
      window.opener = null
      resolve(value)
    }
    function receive(e) {
      if (
        e.source !== source ||
        e.origin !== 'null' ||
        e.data?.type !== 'revline-guest' ||
        e.data.token !== token
      )
        return
      if (!validateSave(e.data.state)) return finish({ view: 'missing' })
      finish({ view: 'create', guest: e.data.state })
    }
    const timer = setTimeout(() => finish({ view: 'missing' }), 4000)
    window.addEventListener('message', receive)
    // A file: opener has an opaque origin. Only the one-use ready signal
    // is sent to it. The sender checks our exact origin before sending data.
    source.postMessage({ type: 'revline-ready', token }, '*')
  })
}
