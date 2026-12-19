import { cast, type Notice } from '../game/state'
import { store } from '../save'
import { art } from './format'
const scores = {
  legend: ['LEGENDARY!', [72, 76, 79, 84, 88], '#ffdf42'],
  tag: ['TAGGED! BAG SAVED', [76, 68, 71, 76, 83], '#69ffbb'],
  heist: ['HEIST BANKED!', [60, 67, 63, 70, 75], '#9dff47'],
  escape: ['CRASH SURVIVED!', [62, 69, 74, 78], '#56ffce'],
  bust: ['LIQUIDATED!', [65, 61, 54, 42], '#ff7378'],
  drop: ['AIRDROP!', [76, 72, 79, 84], '#f5acff'],
} as const
export function moment({ k, kind, msg }: Notice) {
  if (kind === 'grab' && cast[k]?.tier >= 4) return scores.legend
  if (kind === 'return' && msg.startsWith('Tagged!')) return scores.tag
  if (kind === 'win' && msg.includes('Yoink')) return scores.heist
  if (kind === 'clear' && msg.startsWith('Safe')) return scores.escape
  if (kind === 'liquid') return scores.bust
  if (kind === 'gift' && msg.includes('Airdrop')) return scores.drop
}
export function celebrate(a: Notice) {
  const event = moment(a)
  if (!event) return
  const [label, , color] = event
  document.getElementById('moment')?.remove()
  const el = document.createElement('div')
  el.id = 'moment'
  el.style.color = color
  el.textContent = label
  if (a.k) {
    const face = new Image()
    face.src = art(a.k)
    face.alt = ''
    el.prepend(face)
  }
  document.body.append(el)
  if (!store.prefs.reduce) {
    el.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], {
      duration: 340,
    })
    if (store.prefs.shake)
      document
        .querySelector('#world canvas')
        ?.animate([{ scale: 1 }, { scale: 1.055 }, { scale: 1 }], { duration: 280 })
  }
  window.setTimeout(() => el.remove(), 1350)
}
