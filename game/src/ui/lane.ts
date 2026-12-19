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
type Bounds = Pick<DOMRect, 'left' | 'right' | 'bottom' | 'top'>
let covers: Bounds[] = []
export function measureLane() {
  const toast = document.getElementById('toast')
  const above = document.getElementById('net-alarm') || document.getElementById('pAlert')
  const alarm = above?.hasChildNodes() ? above.getBoundingClientRect() : undefined
  covers = alarm?.width ? [alarm] : []
  for (const el of document.querySelectorAll(
    '#pClock,#pBank,#net-clock,#net-bank,#skipLesson:not([hidden]),.marketRank,.marketGift,.pMenu,#proof summary,#guide,#net-tip',
  )) {
    const r = el.getBoundingClientRect()
    if (r.width) covers.push(r)
  }
  if (!toast?.childElementCount) return
  const y = Math.max(innerWidth < 900 ? 123 : 157, (alarm?.bottom || 0) + 10)
  if (toast.style.top !== y + 'px') toast.style.top = y + 'px'
  covers.push(toast.getBoundingClientRect())
}
export const behindLane = (r: Bounds) =>
  covers.some((c) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top)
export function reserveSign(rect: Bounds) {
  if (
    rect.left < 6 ||
    rect.right > innerWidth - 6 ||
    rect.top < 115 ||
    rect.bottom > innerHeight - 80 ||
    behindLane(rect)
  )
    return false
  covers.push(rect)
  return true
}
export const clampLabel = (x: number, w: number, width: number) =>
  Math.min(width - 6 - w, Math.max(6, x))
export function fadeLabels(labels: HTMLElement) {
  // Batch geometry reads before changing classes, even on frames that reuse the labels.
  const states = Array.from(labels.children, (el) => {
    const r = el.getBoundingClientRect()
    const x = r.left - (Number.parseFloat((el as HTMLElement).style.translate) || 0)
    const left = clampLabel(x, r.width, innerWidth)
    return {
      offset: left - x,
      dim: behindLane({ left, right: left + r.width, top: r.top, bottom: r.bottom }),
    }
  })
  states.forEach(({ dim, offset }, i) => {
    const el = labels.children[i] as HTMLElement
    el.style.translate = offset + 'px'
    el.classList.toggle('dimLabel', dim)
  })
}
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
