import { sample } from './diagnosticLabs.js'

export function graph(trace, index, fixed = false) {
  const { reference, actual, inputs } = trace
  const ceiling = Math.max(...reference, ...actual)
  const x = i => 38 + (276 * i) / (inputs.length - 1)
  const y = value => 106 - (90 * value) / ceiling
  const row = sample(trace, index)
  const value = fixed ? row.reference : row.actual
  const { label } = row
  const path = values => values.map((reading, i) => x(i) + ',' + y(reading)).join(' ')
  const reading = (title, value, cls) =>
    `<div><small>${title}</small><strong class="${cls}">${value} <span>${trace.unit}</span></strong></div>`
  const report = `${trace.input} ${label} · Reference ${row.reference} ${trace.unit} · Measured ${value} ${trace.unit}`
  return `<div class="ac-measurements" aria-live="polite">
    ${reading('Reference', row.reference, 'ac-reference')}
    ${reading(fixed ? 'Restored' : 'Measured', value, 'ac-actual')}
    ${reading('Gap', fixed ? 0 : row.gap, '')}
  </div>
  <svg class="ac-trace" role="img" aria-label="${report}" viewBox="0 0 346 136">
   ${[0, 0.5, 1].map(f => `<path d="M38 ${y(f * ceiling)}H314" class="ac-gridline"/><text x="30" y="${y(f * ceiling) + 4}" text-anchor="end">${Number((f * ceiling).toFixed(2))}</text>`).join('')}
   ${inputs.map((v, i) => `<path d="M${x(i)} 16V106" class="ac-gridline"/><text x="${x(i)}" y="124" text-anchor="middle" class="${i === index ? 'ac-selected' : ''}">${v}</text>`).join('')}
   <path d="M${x(index)} 10V110" stroke="#ffffff91" stroke-dasharray="2 2"/>
   <polyline points="${path(reference)}" fill="none" stroke-linecap="round" stroke="#74e7b2" stroke-width="2.8"/>
   <polyline points="${path(fixed ? reference : actual)}" fill="none" stroke="#ff9668" stroke-width="2" stroke-dasharray="5 3"/>
   <circle cx="${x(index)}" cy="${y(row.reference)}" r="5.3" fill="#74e7b2" stroke="#122323"/>
   <circle cx="${x(index)}" cy="${y(value)}" r="3.8" fill="#ff9668" stroke="#271a14"/>
  </svg>
  <label for="sample-index">${trace.input}<strong>${label}</strong></label>`
}

export function scope(item, run) {
  const trace = item.trace
  const logged = !!(run.seen & 2)
  const index = logged ? trace.target : 0
  const verified = run.phase === 1 && run.pick === 0
  return `<section class="ac-scope">
    <div class="ac-scope-title">Signal lab <small>${verified ? 'Compare repair' : logged ? 'Sample recorded' : 'Simulated data'}</small></div>
    <div class="ac-probe">${graph(trace, index)}</div>
    <input id="sample-index" type="range" min="0" max="${trace.inputs.length - 1}" step="1" value="${index}" aria-valuetext="${sample(trace, index).label}">
    ${verified ? '<button type="button" class="btn compact" data-study="repair" aria-pressed="false">Simulate repaired trace</button>' : ''}
    ${
      logged
        ? ''
        : `<p>Move the slider to the largest gap between the two readings.</p>
    <button type="button" data-study="check:1" class="btn compact">Record sample</button>
    <div class="ac-try" role="status"></div>`
    }
  </section>`
}

export function moveProbe(root, trace) {
  const input = root.querySelector('#sample-index')
  const index = Number(input.value)
  const repaired = root.querySelector('[data-study="repair"]')?.getAttribute('aria-pressed') === 'true'
  root.querySelector('.ac-probe').innerHTML = graph(trace, index, repaired)
  input.setAttribute('aria-valuetext', sample(trace, index).label)
  const hint = root.querySelector('.ac-try')
  if (hint) hint.textContent = ''
}
