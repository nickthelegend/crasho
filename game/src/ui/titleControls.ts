import { btn, ico, icon } from './icons'

const choices = [
  ['bots', 'Solo vs 7 bots', 'Devnet'],
  ['pvp', 'PvP', 'Devnet'],
  ['practice', 'Practice', 'Local'],
] as const
// Vite omits the optional chunk in checkouts without the booking module.
const booking = import.meta.glob<{ openBooking: () => void }>('../online/booking.ts')[
  '../online/booking.ts'
]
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
      btn(key, icon('Play', 33) + 'START', 'choice mode-pvp')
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
      '</div></article></section>'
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
  const solo = document.querySelector('#dialog [data-go="bots"]')
  if (solo?.textContent === 'START') solo.textContent = 'Start Solo'
  const tabs = document.querySelector('#dialog nav:has([data-go="weekly"])')
  if (!tabs || !booking || tabs.parentElement?.querySelector('.hostHeist')) return
  tabs.insertAdjacentHTML(
    'afterend',
    btn('bookHeist', icon('Trophy') + 'Host a heist', 'hostHeist wide'),
  )
  const trigger = tabs.nextElementSibling as HTMLButtonElement
  trigger.onclick = () =>
    void booking()
      .then((m) => m.openBooking())
      .catch(() => {
        trigger.hidden = true
      })
}
