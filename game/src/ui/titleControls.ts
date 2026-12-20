import { btn, ico, icon } from './icons'

const choices = [
  ['bots', 'Solo vs 7 bots', 'Devnet'],
  ['pvp', 'PvP', 'Devnet'],
  ['practice', 'Practice', 'Local'],
] as const
// Vite omits the optional chunk in checkouts without the booking module.
const booking: undefined | (() => Promise<{ openBooking: () => void }>) = import.meta.glob<{
  openBooking: () => void
}>('../online/booking.ts')['../online/booking.ts']
function host(trigger: HTMLElement) {
  if (!booking) return
  trigger.onclick = () =>
    void booking()
      .then((m) => m.openBooking())
      .catch(() => {
        trigger.hidden = true
      })
}
function selector(nav: HTMLElement) {
  let mode = 0
  const render = () => {
    const [key, label] = choices[mode]
    nav.innerHTML =
      '<div class="modeSwitch">' +
      ico('previousMode', 'Previous mode', 'ChevronLeft') +
      btn('chooseMode', label) +
      ico('nextMode', 'Next mode', 'ChevronRight') +
      '</div>' +
      btn(key, icon('Play', 33) + 'START', 'choice mode-pvp') +
      (key === 'pvp' && typeof booking === 'function'
        ? btn('bookHeist', icon('Trophy') + 'Host a heist', 'hostHeist wide')
        : '')
    const trigger = nav.querySelector<HTMLElement>('.hostHeist')
    if (trigger) host(trigger)
  }
  function select(next: number, focus: string) {
    mode = (next + choices.length) % choices.length
    render()
    nav.querySelector<HTMLElement>('[data-go="' + focus + '"]')?.focus({ preventScroll: true })
  }
  nav.addEventListener('click', (e) => {
    const key = (e.target as Element).closest('button')?.dataset.go
    if (key === 'previousMode' || key === 'nextMode')
      select(mode + (key === 'previousMode' ? -1 : 1), key)
    if (key !== 'chooseMode') return
    const dialog = document.getElementById('dialog')!
    dialog.innerHTML =
      '<section class="net-pop"><article><header>Choose mode' +
      ico('close', 'Close', 'X') +
      '</header><div class="net-scroll stage26">' +
      choices
        .map(([, label, layer], i) =>
          btn(
            'selectMode:' + i,
            (mode === i ? icon('Check') : '') + label + ' · ' + layer,
            'wide ' + (mode === i ? 'lime' : ''),
          ),
        )
        .join('') +
      (typeof booking === 'function'
        ? btn('bookHeist', icon('Trophy') + 'Host a heist', 'hostHeist wide')
        : '') +
      '</div></article></section>'
    const trigger = dialog.querySelector<HTMLElement>('.hostHeist')
    if (trigger) host(trigger)
    dialog.querySelector('article')!.addEventListener('click', (e) => {
      const action = (e.target as Element).closest('button')?.dataset.go
      if (!action?.startsWith('selectMode:')) return
      dialog.replaceChildren()
      select(Number(action.split(':')[1]), 'chooseMode')
    })
  })
  render()
}
export function syncTitle() {
  const nav = document.querySelector<HTMLElement>('#launch26:has(>button.modeSwitch)')
  if (nav) selector(nav)
  const input = document.querySelector<HTMLInputElement>('#dialog input[type=datetime-local]')
  if (input && !input.dataset.zone) {
    input.dataset.zone = 'true'
    const label = input.closest('label')!
    const caption = document.createElement('small')
    caption.textContent =
      'Street banner · ' + Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')
    label.before(caption)
    const terms = label.parentElement?.querySelector('small:last-of-type')
    if (terms?.textContent?.includes('Full refund') && terms.textContent.length > 90) {
      const detail = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = 'Under 4 ready? Refund · Operator custody'
      terms.replaceWith(detail)
      detail.append(summary, terms)
    }
  }
  const solo = document.querySelector('#dialog [data-go="bots"]')
  if (solo?.textContent === 'START') solo.textContent = 'Start Solo'
  const tabs = document.querySelector('#dialog nav:has([data-go="weekly"])')
  if (!tabs || !booking || tabs.parentElement?.querySelector('.hostHeist')) return
  tabs.querySelector('[data-go=allTime]')?.append(' Wins')
  tabs.querySelector('[data-go=weekly]')?.append(' Week points')
  tabs.insertAdjacentHTML(
    'afterend',
    btn('bookHeist', icon('Trophy') + 'Host a heist', 'hostHeist wide'),
  )
  const trigger = tabs.nextElementSibling as HTMLButtonElement
  host(trigger)
}
