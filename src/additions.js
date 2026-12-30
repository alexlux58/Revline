import { lineupDetails } from './lineupDetails.js'
import { euroDetails } from './euroDetails.js'
import { japanDetails } from './japanDetails.js'
import { exoticDetails } from './exoticDetails.js'
import { bavarianDetails } from './bavarianDetails.js'
export const lofts = { ...lineupDetails, ...bavarianDetails }
export const additions = { ...euroDetails, ...japanDetails, ...exoticDetails, ...lofts }
export const extraField = key =>
  Object.fromEntries(Object.entries(additions).map(([id, info]) => [id, info[key]]))
