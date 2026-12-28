import { extraField } from './additions.js'
// One visible stock reference per catalog entry. Swaps keep the host body.
import { fitments } from './wheels.js'
import { esc } from './ui.js'
export const modelNotes = {
  ...extraField('note'),
  durango: [
    'Original SUV model',
    'Look for the center hood scoop, twin heat extractors, black grille, rear light band and dual exhaust outlets. The cabin, badges and contours are simplified.'
  ],
  trx: [
    'Original Crew Cab model',
    'The 2023 TRX has a sculpted power hood, wide arches, short open bed and twin exhausts. This example wears the optional bedside graphics and steps. The cabin and small fittings are approximate.'
  ],
  raptor: [
    'Original SuperCrew model',
    'This is the 3.5 L V6 with the standard 35-inch tire package. Check the amber lamps, vented fenders and tailgate. The cabin and graphics are simplified. A V8 swap leaves the exterior unchanged.'
  ],
  sxt: [
    'Shared Challenger body',
    'A closed hood, narrow fenders and 18-inch rims distinguish the SXT. The bumper and rear panels retain elements from a 2015 Hellcat.'
  ],
  rt: [
    'Shared Challenger body',
    'Look for the R/T grille badge, single scoop and 20-inch wheels. The vents and bumper still resemble the 2015 Hellcat body.'
  ],
  scat: [
    'Shared Challenger body',
    'The 392 badge, single scoop, flared arches and wider tires distinguish the Scat Pack. The flares are shaped from the 2015 body.'
  ],
  hellcat: [
    'Shared Challenger body',
    'The twin forward-facing hood intakes, wider tires and widened arches update a 2015 Hellcat shell. The rear panels and cabin retain earlier details.'
  ],
  charger: [
    'Shared Charger body',
    'Look for the R/T grille badge, running lights and narrower tires. The 2017 Hellcat donor still determines the shape of the hood, bumper and rear.'
  ],
  chargerSrt: [
    'Shared Charger body',
    'The SRT grille, running lights, flared arches and wider tires update the 2017 Hellcat. The lower valance and rear contours still follow the earlier car.'
  ],
  m2: [
    'G87 styling on an earlier coupé',
    'Square air inlets, compact kidneys, single projectors and staggered wheels pick out the 2023 car. The cabin, fenders and side panels follow the earlier M2.'
  ],
  m3: [
    'G80 styling on an earlier sedan',
    'Look for tall split kidneys, twin running lights and the sedan’s four doors. The roofline, quarter panels and trunk retain earlier M3 proportions.'
  ],
  m4: [
    'G82 styling on an earlier coupé',
    'The Competition has a tall grille, revised lighting and larger rear rims. The roofline, side panels and trunk retain earlier M4 proportions.'
  ],
  m5: [
    'F90 sedan',
    'This car uses a 2021 M5 CS model with neutral trim, new rear lighting and 20-inch wheels. Some CS hood and aero details remain on the Competition.'
  ],
  amg: [
    'C 63 coupé',
    'Look for the long doors, sloping roof and vertical AMG grille. The coupe model retains earlier lamp shapes and bumper details.'
  ],
  camaro: [
    'Sixth-generation Camaro',
    'The slim lamps, grille, rear light pairs and low spoiler represent the 1SS. The roof, hood and side contours come from a custom ZL1 1LE shell.'
  ],
  mustang: [
    'S650 styling on a 2019 fastback',
    'The three-segment lamps and angular grilles represent the 2024 GT. The roof, sides and rear panel still reflect the previous generation.'
  ],
  gtr: [
    'R35 with Premium styling',
    'Look for the separated grilles, hexagonal running lights and low, swept rear wing. The Nismo-based body retains its side skirts and rear diffuser.'
  ],
  skyline: [
    'R34 with V-Spec II details',
    'The offset hood inlet feeds air toward the turbo side. Compare the four rear lamp rings and asymmetric fog and reverse lights. The carbon hood uses a painted finish.'
  ],
  viper: [
    'GTS styling on a 2010 coupé',
    'The grille, hood extractors, side outlets and lamp guides represent the 2017 GTS. The roof, wheel openings and cabin still reflect the earlier generation.'
  ],
  supra: [
    'A90 coupé',
    'Look for the double-bubble roof and the wider rear tires on the 3.0. The model captures the A90 body shape. The small trim details and rim pattern are approximate.'
  ],
  corvette: [
    'C8 Stingray',
    'Look for the forward cabin, side air inlets and wider rear tires. This is a Stingray body with staggered wheels. Small trim details and the wheel design are approximate.'
  ]
}
export function modelInfo(c) {
  const [body, guide] = modelNotes[c.id],
    [f, r, fw, rw] = fitments[c.id]
  return `<div class="model-notes"><div class="kicker">${c.year} &nbsp; / &nbsp; ${esc(c.trim)}</div><h3>${body}</h3><p>${guide}</p>
  <div class="axles"><span>Front<strong>${f}″ rim · ${fw} mm tire</strong></span><span>Rear<strong>${r}″ rim · ${rw} mm tire</strong></span></div>
  <p class="fine">Wheelbase ${Math.round(c.wheelbase * 1000).toLocaleString('en-US')} mm · Stock appearance</p>
  <p class="fine">Rim size measures diameter. Tire width is the nominal section width. The models illustrate proportions and do not establish parts compatibility.</p></div>`
}
