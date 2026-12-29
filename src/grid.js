import { carName, esc, icon } from './ui.js'
import { coursePhoto } from './race-menu.js'
import { mapProjection } from './events.js'
import './grid.css'

// Let the browser commit a frame before the main thread builds Three.js geometry.
const paint = () => new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
export function staging(plan, car, app) {
  const page = document.createElement('section')
  page.id = 'race-loading'
  page.setAttribute('role', 'status')
  const path = plan.drag ? 'M 18 90 H 162' : 'M ' + mapProjection(plan.track).points + ' Z'
  page.innerHTML = `<div class="grid-photo" style="${coursePhoto(plan.id)}"></div><div class="grid-cut"></div>
 <div class="grid-title"><span>${icon('Race', 18)} ${plan.loan ? 'Test drive' : plan.rivals ? 'Race day' : 'Time trial'}</span>
 <h1>${esc(plan.location.name)}</h1><strong>${esc(carName(car))}</strong>
 <div class="grid-lamps" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
 <div id="grid-phase"></div></div>
 <svg viewBox="0 0 180 180" aria-hidden="true"><path d="${path}" stroke="#fff6" stroke-width="5"/><path d="${path}" pathLength="100" stroke="var(--hot)" stroke-width="5" stroke-dasharray="23 77"/></svg>`
  document.body.append(page)
  app.inert = true
  return {
    async phase(label) {
      page.querySelector('#grid-phase').textContent = label
      await paint()
    },
    close() {
      app.inert = false
      page.remove()
    }
  }
}
