import { restMessage } from '../../backend/sdk/src/quota'
import { preferences } from './ui/preferences'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './style.css'
import './online/online.css'
import './opening.css'
import './ui/round14.css'
import './ui/dialogs'
import { CATALOG } from '@crasho/sdk'
import { restore, store, save } from './save'
import { Sound } from './audio'
import { btn, ico, icon } from './ui/icons'
import { logo } from './ui/format'
import { dashboard, season } from './online/home'
import {
  address,
  guest,
  wallets,
  walletLabel,
  connect,
  disconnectWallet,
  read,
  server,
  escape,
  reason,
  short,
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
const mode = (key: string, label: string, symbol: Parameters<typeof icon>[0]) =>
  btn(
    key,
    icon(symbol, 27) + '<span>' + label + '</span>' + icon('ChevronRight', 23),
    'choice mode-' + key,
  )
const link = (key: string, label: string, symbol: Parameters<typeof icon>[0]) =>
  btn(key, icon(symbol, 22) + label)
const ui = () =>
  (root.innerHTML = `<div id="opening">
<header><div class="dev"><i></i> SOLANA DEVNET</div><div>${ico('sound', 'Toggle sound', pref.mute ? 'VolumeX' : 'Volume2')}${btn('wallet', icon('Wallet', 19) + '<span id="identity">' + (owner ? escape(short(owner)) : 'Guest') + '</span>' + icon('ChevronRight', 16))}</div></header>
<section id="hero">${brand()}
<div class="motto">Steal brainrots. <em>Dodge the lava.</em></div>
<nav>${mode('pvp', 'Play online (PvP)', 'Users')}${mode('bots', 'Solo vs 7 bots', 'Rocket')}${mode('practice', 'Practice', 'Play')}</nav>
<div class="shortcuts">${link('base', 'My Base', 'House')}${link('leaders', 'Leaderboard', 'Trophy')}${link('settings', 'Settings', 'Settings')}</div>
<small>Solana devnet · no real money</small></section>
<footer id="live">Checking Degen Street…</footer></div><div id="dialog"></div>`)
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
  const modes = document.querySelectorAll<HTMLButtonElement>('.mode-bots,.mode-pvp')
  let resting = false
  modes.forEach((button) => (button.disabled = true))
  async function quota() {
    try {
      const response = await fetch(server + '/quota', {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) return
      const q = await response.json()
      resting = q.available === false
      if (resting) byId('live').textContent = restMessage(q.resetSeconds)
    } catch {
      /* Lobby status still handles offline and older servers. */
    } finally {
      modes.forEach((button) => (button.disabled = resting))
    }
  }
  const status = new Worker(new URL('./liveStrip.worker.ts', import.meta.url), { type: 'module' })
  status.onmessage = ({ data }) => {
    if (resting) return
    if (!data) {
      byId('live').textContent = 'Game server offline'
      return
    }
    const { people, rooms, coinWen } = data
    const max = coinWen && Math.max(...coinWen)
    const symbol = max ? CATALOG.coins[coinWen.indexOf(max)]?.symbol : ''
    byId('live').innerHTML =
      (people && rooms
        ? '<span><i></i>' +
          people +
          ' online</span><span>' +
          rooms +
          (rooms === 1 ? ' room live' : ' rooms live') +
          '</span>'
        : '<span><i></i>Server ready</span>') +
      '<span>' +
      icon('Trophy', 16) +
      ' Coin Wars ' +
      (symbol ? logo(symbol) + symbol : coinWen ? '· Open' : '· Unavailable') +
      '</span>'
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
    if (['bots', 'pvp', 'practice'].includes(key)) {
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
        owner ? 'Wallet connected' : 'Choose a wallet',
        (owner
          ? '<p>' +
            escape(walletLabel(sessionStorage.getItem('crasho.wallet') || '')) +
            ' · ' +
            address(owner) +
            '</p>' +
            btn('disconnect', 'Disconnect wallet')
          : '') +
          '<p>Guest wallet - devnet, no real money</p>' +
          btn('guest', 'Play as guest', 'lime') +
          '<h3>Connect wallet</h3>' +
          (w.map((item, i) => btn('connect:' + i, escape(walletLabel(item.name)))).join('') ||
            'Enable a Solana wallet on devnet to connect. On Android, open CRASHO in Chrome to use your phone wallet.'),
      )
    }
    const lost = () => {
      identity = undefined
      owner = null
      byId('identity').textContent = 'Guest'
      pop(
        'Wallet disconnected',
        '<p>You’re back in guest mode.</p>' + btn('wallet', 'Reconnect wallet', 'lime'),
      )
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
          '<p role="alert">' + escape(reason(e)) + '</p>' + btn('wallet', 'Reconnect wallet', 'lime'),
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
      pop(title, 'Reading Solana devnet…')
      const id = owner || String((identity || guest()).owner)
      try {
        let html = ''
        if (base) {
          if (!owner && !localStorage.getItem('crasho.home.' + id))
            html =
              '<p>Your Home opens with your first online heist.</p>' +
              btn('bots', 'Solo vs 7 bots', 'lime')
          else html = dashboard(await read('/home/' + id))
        } else {
          const [rows, week] = await Promise.all([read('/leaderboard'), read('/week')])
          const rank = rows.findIndex((r: any) => r.owner === id)
          html =
            '<nav class="rankSwitch">' +
            btn('allTime', 'All time', 'active') +
            btn('weekly', 'This week') +
            '</nav><section id="allTime">' +
            '<p class="rankPin">' +
            (rank >= 0 ? 'You · #' + (rank + 1) : 'You · Complete a heist to rank.') +
            '</p>' +
            '<div class="rankLine headings"><span>Runner</span><span>Wins ↓</span><span>Best Wen</span></div>' +
            rows
              .slice(0, 10)
              .map(
                (a: any, i: number) =>
                  '<div class="rankLine ' +
                  (rank === i ? 'mine' : '') +
                  '"><span><b>#' +
                  (i + 1) +
                  '</b> ' +
                  address(a.owner, rank === i ? 'You' : short(a.owner)) +
                  '</span><span>' +
                  Number(a.wins).toLocaleString('en-US') +
                  '</span><span>' +
                  Number(a.best).toLocaleString('en-US') +
                  '</span></div>',
              )
              .join('') +
            '</section><section id="weekly" hidden>' +
            season(week) +
            '</section>'
        }
        if (byId('dialog').textContent?.includes('Reading')) pop(title, html)
      } catch (e) {
        if (byId('dialog').childElementCount)
          pop(
            title,
            '<p role="alert">' +
              (navigator.onLine ? escape(reason(e)) : 'You’re offline. Reconnect to see this.') +
              '</p>' +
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
