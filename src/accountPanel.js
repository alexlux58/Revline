import './accountPanel.css'
import { icon, esc, art, money, carName } from './ui.js'
import { carById, initial } from './economy.js'
import { progress, restoreAcademy } from './lessons.js'
import { validateSave } from './saveFormat.js'
import { openLauncher } from './guestTransfer.js'

const action = (id, text, style = 'btn') =>
  `<button type="button" class="${style}" data-profile="${id}">${text}</button>`
const when = time => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export function playerButton(profiles) {
  const { label, status } = profiles
  return `<button data-do="account" class="driver-button" title="Player account · ${esc(label)} · ${status}" aria-haspopup="dialog">
    <span>${icon('UserRound', 18)}</span><b>${esc(label)}</b></button>`
}
export function updateStatus(profiles) {
  const { account, label, issue, busy, status } = profiles
  const btn = document.querySelector('.driver-button')
  if (btn) {
    btn.dataset.sync = issue ? 'error' : busy ? 'busy' : account ? 'saved' : 'guest'
    btn.querySelector('b').textContent = issue ? 'Check save' : label
    btn.title = `Player account · ${label} · ${status}`
    btn.setAttribute('aria-label', btn.title)
  }
  const live = document.querySelector('.player-panel [data-status]')
  if (live)
    live.textContent =
      issue?.message ||
      (busy ? status : account ? 'Saved on this computer · ' + when(account.savedAt) : 'Guest · ' + status)
}

export function saveLocation(profiles) {
  if (profiles.issue) return esc(profiles.issue.message)
  return profiles.account
    ? `Progress saves to ${esc(profiles.label)} on this computer. Sign out when you finish on a shared browser.`
    : 'Guest progress saves in this browser. Clearing browser data can remove your guest garage.'
}

function card(s, caption) {
  const u = s.fleet[s.selected]
  const xp = progress(restoreAcademy(s.academy)).xp
  return `<section class="driver-card">
    <div class="driver-cover"><div><small>${esc(caption)}</small><h3>${esc(s.name)}</h3>
    <span>${esc(carName(carById(u.id)))}</span></div>${art(u.build.base ? 'shell' : u.id, u.preview)}</div>
    <div class="driver-totals">${[
      ['Balance', money(s.balance)],
      ['Cars', s.fleet.length],
      ['Wins', s.wins],
      ['Academy', xp + ' XP']
    ]
      .map(([key, val]) => `<div><small>${key}</small><strong>${val}</strong></div>`)
      .join('')}</div>
    </section>`
}
function download(data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  a.download = 'Revline-garage-' + new Date().toISOString().slice(0, 10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
async function readBackup(file) {
  if (file.size > 8 * 1024 * 1024) throw Error('Choose a Revline backup under 8 MB.')
  let data
  try {
    data = JSON.parse(await file.text())
  } catch {}
  if (!validateSave(data)) throw Error('This file is not a compatible Revline garage. Nothing was changed.')
  return data
}

export function showPlayer(profiles, state, switchPlayer, route = {}) {
  const panel = document.createElement('dialog')
  panel.className = 'player-panel'
  panel.setAttribute('aria-labelledby', 'profile-title')
  document.body.append(panel)
  const { hosted } = profiles
  const portable = location.protocol === 'file:'
  let preview,
    remote,
    working = false
  const source = route.guest || state
  const find = s => panel.querySelector(s)
  const close = () => {
    panel.close()
    panel.remove()
  }
  const activate = (next, message) => {
    close()
    switchPlayer(next, message)
  }
  const alert = msg => {
    const node = find('[role=alert]')
    node.textContent = msg
    if (msg) node.scrollIntoView({ block: 'nearest' })
  }
  const copyOption = `<label class="copy-progress"><input name="copy" type="checkbox" ${route.fresh ? '' : 'checked'}>
  <span><b>Copy my guest garage</b><small>${route.guest ? 'From Revline.html · ' : ''}${esc(source.name)} · ${source.fleet.length} cars · ${money(source.balance)}</small></span></label>`
  function content(view) {
    const { label, account, issue } = profiles
    if (view === 'missing')
      return [
        'Guest transfer',
        `<p>We couldn’t read the garage in the other tab. In Revline.html, choose Guest → Download backup. Then restore the file here.</p>${action('home', 'Back to profile')}`
      ]
    if (view === 'restore')
      return [
        'Restore garage',
        card(preview, 'Backup') +
          `<p>This replaces the garage for <b>${esc(label)}</b>, including its cars, balance, parts, race records and Academy progress.</p>
      ${action('export', 'Download current garage first', 'txt')}
      <div class="driver-actions">${action('home', 'Cancel') + action('replace', 'Replace garage', 'btn primary')}</div>`
      ]
    if (view === 'conflict')
      return [
        'Compare saves',
        card(state, 'This tab · unsaved') +
          card(remote.state, 'Account · ' + when(remote.savedAt)) +
          `<p>Choose which garage to keep for <b>${esc(label)}</b>. The other version will be discarded.</p>
        ${action('export', 'Download this tab’s backup', 'txt')}
        <div class="driver-actions">${action('remote', 'Load account save') + action('local', 'Save this tab', 'btn primary')}</div>`
      ]
    if (view === 'login' || view === 'create') {
      const create = view === 'create',
        title = create ? 'Create account' : 'Sign in'
      return [
        title,
        `<p>${create ? 'Save your garage on this computer. Keep your password safe. There’s no email reset.' : account ? 'Sign in again to save this tab’s progress.' : 'Open your account on this computer. Your guest garage stays separate.'}</p>
        <form method="post">
          <label class="field">Username<input name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" value="${account ? esc(label) : ''}" ${account ? 'readonly' : ''}>${create ? '<small>3–24 letters, numbers, hyphens or underscores</small>' : ''}</label>
          <label class="field">Password<input type="password" name="password" required autocomplete="${create ? 'new-password' : 'current-password'}">${create ? '<small>12–128 characters</small>' : ''}</label>
          ${create ? `<label class="field">Confirm password<input type="password" name="confirm" required autocomplete="new-password"></label>${copyOption}<small class="copy-note">The guest save stays separate. Uncheck to start fresh.</small>` : ''}
          <button type="submit" class="btn primary full">${icon(create ? 'UserRound' : 'LockKeyhole', 17)}${title}</button>
        </form>
        <div class="driver-switch">${account ? action('home', 'Back to profile', 'txt') : create ? 'Already registered? ' + action('login', 'Sign in', 'txt') : 'New driver? ' + action('create', 'Create account', 'txt')}</div>`
      ]
    }
    const loginActions = `<div class="driver-actions">${action('create', 'Create account', 'btn primary') + action('login', 'Sign in')}</div>`
    let c = card(state, account ? 'Driver · ' + label : 'Guest driver')
    if (issue || account)
      c += `<div class="driver-status ${issue ? 'warning' : ''}">${icon(issue ? 'CircleAlert' : 'CircleCheck', 16)}<span role="status" data-status></span></div>`
    if (route.guest && account)
      c +=
        '<p>Already signed in. Sign out here, then open Create account from Revline.html again to copy your guest garage.</p>'
    if (account) {
      if (issue) {
        const next = issue.status === 401 ? 'login' : issue.status === 409 ? 'compare' : 'retry'
        c += action(
          next,
          { login: 'Sign in again', compare: 'Compare saves', retry: 'Retry save' }[next],
          'btn primary full'
        )
      } else {
        c +=
          '<p>Your cars, parts, money and progress save automatically. Sign in from another Chrome profile on this computer to keep playing.</p>'
        c += action('logout', icon('LogOut', 17) + 'Sign out', 'btn full')
      }
    } else if (hosted || portable) {
      c +=
        '<p>Keep playing as a guest in this browser, or use an account to keep your garage on this computer even if you clear browser data.</p>'
      if (!hosted) {
        c += `<div class="driver-launch">${icon('HardDrive', 18)}<div>For accounts, open <b>Start Revline.command</b> on Mac or <b>Start Revline.cmd</b> on Windows. Keep the launcher open. The buttons below open a new tab.</div></div>`
        c += copyOption
      }
      c += loginActions
    } else {
      c += '<p>Your guest garage saves in this browser. Download a backup before clearing site data or switching devices. Choose Restore backup to bring it back.</p>'
    }
    c += `<div class="driver-backups">${action('export', icon('Download', 15) + 'Download backup', 'txt')}${!issue || !account ? action('import', icon('Upload', 15) + 'Restore backup', 'txt') : ''}
    <input type="file" accept=".json,application/json" hidden></div>`
    if (!account && profiles.unreadable) c += action('original', 'Download unreadable original', 'txt')
    return ['Driver profile', c]
  }
  function show(view = 'home') {
    const [title, body] = content(view)
    panel.innerHTML = `<div class="modal-head"><h2 id="profile-title">${title}</h2>${action('close', icon('X'), 'iconbtn')}</div><div class="modal-content">${body}<div role="alert"></div></div>`
    find('[data-profile=close]').setAttribute('aria-label', 'Close profile')
    updateStatus(profiles)
    if (!panel.open) panel.showModal()
    panel.scrollTop = 0
    find('form input:not([readonly])')?.focus({ preventScroll: true })
  }
  async function run(task) {
    if (working) return
    working = true
    alert('')
    const oldView = find('.modal-content')
    oldView.inert = true
    panel.setAttribute('aria-busy', 'true')
    try {
      await task()
    } catch (e) {
      if (profiles.account && profiles.issue && profiles.issue.status !== 401) show()
      else if (profiles.issue?.status === 401 && !find('form')) show()
      if (find('[data-status]')?.textContent !== e.message) alert(e.message)
    } finally {
      oldView.inert = false
      panel.removeAttribute('aria-busy')
      working = false
    }
  }
  panel.oncancel = e => {
    e.preventDefault()
    if (!working) close()
  }
  panel.onclick = e => {
    if (working) return
    if (e.target === panel) {
      const r = panel.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
      return
    }
    const id = e.target.closest('[data-profile]')?.dataset.profile
    if (!id) return
    if (id === 'close') return close()
    if (id === 'import') return find('input[type=file]').click()
    if (id === 'original') return download(profiles.unreadable)
    if (id === 'export') return download(JSON.stringify(state))
    if (!hosted && ['create', 'login'].includes(id)) {
      if (!portable) return
      try {
        openLauncher(id, id === 'create' && find('[name=copy]')?.checked ? structuredClone(state) : null)
      } catch (e) {
        if (find('[data-status]')?.textContent !== e.message) alert(e.message)
      }
      return
    }
    run(async () => {
      if (id === 'logout') return activate(await profiles.logout(), 'Signed out · Back to Guest')
      if (id === 'retry') {
        await profiles.retry()
        show()
        return
      }
      if (id === 'compare') {
        remote = await profiles.checkLatest()
        show('conflict')
        return
      }
      if (id === 'remote') return activate(profiles.useRemote(remote), 'Loaded account save')
      if (id === 'local') return activate(await profiles.replace(state, remote), 'Saved this garage')
      if (id === 'replace') return activate(await profiles.replace(preview), 'Garage restored')
      show(id)
    })
  }
  panel.onchange = e => {
    if (e.target.type === 'file' && e.target.files.length) {
      const file = e.target.files[0]
      e.target.value = ''
      run(async () => {
        preview = await readBackup(file)
        show('restore')
      })
    }
  }
  panel.onsubmit = e => {
    e.preventDefault()
    const form = new FormData(e.target)
    const username = form.get('username').trim(),
      password = form.get('password'),
      creating = form.has('confirm')
    if (creating && password !== form.get('confirm')) return alert('Passwords do not match.')
    const data = creating ? (form.has('copy') ? source : initial()) : undefined
    run(async () => {
      const next = await profiles.authenticate(username, password, data)
      activate(next, (creating ? 'Account created · ' : 'Signed in · ') + profiles.label)
    })
  }
  show(profiles.account ? 'home' : route.view)
}
