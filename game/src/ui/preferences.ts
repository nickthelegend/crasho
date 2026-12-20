import { panels } from './panels'
import { store, save } from '../save'
import type { State } from '../game/state'
import type { Sound } from '../audio'

// The same settings panel and bindings are shared across the three entry points.
export function preferences(state: State, audio: Sound, after: () => void) {
  const modal = document.getElementById('modal')!
  const sync = () => {
    audio.mix()
    document.documentElement.style.setProperty('--s', String(store.prefs.scale / 100))
    document.body.classList.toggle('reduce', store.prefs.reduce)
    after()
  }
  const prefs = panels(state, {
    close: sync,
    play: sync,
    leave: sync,
    toast: () => {},
    audio: (k) => audio.chirp(k),
    reset: () => {},
    gaming: () => false,
  })
  let polling = false
  function capturePad() {
    if (!modal.querySelector('.bindingGrid')) {
      polling = false
      return
    }
    polling = true
    const pad = navigator.getGamepads?.()?.find((p) => p?.connected)
    const button = pad?.buttons.findIndex((b) => b.pressed) ?? -1
    if (button >= 0) prefs.rebind(button)
    requestAnimationFrame(capturePad)
  }
  modal.onclick = (e) => {
    const k = (e.target as HTMLElement).closest('button')?.dataset.go
    if (k)
      void prefs.run(k).then(() => {
        sync()
        if (k === 'bind' && !polling) capturePad()
      })
    else if (e.target === modal) prefs.close()
  }
  modal.oninput = (e) => {
    const input = e.target as HTMLInputElement
    if (!input.dataset.setting) return
    Object.assign(store.prefs, { [input.dataset.setting]: Number(input.value) })
    input.nextElementSibling!.textContent = input.value
    save(state)
    sync()
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!prefs.page || e.key === 'Tab') return
      e.stopImmediatePropagation()
      if (!prefs.rebind(e.code) && e.code === 'Escape') prefs.close()
    },
    true,
  )
  return prefs
}
