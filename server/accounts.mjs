// Private account host for the portable game. Never serve the source tree,
// database directory or arbitrary user-provided paths.
import { createServer } from 'node:http'
import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { constants, mkdirSync, openSync, closeSync, fchmodSync, fstatSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { validateSave } from '../src/saveFormat.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const host = '127.0.0.1'
const maxBytes = 8 * 1024 * 1024
const lifetime = 7 * 24 * 60 * 60
const derive = promisify(scrypt)
// OWASP Password Storage Cheat Sheet, scrypt profile 2^17 / 8 / 1.
const params = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 }
const random = n => randomBytes(n).toString('base64url')
const digest = token => createHash('sha256').update(token).digest()

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
function reject(status, message) {
  throw new RequestError(status, message)
}
function json(res, body, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    reject(415, 'Expected JSON.')
  const chunks = []
  let count = 0
  const tooBig = () => reject(413, 'The save is too large. Export a backup before retrying.')
  if (Number(req.headers['content-length']) > maxBytes) tooBig()
  // A streaming client may omit Content-Length.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    count += chunk.length
    if (count > maxBytes) tooBig()
    chunks.push(chunk)
  }
  let data
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
  } catch {
    reject(400, 'Invalid JSON.')
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) reject(400, 'Expected an object.')
  return data
}

function serialize(state) {
  if (!validateSave(state)) reject(400, 'The save is invalid or from a different version of Revline.')
  return JSON.stringify(state)
}

function openDatabase(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const file = join(dir, 'accounts.sqlite')
  const fd = openSync(file, constants.O_CREAT | constants.O_RDWR | (constants.O_NOFOLLOW ?? 0), 0o600)
  try {
    const meta = fstatSync(fd)
    if (!meta.isFile() || meta.nlink !== 1) throw Error('Expected a private database file.')
    if (process.platform !== 'win32') fchmodSync(fd, 0o600)
  } finally {
    closeSync(fd)
  }
  const db = new DatabaseSync(file)
  try {
    db.exec(`
  PRAGMA foreign_keys=ON;
  PRAGMA busy_timeout=2500;
  CREATE TABLE IF NOT EXISTS players (
     id TEXT PRIMARY KEY,
     username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     salt BLOB NOT NULL, password_hash BLOB NOT NULL,
     save TEXT NOT NULL, revision INTEGER NOT NULL, saved_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
     token_hash BLOB PRIMARY KEY,
     player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
     expires INTEGER NOT NULL
  ) STRICT;
 `)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

// Limit both the number of recent failures and concurrent memory-intensive
// password derivations. Only loopback clients can reach this process.
function passwordChecks(clock) {
  const failures = new Map()
  const dummy = randomBytes(32)
  let working = 0,
    attempts = []
  return async function check(name, password, existing, register) {
    if (typeof name !== 'string' || !/^[A-Za-z0-9_-]{3,24}$/.test(name))
      reject(400, 'Use 3–24 letters, numbers, underscores or hyphens for your username.')
    if (
      typeof password !== 'string' ||
      password.length > 256 ||
      !password.isWellFormed() ||
      [...password].length < 12 ||
      [...password].length > 128
    )
      reject(400, 'Use a password with 12–128 characters.')
    const key = name.toLowerCase(),
      now = clock()
    attempts = attempts.filter(t => now - t < 60_000)
    for (const [k, e] of failures) if (e.until <= now) failures.delete(k)
    if (working >= 2 || attempts.length >= 30 || (failures.get(key)?.count || 0) >= 6)
      reject(429, 'Too many sign-in attempts. Try again in a minute.')
    attempts.push(now)
    working++
    const salt = register || !existing ? randomBytes(16) : existing.salt
    let hash
    try {
      hash = await derive(password, salt, 32, params)
    } finally {
      working--
    }
    if (!register && (!timingSafeEqual(hash, existing?.password_hash || dummy) || !existing)) {
      failures.set(key, { count: 1 + (failures.get(key)?.count || 0), until: now + 60_000 })
      reject(401, 'Incorrect username or password.')
    }
    if (!register) failures.delete(key)
    return { salt, hash }
  }
}

function sessions(db, clock) {
  const check = passwordChecks(clock)
  const credentials = db.prepare('SELECT id,salt,password_hash FROM players WHERE username=?')
  const create = db.prepare('INSERT INTO players VALUES (?,?,?,?,?,1,?) ON CONFLICT(username) DO NOTHING')
  const put = db.prepare('UPDATE players SET save=?,revision=revision+1,saved_at=? WHERE id=? AND revision=?')
  const profile = db.prepare(
    'SELECT username,id AS accountId,revision,saved_at AS savedAt,save FROM players WHERE id=?'
  )
  const find = db.prepare('SELECT player FROM sessions WHERE token_hash=? AND expires>?')
  const begin = db.prepare('INSERT INTO sessions VALUES (?,?,?)')
  const revoke = db.prepare('DELETE FROM sessions WHERE token_hash=?')
  const prune = db.prepare('DELETE FROM sessions WHERE expires<=?')
  prune.run(clock())
  function identify(req) {
    const token = /(?:^|;\s*)revline_session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie || '')?.[1]
    return token ? digest(token) : null
  }
  function describe(id) {
    if (!id) return { accountId: null }
    const { save, ...data } = profile.get(id)
    return { ...data, state: JSON.parse(save) }
  }
  function cookie(res, token = '') {
    // Chrome treats loopback origins as trustworthy. Cookies are scoped to API requests.
    res.setHeader(
      'Set-Cookie',
      `revline_session=${token}; Max-Age=${token ? lifetime : 0}; Path=/api/; HttpOnly; Secure; SameSite=Strict`
    )
  }
  async function authenticate(req, res, body, register) {
    const { username, password } = body
    const state = register ? serialize(body.state) : null
    const existing =
      !register && typeof username === 'string' && username.length <= 24 ? credentials.get(username) : null
    const { salt, hash } = await check(username, password, existing, register)
    const now = clock(),
      id = register ? random(18) : existing.id,
      token = random(32)
    const previous = identify(req)
    db.exec('BEGIN IMMEDIATE')
    try {
      if (register && !create.run(id, username, salt, hash, state, now).changes)
        reject(409, 'That username is taken.')
      if (previous) revoke.run(previous)
      prune.run(now)
      begin.run(digest(token), id, now + lifetime * 1000)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    cookie(res, token)
    json(res, describe(id), register ? 201 : 200)
  }
  return async (req, res) => {
    const route = req.method + ' ' + req.url
    const key = identify(req)
    if (route === 'GET /api/session') return json(res, describe(key && find.get(key, clock())?.player))
    if (!['POST /api/register', 'POST /api/login', 'PUT /api/save', 'POST /api/logout'].includes(route))
      reject(404, 'Unknown account action.')
    const body = await readBody(req)
    if (route === 'POST /api/register' || route === 'POST /api/login')
      return authenticate(req, res, body, route === 'POST /api/register')
    // Resolve authentication again only after the request has finished streaming.
    const id = key && find.get(key, clock())?.player
    if (!id) reject(401, 'Your session has expired. Sign in again.')
    if (body.accountId !== id) reject(409, 'This browser has switched accounts. Reopen your profile.')
    if (route === 'POST /api/logout') {
      revoke.run(key)
      cookie(res)
      return json(res, { accountId: null })
    }
    if (!Number.isSafeInteger(body.revision) || body.revision < 1)
      reject(400, 'Missing or invalid save revision.')
    const save = serialize(body.state)
    const savedAt = clock()
    if (!put.run(save, savedAt, id, body.revision).changes)
      reject(409, 'A newer save exists. Reload it or export your unsaved progress.')
    json(res, { revision: body.revision + 1, savedAt })
  }
}

// Only patch the start of the generated file. Stream the large embedded
// artwork instead of duplicating it in memory for each browser tab.
async function serveGame(res, file) {
  const handle = await open(file, 'r')
  try {
    const buf = Buffer.allocUnsafe(1024 * 1024)
    const { bytesRead } = await handle.read(buf)
    const prefix = buf.subarray(0, bytesRead)
    const head = prefix.indexOf('<head>'),
      script = prefix.indexOf('<script type="module">')
    if (head < 0 || script < head + 6) reject(503, 'Rebuild the standalone game before starting Revline.')
    const nonce = random(24)
    const policy = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; media-src 'self' blob: data:; connect-src 'self' blob: data:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': policy })
    res.write(prefix.subarray(0, head + 6))
    res.write('<meta name="revline-accounts" content="server">')
    res.write(prefix.subarray(head + 6, script + 7))
    res.write(` nonce="${nonce}"`)
    res.write(prefix.subarray(script + 7))
    await pipeline(handle.createReadStream({ start: bytesRead, autoClose: false }), res)
  } finally {
    await handle.close()
  }
}

export async function startServer({
  port = 43871,
  dataDir = process.env.REVLINE_DATA_DIR || join(root, '.revline-data'),
  clock = Date.now
} = {}) {
  // Node also accepts filesystem paths in listen(). Keep this interface TCP-only.
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw RangeError('Invalid Revline port.')
  const db = openDatabase(resolve(dataDir))
  const api = sessions(db, clock)
  let url
  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    try {
      if (
        `http://${req.headers.host}` !== url ||
        (req.headers.origin !== undefined && req.headers.origin !== url)
      )
        reject(403, 'Only the local Revline game can access this server.')
      if (req.method === 'GET' && (req.url === '/' || req.url === '/Revline.html'))
        return await serveGame(res, join(root, 'Revline.html'))
      if (req.method === 'GET' && req.url === '/api/health')
        return json(res, { service: 'revline', version: 1 })
      if (
        req.headers['x-revline'] !== '1' ||
        (req.method !== 'GET' && req.headers.origin !== url) ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')
      )
        reject(403, 'Only same-origin Revline requests are allowed.')
      await api(req, res)
    } catch (e) {
      if (res.headersSent || res.destroyed) return res.destroy()
      if (!req.complete) {
        res.setHeader('Connection', 'close')
        req.resume()
      }
      if (e instanceof RequestError) json(res, { error: e.message }, e.status)
      else
        json(res, { error: 'Revline could not complete this request. Check the local account server.' }, 500)
    }
  })
  try {
    await new Promise((done, fail) => {
      server.once('error', fail)
      server.listen(port, host, () => {
        url = `http://${host}:${server.address().port}`
        server.off('error', fail)
        done()
      })
    })
  } catch (e) {
    db.close()
    throw e
  }
  async function close() {
    await new Promise(done => {
      server.close(done)
      server.closeAllConnections()
    })
    db.close()
  }
  return { url, close }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = await startServer()
  console.log('Revline is ready at ' + server.url)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close())
}
