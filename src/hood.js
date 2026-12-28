import * as T from 'three'

// SXT uses the same outer fenders as the SRT reference. Loft the closed
// hood from centre-line and fender heights sampled at 70 mm stations.
// Dimensions are in mm in the tables, metres in car space.
const crown = [899, 924, 946, 964, 979, 993, 1005, 1016, 1025, 1033, 1042, 1049, 1056, 1062, 1066, 1068]
const rail = [822, 847, 867, 884, 896, 906, 912, 918, 924, 930, 936, 941, 945, 947, 950, 955]
function curve(a, t) {
  const i = Math.min(a.length - 2, Math.floor(t)),
    f = t - i
  const start = a[i],
    end = a[i + 1],
    m = (end - (a[i - 1] ?? 2 * start - end)) / 2,
    n = ((a[i + 2] ?? 2 * end - start) - start) / 2
  return start + f * (m + f * (3 * (end - start) - 2 * m - n + f * (m + n + 2 * (start - end))))
}
export function panel(x, z) {
  const t = T.MathUtils.clamp((z + 2.2) / 0.07, 0, 15)
  const h = curve(crown, t)
  const u = Math.abs(x) / 0.73
  const ridge = T.MathUtils.smoothstep(t, 1, 14)
  const shoulder = T.MathUtils.smoothstep(u, 0.317, 0.51)
  return (h - (h - curve(rail, t)) * (u ** 1.47 * (1 - 0.28 * ridge) + 0.28 * ridge * shoulder)) / 1000
}
export function recessVents(x, y, z, r) {
  if (Math.abs(x) > 0.73 || z < -2.2 || z > -1.15 || y < 0.777) return y
  const edge = Math.min(0.73 - Math.abs(x), z + 2.2, -1.15 - z)
  const weight = T.MathUtils.smoothstep(edge, 0, 0.027)
  return T.MathUtils.lerp(y, Math.min(y, panel(x, z) + r - 0.348 - 0.006), weight)
}
export function closedHood(radius) {
  const g = new T.PlaneGeometry(1.46, 1.05, 104, 70).rotateX(-Math.PI / 2).translate(0, 0, -1.675)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i)
    const edge = Math.min(0.73 - Math.abs(x), z + 2.2, -1.15 - z)
    const border = 1 - T.MathUtils.smoothstep(edge, 0, 0.026)
    p.setY(i, panel(x, z) + radius - 0.348 - 0.012 * border)
  }
  g.computeVertexNormals()
  return g
}
