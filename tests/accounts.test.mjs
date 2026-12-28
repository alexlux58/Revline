import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { startServer } from '../server/accounts.mjs'
import { carById, commit, initial, purchase, reward } from '../src/economy.js'

const credentials = { username: 'Demo-Racer_1', password: 'test-only passphrase 🏆' }
const register = () => ({ ...credentials, state: initial() })

async function fixture(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'revline-accounts-'))
  let now = Date.now(),
    server
  const options = { port: 0, dataDir, clock: () => now }
  t.after(async () => {
    await server?.close()
    rmSync(dataDir, { force: true, recursive: true })
  })
  server = await startServer(options)
  assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+$/)
  return {
    get url() {
      return server.url
    },
    database: join(dataDir, 'accounts.sqlite'),
    advance: ms => {
      now += ms
    },
    async restart() {
      await server.close()
      server = await startServer(options)
    },
    async call(action, body, cookie = '', headers = {}) {
      const response = await fetch(server.url + '/api/' + action, {
        method: body === undefined ? 'GET' : action === 'save' ? 'PUT' : 'POST',
        headers: {
          Origin: server.url,
          'X-Revline': '1',
          'Content-Type': 'application/json',
          cookie,
          ...headers
        },
        body: typeof body === 'string' ? body : JSON.stringify(body)
      })
      const data = await response.json()
      assert.equal(response.headers.get('cache-control'), 'no-store')
      assert.ok(!response.headers.has('access-control-allow-origin'))
      if (!response.ok) assert.deepEqual(Object.keys(data), ['error'])
      const setCookie = response.headers.get('set-cookie')
      return { data, status: response.status, setCookie, cookie: setCookie?.split(';')[0] }
    }
  }
}

// Node fetch reserves certain HTTP headers. Exercise the real HTTP parser here.
function rawStatus(url, path, headers, method = 'GET') {
  return new Promise((resolve, reject) => {
    request(url + path, { method, headers }, res => {
      res.resume()
      resolve(res.statusCode)
    })
      .on('error', reject)
      .end()
  })
}

test('new profile saves a purchased shell, parts, tools, money and results across restarts', async t => {
  const f = await fixture(t)
  const account = await f.call('register', register())
  assert.equal(account.status, 201)
  assert.equal(account.data.username, credentials.username)
  assert.deepEqual(account.data.state, initial())
  assert.ok(Number.isSafeInteger(account.data.savedAt))
  assert.equal(account.data.revision, 1)
  const { accountId, revision, state } = account.data
  assert.match(accountId, /^[a-zA-Z0-9_-]{24}$/)
  assert.deepEqual(Object.keys(account.data).sort(), [
    'accountId',
    'revision',
    'savedAt',
    'state',
    'username'
  ])
  for (const attr of ['HttpOnly', 'SameSite=Strict', 'Secure', 'Max-Age=604800', 'Path=/api/'])
    assert.ok(account.setCookie.includes(attr))
  if (process.platform !== 'win32') assert.equal(statSync(f.database).mode & 0o777, 0o600)
  const db = new DatabaseSync(f.database, { readOnly: true })
  try {
    const row = db.prepare('SELECT salt,password_hash FROM players').get()
    assert.equal(row.salt.length, 16)
    assert.equal(row.password_hash.length, 32)
    assert.notEqual(Buffer.from(row.password_hash).toString(), credentials.password)
    const { token_hash } = db.prepare('SELECT token_hash FROM sessions').get()
    const token = account.cookie.split('=')[1]
    assert.deepEqual(Buffer.from(token_hash), createHash('sha256').update(token).digest())
  } finally {
    db.close()
  }

  const unit = state.fleet[0]
  assert.ok(commit(state, unit, { ...unit.build, parts: ['tires'] }))
  assert.ok(state.tools.includes('jack'))
  reward(state, unit, 'drag', 11.41, true)
  assert.ok(purchase(state, carById('sxt'), true))
  f.advance(1000)
  const write = await f.call('save', { accountId, revision, state }, account.cookie)
  assert.equal(write.status, 200)
  assert.equal(write.data.savedAt, account.data.savedAt + 1000)
  assert.equal(write.data.revision, 2)

  await f.restart()
  const restored = { ...account.data, ...write.data, state }
  assert.deepEqual((await f.call('session', undefined, account.cookie)).data, restored)
  const duplicate = await f.call('register', { ...register(), username: credentials.username.toLowerCase() })
  assert.equal(duplicate.status, 409)
  const wrong = await f.call('login', { ...credentials, password: 'different test passphrase' })
  assert.equal(wrong.status, 401)
  assert.equal(wrong.setCookie, null)
  const login = await f.call(
    'login',
    { ...credentials, username: credentials.username.toUpperCase() },
    account.cookie
  )
  assert.equal(login.status, 200)
  assert.deepEqual(login.data, restored)
  assert.notEqual(login.cookie, account.cookie)
  assert.deepEqual((await f.call('session', undefined, account.cookie)).data, { accountId: null })
  const logout = await f.call('logout', { accountId }, login.cookie)
  assert.equal(logout.status, 200)
  assert.match(logout.setCookie, /Max-Age=0/)
  assert.deepEqual((await f.call('session', undefined, login.cookie)).data, { accountId: null })
  assert.equal((await f.call('save', { ...write.data, accountId, state }, login.cookie)).status, 401)
})

test('concurrent saves and switched accounts cannot overwrite another revision or garage', async t => {
  const f = await fixture(t)
  const a = await f.call('register', register())
  const second = await f.call('login', credentials)
  const b = await f.call('register', { ...register(), username: 'Another-Racer' })
  const db = new DatabaseSync(f.database, { readOnly: true })
  try {
    const [first, next] = db.prepare('SELECT salt, password_hash FROM players').all()
    assert.notDeepEqual(first.salt, next.salt)
    assert.notDeepEqual(first.password_hash, next.password_hash)
  } finally {
    db.close()
  }
  const { accountId, revision } = a.data
  const edits = [
    { ...initial(), balance: 100 },
    { ...initial(), balance: 200 }
  ]
  const results = await Promise.all(
    [a, second].map((browser, i) => f.call('save', { accountId, revision, state: edits[i] }, browser.cookie))
  )
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const winner = edits[results.findIndex(r => r.status === 200)]
  const current = (await f.call('session', undefined, a.cookie)).data
  assert.deepEqual(current.state, winner)
  assert.equal(current.revision, 2)
  assert.equal((await f.call('save', { accountId, revision, state: winner }, b.cookie)).status, 409)
  assert.equal((await f.call('logout', { accountId }, b.cookie)).status, 409)
  assert.deepEqual((await f.call('session', undefined, b.cookie)).data, b.data)
  for (const bad of [
    { state: {} },
    { state: { ...winner, balance: -1 } },
    { revision: 2.5 },
    { revision: '2' }
  ]) {
    assert.equal((await f.call('save', { ...current, ...bad }, a.cookie)).status, 400)
  }
  assert.deepEqual((await f.call('session', undefined, second.cookie)).data, current)
  f.advance(7 * 24 * 60 * 60 * 1000)
  assert.deepEqual((await f.call('session', undefined, a.cookie)).data, { accountId: null })
  assert.equal((await f.call('save', current, a.cookie)).status, 401)
  assert.equal((await f.call('logout', { accountId }, a.cookie)).status, 401)
})

test('only the game and health route are public and mutations require same-origin JSON', async t => {
  const f = await fixture(t)
  const health = await fetch(f.url + '/api/health')
  assert.deepEqual(await health.json(), { service: 'revline', version: 1 })
  const guest = await f.call('session')
  assert.equal(guest.status, 200)
  assert.deepEqual(guest.data, { accountId: null })
  assert.equal(guest.setCookie, null)
  const headers = { 'X-Revline': '1', 'Content-Type': 'application/json' }
  assert.equal(await rawStatus(f.url, '/api/session', headers), 200)
  assert.equal(await rawStatus(f.url, '/api/session', {}), 403)
  assert.equal(await rawStatus(f.url, '/api/health', { Host: 'elsewhere.invalid' }), 403)
  assert.equal(await rawStatus(f.url, '/api/login', headers, 'POST'), 403)
  assert.equal(await rawStatus(f.url, '/api/login', { ...headers, Origin: f.url }, 'OPTIONS'), 404)
  for (const path of [
    '/src/main.js',
    '/.revline-data/accounts.sqlite',
    '/server/accounts.mjs',
    '/api/unknown'
  ])
    assert.equal(await rawStatus(f.url, path, headers), 404)
  for (const origin of ['null', 'https://untrusted.invalid', 'http://127.0.0.1:1']) {
    assert.equal((await f.call('register', register(), '', { Origin: origin })).status, 403)
  }
  assert.equal((await f.call('login', credentials, '', { 'Sec-Fetch-Site': 'same-site' })).status, 403)
  assert.equal((await f.call('login', credentials, '', { 'Content-Type': 'text/plain' })).status, 415)
  assert.equal(
    await rawStatus(
      f.url,
      '/api/register',
      { ...headers, Origin: f.url, 'Content-Length': 8 * 1024 ** 2 + 1 },
      'POST'
    ),
    413
  )
  assert.equal((await f.call('save', {})).status, 401)
  for (const body of [
    '{',
    '[]',
    'null',
    { ...register(), state: null },
    { ...register(), username: 'xy' },
    { ...register(), username: 'not valid' },
    { ...register(), username: 'x'.repeat(25) },
    { ...register(), password: 'short' },
    { ...register(), password: 'x'.repeat(129) }
  ])
    assert.equal((await f.call('register', body)).status, 400)
})

test('a burst of incorrect passwords is throttled and recovers after the cooldown', async t => {
  const f = await fixture(t)
  for (let n = 0; n < 6; n++) assert.equal((await f.call('login', credentials)).status, 401)
  const otherCase = { ...credentials, username: credentials.username.toUpperCase() }
  assert.equal((await f.call('login', otherCase)).status, 429)
  f.advance(60_001)
  assert.equal((await f.call('login', credentials)).status, 401)
})

test(
  'served game adds an account marker and a per-request script nonce without editing the offline file',
  { skip: !existsSync(new URL('../Revline.html', import.meta.url)) },
  async t => {
    const f = await fixture(t)
    let previous
    for (const path of ['/', '/Revline.html']) {
      const page = await fetch(f.url + path)
      assert.equal(page.status, 200)
      assert.equal(page.headers.get('cache-control'), 'no-store')
      const nonce = /script-src 'nonce-([^']+)'/.exec(page.headers.get('content-security-policy'))?.[1]
      assert.ok(nonce)
      assert.notEqual(nonce, previous)
      previous = nonce
      let prefix = ''
      for await (const chunk of page.body) {
        prefix += Buffer.from(chunk).toString('latin1')
        if (prefix.includes(' type="module">') || prefix.length > 1024 * 1024) break
      }
      assert.ok(prefix.includes('<head><meta name="revline-accounts" content="server">'))
      assert.ok(prefix.includes(`<script nonce="${nonce}" type="module">`))
    }
  }
)
