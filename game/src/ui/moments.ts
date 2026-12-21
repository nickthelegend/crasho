import { moment, scores } from './cues'
import { type Notice } from '../game/state'
import { store } from '../save'
import { art } from './format'
export { moment } from './cues'
export function celebrate(a: Notice) {
  const event = moment(a)
  if (!event || event === scores.crash) return
  const [label, , color] = event
  document.getElementById('moment')?.remove()
  const el = document.createElement('div')
  el.id = 'moment'
  if (event === scores.heist) {
    el.style.top = '26%'
    el.className = 'banked'
  }
  el.style.color = color
  el.textContent = label
  if (a.k) {
    const face = new Image()
    face.src = art(a.k)
    face.alt = ''
    el.prepend(face)
    if (event === scores.drop || event === scores.award || event === scores.swap) {
      el.className = 'prize'
      if (!store.prefs.reduce)
        face.animate(
          [
            { transform: 'translateY(-40px) rotate(-360deg) scale(.45)' },
            { transform: 'translateY(-22px) rotate(-20deg) scale(1.23)', offset: 0.67 },
            { transform: 'scale(1.18,.84)', offset: 0.82 },
            { transform: 'scale(1)' },
          ],
          { duration: 810, easing: 'ease-out' },
        )
    }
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
  window.setTimeout(() => el.remove(), 1200)
}
