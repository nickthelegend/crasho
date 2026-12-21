import { formatPrice } from '../market/oracle'
import { MAP } from '@crasho/sdk'
import { icon, ico, type Icon } from './icons'
import { short, logo, art } from './format'
import { store } from '../save'
import type { Point } from '../game/state'
import { touchUI } from './guide'

const palette = ['#96df53', '#ffda53', '#ff9243', '#ff5457', '#a16aff']
const get = (id: string) => document.getElementById(id)!
function put(id: string, html: string) {
  const el = get(id)
  if (el.dataset.last === html) return
  el.dataset.last = html
  el.innerHTML = html
}
export function controls(net: boolean) {
  const id = (key: string, online: string) => (net ? online : key)
  return `<div class="combat ${touchUI() ? 'coarse' : ''}">
    <div id="radar"></div>
    <button class="objective" id="${id('guide', 'net-tip')}" data-go="${net ? 'recenter' : 'goal'}"></button>
    <div class="countdown"><button id="${id('pClock', 'net-clock')}" data-go="refuge" title="Find refuge"></button>
    <button id="focusPrice" data-go="market" title="Live market"></button></div>
    <div class="north">
      <button id="placeRank" data-go="scores" title="Standings"></button>
      ${ico('gift', 'Airdrop', 'Gift', 'dropRing')}
      ${ico('mute', 'Sound', 'Volume2', 'volume')}
      ${ico(net ? 'exit' : 'menu', 'Menu', 'Menu', 'options')}
    </div>
    <button id="${id('pBank', 'net-bank')}" class="wallet" data-go="collect" aria-label="Collect"></button>
    <div id="scoreLines" aria-live="polite"></div>
    <div id="${id('practice-place', 'net-place')}" class="spot-picker"></div>
    <div class="shortcuts26">
      ${ico(net ? 'base' : 'home', 'Base & shop', 'House')}${ico('book', 'Collection', 'BookOpen')}${ico('pawn', 'Pawn Shop', 'Store')}
    </div>
    <div class="extras">
      <button id="skipLesson" title="Skip guide" data-go="${net ? 'skip' : 'skipLesson'}">${icon('ChevronRight')}</button>
      <button id="${id('promotion', 'net-promotion')}" data-go="undoPromotion" title="Undo promotion" hidden>${icon('RotateCw')}</button>
      ${ico(net ? 'view' : 'houseView', 'View home', 'Eye', 'overviewBtn')}
    </div>
    <div id="${id('stick', 'net-stick')}" class="joystick"><i id="thumb"></i></div>
    <div class="actions26">
      <button class="use" id="${id('interact', 'net-action')}"></button>
      <button class="leap" id="${id('jump', 'net-jump')}" aria-label="Jump"></button>
      <button class="padlock" id="${id('pLock', 'net-lock')}" data-go="lock" title="Diamond Lock">${icon('LockKeyhole', 25)}</button>
      ${ico('auto', net ? 'Movement only' : 'Continuous Auto', 'Bot', 'robot')}
    </div></div>`
}
function radar(p: Point, goal: Point, yaw: number, bases: Point[], seat: number, net: boolean) {
  const scale = net ? 71 : 48
  const xy = ({ x, d }: Point) => [
    60 + Math.max(-53, Math.min(53, x * (net ? 1.45 : 1.75))),
    d < 0 ? 66 - (47 * d) / scale : 66 - (59 * d) / (MAP.crash.streetMm / 1000),
  ]
  const [x, y] = xy(p),
    [u, v] = xy(goal)
  const el = get('radar')
  if (!el.firstChild) {
    const road = palette
      .map((color, i) => {
        const a = xy({ x: 0, d: i * MAP.blockLength })[1]
        return `<rect x="41" y="${a - (i === 4 ? 6 : 11)}" width="38" height="${i === 4 ? 6 : 11}" rx="2" fill="${color}"/>`
      })
      .join('')
    el.innerHTML = `<svg viewBox="0 0 120 120" aria-label="Degen Street">
      <rect x="12" y="65" width="96" height="50" rx="15" fill="#a56d62"/>
      ${road}<path d="M60 8V109" stroke="#fffbdd" stroke-width="2" stroke-dasharray="4 3"/>
      <circle cx="60" cy="${net ? 90 : 84}" r="7" fill="#ffc436" stroke="#ffeda5" stroke-width="2"/>
      ${bases
        .map((b, i) => {
          const [x, y] = xy(b)
          return `<circle cx="${x}" cy="${y}" r="${seat === i ? 5.5 : 3.5}" fill="${seat === i ? '#36eaff' : '#fff3de'}" stroke="#321b41" stroke-width="1.7"/>`
        })
        .join('')}
      <g id="radarGoal"><circle class="pulse" r="7" stroke="white" stroke-width="2" fill="none"/><circle r="4" fill="#ff286a" stroke="white" stroke-width="1.5"/></g>
      <path id="radarRunner" d="M0 -9L7 7 0 4 -7 7Z" fill="#22eeff" stroke="#201433" stroke-width="2" stroke-linejoin="round"/></svg>`
  }
  get('radarGoal').setAttribute('transform', `translate(${u} ${v})`)
  get('radarRunner').setAttribute('transform', `translate(${x} ${y}) rotate(${(yaw * 180) / Math.PI})`)
}
export function objective(text: string) {
  for (const [pattern, name] of [
    [/ride/i, 'Ride'],
    [/climb|candle|won’t/i, 'Climb'],
    [/safe|stay dry/i, 'Safe'],
    [/intercept|catch|tag|bonk|coming for/i, 'Tag'],
    [/steal|raid|unguarded|yoink/i, 'Steal'],
    [/pawn|sell|swap/i, 'Sell'],
    [/scout/i, 'Scout'],
    [/build/i, 'Build'],
    [/home|base|bank|stripe/i, 'Home'],
    [/place/i, 'Place'],
    [/vault|exit/i, 'Vault'],
    [/earn|collect/i, 'Collect'],
    [/tolyscar/i, 'Tolyscar'],
    [/airdrop/i, 'Airdrop'],
  ] as const)
    if (pattern.test(text)) return name
  return 'Move to toy'
}
export function paint(
  net: boolean,
  data: {
    p: Point
    goal: Point
    step: Point
    bases: Point[]
    seat: number
    yaw: number
    next?: import('../online/rules').NextAction
    plate?: string
    safeSeconds?: number
    stun?: number
    lost?: number
    label: string
    rank: number
    score: number
    coin: string
    yieldText?: string
    crossing?: string
    price?: number
    bank: number
    pile: number
    rate: number
    seconds?: number
    phase?: 'Next' | 'Impact' | 'Stay' | 'Clear'
    matchTime?: string
    toy?: number
    crash: boolean
    shield: Icon
    gift: number
    lock: number
    lockMax: number
    auto: boolean
    verb: string
    disabled: boolean
    hold: number
    juke: boolean
    home: boolean
    lesson: boolean
    overview: boolean
  },
) {
  const id = (key: string, online: string) => (net ? online : key)
  const combat = get('radar').parentElement!
  combat.classList.toggle('southpaw', store.prefs.mirror)
  combat.classList.toggle('large', store.prefs.big)
  const { p, goal, step, bases, seat, yaw } = data
  radar(p, goal, yaw, bases, seat, net)
  const angle = Math.atan2(step.x - p.x, step.d - p.d) - yaw
  const tip = id('guide', 'net-tip')
  const next = data.next
  const stunned = (data.stun ?? 0) > 0
  const local = next?.destination === 'here' || next?.destination === 'bank'
  const assisted = !next && get(tip).classList.contains('stuck')
  const ready =
    !data.disabled && ['Place', 'Bench', 'Bank', 'Grab', 'Yoink', 'Tag', 'Bonk', 'Catch'].includes(data.verb)
  const move = next
    ? (next.blocker === 'Base full' ? 'Base full · ' : '') +
      next.action +
      (next.persistent ? '' : ' · Room only')
    : objective(data.label) + (data.label.match(/^(?:Tag|Catch)( #\d+)/)?.[1] ?? '')
  const distance = Math.ceil(Math.hypot(p.x - goal.x, p.d - goal.d))
  const target =
    data.toy && !['Climb', 'Safe', 'Home', 'Ride'].includes(move)
      ? '<img alt="" src="' + art(data.toy) + '">'
      : ''
  const keys = [0, 2, 1, 3].map((i) => store.prefs.keys[i].replace('Key', '')).join('')
  const hint =
    move === 'Move to toy' && !ready && !assisted && data.lesson
      ? touchUI()
        ? '<b class="stickHint"></b>'
        : '<kbd>' + keys + '</kbd>'
      : ''
  const arrow =
    local || distance <= 1 || ready || move === 'Safe'
      ? ''
      : `<i style="transform:rotate(${angle}rad)">${icon('ArrowUp', 20)}</i>`
  const copy = stunned
    ? data.lost
      ? 'Lost ' + data.lost
      : 'Empty bag'
    : next && !next.persistent
      ? next.action === 'Bank'
        ? 'Room only'
        : move
      : assisted
        ? 'Guide me'
        : ready
          ? ''
          : data.phase === 'Stay' && move === 'Safe'
            ? ''
            : move
  const routeText =
    (stunned ? '' : arrow + target) +
    copy +
    hint +
    (!stunned &&
    !local &&
    distance > 1 &&
    !ready &&
    move !== 'Safe' &&
    !hint &&
    !assisted &&
    move !== 'Move to toy'
      ? ' · ' + distance + ' m'
      : '')
  const zone = Math.round(p.d / MAP.blockLength)
  if (!stunned && data.plate) put(tip, icon('DoorOpen', 18) + data.plate)
  else if (
    !stunned &&
    !data.crash &&
    !ready &&
    !next &&
    zone >= 0 &&
    zone <= 4 &&
    Math.abs(p.d - zone * MAP.blockLength) < 5
  )
    // The sign says which zone this is; the arrow stays, so a runner who stops here still has a direction.
    put(
      tip,
      arrow +
        '<span style="color:' +
        palette[zone] +
        '">' +
        icon('Star', 18) +
        '</span>' +
        ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic'][zone],
    )
  else put(tip, routeText)
  get(tip).hidden = !get(tip).innerHTML
  get(tip).setAttribute(
    'aria-label',
    stunned || data.plate || !routeText
      ? get(tip).textContent || move
      : assisted
        ? 'Guide me'
        : net
          ? 'Recenter toward ' + move
          : 'Help · ' + move,
  )
  const clock = id('pClock', 'net-clock')
  const safe = data.safeSeconds !== undefined
  ;(get(clock) as HTMLButtonElement).disabled = safe || stunned
  get(clock).title = stunned ? 'Stunned' : safe ? 'Street clears in' : 'Find refuge'
  get(clock).hidden = !safe && !stunned && data.seconds === undefined && data.phase !== 'Clear'
  get(clock).classList.toggle('danger', !safe && !stunned && data.crash && data.phase === 'Impact')
  put(
    clock,
    stunned
      ? 'Stun ' + data.stun!.toFixed(1) + 's'
      : safe
        ? 'Base safe ' + Math.max(0, Math.ceil(data.safeSeconds!)) + 's'
        : icon(data.shield, 18) +
          (data.phase || 'Next') +
          (data.seconds === undefined ? '' : ' ' + Math.max(0, Math.ceil(data.seconds)) + 's'),
  )
  put(
    'focusPrice',
    data.crossing ||
      logo(data.coin) +
        (data.yieldText || data.coin + ' ' + (data.price ? '$' + formatPrice(data.price) : '—')),
  )
  put(
    'placeRank',
    icon('Trophy', 20) +
      `<strong>#${data.rank}/8</strong><span>${short(data.score)}</span>${data.matchTime ? '<time>' + data.matchTime + '</time>' : ''}`,
  )
  const wallet = id('pBank', 'net-bank')
  get(wallet).classList.toggle('collectNow', next?.action === 'Collect')
  get(wallet).classList.toggle('claim', data.pile > 0)
  put(
    wallet,
    icon('Coins', 21) +
      `<span>${short(Math.floor(data.bank))}<small>+${short(data.rate)}/s</small></span><b>${icon('ShoppingBag', 22)}</b>`,
  )
  const button = (cls: string) => document.querySelector<HTMLButtonElement>('.combat .' + cls)!
  button('volume').classList.toggle('muted', store.prefs.mute)
  if (button('volume').dataset.mute !== String(store.prefs.mute)) {
    button('volume').innerHTML = icon(store.prefs.mute ? 'VolumeX' : 'Volume2')
    button('volume').dataset.mute = String(store.prefs.mute)
  }
  button('robot').classList.toggle('on', data.auto)
  button('robot').setAttribute('aria-pressed', String(data.auto))
  button('overviewBtn').hidden = !data.home && !data.overview
  get('skipLesson').hidden = !data.lesson
  const ring = (cls: string, left: number, max: number) =>
    button(cls).style.setProperty('--arc', Math.max(0, Math.min(1, left / max)) * 360 + 'deg')
  ring('dropRing', data.gift, 300)
  ring('padlock', data.lock, data.lockMax)
  ring('use', data.hold, 1)
  const hand = id('interact', 'net-action')
  const glyph: Record<string, Icon> = {
    Home: 'House',
    Place: 'ArrowDownToLine',
    Ride: 'Waves',
    Yoink: 'ShoppingBag',
    Climb: 'ChevronsUp',
    Safe: 'ShieldCheck',
    Inspect: 'Eye',
    Sell: 'Store',
    Tag: 'Target',
  }
  const action =
    data.verb === 'Yoink' ? (next?.persistent === false ? 'Hold' : 'Hold to steal') : data.verb
  const key = store.prefs.keys[5].replace('Key', '')
  put(
    hand,
    icon(glyph[data.verb] || 'Hand', 32) +
      (data.disabled && action !== 'Safe'
        ? ''
        : '<span>' + action + '</span>' + (touchUI() || data.disabled ? '' : '<kbd>' + key + '</kbd>')),
  )
  button('use').classList.toggle('steal', data.verb === 'Yoink')
  button('use').setAttribute('aria-label', action)
  button('use').disabled = stunned || data.disabled
  put(id('jump', 'net-jump'), icon(data.juke ? 'Rocket' : 'ChevronsUp', 30))
  button('leap').setAttribute('aria-label', data.juke ? 'Juke' : 'Jump')
}
