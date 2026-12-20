import { keyId } from './ui/guide'
import { pointToast, pointLane, rankGain } from './ui/points'
import { announce, clearLane, notifyFeed } from './ui/lane'
import { steering, followYaw } from './render/boom'
import { placed } from './render/payoff'
import { rate, ranking, names, radius } from './game/state'
import { celebrate } from './ui/moments'
import { disconnect, undoPromotion } from './game/state'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './style.css'
import './ui/round14.css'
import './ui/marketHud.css'
import './ui/dialogs'
import { dist, empty, home, incoming, point, shop } from './game/state'
import { context, loaded, clamp, refuge } from './game/physics'
import { action } from './game/economy'
import { waypoint } from './game/guide'
import { tick } from './game/tick'
import { subscribe, type Feed } from './market/oracle'
import { restore, save, store, endSession } from './save'
import { Sound } from './audio'
import { prepareLOD } from './render/lod'
import { turntable } from './render/collection'
import { createView } from './render/view'
import { panels } from './ui/panels'
import { $, hud, nav, face, title, updateHud, focusGoal } from './ui/hud'

const renderBook = turntable()
const s = restore(),
  p = s.ps[0],
  pf = store.prefs,
  sound = new Sound()
const debug = import.meta.env.DEV && new URLSearchParams(location.search).has('replay')
let travel = false
let waiting = false,
  running = false,
  paused = false,
  fly = false,
  titleAt = performance.now(),
  slow = 0
let overview = false
let yaw = p.yaw,
  pitch = ((innerWidth < 768 ? 28 : 22) * Math.PI) / 180,
  center = 0,
  feed: Feed | undefined,
  stop: (() => void) | undefined
let last = performance.now(),
  elapsed = 0,
  lastUi = -1,
  frameTime = 0,
  lowUntil = 0
let input = empty(),
  keys = new Set<number>(),
  axis = point(),
  padAxis = point(),
  padHeld = new Set<number>(),
  hand = -1,
  stick = -1,
  look = -1,
  lx = 0,
  ly = 0,
  sx = 0,
  sy = 0
let view: ReturnType<typeof createView>
const now = () => performance.now() / 1000
function toast(text: string, k?: number, ms = 2450) {
  announce((k !== undefined ? face(k) : '') + text, ms)
}
function reset() {
  travel = false
  keys.clear()
  p.grabUntil = 0
  axis = point()
  padAxis = point()
  input = empty()
  hand = stick = look = -1
  p.hold = null
  p.think = empty()
  if ($('thumb')) $('thumb').style.translate = '0 0'
}
const ui = panels(s, {
  play,
  leave,
  close() {
    reset()
    layout()
  },
  gaming: () => running,
  reset,
  toast,
  audio: (k) => sound.chirp(k),
})
function layout() {
  document.body.className = [
    pf.reduce ? 'reduce' : '',
    pf.mirror ? 'mirror' : '',
    pf.big ? 'big' : '',
    pf.contrast ? 'contrast' : '',
  ].join(' ')
  document.documentElement.style.setProperty('--s', String(pf.scale / 100))
  $('ui').innerHTML = running ? hud(s) : title(s, fly)
  if (running) updateHud(s, yaw, overview)
  sound.mix()
}
function play() {
  if (store.other) {
    toast('Town open in another tab. Close it and reload.')
    return
  }
  if (!view) {
    waiting = true
    sound.start()
    toast('Getting the street ready…')
    return
  }
  if (ui.page) ui.close()
  running = true
  paused = false
  if (!s.started && !s.t) {
    s.lesson = 1
    for (const item of s.ps[2].items) item.safe = 0
  }
  s.started = true
  reset()
  if (navigator.userActivation?.hasBeenActive) sound.start()
  else {
    const activate = () => {
      window.removeEventListener('pointerdown', activate)
      window.removeEventListener('keydown', activate)
      if (running && !paused) sound.start()
    }
    window.addEventListener('pointerdown', activate)
    window.addEventListener('keydown', activate)
  }
  last = performance.now()
  elapsed = 0
  if (!debug && !stop) stop = subscribe((f) => (feed = f))
  layout()
  save(s)
}
function suspend() {
  if (!running || paused) return
  paused = true
  autoOff()
  reset()
  stop?.()
  stop = undefined
  disconnect(s)
  feed = undefined
  save(s)
  sound.pause()
  ui.open('pause')
}
function leave() {
  reset()
  running = paused = fly = false
  sound.pause()
  stop?.()
  stop = undefined
  disconnect(s)
  feed = undefined
  endSession(s)
  if (!debug) location.replace(location.pathname)
  titleAt = performance.now()
  layout()
}
// One assisted leg ends at the hand prompt. A second request on the pad
// lets the same Auto controller finish just that hold.
function lessonAction() {
  const c = context(s, p)
  if (c.verb === 'Grab') return c.id && (s.lesson === 1 || (s.lesson === 5 && p.d >= 14)) ? 'Grab' : ''
  return (s.lesson === 4 && c.verb === 'Yoink') || c.verb === 'Place all' ? c.verb : ''
}
let assisted: { lesson: number; bags: number; verb: string } | undefined
function autoOff() {
  travel = false
  assisted = undefined
  if (s.auto) {
    s.auto = false
    p.think = empty()
    p.target = null
  }
}
function event(raw: string) {
  if (!raw) return
  if (raw === 'undoPromotion') {
    if (!undoPromotion(s)) toast('Pad changed · Check your base')
    return
  }
  if (raw === 'skipLesson') {
    if (assisted) autoOff()
    s.lesson = 0
    if (!s.wave.active) s.wave.launch = s.t + 2700
    return
  }
  if (raw === 'houseView') {
    overview = !overview
    return
  }
  if (raw.startsWith('spot:')) {
    input.spot = Number(raw.split(':')[1])
    input.press = true
    return
  }
  if (raw === 'mute') {
    if (ui.page === 'menu') ui.close()
    pf.mute = !pf.mute
    save(s)
    layout()
    return
  }
  if (raw === 'fly') {
    fly = !fly
    titleAt = performance.now()
    layout()
    return
  }
  if (raw === 'pvp' || raw === 'bots') {
    location.assign('?online=' + raw)
    return
  }
  if (raw === 'play') {
    play()
    return
  }
  if (raw === 'retryGPU') {
    pf.quality = 'Low'
    save(s)
    location.reload()
    return
  }
  if (raw === 'retry') {
    save(s)
    if (store.bad || store.error) toast('Storage unavailable. Playing in memory.')
    return
  }
  if (raw === 'goal') {
    if (s.lesson && $('guide').classList.contains('stuck')) {
      assisted = { lesson: s.lesson, bags: p.bag.length, verb: lessonAction() }
      Object.assign(nav, { pawn: false, base: -1, pin: 0 })
      reset()
      s.usedAuto = s.auto = true
      return
    }
    if (nav.pawn || nav.base !== -1 || nav.pin) {
      Object.assign(nav, { pawn: false, base: -1, pin: 0 })
      return
    }
    if (p.bag.length) center = performance.now() + 250
    else ui.open('help')
    return
  }
  if (raw === 'refuge') {
    const q = refuge(p)
    yaw = Math.atan2(q.x - p.x, q.d - p.d)
    toast('Green stairs')
    return
  }
  if (raw === 'report') {
    toast(s.report || 'The first Crash has yet to hit.')
    return
  }
  if (raw === 'recenter') {
    if (ui.page) ui.close()
    center = performance.now() + 250
    return
  }
  if (raw === 'auto') {
    if (ui.page) ui.close()
    if (s.auto) autoOff()
    else {
      s.auto = true
      toast('Continuous Auto')
    }
    s.usedAuto ||= s.auto
    reset()
    return
  }
  if (!ui.page && raw === 'collect') {
    action(s, p, 'collect')
    return
  }
  if (!ui.page && raw === 'lock') {
    input.lock = true
    return
  }
  if (raw === 'cycleHold') return
  void ui.run(raw).then(() => {
    sound.mix()
    document.documentElement.style.setProperty('--s', String(pf.scale / 100))
    if (ui.page === 'settings') document.body.classList.toggle('reduce', pf.reduce)
  })
}
function keyAction(n: number) {
  if (n === 4) input.jump = true
  if (n === 5) {
    if ($('interact')?.hasAttribute('data-travel')) {
      travel = true
      return
    }
    input.press = true
    input.e = true
  }
  if (n > 5)
    event(
      ['lock', 'collect', 'recenter', 'auto', 'home', 'cycle', 'book', 'scores', 'market', 'menu'][
        n - 6
      ],
    )
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey || e.ctrlKey) return
  const n = keyId(pf.keys, e.code)
  if (ui.rebind(e.code)) {
    e.preventDefault()
    return
  }
  if (ui.page) {
    if (e.code === 'Escape') {
      e.preventDefault()
      if (paused) play()
      else ui.close()
      return
    }
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) &&
      !(document.activeElement instanceof HTMLInputElement)
    ) {
      const a = [...$('modal').querySelectorAll<HTMLElement>('button:enabled,input')],
        i = a.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      a[
        (i + (e.shiftKey || e.code === 'ArrowUp' || e.code === 'ArrowLeft' ? -1 : 1) + a.length) %
          a.length
      ]?.focus()
    }
    if (
      e.code === 'Space' &&
      (document.activeElement as HTMLElement)?.dataset.go === 'cycleHold' &&
      !e.repeat
    ) {
      e.preventDefault()
      ui.startHold()
    }
    return
  }
  if (!running) {
    if (e.code === 'Enter' && !e.repeat && document.activeElement === document.body) play()
    return
  }
  if (n < 0 || paused) return
  e.preventDefault()
  if (e.repeat) return
  if (n !== 9) autoOff()
  keys.add(n)
  keyAction(n)
})
window.addEventListener('keyup', (e) => {
  const n = keyId(pf.keys, e.code)
  keys.delete(n)
  if (n === 5 && hand === -1) input.e = false
  if (n === 4) ui.stopHold()
})
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')
  if (a && !(a as HTMLButtonElement).disabled) event(a.dataset.go!)
  else if (e.target === $('modal') && !paused) ui.close()
})
document.addEventListener('input', (e) => {
  const a = e.target as HTMLInputElement,
    key = a.dataset.setting
  if (key) {
    Object.assign(pf, { [key]: +a.value })
    a.nextElementSibling!.textContent = a.value
    sound.mix()
    save(s)
  }
})
let swipe = 0
document.addEventListener('pointerdown', (e) => {
  const a = e.target as HTMLElement
  const b = a.closest<HTMLElement>('[data-go]')?.dataset.go
  if (running && b !== 'auto') autoOff()
  if (ui.page) {
    if (b === 'cycleHold') ui.startHold()
    swipe = e.clientX
    return
  }
  if (!running || paused || b) return
  const target = a.closest<HTMLElement>('button,#stick') || a
  if (target.id === 'interact' && hand === -1) {
    if (target.hasAttribute('data-travel')) {
      travel = true
      return
    }
    hand = e.pointerId
    keyAction(5)
  } else if (target.id === 'jump') keyAction(4)
  else if (
    (target.id === 'stick' ||
      (e.pointerType === 'touch' &&
        e.clientY > innerHeight * 0.53 &&
        ((e.clientX < innerWidth * 0.42 && !pf.mirror) ||
          (e.clientX > innerWidth * 0.58 && pf.mirror)))) &&
    stick === -1
  ) {
    stick = e.pointerId
    sx = e.clientX
    sy = e.clientY
    const r = $('stick').getBoundingClientRect()
    sx = clamp(sx, r.width / 2, innerWidth - r.width / 2)
    sy = clamp(sy, innerHeight * 0.55, innerHeight - 80 - r.height / 2)
    $('stick').style.translate = sx - r.left - r.width / 2 + 'px ' + (sy - r.top - r.height / 2) + 'px'
  } else if (look === -1) {
    look = e.pointerId
    lx = e.clientX
    ly = e.clientY
  }
  target.setPointerCapture(e.pointerId)
})
document.addEventListener('pointermove', (e) => {
  if (e.pointerId === stick) {
    const dx = e.clientX - sx,
      dy = e.clientY - sy,
      r = Math.hypot(dx, dy),
      v = clamp((r / 43 - 0.11) / 0.89, 0, 1)
    axis = point((dx * v) / (r || 1), (-dy * v) / (r || 1))
    $('thumb').style.translate = axis.x * 36 + 'px ' + -axis.d * 36 + 'px'
  }
  if (e.pointerId === look) {
    const d = (pf.sens * (e.pointerType === 'touch' ? 0.24 : 0.18) * Math.PI) / 180
    manualUntil = performance.now() + 900
    yaw += (e.clientX - lx) * d
    pitch = clamp(pitch + (e.clientY - ly) * d * (pf.invert ? -1 : 1), 0.14, 1.012)
    lx = e.clientX
    ly = e.clientY
    center = 0
  }
})
function release(e: PointerEvent) {
  if (ui.page === 'help' && swipe && Math.abs(e.clientX - swipe) > 75)
    event(e.clientX < swipe ? 'nextHelp' : 'backHelp')
  swipe = 0
  ui.stopHold()
  if (e.pointerId === stick) {
    stick = -1
    axis = point()
    $('thumb').style.translate = '0 0'
    $('stick').style.translate = '0 0'
  }
  if (e.pointerId === hand) {
    hand = -1
    input.e = keys.has(5)
  }
  if (e.pointerId === look) look = -1
}
document.addEventListener('pointerup', release)
document.addEventListener('pointercancel', release)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
})
window.addEventListener('blur', suspend)
window.addEventListener('pagehide', () => {
  if (running) suspend()
  else if (s.started) save(s)
})
function padInputs(dt: number) {
  const a = navigator.getGamepads?.()?.find((v) => v?.connected)
  if (!a) return
  const val = (n: number) => (Math.abs(a.axes[n] || 0) > 0.15 ? a.axes[n] : 0)
  const held = new Set<number>()
  a.buttons.forEach((b, n) => {
    if (!b.pressed) return
    held.add(n)
    if (padHeld.has(n) || ui.rebind(n)) return
    const k = pf.buttons.indexOf(n) + 4
    if (ui.page) {
      if (n === 1) {
        if (paused) play()
        else ui.close()
      }
      if (n === 0) (document.activeElement as HTMLButtonElement)?.click()
      if (n >= 12 && n <= 15) {
        const arr = [...$('modal').querySelectorAll<HTMLButtonElement>('button:enabled')],
          j = arr.indexOf(document.activeElement as HTMLButtonElement)
        arr[(j + ([13, 15].includes(n) ? 1 : -1) + arr.length) % arr.length]?.focus()
      }
    } else if (k >= 4) {
      if (k !== 9) autoOff()
      keyAction(k)
    }
  })
  if (padHeld.has(pf.buttons[1]) && !held.has(pf.buttons[1])) input.e = false
  padHeld = held
  padAxis = point(val(0), -val(1))
  if (!ui.page && (padAxis.x || padAxis.d || val(2) || val(3))) {
    autoOff()
    if (val(2)) manualUntil = performance.now() + 900
    yaw += dt * val(2) * 2.88
    pitch = clamp(pitch + dt * val(3) * 2.88, 0.14, 1.012)
  }
}
window.addEventListener('gamepaddisconnected', suspend)
const steeringYaw = steering()
let manualUntil = 0
function step(utc: number) {
  const x = +keys.has(3) - +keys.has(2) + axis.x + padAxis.x,
    d = +keys.has(0) - +keys.has(1) + axis.d + padAxis.d
  if (x || d || s.auto) overview = false
  const basis = steeringYaw(x, d, yaw, look !== -1 || performance.now() < manualUntil)
  input.x = x * Math.cos(basis) + d * Math.sin(basis)
  input.d = d * Math.cos(basis) - x * Math.sin(basis)
  if (ui.page) {
    input = empty()
    if (feed) s.feed = feed
    return
  }
  if (travel) {
    const [goal] = focusGoal(s),
      q = waypoint(s, goal),
      len = dist(p, q)
    if (x || d || len < 0.7 || !$('interact').hasAttribute('data-travel')) travel = false
    else {
      input.x = (q.x - p.x) / len
      input.d = (q.d - p.d) / len
    }
  }
  if (assisted) {
    const verb = lessonAction()
    if (
      !s.auto ||
      s.lesson !== assisted.lesson ||
      p.bag.length !== assisted.bags ||
      (verb && verb !== assisted.verb)
    )
      autoOff()
  }
  tick(s, input, feed, utc)
  feed = undefined
  input.jump = input.press = input.collect = input.lock = false
  input.spot = -1
  if (nav.pawn && dist(p, shop) < 2.2) nav.pawn = false
  if (nav.base >= 0 && dist(p, home(nav.base)) < 2) nav.base = -1
  if (nav.pin && p.bag.some((a) => a.k === nav.pin)) nav.pin = 0
}
const points = pointLane(pointToast)
let lastRanks: number[] = []
let lastScore = 0
function effects() {
  const stripe = Math.abs(p.x - home(0).x) <= 0.55 && Math.abs(p.d - home(0).d) <= 2
  const ms = (s.t * 1000) / 60
  points(ms, stripe || dist(p, home(0)) <= radius[p.up[4]])
  if (p.score !== lastScore || s.t % 12 === 0) {
    const order = ranking(s).map((b) => b.i)
    const gain = rankGain(lastRanks, order, 0, names)
    if (gain && p.score > lastScore && !s.lesson) pointToast(gain)
    lastRanks = order
    lastScore = p.score
  }
  if (s.dirty || s.t % 300 === 0) save(s)
  for (const a of s.notices.splice(0)) {
    if (a.i) {
      if (a.kind === 'rug' && a.i !== p.i && p.bag.some((o) => o.from === a.i)) sound.shout('rug')
      continue
    }
    if (a.kind === 'rivalDrop' && a.feed) {
      notifyFeed(a.feed)
      continue
    }
    if (a.kind === 'points') {
      points(ms, true, a.msg)
      continue
    }
    if (a.kind === 'upgrade' && a.msg.startsWith('Home floors') && !a.i) {
      sound.fanfare()
      overview = true
      ui.close()
    }
    if (a.kind === 'open') {
      ui.open(
        (
          { Home: 'home', Inspect: 'item', 'Pawn Shop': 'pawn', Standings: 'scores' } as Record<
            string,
            string
          >
        )[a.msg],
        a.k,
      )
      continue
    }
    if (((a.kind === 'warning' && p.d >= 0) || a.kind === 'hold') && ui.page) ui.close()
    if (a.kind === 'hit') {
      slow = now() + 0.6
      yaw = p.yaw
      view.shake(now(), 0.15)
    }
    if (a.kind === 'crash') view.shake(now(), 0.073)
    if (a.kind === 'cycle' && pf.flash && !pf.reduce)
      document.body.animate([{ filter: 'brightness(1.4)' }, { filter: 'brightness(1)' }], {
        duration: 390,
      })
    if (
      ['cycle', 'grab', 'place', 'gift', 'win', 'return', 'upgrade', 'swap', 'lock', 'hit'].includes(
        a.kind,
      ) &&
      !pf.reduce
    )
      view.burst(
        a.kind === 'hit' ? p.impact : p,
        p.y + 1,
        a.kind === 'cycle' ? 84 : 14,
        a.kind === 'cycle' ? 0 : a.kind === 'hit' ? 0xff3030 : 0xffcb13,
        now(),
      )
    if (['rug', 'hold', 'warning', 'incoming'].includes(a.kind)) clearLane()
    if (a.slot !== undefined && a.slot >= 0) {
      const pad = p.items.find((v) => v.slot === a.slot && v.k === a.k)
      if (pad)
        placed(a.slot, s.promotion?.promoted === pad.uid ? s.promotion.gain : rate(s, p, pad), pf.reduce)
    }
    if (a.feed) notifyFeed(a.feed)
    else if (
      !incoming(s, p) &&
      !['warning', 'crash', 'hold', 'rug', 'raid', 'swap'].includes(a.kind) &&
      (pf.captions || a.kind !== 'grab')
    )
      toast(a.msg, a.kind === 'cycle' ? 0 : a.k || undefined, a.kind === 'clear' ? 3000 : 2350)
    celebrate(a)
    sound.event(a)
  }
}
function draw(t: number) {
  view.draw(
    s,
    t / 1000,
    yaw,
    pitch,
    {
      reduce: pf.reduce,
      low: pf.quality === 'Low' || (pf.quality === 'Auto' && t < lowUntil),
      shake: pf.shake,
      overview,
    },
    !running,
  )
  if (running) {
    updateHud(s, yaw, overview)
    ui.update(t)
  }
}
function loop(t: number) {
  requestAnimationFrame(loop)
  const dt = Math.max(0, (t - last) / 1000)
  last = t
  if (!view || paused) return
  if (!running) {
    if (!pf.reduce && t - titleAt > 15000) {
      fly = !fly
      titleAt = t
      layout()
    }
    if (fly && t - frameTime > 33) {
      draw(t)
      frameTime = t
    }
    return
  }
  if (ui.page === 'detail') renderBook(t, pf.reduce)
  if (debug) {
    if (ui.page === 'cycle') ui.update(t)
    return
  }
  if (dt > 0.055) lowUntil = t + 10000
  if (
    s.lesson === 6 &&
    !pf.reduce &&
    Math.abs(p.x) > 9.7 &&
    p.d > 0 &&
    look === -1 &&
    Math.hypot(p.vx, p.vd) < 1
  ) {
    yaw += Math.atan2(-Math.sin(yaw), Math.cos(yaw)) * Math.min(1, dt * 4)
  } else if (!pf.reduce && !ui.page && look === -1 && t > manualUntil && Math.hypot(p.vx, p.vd) > 1.5) {
    yaw = followYaw(yaw, p.yaw, dt)
  }
  padInputs(dt)
  if (center > t) {
    const diff = p.yaw - yaw
    yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, (dt * 1000) / (center - t))
  }
  elapsed += Math.min(0.25, dt) * (t / 1000 < slow && !pf.reduce ? 0.39 : 1)
  let n = 0
  while (elapsed >= 1 / 60 && n++ < 12) {
    step(Date.now())
    elapsed -= 1 / 60
  }
  effects()
  if (t - lastUi > 80) {
    updateHud(s, yaw, overview)
    ui.update(t)
    lastUi = t
  }
  sound.chase = !!incoming(s, p) || loaded(p)
  view.draw(s, t / 1000, yaw, pitch, {
    low: pf.quality === 'Low' || (pf.quality === 'Auto' && t < lowUntil),
    reduce: pf.reduce,
    shake: pf.shake,
    overview,
  })
}
setInterval(() => {
  if (running && !paused) {
    sound.schedule()
    sound.mix()
  }
}, 25)
if (!debug && navigator.locks)
  void navigator.locks.request('crasho-local-writer', { ifAvailable: true }, (lock) => {
    if (!lock) {
      store.other = true
      toast('Town open in another tab. Close it and reload.', undefined, 10000)
      return
    }
    return new Promise<void>((resolve) =>
      window.addEventListener('pagehide', () => resolve(), { once: true }),
    )
  })
layout()
async function boot() {
  const stage = async (text: string, width: string) => {
    $('loadStep').textContent = text
    $('loading').style.setProperty('--p', width)
    // Paint the current milestone before synchronous GPU work.
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  }
  await stage('Loading runners and artwork…', '30%')
  await Promise.all([
    prepareLOD,
    document.fonts.load('32px "Lilita One"'),
    document.fonts.load('16px Nunito'),
  ])
  try {
    await stage('Building Degen Street…', '65%')
    view = createView()
    view.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      suspend()
      ui.open('restore')
    })
    view.canvas.addEventListener('webglcontextrestored', () => ui.open('pause'))
    await stage('Drawing the first frame…', '90%')
    draw(performance.now())
  } catch (e) {
    if (import.meta.env.DEV) console.warn(e)
    document.querySelector('#loading')?.remove()
    ui.open('restore')
    return
  }
  // Keep the brand loader through the first complete street render.
  requestAnimationFrame((t) => {
    loop(t)
    document.querySelector('#loading')?.remove()
  })
  if (waiting || location.search.includes('practice')) play()
  if (debug) {
    Object.assign(window, {
      lab: {
        s,
        view,
        renderBook,
        step,
        flush: effects,
        draw: () => draw(performance.now()),
        yaw: (a: number) => (yaw = a),
        feed: (q: Feed) => (feed = q),
        advance(n: number) {
          for (let j = 0; j < n; j++) step(s.utc + 1000 / 60)
          effects()
          draw(performance.now())
        },
      },
    })
  }
}
void boot()
