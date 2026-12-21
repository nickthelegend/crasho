import { readQuota } from './online/sponsor'
import { portrait } from './render/runner'
import { preferences } from './ui/preferences'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './style.css'
import './online/online.css'
import './opening.css'
import './ui/round14.css'
import './ui/dialogs'
import { restore, store, save } from './save'
import { Sound } from './audio'
import { btn, ico, icon } from './ui/icons'
import { dashboard, season } from './online/home'
import {
  address,
  guest,
  wallets,
  walletLabel,
  walletList,
  connect,
  disconnectWallet,
  read,
  server,
  escape,
  short,
  runnerName,
  type Identity,
} from './online/network'
import { brand } from './brand'
import { marquee } from './render/marquee'
const root = document.querySelector('#ui')!,
  state = restore(),
  pref = store.prefs
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = () => pref.reduce || motion.matches
const audio = new Sound()
let identity: Identity | undefined,
  leaving = 0
let owner = sessionStorage.getItem('crasho.owner')
const byId = (id: string) => document.getElementById(id)!
let selection = 0
const choices = [
  ['bots', 'Solo vs 7 bots'],
  ['pvp', 'PvP'],
  ['practice', 'Practice'],
]
const mode = () =>
  btn(
    'switchMode',
    icon('ChevronLeft', 20) + choices[selection][1] + icon('ChevronRight', 20),
    'modeSwitch',
  ) + btn(choices[selection][0], icon('Play', 33) + 'START', 'choice mode-pvp')
const ui = () =>
  (root.innerHTML = `<div id="opening">
<header><div class="dev"><i></i> SOLANA DEVNET</div><div>${ico('sound', 'Toggle sound', pref.mute ? 'VolumeX' : 'Volume2')}${btn('wallet', icon('Wallet', 19) + '<span id="identity">' + (owner ? escape(short(owner)) : 'Guest') + '</span>' + icon('ChevronRight', 16))}</div></header>
<section id="hero">${brand()}
<nav id="launch26">${mode()}</nav>
<div class="shortcuts">${ico('base', 'My Base', 'House')}${ico('leaders', 'Leaderboard', 'Trophy')}${ico('settings', 'Settings', 'Settings')}</div></section>
<footer id="live"></footer></div><div id="dialog"></div>`)
function pop(title: string, html: string) {
  byId('dialog').innerHTML =
    '<section class="net-pop"><article><header>' +
    title +
    ico('close', 'Close', 'X') +
    '</header><div class="net-scroll">' +
    html +
    '</div></article></section>'
}
function watchLobby() {
  let resting = false
  async function quota() {
    const q = await readQuota(server)
    if (q) resting = !q.available
    byId('opening').classList.toggle('resting', resting)
  }
  const status = new Worker(new URL('./liveStrip.worker.ts', import.meta.url), { type: 'module' })
  status.onmessage = ({ data }) => {
    byId('live').innerHTML = resting
      ? icon('Clock3') + ' Online limit'
      : data
        ? icon('Users', 18) + data.people
        : ''
  }
  const poll = () => {
    void quota()
    status.postMessage(server)
  }
  poll()
  const timer = setInterval(poll, 12000)
  addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) {
        clearInterval(timer)
        status.terminate()
      }
    },
    { once: true },
  )
}
function settings() {
  settingsDialog.open('settings')
}
const settingsDialog = preferences(state, audio, () => {
  audio.mix()
  document.body.classList.toggle('still', reduced())
  const sound = document.querySelector('[data-go=sound]')
  if (sound) sound.innerHTML = icon(pref.mute ? 'VolumeX' : 'Volume2')
})
function begin() {
  if (audio.ctx) return
  audio.start()
  ;[392, 523, 659, 784].forEach((n, i) => audio.tone(n * 0.94, n, 0.28, 0.17, 'triangle', i * 0.092))
}
function controls() {
  root.addEventListener('pointerdown', begin, { once: true })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') byId('dialog').replaceChildren()
    else begin()
  })
  root.addEventListener('input', (e) => {
    pref.volume = Number((e.target as HTMLInputElement).value)
    audio.mix()
    save(state)
  })
  root.addEventListener('click', async (e) => {
    const key = (e.target as HTMLElement).closest('button')?.dataset.go
    if (!key || leaving) return
    if (key === 'switchMode') {
      selection = (selection + 1) % choices.length
      byId('launch26').innerHTML = mode()
      return
    }
    if (['bots', 'pvp', 'practice'].includes(key)) {
      if (key !== 'practice' && byId('opening').classList.contains('resting')) {
        pop(
          'Free rooms used',
          '<div class="stage26">' +
            icon('Clock3', 80) +
            btn('practice', 'Practice', 'lime') +
            btn('close', 'Back') +
            '</div>',
        )
        return
      }
      if (key !== 'practice') {
        const choice =
          identity?.wallet ||
          (identity ? 'guest' : owner ? sessionStorage.getItem('crasho.wallet') : null)
        if (choice) sessionStorage.setItem('crasho.picked', choice)
      }
      leaving = performance.now()
      byId('opening').classList.add('depart')
      const dest = key === 'practice' ? '?practice' : '?online=' + key
      if (!reduced()) audio.tone(136, 687, 0.58, 0.18, 'triangle')
      setTimeout(
        () => {
          audio.pause()
          location.assign(dest)
        },
        reduced() ? 50 : 815,
      )
      return
    }
    if (key === 'close') byId('dialog').replaceChildren()
    if (key === 'settings') settings()
    if (['mute', 'sound', 'quality', 'reduce'].includes(key)) {
      if (key === 'reduce') pref.reduce = !pref.reduce
      else if (key === 'quality')
        pref.quality = pref.quality === 'High' ? 'Low' : pref.quality === 'Auto' ? 'High' : 'Auto'
      else pref.mute = !pref.mute
      document.body.classList.toggle('still', reduced())
      save(state)
      audio.mix()
      document.querySelector('[data-go=sound]')!.innerHTML = icon(pref.mute ? 'VolumeX' : 'Volume2')
      if (key !== 'sound') settings()
    }
    if (key === 'wallet') {
      const w = wallets()
      pop(
        owner ? 'Wallet connected' : 'Pick your wallet',
        (owner
          ? '<p>' +
            escape(walletLabel(sessionStorage.getItem('crasho.wallet') || '')) +
            ' · ' +
            address(owner) +
            '</p>' +
            btn('disconnect', 'Disconnect wallet')
          : '') +
          '<div class="stage26">' +
          icon('Wallet', 65) +
          btn('guest', 'Play as guest', 'lime') +
          (walletList(w.map((item, i) => btn('connect:' + i, escape(walletLabel(item.name))))) ||
            btn('connect', 'Connect wallet', '', true)) +
          '</div>',
      )
    }
    const lost = () => {
      identity = undefined
      owner = null
      byId('identity').textContent = 'Guest'
      pop('Wallet disconnected', icon('Wallet', 64) + btn('wallet', 'Reconnect wallet', 'lime'))
    }
    if (key === 'disconnect') {
      await disconnectWallet().catch(() => {})
      lost()
    }
    if (key === 'guest' || key.startsWith('connect:')) {
      try {
        if (key === 'guest') {
          if (owner) await disconnectWallet()
          owner = null
          identity = guest()
        } else {
          identity = await connect(wallets()[+key.split(':')[1]], lost)
          sessionStorage.setItem('crasho.wallet', identity.wallet!)
          sessionStorage.setItem('crasho.owner', (owner = String(identity.owner)))
        }
        byId('identity').textContent = owner ? short(owner) : 'Guest'
        byId('dialog').replaceChildren()
      } catch (e) {
        pop(
          'Wallet',
          '<div class="stage26">' +
            icon('Wallet', 65) +
            '<b role="alert">Connection failed</b></div>' +
            btn('wallet', 'Reconnect wallet', 'lime'),
        )
      }
    }
    if (key === 'allTime' || key === 'weekly') {
      const weekly = key === 'weekly'
      byId('allTime').hidden = weekly
      byId('weekly').hidden = !weekly
      for (const b of root.querySelectorAll('#dialog nav button'))
        b.classList.toggle('active', b.getAttribute('data-go') === key)
      return
    }
    if (key === 'base' || key === 'leaders') {
      const base = key === 'base',
        title = base ? 'My Base' : 'Leaderboard'
      pop(title, '<div class="stage26 loading26">' + icon('Clock3', 64) + '</div>')
      const id = owner || String((identity || guest()).owner)
      try {
        let html = ''
        if (base) {
          if (!owner && !localStorage.getItem('crasho.home.' + id))
            html =
              '<div class="stage26"><img class="heroFace" src="./brand/icon.png"></div>' +
              btn('bots', 'START', 'lime')
          else html = dashboard(await read('/home/' + id))
        } else {
          const [rows, week] = await Promise.all([read('/leaderboard'), read('/week')])
          const rank = rows.findIndex((r: any) => r.owner === id)
          html =
            '<nav class="tabs iconTabs">' +
            ico('allTime', 'All time', 'Trophy', 'active') +
            ico('weekly', 'This week', 'CalendarDays') +
            '</nav><section id="allTime">' +
            rows
              .slice(0, 8)
              .map(
                (a: any, i: number) =>
                  '<details><summary class="rank26"><b>#' +
                  (i + 1) +
                  '</b>' +
                  portrait(i % 8) +
                  '<span>' +
                  (rank === i ? 'You' : escape(runnerName(a.owner))) +
                  '</span><strong>' +
                  a.wins +
                  '</strong></summary>' +
                  address(a.owner, Number(a.best).toLocaleString('en-US') + ' Wen') +
                  '</details>',
              )
              .join('') +
            '</section><section id="weekly" hidden>' +
            season(week, innerWidth > 700 && innerHeight > 560) +
            '</section>'
        }
        if (byId('dialog').querySelector('.loading26')) pop(title, html)
      } catch (e) {
        if (byId('dialog').childElementCount)
          pop(
            title,
            '<div class="stage26">' +
              icon('Clock3', 64) +
              '<b>Offline</b></div>' +
              btn(key, 'Retry', 'lime'),
          )
      }
    }
  })
}
export async function openTitle() {
  document.body.classList.add('dusk')
  document.body.classList.toggle('still', reduced())
  const loader = byId('loading')
  const loadingStart = performance.now()
  loader.style.setProperty('--p', '42%')
  const letters = new Image()
  letters.src = './brand/wordmark.webp'
  await Promise.all([
    document.fonts.load('32px "Lilita One"'),
    document.fonts.load('16px Nunito'),
    (document.querySelector('#loading img') as HTMLImageElement).decode(),
  ])
  loader.style.setProperty('--p', '74%')
  await letters.decode()
  const draw = marquee()
  draw(0, 0)
  if (!reduced())
    await new Promise((r) => setTimeout(r, Math.max(0, 620 - (performance.now() - loadingStart))))
  loader.style.setProperty('--p', '100%')
  await new Promise((r) => setTimeout(r, reduced() ? 100 : 340))
  ui()
  const mark = document.querySelector('.lockup')!
  await Promise.all(Array.from(mark.querySelectorAll('img'), (img) => img.decode()))
  controls()
  loader.remove()
  byId('opening').classList.add('ready')
  // The visual cue works before the first tap. Audio stays gesture-gated.
  const buzz = () => {
    if (reduced() || leaving || document.hidden || audio.ctx?.state !== 'running') return
    audio.tone(112, 81, 0.19, 0.11, 'triangle')
  }
  const phone = mark.querySelector('.buzz')!
  phone.addEventListener('animationstart', buzz)
  phone.addEventListener('animationiteration', buzz)
  const start = performance.now()
  watchLobby()
  setInterval(() => {
    if (audio.ctx && audio.ctx.state === 'running') audio.schedule()
  }, 45)
  let lastW = innerWidth,
    lastH = innerHeight,
    warning = false,
    wasStill = reduced()
  const frame = (now: number) => {
    const still = reduced()
    // Keep the first full-resolution town frame behind the composited slam.
    // Start the 3D animation on the grip, or immediately on a camera dive.
    const t = still ? 0 : Math.max(0, (now - start) / 1000 - 1.4)
    if (still !== wasStill) document.body.classList.toggle('still', still)
    const dive = leaving && !still ? Math.min(1, (now - leaving) / 810) ** 2 : 0
    const call = t % 12 >= 7.1 && t % 12 < 11.15
    if (call !== warning) {
      warning = call
      byId('opening').classList.toggle('shout', call)
      if (call && audio.ctx && !document.hidden) audio.shout('warning')
    }
    if (
      !document.hidden &&
      (t > 0 || dive > 0 || still !== wasStill || innerWidth !== lastW || innerHeight !== lastH)
    ) {
      wasStill = still
      lastW = innerWidth
      lastH = innerHeight
      draw(t, dive)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
