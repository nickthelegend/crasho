import { short } from './format'

const queue: { html: string; ms: number }[] = []
let timer = 0
export function clearLane() {
  queue.length = 0
  clearTimeout(timer)
  timer = 0
  document.getElementById('toast')?.replaceChildren()
}
function pump() {
  const el = document.getElementById('toast'),
    next = queue.shift()
  timer = 0
  if (!el) return
  el.replaceChildren()
  if (!next) return
  const line = document.createElement('div')
  line.innerHTML = next.html
  el.append(line)
  timer = window.setTimeout(pump, queue.length ? Math.min(1300, next.ms) : next.ms)
}
export function announce(html: string, ms = 2100, priority = false) {
  if (priority) clearLane()
  queue.push({ html, ms })
  if (!timer) pump()
}
// Sample the lane once, before projecting the world labels.
let alarm: DOMRect | undefined, toast: DOMRect | undefined
export function measureLane() {
  const el = document.getElementById('toast')
  const above = document.getElementById('net-alarm') || document.getElementById('pAlert')
  alarm = above?.hasChildNodes() ? above.getBoundingClientRect() : undefined
  toast = undefined
  if (!el?.childElementCount) return
  const y = Math.max(innerWidth < 900 ? 123 : 157, (alarm?.bottom || 0) + 10)
  if (el.style.top !== y + 'px') el.style.top = y + 'px'
  toast = el.getBoundingClientRect()
}
function overlaps(r: DOMRect | undefined, x: number, y: number) {
  return !!r && r.width > 0 && x > r.left - 80 && x < r.right + 80 && y > r.top - 32 && y < r.bottom + 32
}
export const behindLane = (x: number, y: number) => overlaps(alarm, x, y) || overlaps(toast, x, y)
export function pumpWatcher() {
  const hot = new Set<string>()
  const last = new Map<string, number>()
  return (rows: { coin: string; rate: number; mood: number }[]) => {
    const live = new Set<string>()
    for (const { coin, rate, mood } of rows) {
      live.add(coin)
      if (mood > 1 && !hot.has(coin)) {
        // An incomplete five-second bucket can momentarily suspend an existing pump.
        const t = performance.now()
        if (t - (last.get(coin) ?? -Infinity) > 15000) {
          announce(coin + ' pumping · ' + short(rate) + ' Wen/s on your pad')
          last.set(coin, t)
        }
        hot.add(coin)
      } else if (mood <= 1) hot.delete(coin)
    }
    for (const coin of hot) if (!live.has(coin)) hot.delete(coin)
  }
}
