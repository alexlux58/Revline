// Interior positions are metres in Three's x/z plane. Test a circular
// footprint against cars, equipment and walls before accepting each step.
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function navigable(p, blocks) {
  if (Math.abs(p.x) > 11.48 || Math.abs(p.z) > 9.46) return false
  return blocks.every(
    b =>
      Math.hypot(Math.max(0, Math.abs(p.x - b.x) - b.w / 2), Math.max(0, Math.abs(p.z - b.z) - b.d / 2)) >
      0.34
  )
}
export function slide(p, x, z, blocks) {
  const count = Math.ceil(Math.hypot(x, z) / 0.12)
  for (let i = 0; i < count; i++) {
    if (navigable({ x: p.x + x / count, z: p.z }, blocks)) p.x += x / count
    if (navigable({ x: p.x, z: p.z + z / count }, blocks)) p.z += z / count
  }
}
function clear(a, b, blocks) {
  const n = Math.ceil(gap(a, b) / 0.12)
  for (let i = 1; i <= n; i++) {
    if (!navigable({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }, blocks)) return false
  }
  return true
}
export function walkPath(start, goal, blocks) {
  if (clear(start, goal, blocks)) return [goal]
  const queue = [{ x: start.x, z: start.z }],
    seen = new Set(['0,0'])
  let best = queue[0]
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]
    if (gap(p, goal) < gap(best, goal)) best = p
    if (gap(best, goal) < 0.3) break
    for (const [dx, dz] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
      [1, 1],
      [1, -1],
      [-1, -1],
      [-1, 1]
    ]) {
      const q = { x: p.x + dx * 0.4, z: p.z + dz * 0.4, prev: p }
      const key = [Math.round((q.x - start.x) / 0.4), Math.round((q.z - start.z) / 0.4)].join(',')
      if (seen.has(key) || !navigable(q, blocks) || !clear(p, q, blocks)) continue
      seen.add(key)
      queue.push(q)
    }
  }
  const path = []
  for (let p = best; p.prev; p = p.prev) path.push({ x: p.x, z: p.z })
  path.reverse()
  if (clear(best, goal, blocks)) path.push(goal)
  let p = start
  for (let i = 0; i < path.length; i++) {
    let j = path.length - 1
    while (j > i && !clear(p, path[j], blocks)) j--
    path.splice(i, j - i)
    p = path[i]
  }
  return path
}
