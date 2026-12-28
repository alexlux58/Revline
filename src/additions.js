import { euroDetails } from './euroDetails.js'
import { japanDetails } from './japanDetails.js'
import { exoticDetails } from './exoticDetails.js'
export const additions = { ...euroDetails, ...japanDetails, ...exoticDetails }
export const extraField = key =>
  Object.fromEntries(Object.entries(additions).map(([id, info]) => [id, info[key]]))
