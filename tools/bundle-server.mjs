// Ship the same save validator as the browser without requiring node_modules to play.
import { writeFile } from 'node:fs/promises'
import { isBuiltin } from 'node:module'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const { output } = await build({
  root: fileURLToPath(new URL('../', import.meta.url)),
  configFile: false,
  publicDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: 'server/accounts.mjs',
    target: 'node22',
    write: false,
    rolldownOptions: { output: { codeSplitting: false } }
  }
})

// Only write the generated module. The server folder also contains source files.
const [entry] = output
if (output.length !== 1 || !entry.isEntry || ![...entry.imports, ...entry.dynamicImports].every(isBuiltin))
  throw Error('The portable Revline account server must be one file with only Node.js imports.')
await writeFile(new URL('../server/revline.mjs', import.meta.url), entry.code)
