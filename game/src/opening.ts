import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import './style.css'
import './online/online.css'
import './opening.css'
import { CATALOG, type WeekState } from '@crasho/sdk'
import { restore, store, save } from './save'
import { Sound } from './audio'
import { btn, ico, icon } from './ui/icons'
import { logo } from './ui/format'
import { dashboard, season } from './online/home'
import {
  address,
  guest,
  wallets,
  connect,
  read,
  escape,
  reason,
  short,
  type Identity,
} from './online/network'
import { marquee } from './render/marquee'
const root = document.querySelector('#ui')!,
  state = restore(),
  pref = store.prefs
const reduced = () => pref.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches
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
<section id="hero"><div class="landing"><div class="mark"><img src="./brand/logo.webp" alt="CRASHO" draggable="false"/><div class="nana-head"><img src="./brand/logo.webp" alt=""><img class="fist" src="./brand/logo.webp" alt=""></div><span class="call">MARGIN CALL!</span><i></i><b></b></div></div>
<div class="motto">Steal brainrots. <em>Dodge the lava.</em></div>
<nav>${mode('pvp', 'Play online (PvP)', 'Users')}${mode('bots', 'Solo vs 7 bots', 'Rocket')}${mode('practice', 'Practice', 'Play')}</nav>
<div class="shortcuts">${link('base', 'My Base', 'House')}${link('leaders', 'Leaderboard', 'Trophy')}${link('settings', 'Settings', 'Settings')}</div>
<small>Practice mode: no real money</small></section>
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
async function strip() {
  try {
    const [rooms, week] = await Promise.all([
      read('/rooms'),
      read('/week').catch(() => null) as Promise<WeekState | null>,
    ])
    const live = rooms.live.filter((r: any) => r.status === 'live')
    const people = new Set(live.flatMap((r: any) => r.players)).size
    const max = week && Math.max(...week.coinWen)
    const symbol = week && max ? CATALOG.coins[week.coinWen.indexOf(max)].symbol : ''
    byId('live').innerHTML =
      '<span><i></i>' +
      people +
      ' online</span><span>' +
      live.length +
      ' rooms live</span><span>' +
      icon('Trophy', 16) +
      ' Coin Wars ' +
      (symbol ? logo(symbol) + symbol : week ? '· Open' : '· Unavailable') +
      '</span>'
  } catch {
    byId('live').textContent = 'Game server offline'
  }
}
function settings() {
  pop(
    'Settings',
    '<p>Practice mode: no real money</p><div class="net-row">Master volume <input aria-label="Volume" type="range" value="' +
      pref.volume +
      '"></div>' +
      '<div class="net-row">Sound ' +
      btn('mute', pref.mute ? 'Muted' : 'On') +
      '</div><div class="net-row">Reduced motion ' +
      btn('reduce', reduced() ? 'On' : 'Off') +
      '</div><div class="net-row">Graphics ' +
      btn('quality', pref.quality) +
      '</div>',
  )
}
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
    if (key === 'wallet')
      pop(
        'Choose a wallet',
        '<p>Guest wallet - devnet, no real money</p>' +
          btn('guest', 'Play as guest', 'lime') +
          '<h3>Connect wallet</h3>' +
          (wallets()
            .map((w, i) => btn('connect:' + i, escape(w.name)))
            .join('') || 'Enable Phantom or Solflare on Solana devnet to connect.'),
      )
    if (key === 'guest' || key.startsWith('connect:')) {
      try {
        if (key === 'guest') {
          sessionStorage.removeItem('crasho.wallet')
          sessionStorage.removeItem('crasho.owner')
          owner = null
        }
        identity = key === 'guest' ? guest() : await connect(+key.split(':')[1])
        if (key !== 'guest') {
          sessionStorage.setItem('crasho.wallet', wallets()[+key.split(':')[1]].name)
          sessionStorage.setItem('crasho.owner', (owner = String(identity.owner)))
        }
        byId('identity').textContent = key === 'guest' ? 'Guest' : short(String(identity.owner))
        byId('dialog').replaceChildren()
      } catch (e) {
        pop('Wallet', escape(reason(e)))
      }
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
          html =
            '<h3>Devnet · Wins</h3>' +
            rows
              .slice(0, 10)
              .map(
                (a: any, i: number) =>
                  '<div class="net-row">#' +
                  (i + 1) +
                  ' ' +
                  address(a.owner) +
                  '<b>' +
                  a.wins +
                  ' wins · ' +
                  escape(a.best) +
                  '</b></div>',
              )
              .join('') +
            season(week)
        }
        if (byId('dialog').textContent?.includes('Reading')) pop(title, html)
      } catch (e) {
        if (byId('dialog').childElementCount) pop(title, escape(reason(e)))
      }
    }
  })
}
export async function openTitle() {
  document.body.classList.add('dusk')
  document.body.classList.toggle('still', reduced())
  const loader = byId('loading')
  loader.style.setProperty('--p', '48%')
  await Promise.all([
    document.fonts.load('32px "Lilita One"'),
    document.fonts.load('16px Nunito'),
    (document.querySelector('#loading img') as HTMLImageElement).decode(),
  ])
  loader.style.setProperty('--p', '74%')
  const draw = marquee()
  draw(0, 0)
  loader.style.setProperty('--p', '100%')
  await new Promise((r) => setTimeout(r, 180))
  ui()
  controls()
  loader.remove()
  const start = performance.now()
  void strip()
  setInterval(strip, 12000)
  setInterval(() => {
    if (audio.ctx && audio.ctx.state === 'running') audio.schedule()
  }, 45)
  let lastW = 0,
    lastH = 0,
    warning = false
  const frame = (now: number) => {
    const t = reduced() ? 0 : (now - start) / 1000
    const dive = leaving && !reduced() ? Math.min(1, (now - leaving) / 810) ** 2 : 0
    const call = t % 12 >= 7.1 && t % 12 < 11.15
    if (call !== warning) {
      warning = call
      byId('opening').classList.toggle('shout', call)
      if (call && audio.ctx && !document.hidden) audio.shout('warning')
    }
    if (
      !document.hidden &&
      (!reduced() || now - start < 1200 || innerWidth !== lastW || innerHeight !== lastH)
    ) {
      lastW = innerWidth
      lastH = innerHeight
      draw(t, dive)
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
