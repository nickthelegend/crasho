import { short } from './format'

export type FeedEvent =
  | { kind: 'collected'; amount: number }
  | { kind: 'pickup'; actor: number; item: number; local: number }
  | { kind: 'tag'; actor: number; victim: number; item: number; local: number }
  | { kind: 'drop'; seconds: number }
  | { kind: 'stolen'; rate?: number }
export function feedText(event: FeedEvent) {
  switch (event.kind) {
    case 'collected':
      return 'Collected +' + event.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })
    case 'pickup':
      return (event.actor === event.local ? 'You' : '#' + (event.actor + 1)) + ' took drop'
    case 'tag':
      return event.actor === event.local ? 'Bonk · bag recovered' : 'Bonked · bag lost'
    case 'drop':
      return 'Drop ' + Math.max(0, Math.ceil(event.seconds)) + 's'
    case 'stolen':
      return event.rate == null ? 'Stolen' : 'Stolen −' + short(event.rate) + '/s'
  }
}
export function notifyFeed(event: FeedEvent) {
  announce('', 2500, false, event)
}
export function clearLane() {
  document.getElementById('toast')?.replaceChildren()
  document.getElementById('scoreLines')?.replaceChildren()
  document.getElementById('moment')?.remove()
}
export function announce(html: string, _ms = 2500, priority = false, event?: FeedEvent) {
  const el = document.getElementById('scoreLines') ?? document.getElementById('toast')
  if (!el) return
  const tag = el.querySelector('[data-event=tag]')
  if (priority && !tag)
    for (const child of Array.from(el.children)) if (!child.querySelector('[id^=yield-]')) child.remove()
  const line = document.createElement('div')
  line.innerHTML = html
  const raw = line.textContent || ''
  const passed = raw.match(/passed (.+) → (#\d+)/i)
  if (event) {
    line.textContent = feedText(event)
    line.dataset.event = event.kind
    if ('actor' in event) {
      line.dataset.actor = String(event.actor)
      line.dataset.item = String(event.item)
      if ('victim' in event) line.dataset.victim = String(event.victim)
    }
  } else if (passed)
    line.textContent =
      'Passed ' +
      (passed[1]
        .split(' ')
        .at(-1)
        ?.match(/\p{L}+/u)?.[0] || '') +
      ' → ' +
      passed[2]
  else if (!line.querySelector('strong[id^=yield-]')) {
    const summary = [
      [/swept|stunned/i, 'Stunned'],
      [/warming|closed|unavailable/i, 'Unavailable'],
      [/first Crash/i, 'Waiting'],
      [/not enough|need .*wen/i, 'Low balance'],
      [/level up|upgraded/i, 'Upgraded'],
      [/grabbed the Airdrop/i, 'Airdrop claimed'],
      [/yoink banked/i, 'Heist banked'],
      [/plate|vault door/i, 'Vault'],
      [/try again|retryable/i, 'Retry'],
      [/home only|at home|return home/i, 'Return home'],
      [/liquidated/i, 'Liquidated'],
      [/rugged/i, 'Stolen'],
      [/is coming/i, 'Incoming'],
      [/green candle rain/i, 'Candle rain'],
    ] as const
    const compact =
      summary.find(([test]) => test.test(raw))?.[1] ??
      raw
        .replace(/^You /, '')
        .replace(/collected Wen/i, 'collected')
        .replace(/rode the Crash/i, 'ride')
        .split(/[.!?](?!\d)/)[0]
    const tokens = compact.split(/\s+/)
    let words = 0
    const keep: string[] = []
    for (const token of tokens) {
      words += (token.replace(/(\d)[kMB]\b/g, '$1').match(/\p{L}+(?:[’'-]\p{L}+)*/gu) || []).length
      if (words > 2) break
      keep.push(token)
    }
    const text = keep.join(' ').replace(/[ ·]+$/, '') || '•'
    const img = line.querySelector('img')
    line.textContent = text
    if (img) line.prepend(img)
  }
  if (raw.startsWith('Heist +')) line.dataset.event = 'heist'
  const bank = el.querySelector('[data-event=heist]')
  if (bank && !event && !line.querySelector('[id^=yield-]') && !line.dataset.event) return
  if (tag && event?.kind !== 'tag') tag.after(line)
  else el.prepend(line)
  while (el.children.length > 2) el.lastElementChild!.remove()
  window.setTimeout(() => line.remove(), event?.kind === 'tag' ? 3500 : _ms || 2500)
}
type Bounds = Pick<DOMRect, 'left' | 'right' | 'bottom' | 'top'>
let covers: Bounds[] = []
export function measureLane() {
  const toast = document.getElementById('toast')
  const above = document.getElementById('net-alarm') || document.getElementById('pAlert')
  const alarm = above?.hasChildNodes() ? above.getBoundingClientRect() : undefined
  covers = alarm?.width ? [alarm] : []
  for (const el of document.querySelectorAll(
    '#radar,.north,.countdown,.wallet,.objective,.actions26,.joystick,.extras,.shortcuts26,#scoreLines,.spot-picker',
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
