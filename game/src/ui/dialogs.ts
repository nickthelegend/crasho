import { syncTitle } from './titleControls'
import './round18.css'
import './round26.css'
import './finish.css'
import './round33.css'

// The Practice sheet, online room and lobby render into different roots. Preserve
// the original opener when a subpage replaces the dialog without closing it.
let active: HTMLElement | null = null,
  opener: HTMLElement | null = null
const controls = (el: HTMLElement) =>
  Array.from(
    el.querySelectorAll<HTMLElement>(
      'button:not(:disabled),a[href],summary,input:not(:disabled),select,[tabindex="0"]',
    ),
  ).filter((x) => x.getClientRects().length && x.checkVisibility())
function enter(el: HTMLElement) {
  el.tabIndex = -1
  ;(
    (el.querySelector<HTMLElement>('[data-go=leaveNow]') && el.querySelector<HTMLElement>('.lime')) ||
    controls(el)[0] ||
    el
  ).focus({ preventScroll: true })
}
function currentDialog() {
  return (
    document.querySelector<HTMLElement>('#modal [role=dialog]') ??
    document.querySelector<HTMLElement>('.net-pop article') ??
    document.querySelector<HTMLElement>('#proof[open] > .net-proof')
  )
}
function sync() {
  if (document.getElementById('opening')) syncTitle()
  const next = currentDialog()
  if (next === active) {
    // Live updates can remove the focused button, e.g. opening a book detail.
    if (next && document.activeElement === document.body) enter(next)
    return
  }
  if (!active) opener = lastTrigger
  active = next
  if (next) {
    next.setAttribute('role', 'dialog')
    next.setAttribute('aria-modal', 'true')
    if (!next.hasAttribute('aria-label'))
      next.setAttribute('aria-label', next.querySelector('header')?.textContent || 'Menu')
    enter(next)
  } else {
    opener?.focus({ preventScroll: true })
    opener = null
  }
}
let lastTrigger: HTMLElement | null = null
document.addEventListener(
  'click',
  (e) => {
    if (!active) lastTrigger = (e.target as Element).closest('button')
  },
  true,
)
document.addEventListener(
  'keydown',
  (e) => {
    if (e.key !== 'Tab') return
    const dialog = currentDialog()
    if (!dialog) return
    const list = controls(dialog),
      index = list.indexOf(document.activeElement as HTMLElement)
    e.preventDefault()
    e.stopPropagation()
    ;(
      list[
        index < 0
          ? e.shiftKey
            ? list.length - 1
            : 0
          : (index + (e.shiftKey ? -1 : 1) + list.length) % list.length
      ] || dialog
    ).focus()
  },
  true,
)
const observer = new MutationObserver(sync)
for (const key of ['modal', 'ui']) {
  const root = document.getElementById(key)
  if (root) observer.observe(root, { childList: true, subtree: true, attributeFilter: ['open'] })
}
sync()
