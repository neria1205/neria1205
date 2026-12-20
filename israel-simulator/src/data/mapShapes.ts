/** Schematic outline of the country for the "מפה" screen: hand-placed lon/lat vertices projected to a 0..~210 x 0..520 canvas.
 *  Stylised game map, NOT cartography and not a statement about borders (verified:false). Gaza is left out of the silhouette. */
type P = [number, number]
const X0 = 34.15, Y0 = 33.4, KX = 114, KY = 133
const pr = ([lon, lat]: P): P => [Math.round((lon - X0) * KX * 10) / 10, Math.round((Y0 - lat) * KY * 10) / 10]
const path = (pts: P[]) => 'M' + pts.map(p => pr(p).join(',')).join(' L') + ' Z'

const RN: P = [35.10, 33.09], ACRE: P = [35.07, 32.92], BAY: P = [35.03, 32.83], CARM: P = [34.96, 32.82], ATL: P = [34.94, 32.69]
const HAD: P = [34.88, 32.45], NET: P = [34.84, 32.33], HER: P = [34.79, 32.17], TLV: P = [34.76, 32.07], BY: P = [34.74, 32.01], RISH: P = [34.74, 31.96]
const ASHD: P = [34.64, 31.80], ASHK: P = [34.55, 31.67]
const H1: P = [35.15, 32.95], H2: P = [35.30, 32.80], H3: P = [35.28, 32.60], JA: P = [35.05, 32.58]
const JB: P = [35.28, 32.56], JC: P = [35.55, 32.45], JD: P = [35.55, 32.00], JE: P = [35.52, 31.77], JF: P = [35.42, 31.45], JG: P = [35.20, 31.30], JH: P = [34.98, 31.35]
const JW: P[] = [[34.98, 31.62], [35.00, 31.85], [34.98, 32.10], [34.98, 32.30], [35.05, 32.45]]

export interface Shape { id: string; d: string; /** callout/label anchor (svg units) */ c: P; /** pin corner anchor (svg units) */ pin: P }
export const SHAPES: Shape[] = [
  { id: 'south', c: pr([35.0, 30.55]), pin: pr([35.12, 30.2]), d: path([ASHD, ASHK, [34.50, 31.55], [34.27, 31.22], [34.89, 29.50], [34.98, 29.55], [35.05, 30.0], [35.15, 30.5], [35.32, 30.9], [35.40, 31.05], JF, JG, JH, ...[...JW].slice(0, 1), [34.95, 31.65]]) },
  { id: 'judea', c: pr([35.28, 32.05]), pin: pr([35.46, 32.32]), d: path([JA, JB, JC, JD, JE, JF, JG, JH, ...JW]) },
  { id: 'north', c: pr([35.45, 32.98]), pin: pr([35.75, 33.2]), d: path([RN, ACRE, H1, H2, H3, JB, JC, [35.55, 32.70], [35.57, 32.75], [35.80, 32.75], [35.85, 33.10], [35.77, 33.30], [35.58, 33.28]]) },
  { id: 'haifa', c: pr([35.12, 32.74]), pin: pr([35.24, 32.9]), d: path([ACRE, BAY, CARM, ATL, JA, H3, H2, H1]) },
  { id: 'center', c: pr([34.99, 32.28]), pin: pr([34.99, 32.55]), d: path([ATL, JA, ...[...JW].reverse(), [34.95, 31.65], ASHD, RISH, BY, TLV, HER, NET, HAD]) },
  { id: 'telaviv', c: pr([34.86, 32.06]), pin: pr([34.93, 32.15]), d: path([HER, [34.90, 32.18], [34.97, 32.05], [34.92, 31.93], RISH, BY, TLV]) },
  { id: 'jerusalem', c: pr([35.22, 31.74]), pin: pr([35.34, 31.88]), d: path([[35.05, 31.85], [35.22, 31.93], [35.36, 31.82], [35.38, 31.60], [35.22, 31.55], [35.02, 31.62]]) },
]
export const SEA = [
  { id: 'galilee', d: path([[35.52, 32.88], [35.60, 32.88], [35.62, 32.72], [35.54, 32.70]]) },
  { id: 'dead', d: path([[35.45, 31.78], [35.54, 31.62], [35.48, 31.30], [35.41, 31.05], [35.36, 31.06], [35.37, 31.35], [35.41, 31.62]]) },
]
export const SEA_LABELS = [
  { t: 'הים התיכון', c: pr([34.25, 32.55]) }, { t: 'הכנרת', c: pr([35.75, 32.62]) }, { t: 'ים המלח', c: pr([35.72, 31.35]) }, { t: 'מפרץ אילת', c: pr([34.5, 29.75]) },
]
