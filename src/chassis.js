// Schematic for learning. X runs from front to back, independent of wheelbase.
export function chassis(car, b) {
  const mid = car.mount === 'mid' || car.mount === 'rear',
    rearBox = mid || car.id === 'gtr'
  const ex = car.mount === 'rear' ? 535 : mid ? 416 : 178,
    tx = car.mount === 'rear' ? 458 : rearBox ? 500 : 260
  const points = [
    ['running', 'Tires', 95, 188, 66],
    ['rolling', 'Suspension', 229, 190, 110],
    ['engine', 'Engine', 364, ex, 144],
    ['axles', 'Axles', 555, 486, 113],
    ['plumbing', 'Cooling & fuel', 97, 110, 170],
    ['stopping', 'Brakes', 248, 187, 201],
    ['gearbox', 'Gearbox', 419, tx, 154],
    ['wiring', 'ECU & exhaust', 568, 556, 186]
  ]
  const on = k => (k === 'gearbox' || k === 'engine' ? !!b[k] : b.base.includes(k))
  const cls = k => (on(k) ? 'fitted' : '')
  const grouped = (k, html) => `<g class="component ${cls(k)}" data-block="${k}">${html}</g>`
  const wheels = draw =>
    [185, 486]
      .map(x =>
        [74, 216]
          .map((y, j) => `<g transform="translate(${x},${y}) scale(1,${j ? -1 : 1})">${draw}</g>`)
          .join('')
      )
      .join('')
  const rows = points
    .map(([id, name, labelX, x, y], i) => {
      const upper = i < 4,
        Y = upper ? 20 : 269
      const action = id === 'engine' ? 'tab:Engine' : id === 'gearbox' ? 'tab:Transmission' : 'base:' + id
      return `<g class="callout ${cls(id)}" data-do="${action}" role="button" tabindex="0" aria-label="${name}" aria-pressed="${on(id)}">
   <path d="M${labelX} ${Y}V${upper ? 42 : 248}L${x} ${y}" fill="none"/><circle cx="${x}" cy="${y}" r="3"/>
   <rect rx="6" x="${labelX - 65}" y="${Y - 16}" width="130" height="32"/><text x="${labelX}" y="${Y + 5}" text-anchor="middle">${on(id) ? '✓ ' : ''}${name}</text></g>`
    })
    .join('')
  const fitted = points.filter(([k]) => on(k)).length
  return `<div class="plan">
  <div class="line"><h3>Assembly plan</h3><small>${fitted} / 8 systems</small></div>
  <svg viewBox="0 0 660 290" role="group" aria-label="Interactive vehicle layout">
   <g fill="#252c35" stroke="#535b66" stroke-width="1.5" stroke-linejoin="round">
    <path d="M78 81Q85 57 146 57H544Q590 57 596 89V201Q590 233 544 233H146Q85 233 78 209Q64 145 78 81Z"/>
    <path d="M99 101H556V189H99ZM114 94V196M550 104V185M278 62L231 99V191L278 228M422 63L458 100V190L422 227" fill="#171c22"/>
    <path d="M250 114H435V172H250ZM262 82H439M262 208H439M330 62V228M359 62V228M224 84H257M224 204H257" fill="none"/>
   </g>
   ${grouped('plumbing', '<rect x="95" y="98" width="20" height="94" rx="4"/><path d="M100 103V187M105 103V187M110 103V187M115 110H148M115 175H148"/><rect x="370" y="160" width="52" height="32" rx="6"/><path d="M370 184H210V170"/>')}
   ${grouped('wiring', `<rect x="231" y="82" width="28" height="24" rx="3"/><path d="M232 92H210V127M${ex} 133V105H540V117H594M${ex} 162V186H540V174H594" fill="none"/><rect x="513" y="99" width="49" height="13" rx="5"/><rect x="513" y="179" width="49" height="13" rx="5"/>`)}
   ${grouped('rolling', wheels('<path d="M-29 2L0 43L29 2M-18 20H18"/><rect x="-4" y="10" width="8" height="29" rx="3"/>') + '<rect x="208" y="89" width="8" height="111" rx="3"/>')}
   ${grouped('axles', `<path d="M206 142H486V149H206Z"/><rect x="482" y="75" width="8" height="140"/><circle cx="486" cy="145" r="17"/>${car.drive === 'AWD' ? '<rect x="181" y="75" width="8" height="140"/>' : ''}`)}
   ${grouped('running', wheels('<rect x="-33" y="-14" width="66" height="28" rx="7"/><path d="M-28 -7H28M-28 0H28M-28 7H28"/>'))}
   ${grouped('stopping', wheels('<rect x="-22" y="14" width="44" height="6" rx="2"/><rect x="-20" y="12" width="14" height="10" rx="2"/>'))}
   ${grouped('gearbox', `<g transform="translate(${tx} 145)"><path d="M-35-22H-5L7-12H36V12H7L-5 22H-35Z"/><path d="M-23-20V20M-12-20V20M-1-15V15M11-10V10M24-10V10"/></g>`)}
   ${grouped('engine', `<g transform="translate(${ex} 145)"><rect x="-39" y="-31" width="78" height="62" rx="8"/><rect x="-31" y="-22" width="62" height="11" rx="3"/><rect x="-31" y="11" width="62" height="11" rx="3"/><rect x="-26" y="-6" width="52" height="12" rx="4"/></g>`)}
   ${rows}
  </svg>
  <small>Front at left · Illustrative layout. Select a system to fit it or choose its parts. ECU means engine control unit.</small>
 </div>`
}
