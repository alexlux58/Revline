// Pack the production entry and public art into a portable, offline Chrome file.
// Create object URLs once, so the same embedded plate can be reused for every card.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const dir = new URL('./dist/', import.meta.url)
const file = name => readFileSync(new URL(name.replace(/^\//, ''), dir))
const data = (name, type) => 'data:' + type + ';base64,' + file(name).toString('base64')
const html = file('index.html').toString()
const logo = data('revline.svg', 'image/svg+xml')
const images = Object.fromEntries(
  readdirSync(new URL('art/', dir))
    .filter(name => /\.(png|webp|jpg|glb|wav|mp3)$/.test(name))
    .map(name => [name, file('art/' + name).toString('base64')])
)
const entry = html.match(/<script [^>]*src="([^"]+)"><\/script>/)
const css = html.match(/<link rel="stylesheet" [^>]*href="([^"]+)">/)
const styles = file(css[1])
  .toString()
  .replace(/url\(\.\/([^)]+\.woff2)\)/g, (_, name) => 'url(' + data('assets/' + name, 'font/woff2') + ')')
const bundle = file(entry[1])
  .toString()
  .replace(/<\/script/gi, '<\\/script')
const init = `globalThis.revlineBodies=${readFileSync(new URL('./src/bodyData.json', import.meta.url), 'utf8')};\nglobalThis.revlineAssets={logo:${JSON.stringify(logo)}};
for (const [name,encoded] of Object.entries(${JSON.stringify(images)})) {
 const ext=name.split('.').pop()
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded), c=>c.charCodeAt(0));
 const type=({jpg:'image/jpeg',glb:'model/gltf-binary',mp3:'audio/mpeg',wav:'audio/wav'})[ext]||'image/'+ext
 globalThis.revlineAssets[name]=URL.createObjectURL(new Blob([bytes],{type}));
}`
const notices = ['three', 'lucide', '@fontsource/barlow-condensed', '@fontsource-variable/inter']
  .map(pkg => {
    const license = readFileSync(new URL('./node_modules/' + pkg + '/LICENSE', import.meta.url), 'utf8')
    return pkg + '\n' + license
  })
  .concat(
    'fflate 0.8.4 via Three.js\n' + readFileSync(new URL('./docs/fflate.LICENSE', import.meta.url), 'utf8'),
    [
      'bodywork',
      'durango-notes',
      'trx-notes',
      'raptor-notes',
      'heritage-notes',
      'euro07',
      'japan07',
      'exotic07',
      'tool-lab',
      'fitment',
      'alignment',
      'keyboard',
      'accounts',
      'media',
      'lineup12',
      'bmw',
      'cities',
      'race12',
      'flight',
      'audio',
      'surfaces',
      'academy',
      'garage'
    ].map(name => readFileSync(new URL('./docs/' + name + '.md', import.meta.url), 'utf8'))
  )
  .join('\n\n')
writeFileSync(new URL('notices.txt', dir), notices)
const portable = html
  .replace('./revline.svg', logo)
  .replace(entry[0], '')
  .replace(css[0], () => '<style>' + styles + '</style>')
  .replace(
    '</body>',
    () =>
      `<script type="module">${init}\n${bundle}\n</script>\n<!-- ${notices.replaceAll('--', '—')} -->\n</body>`
  )
writeFileSync(new URL('Revline.html', import.meta.url), portable)
console.log('Portable game built · Revline.html')
