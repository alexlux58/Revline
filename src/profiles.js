import { initial } from './economy.js'
import { validateSave } from './saveFormat.js'

const guestKey = 'revline-v1'
const pendingKey = id => 'revline-pending-' + id
const recoveryTip = 'Start Revline again and retry. Keep this tab open or download a backup.'
const changed = 'Another window saved this account. Compare both garages before continuing.'
const problem = (message, status) => Object.assign(new Error(message), { status })

async function api(path, data) {
  let response, result
  try {
    response = await fetch('/api/' + path, {
      method: data ? (path === 'save' ? 'PUT' : 'POST') : 'GET',
      headers: { 'X-Revline': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      mode: 'same-origin',
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(12000)
    })
    result = await response.json()
  } catch {
    throw problem('Cannot reach Revline on this computer. ' + recoveryTip, 0)
  }
  if (!response.ok) throw problem(result.error || 'Unable to access this account.', response.status)
  if (result.accountId && !validateSave(result.state))
    throw problem('Revline cannot read this save. Check your game version.', 400)
  return result
}

export function createProfiles(onStatus) {
  const hosted = !!document.querySelector('meta[name="revline-accounts"][content="server"]')
  let account, issue, blockedGuest, pending, writing, guestStored
  let lastGuest = null,
    unsavedGuest = null

  function guest() {
    account = issue = blockedGuest = pending = null
    guestStored = false
    lastGuest = null
    try {
      lastGuest = localStorage.getItem(guestKey)
      if (lastGuest === null) return initial()
      const data = JSON.parse(lastGuest)
      if (validateSave(data)) {
        guestStored = true
        return data
      }
    } catch {}
    blockedGuest = lastGuest
    issue = blockedGuest
      ? problem(
          'The old guest save is unreadable. It has been preserved. Export it before restoring a backup.',
          400
        )
      : problem('Browser storage is unavailable. Download a backup before leaving.', 0)
    return initial()
  }

  function writeGuest(state, restore = false) {
    const raw = JSON.stringify(state)
    try {
      if (!restore && blockedGuest) return
      if (!restore && localStorage.getItem(guestKey) !== lastGuest)
        throw problem('Another tab changed this guest garage. Download your backup before reloading.', 409)
      localStorage.setItem(guestKey, raw)
      lastGuest = raw
      guestStored = true
      unsavedGuest = blockedGuest = issue = null
    } catch (e) {
      issue =
        e.status === 409
          ? e
          : problem('Unable to save in this browser. Download your backup before leaving.', 0)
      if (restore) throw issue
    } finally {
      if (issue && !restore) unsavedGuest = { state, issue }
      onStatus()
    }
  }

  // Keep only unacknowledged progress in this tab. A different account cannot
  // claim it, even if another window replaces the shared login cookie.
  function checkpoint() {
    if (!account) return
    const key = pendingKey(account.accountId)
    try {
      if (pending) sessionStorage.setItem(key, JSON.stringify({ revision: account.revision, state: pending }))
      else sessionStorage.removeItem(key)
    } catch {
      // A blocked cache does not prevent the server write or unload warning.
    }
  }
  function activate({ state, ...player }, recover = true) {
    account = player
    pending = issue = null
    if (recover) {
      let cached
      try {
        cached = JSON.parse(sessionStorage.getItem(pendingKey(player.accountId)))
      } catch {}
      if (
        Number.isSafeInteger(cached?.revision) &&
        cached.revision > 0 &&
        validateSave(cached.state) &&
        JSON.stringify(cached.state) !== JSON.stringify(state)
      ) {
        pending = cached.state
        if (cached.revision !== player.revision) {
          // Further edits are still based on the old snapshot, even through
          // repeated reloads. Only explicit conflict resolution can rebase.
          account.revision = cached.revision
          issue = problem(changed, 409)
        } else send()
        return structuredClone(pending)
      }
    }
    checkpoint()
    return state
  }
  // Only one PUT can hold a given revision. Coalesce rapid tuning edits into
  // the newest snapshot, leaving the last acknowledged revision untouched on failure.
  function send() {
    if (writing || !pending || issue) return writing
    writing = (async () => {
      while (pending) {
        const snapshot = pending
        const { accountId, revision } = account
        const receipt = await api('save', { accountId, revision, state: snapshot })
        account.revision = receipt.revision
        account.savedAt = receipt.savedAt
        if (pending === snapshot) pending = null
        checkpoint()
      }
    })()
      .catch(e => {
        issue = e
      })
      .finally(() => {
        writing = null
        onStatus()
      })
    return writing
  }

  async function flush() {
    await send()
    if (issue) throw issue
  }
  function queue(state) {
    if (!account) return writeGuest(state)
    pending = structuredClone(state)
    checkpoint()
    send()
    onStatus()
  }
  async function checkLatest() {
    const remote = await api('session')
    if (remote.accountId !== account.accountId) {
      issue = problem('Your sign-in changed. Sign in again to save this garage.', 401)
      onStatus()
      throw issue
    }
    return remote
  }

  window.addEventListener('beforeunload', event => {
    if (pending || unsavedGuest) {
      event.preventDefault()
      event.returnValue = true
    }
  })
  return {
    hosted,
    get account() {
      return account
    },
    get issue() {
      return issue
    },
    get unreadable() {
      return blockedGuest
    },
    get busy() {
      return !!writing
    },
    get unsaved() {
      return !!pending || (!account && !!unsavedGuest)
    },
    get label() {
      return account?.username || 'Guest'
    },
    get status() {
      if (issue) return 'Check save'
      if (writing) return 'Saving…'
      if (account) return 'Saved'
      return guestStored ? 'Saved here' : 'This browser'
    },
    async start() {
      const local = guest()
      if (!hosted) return local
      try {
        const remote = await api('session')
        if (remote.accountId) return activate(remote)
      } catch (e) {
        issue = problem('Unable to check sign-in. Playing as Guest. ' + e.message, e.status)
      }
      return local
    },
    save: queue,
    async authenticate(username, password, source) {
      const remote = await api(source ? 'register' : 'login', { username, password, state: source })
      const session = await api('session')
      if (session.accountId !== remote.accountId)
        throw problem(
          'This browser could not keep the login. Allow cookies for Revline and sign in again.',
          401
        )
      if (account) {
        if (remote.accountId !== account.accountId) throw problem('Sign in with the original account.', 401)
        if (remote.revision !== account.revision && pending) {
          issue = problem(changed, 409)
          onStatus()
          throw issue
        }
        issue = null
        await flush()
        return activate(await checkLatest(), false)
      }
      return activate(session)
    },
    async logout() {
      await flush()
      try {
        await api('logout', { accountId: account.accountId })
      } catch (e) {
        // The server already ended this login, or a different tab signed in.
        if (![401, 409].includes(e.status)) throw e
      }
      if (unsavedGuest) {
        account = null
        issue = unsavedGuest.issue
        return unsavedGuest.state
      }
      return guest()
    },
    async retry() {
      if (!account) throw issue || Error('No account to retry.')
      issue = null
      await flush()
    },
    checkLatest,
    useRemote(remote) {
      return activate(remote, false)
    },
    async replace(state, remote) {
      if (!account) {
        writeGuest(state, true)
        return state
      }
      if (!remote) await flush()
      const revision = remote?.revision ?? account.revision
      const receipt = await api('save', { accountId: account.accountId, revision, state })
      account.revision = receipt.revision
      account.savedAt = receipt.savedAt
      issue = pending = null
      checkpoint()
      return state
    }
  }
}
