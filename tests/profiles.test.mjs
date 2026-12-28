import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as settle } from 'node:timers/promises'
import { initial } from '../src/economy.js'
import { createProfiles } from '../src/profiles.js'

const guestKey = 'revline-v1'
const pendingKey = 'revline-pending-a'
const garage = name => ({ ...initial(), name })
const profile = (revision = 1, name = 'Account A') => ({
  accountId: 'a',
  username: 'playerA',
  revision,
  savedAt: 1234,
  state: garage(name)
})
const receipt = revision => ({ revision, savedAt: 1234 + revision })

function storage() {
  const data = new Map()
  return {
    getItem: key => data.get(key) ?? null,
    removeItem: key => data.delete(key),
    setItem(key, value) {
      if (this.blocked) throw new Error('Storage quota exceeded')
      data.set(key, value)
    },
    read(key) {
      return JSON.parse(this.getItem(key))
    }
  }
}

function browser(t, hosted = true) {
  const local = storage(),
    session = storage()
  const replies = [],
    calls = []
  let beforeUnload
  const mocks = {
    document: { querySelector: () => (hosted ? {} : null) },
    window: {
      addEventListener(name, listener) {
        if (name === 'beforeunload') beforeUnload = listener
      }
    },
    localStorage: local,
    sessionStorage: session,
    async fetch(path, options) {
      const body = options.body && JSON.parse(options.body)
      calls.push({ route: options.method + ' ' + path, body })
      const reply = replies.shift()
      if (!reply) throw new Error('Offline')
      const { data, status } = await reply
      return { ok: status < 400, status, json: async () => structuredClone(data) }
    }
  }
  for (const [key, value] of Object.entries(mocks)) {
    // Avoid reading Node's own experimental Web Storage getters.
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, key, previous)
      else delete globalThis[key]
    })
  }
  return {
    local,
    session,
    calls,
    open: () => createProfiles(() => {}),
    respond: (data, status = 200) => replies.push({ data, status }),
    delay() {
      const { promise, resolve } = Promise.withResolvers()
      replies.push(promise)
      return (data, status = 200) => resolve({ data, status })
    },
    warns() {
      let warned = false
      beforeUnload({
        preventDefault() {
          warned = true
        }
      })
      return warned
    }
  }
}

test('file mode saves guests locally, survives a reload and refuses a stale tab write', async t => {
  const b = browser(t, false)
  const tab = b.open()
  assert.deepEqual(await tab.start(), initial())
  assert.equal(tab.hosted, false)
  const guest = garage('Weekend garage')
  tab.save(guest)
  const other = b.open()
  assert.deepEqual(await other.start(), guest)
  other.save(garage('Other window'))
  tab.save(garage('Stale window'))
  assert.equal(tab.issue.status, 409)
  assert.equal(tab.unsaved, true)
  assert.equal(b.local.read(guestKey).name, 'Other window')
  assert.deepEqual(b.calls, [])
})

test('guest quota failures warn before leaving and clear only after a successful save', async t => {
  const b = browser(t, false),
    tab = b.open()
  await tab.start()
  tab.save(garage('Original'))
  b.local.blocked = true
  tab.save(garage('New work'))
  assert(tab.issue && tab.unsaved && b.warns())
  assert.equal(b.local.read(guestKey).name, 'Original')
  await assert.rejects(tab.retry())
  assert(tab.unsaved && b.warns())
  b.local.blocked = false
  tab.save(garage('New work'))
  assert(!tab.issue && !tab.unsaved && !b.warns())
  assert.equal(b.local.read(guestKey).name, 'New work')
})

test('an unreadable guest save remains available for recovery until an explicit restore', async t => {
  const b = browser(t, false),
    tab = b.open()
  const raw = '{"fleet":['
  b.local.setItem(guestKey, raw)
  await tab.start()
  assert.equal(tab.unreadable, raw)
  tab.save(garage('New work'))
  assert.equal(b.local.getItem(guestKey), raw)
  assert(b.warns())
  await tab.replace(garage('Restored'))
  assert(!tab.unreadable && !tab.issue && !b.warns())
  assert.equal((await b.open().start()).name, 'Restored')
})

test('registration copies the chosen guest and logout waits for account writes before restoring the guest', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond({ accountId: null })
  await tab.start()
  const source = garage('Local garage')
  tab.save(source)
  b.respond({ ...profile(), state: source }, 201)
  b.respond({ ...profile(), state: source })
  await tab.authenticate('playerA', 'test-only', source)
  assert.deepEqual(b.calls[1].body.state, source)
  assert.equal(tab.label, 'playerA')
  const acknowledge = b.delay()
  tab.save(garage('Online progress'))
  b.respond({ accountId: null })
  const logout = tab.logout()
  assert.equal(b.calls.at(-1).route, 'PUT /api/save')
  acknowledge(receipt(2))
  assert.deepEqual(await logout, source)
  assert.equal(tab.label, 'Guest')
  assert.deepEqual(
    b.calls.map(c => c.route),
    ['GET /api/session', 'POST /api/register', 'GET /api/session', 'PUT /api/save', 'POST /api/logout']
  )
  assert.deepEqual(b.local.read(guestKey), source)
  assert.equal(b.session.getItem(pendingKey), null)
})

test('rapid account saves serialize immutable snapshots and coalesce edits to the latest revision', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond(profile())
  const state = await tab.start()
  const first = b.delay(),
    second = b.delay()
  for (const balance of [301, 302, 303]) {
    state.balance = balance
    tab.save(state)
  }
  state.balance = 400
  assert.equal(b.calls.length, 2)
  assert(tab.busy && tab.unsaved && b.warns())
  first(receipt(2))
  await settle()
  assert.deepEqual(
    b.calls.slice(1).map(({ body }) => [body.accountId, body.revision, body.state.balance]),
    [
      ['a', 1, 301],
      ['a', 2, 303]
    ]
  )
  assert.deepEqual(b.session.read(pendingKey), { revision: 2, state: { ...state, balance: 303 } })
  second(receipt(3))
  await settle()
  assert.equal(tab.account.revision, 3)
  assert(!tab.busy && !tab.unsaved && !b.warns())
  assert.equal(b.session.getItem(pendingKey), null)
  assert.equal(b.local.getItem(guestKey), null)
})

test('a failed save blocks logout and retry sends all newer edits at the last acknowledged revision', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond(profile(4))
  await tab.start()
  tab.save(garage('Offline'))
  await settle()
  assert.equal(tab.issue.status, 0)
  tab.save(garage('Later edits'))
  await assert.rejects(tab.logout(), { status: 0 })
  assert.equal(b.calls.length, 2)
  assert(b.warns())
  b.respond(receipt(5))
  await tab.retry()
  assert.deepEqual(b.calls.at(-1).body, { accountId: 'a', revision: 4, state: garage('Later edits') })
  assert.equal(tab.account.revision, 5)
  assert(!tab.issue && !tab.unsaved && !b.warns())
})

test('a reload replays only the signed-in account’s checkpoint when its revision still matches', async t => {
  const b = browser(t)
  const cached = { revision: 3, state: garage('Pending work') }
  b.session.setItem(pendingKey, JSON.stringify(cached))
  const second = { ...profile(), accountId: 'b', username: 'playerB', state: garage('Second account') }
  b.respond(second)
  assert.deepEqual(await b.open().start(), second.state)
  assert.deepEqual(b.session.read(pendingKey), cached)
  assert.equal(b.calls.length, 1)
  b.respond(profile(3))
  b.respond(receipt(4))
  const tab = b.open()
  assert.deepEqual(await tab.start(), cached.state)
  await settle()
  assert.deepEqual(b.calls.at(-1).body, { accountId: 'a', ...cached })
  assert.equal(tab.account.revision, 4)
  assert.equal(b.session.getItem(pendingKey), null)
})

test('stale local progress stays recoverable until the player accepts the server garage', async t => {
  const b = browser(t),
    tab = b.open()
  const cached = { revision: 1, state: garage('Old tab') }
  b.session.setItem(pendingKey, JSON.stringify(cached))
  b.respond(profile(2))
  assert.deepEqual(await tab.start(), cached.state)
  assert.equal(tab.issue.status, 409)
  assert(tab.unsaved && b.warns())
  assert.deepEqual(b.session.read(pendingKey), cached)
  assert.equal(b.calls.length, 1)
  b.respond(profile(3))
  assert.deepEqual(tab.useRemote(await tab.checkLatest()), profile(3).state)
  assert.equal(tab.account.revision, 3)
  assert(!tab.issue && !tab.unsaved && !b.warns())
  assert.equal(b.session.getItem(pendingKey), null)
})

test('an account switch in another tab cannot receive the current account’s pending save', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond(profile())
  await tab.start()
  b.respond({ error: 'Account switched' }, 409)
  tab.save(garage('Original account'))
  await settle()
  assert.equal(tab.issue.status, 409)
  b.respond({ ...profile(), accountId: 'b', username: 'playerB' })
  await assert.rejects(tab.checkLatest(), { status: 401 })
  tab.save(garage('More edits'))
  assert.equal(tab.account.accountId, 'a')
  assert.equal(b.session.read(pendingKey).state.name, 'More edits')
  assert.equal(b.session.getItem('revline-pending-b'), null)
  assert.deepEqual(
    b.calls.filter(c => c.route === 'PUT /api/save').map(c => c.body.accountId),
    ['a']
  )
})

test('login requires a matching session and loads its freshest revision without sending the guest save', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond({ accountId: null })
  await tab.start()
  tab.save(garage('My guest'))
  b.respond(profile(1))
  b.respond({ accountId: null })
  await assert.rejects(tab.authenticate('playerA', 'test-only'), { status: 401 })
  assert.equal(tab.label, 'Guest')
  b.respond(profile(1))
  b.respond(profile(2, 'Recently saved'))
  const loaded = await tab.authenticate('playerA', 'test-only')
  assert.equal(loaded.name, 'Recently saved')
  assert.equal(tab.account.revision, 2)
  assert.equal(b.local.read(guestKey).name, 'My guest')
  for (const request of b.calls.filter(c => c.route === 'POST /api/login')) {
    assert(!Object.hasOwn(request.body, 'state'))
  }
})

test('an invalid response cannot replace guest data, and blocked tab storage still permits account saves', async t => {
  const b = browser(t),
    tab = b.open()
  b.local.setItem(guestKey, JSON.stringify(garage('My guest')))
  b.respond({ ...profile(), state: { fleet: [] } })
  assert.equal((await tab.start()).name, 'My guest')
  assert(!tab.account && tab.issue)
  b.respond(profile())
  b.respond(profile())
  await tab.authenticate('playerA', 'test-only')
  b.session.blocked = true
  b.respond(receipt(2))
  tab.save(garage('Server garage'))
  assert(tab.unsaved && b.warns())
  await settle()
  assert(!tab.unsaved && !tab.issue && !b.warns())
  assert.equal(tab.account.revision, 2)
  assert.equal(b.local.read(guestKey).name, 'My guest')
})

test('a second reload cannot turn a stale checkpoint into permission to overwrite a newer garage', async t => {
  const b = browser(t),
    tab = b.open()
  b.session.setItem(pendingKey, JSON.stringify({ revision: 1, state: garage('Old work') }))
  b.respond(profile(2))
  await tab.start()
  assert.equal(tab.issue.status, 409)
  const local = garage('Additional offline work')
  tab.save(local)
  const reloaded = b.open()
  b.respond(profile(2))
  assert.deepEqual(await reloaded.start(), local)
  assert.equal(reloaded.issue?.status, 409)
  assert.deepEqual(
    b.calls.map(c => c.route),
    ['GET /api/session', 'GET /api/session']
  )
  b.respond(profile(3))
  const compared = await reloaded.checkLatest()
  b.respond(receipt(4))
  assert.deepEqual(await reloaded.replace(local, compared), local)
  assert.deepEqual(b.calls.at(-1).body, { accountId: 'a', revision: 3, state: local })
  assert.equal(reloaded.account.revision, 4)
  assert(!reloaded.issue && !reloaded.unsaved && !b.warns())
})

test('an expired session can resume its pending save only after the original player signs back in', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond(profile(2))
  await tab.start()
  b.respond({ error: 'Expired session' }, 401)
  const pending = garage('Final lap')
  tab.save(pending)
  await settle()
  assert.equal(tab.issue.status, 401)
  const other = { ...profile(), accountId: 'b', username: 'playerB' }
  b.respond(other)
  b.respond(other)
  await assert.rejects(tab.authenticate('playerB', 'test-only'), { status: 401 })
  assert(tab.unsaved && b.warns())
  assert.equal(tab.account.accountId, 'a')
  b.respond(profile(2))
  b.respond(profile(2))
  b.respond(receipt(3))
  b.respond({ ...profile(3), state: pending })
  assert.deepEqual(await tab.authenticate('playerA', 'test-only'), pending)
  const writes = b.calls.filter(c => c.route === 'PUT /api/save')
  assert.equal(writes.length, 2)
  for (const { body } of writes) assert.deepEqual(body, { accountId: 'a', revision: 2, state: pending })
  assert(!tab.issue && !tab.unsaved && !b.warns())
})

test('a guest blocked by quota is still in memory after sign-in and an expired logout', async t => {
  const b = browser(t),
    tab = b.open()
  b.respond({ accountId: null })
  await tab.start()
  b.local.blocked = true
  const work = garage('Unsaved guest')
  tab.save(work)
  b.respond(profile())
  b.respond(profile())
  await tab.authenticate('playerA', 'test-only')
  assert.equal(tab.account.accountId, 'a')
  assert(b.warns())
  b.respond({ error: 'Expired' }, 401)
  assert.deepEqual(await tab.logout(), work)
  assert(tab.issue && b.warns())
  b.local.blocked = false
  tab.save(work)
  assert.equal(b.local.read(guestKey).name, work.name)
  assert(!b.warns())
})
