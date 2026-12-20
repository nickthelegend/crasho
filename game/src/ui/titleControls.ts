import bs58 from 'bs58'
import { btn, ico, icon } from './icons'

const choices = [
  ['bots', 'Solo vs 7 bots · No WEN', 'Devnet'],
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
    const choose = document.querySelector('#dialog [data-go=chooseNight]')
    if (choose && !choose.textContent?.includes('wallet')) choose.prepend('Choose wallet · ')
    const label = input.closest('label')!
    const body = label.parentElement!
    const pair = body.querySelector('#night-pair')
    if (pair) {
      // Keep the commercial offer separate from the devnet wallet review.
      body.querySelector('div:has(>a[href$="/order"])')?.remove()
      const offer = body.querySelector('a[href$="/order"]')
      if (offer) offer.textContent = '$79 pilot ↗'
      const title = body.querySelector('strong')
      if (title) title.textContent = 'Devnet · No cash value'
      const players = label.nextElementSibling
      if (players?.lastChild?.nodeType === Node.TEXT_NODE) players.lastChild.textContent = ' 0–4 · 5 min'
      if (pair.nextSibling) pair.nextSibling.textContent = ' Repeat +7 days'
      const crew = body.querySelector('#night-crew')?.closest('label')
      if (crew?.firstChild?.nodeType === Node.TEXT_NODE) crew.firstChild.textContent = ''
      body.querySelector('#night-crew')?.setAttribute('aria-label', 'Crew')
    }
    const caption = document.createElement('small')
    caption.textContent =
      (pair ? '' : 'Street banner · ') +
      Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll('_', ' ')
    label.before(caption)
    const terms = label.parentElement?.querySelector('small:last-of-type')
    if (
      terms?.textContent &&
      /Full refund|program escrow/.test(terms.textContent) &&
      terms.textContent.length > 90
    ) {
      const detail = document.createElement('details')
      const summary = document.createElement('summary')
      summary.textContent = pair ? 'Escrow terms' : 'Refunds · Operator custody'
      terms.replaceWith(detail)
      detail.append(summary, terms)
      if (pair) {
        detail.className = 'escrowTerms'
        const pages = (terms.textContent || '').match(/[^.]+\./g) ?? []
        if (pages.length >= 3) {
          terms.replaceChildren()
          for (const [i, sentence] of pages.entries()) {
            const section = document.createElement('details')
            section.setAttribute('name', 'nightTerms')
            const title = document.createElement('summary')
            title.textContent = ['Entry', 'Payment', 'Release', 'Refund', 'Fees'][i] ?? 'Details'
            section.append(title, sentence.trim())
            terms.append(section)
          }
        }
      }
    }
  }
  const solo = document.querySelector('#dialog [data-go="bots"]')
  if (solo?.textContent === 'START') {
    solo.textContent = 'Start Solo'
    solo.previousElementSibling?.insertAdjacentHTML(
      'beforeend',
      '<b>Bring a toy home to earn Game Wen</b><small>Solo has no WEN</small>',
    )
  }
  const receipt = document.querySelector<HTMLInputElement>(
    '#dialog #night-payment:not(.receiptField input)',
  )
  if (receipt) receiptField(receipt)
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

function receiptField(input: HTMLInputElement) {
  const body = input.closest('.net-scroll')!
  const message = body.querySelector('p')
  if (message)
    message.textContent = body.querySelector('[data-go^=historyNight]')
      ? 'Sign to list bookings, or paste a receipt.'
      : 'Paste your receipt below.'
  const label = document.createElement('label')
  label.htmlFor = input.id
  label.className = 'receiptField'
  label.textContent = 'Payment signature'
  input.replaceWith(label)
  const error = document.createElement('small')
  error.id = 'receiptIssue'
  error.role = 'status'
  input.setAttribute('aria-describedby', error.id)
  input.autocomplete = 'off'
  input.spellcheck = false
  label.append(input, error)
  const button = body.querySelector<HTMLButtonElement>('[data-go=lookupNight]')!
  const validate = () => {
    const value = input.value.trim()
    let valid = false
    try {
      valid = value.length >= 64 && value.length <= 88 && bs58.decode(value).length === 64
    } catch {}
    button.disabled = !valid
    input.setAttribute('aria-invalid', String(!!value && !valid))
    error.textContent = value && !valid ? 'Invalid signature · Check the full receipt.' : ''
  }
  input.oninput = validate
  input.onkeydown = (e) => {
    if (e.key === 'Enter') button.click()
  }
  validate()
}
