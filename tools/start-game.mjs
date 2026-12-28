// The bundled game and the local account service share one browser origin.
import { execFile, spawn } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { get } from 'node:http'
import { join } from 'node:path'
import { promisify } from 'node:util'

const port = 43871
const url = 'http://127.0.0.1:' + port
const run = promisify(execFile)

async function alreadyRunning() {
  // A foreign process might own the port. Never open an unrecognized site.
  try {
    const response = await new Promise((resolve, reject) => {
      get(url + '/api/health', { agent: false, signal: AbortSignal.timeout(2500) }, resolve).on(
        'error',
        reject
      )
    })
    if (response.statusCode !== 200) {
      response.destroy()
      throw Error()
    }
    let body = ''
    response.setEncoding('utf8')
    for await (const chunk of response) {
      body += chunk
      if (body.length > 4096) throw Error()
    }
    const data = JSON.parse(body)
    if (data.service !== 'revline' || data.version !== 1) throw Error()
    return true
  } catch (error) {
    if (error.code === 'ECONNREFUSED') return false
    throw Error('Could not verify the Revline service on port ' + port + '. Check for another app using it.')
  }
}

async function openGame() {
  if (process.platform === 'darwin') {
    try {
      await run('/usr/bin/open', ['-a', 'Google Chrome', url])
    } catch {
      await run('/usr/bin/open', [url])
    }
  } else if (process.platform === 'win32') {
    const dirs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    for (const dir of dirs.filter(Boolean)) {
      const chrome = join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe')
      try {
        await new Promise((resolve, reject) => {
          const browser = spawn(chrome, [url], { stdio: 'ignore', detached: true })
          browser.once('error', reject)
          browser.once('spawn', () => {
            browser.unref()
            resolve()
          })
        })
        return
      } catch {
        // Try the next standard Chrome installation directory.
      }
    }
    await run(join(process.env.SystemRoot, 'System32', 'rundll32.exe'), ['url.dll,FileProtocolHandler', url])
  }
}

async function main() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 13))
    throw Error('Revline accounts require Node.js 22.13 or newer. Found ' + process.version + '.')
  const game = await stat(new URL('../Revline.html', import.meta.url)).catch(() => null)
  if (!game?.isFile() || game.size === 0)
    throw Error('Revline.html is missing. Keep the game and its launcher in the same folder.')

  let service
  if (!(await alreadyRunning())) {
    const { startServer } = await import('../server/revline.mjs').catch(error => {
      if (error.code === 'ERR_MODULE_NOT_FOUND')
        throw Error(
          'Missing server/revline.mjs. Restore the full game folder or run npm run build from source.'
        )
      throw error
    })
    try {
      service = await startServer({ port })
    } catch (error) {
      // Two double-clicks can start both launchers before either begins listening.
      if (error.code !== 'EADDRINUSE' || !(await alreadyRunning())) throw error
    }
  }

  if (service) {
    console.log('Revline is ready at ' + url)
    console.log('Keep this window open for account saves. Press Ctrl+C here to stop Revline.')
    const stop = async () => {
      process.off('SIGINT', stop)
      process.off('SIGTERM', stop)
      await service.close()
    }
    process.on('SIGINT', stop)
    process.on('SIGTERM', stop)
  } else {
    console.log('Revline is already running at ' + url)
  }
  if (!process.argv.includes('--no-open'))
    await openGame().catch(() => console.log('Open ' + url + ' in Chrome to play.'))
}

main().catch(error => {
  console.error('Could not start Revline. ' + error.message)
  process.exitCode = 1
})
