import { keyId } from '../ui/guide'
import { attestRoom } from './attest'
import { store } from '../save'
import { heistDelta, pointLane, bankMessage, rankGain, pointToast, scoreLines } from '../ui/points'
import { announce, notifyFeed } from '../ui/lane'
import { steering, followYaw } from '../render/boom'
import { placed } from '../render/payoff'

import { celebrate } from '../ui/moments'
import {
  MAP,
  rules,
  type Seat,
  type HomeState,
  CATALOG,
  type RoomState,
  type AvatarState,
  streetLane,
} from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import { Sound } from '../audio'
import { names } from '../game/state'
import { nearestSpot, walkFloor } from '../game/home'
import { decode, sensible } from '../market/oracle'
import { escape, now, runnerName, reason, type Access, type Match, type Over } from './network'
import {
  mood,
  retainActions,
  collectedCredit,
  income,
  refuges,
  sockets,
  stride,
  bagEscape,
  raidGoal,
  rideGoal,
  nearbyRaid,
  placementHint,
  type NextAction,
  roomOnly,
  ranks,
  airBag,
  jukeReady,
  promotion,
  settled,
  canRestore,
  sweepDue,
  sources,
  live,
  type Market,
  xy,
  limited,
  loot,
  context,
  length,
  levels,
  canSend,
  eligible,
  aroundGates,
  thiefOf,
  type XY,
} from './rules'
import { face } from '../ui/hud'
import type { arena } from './arena'
import { hud, results } from './ui'
import { deriveEvents, EventLedger, type Snapshot } from './derive'
import { snapshot } from './snapshot'
import { deadline } from './retry'

export class Game {
  bookFilter = -1
  bookDetail = 0
  key: PublicKey
  r!: RoomState
  av: AvatarState[] = []
  seat: number
  names: string[]
  dropWinners: { seat: number; slot: number; item: number; listedAt: number }[] = []
  private drop?: { slot: number; item: number; listedAt: number }
  awardHTML = ''
  awardPolicy?: number
  grabReceipt = ''
  sigs: { name: string; sig: string }[] = []
  xy = { x: 0, z: 0 }
  yaw = 0
  floor = 0
  overview = false
  holdMs = 1500
  private credit = 0
  references = new Map<number, number>()
  homes: HomeState[] = []
  market: Market = { px: [], ts: [], bucket: [], bucketNo: [] }
  swap: number[] = []
  swapInputs: number[] = []
  swapResult = 0
  level = 0
  pinnedToy?: { id: number; index: number; listedAt?: number; socket?: number }
  pinToy(id: number) {
    if (!Number.isInteger(id) || id < 1 || id > CATALOG.creatures.length || rules.tier(id) >= 6) return
    const index = this.r.street.findIndex((o) => o.creature === id && o.listedAt <= now())
    const listing = this.r.street[index]
    this.pinnedToy = { id, index, listedAt: listing?.listedAt, socket: listing?.socket }
    this.dirty = true
  }
  pinnedBase = -1
  highlightedRefuge?: XY
  challenge?: { seat: number; pad: number; start: number }
  defended = 0
  raidOutcome = ''
  lastLoss = ''
  get defence() {
    const lifted = this.base.pads.findIndex((p) => !!p.lifted)
    if (lifted >= 0) return lifted
    return this.av.find((a) => a.yoinkSeat === this.seat + 1)?.yoinkPad ?? -1
  }
  readonly credits = new Map<string, number>()
  private raid = -1
  get actor(): Seat {
    return {
      room: this.key,
      seat: this.seat,
      home: this.r.homes[this.seat],
      session: this.access.session,
    }
  }
  get preferred() {
    const [x, z] = MAP.bases[this.seat]
    return (
      nearestSpot(
        this.base.upgrades[2],
        (j) => !!this.base.pads[j].creature || rules.floorOf(j) !== this.me.level - 1,
        (this.xy.x - x) / 10,
        (this.xy.z - z) / 10,
        this.floor,
      ) ?? 255
    )
  }
  async oracle() {
    const client = this.access.client
    try {
      const { rows, sol } = await client.feeds()
      if (this.stopped || client !== this.access.client) return
      for (const [i, row] of rows.entries()) {
        try {
          if (!row) throw Error()
          const q = decode(row.data.toString('base64'))
          const second = i === 0 && sol ? decode(sol.data.toString('base64')) : q
          if (
            !sensible(CATALOG.coins[i].symbol, q.price, second.price) ||
            q.exp !== second.exp ||
            (!i && (!sol || Math.abs(now() - second.time) > 12))
          )
            throw Error()
          this.decimals.set(i, q.exp)
          this.references.set(i, second.price)
        } catch {
          this.decimals.delete(i)
          this.references.delete(i)
        }
      }
    } catch {
      if (this.stopped || client !== this.access.client) return
      this.decimals.clear()
      this.references.clear()
    }
  }
  validPrice(i: number) {
    const exp = this.decimals.get(i)
    return (
      live(this.market, i, now()) &&
      exp !== undefined &&
      sensible(CATALOG.coins[i].symbol, Number(this.market.px[i]) / 10 ** exp, this.references.get(i))
    )
  }

  keys = new Set<number>()
  private padInput = (_dt: number) => [0, 0]
  stick = [0, 0]
  jump = 0
  held = 0
  holdStart = 0
  finishing = false
  busy = false
  live = false
  pendingEnd = false
  ended = false
  over?: Over
  offline = false
  lastUpdate = 0
  decimals = new Map<number, number>()
  private leg = ''
  private guidedOnce = false
  get auto() {
    return !!this.leg
  }
  set auto(enabled: boolean) {
    if (!enabled && !this.leg) return
    this.leg = enabled ? this.routeKey() : ''
    if (!this.leg) {
      this.routeShop = false
      this.pinnedBase = -1
    }
    if (this.leg && !this.guidedOnce) {
      this.guidedOnce = true
      announce('Movement only')
    }
    this.dirty = true
  }
  private routeKey() {
    const goal = this.destination
    if (!goal || this.stale || this.panel || this.held || this.busy || this.refugeAction === 'Safe')
      return ''
    if (goal.next?.destination === 'bank' || goal.next?.destination === 'here') return ''
    const moving = goal.defend || goal.label.startsWith('Steal it back')
    return JSON.stringify([
      goal.actor ?? goal.label.split(' · ')[0],
      goal.id,
      moving ? null : goal.at,
      this.me.carrying,
      this.me.carryFrom[this.me.carrying - 1],
    ])
  }
  expanded = -1
  marketPage = 0
  itemSlot = 0
  routeShop = false
  review?: { slot: number; k: number; lev: number; at?: number }
  panel = ''
  dirty = true
  private watch?: () => Promise<void>
  private pollId = 0
  private oracleTimer = 0
  private cleanup = () => {}
  private lastPacket = 0
  private lastAck = 0
  private pending: XY[] = []
  private sent: XY = [0, 0]
  private pendingPad?: { id: number; slot: number; at: number }
  private previous?: Snapshot
  private pendingCredit?: { cash: number; collectRem: number; until: number }
  private lostRates = new Map<number, number>()
  private checkCredit() {
    const pending = this.pendingCredit
    if (!pending) return
    const amount = collectedCredit(pending, this.base)
    if (performance.now() > pending.until) this.pendingCredit = undefined
    else if (amount > 0) {
      this.pendingCredit = undefined
      notifyFeed({ kind: 'collected', amount })
      this.sound.event({ kind: 'coin', msg: 'Collected', i: this.seat, k: 0 })
    }
  }
  private readonly ledger = new EventLedger()
  private accountEvents() {
    // Decoded records are immutable. Copy just the seat arrays, which are patched in place.
    const next = { r: this.r, av: this.av.slice(), homes: this.homes.slice() }
    const prev = this.previous
    this.previous = next
    if (prev && prev.homes[this.seat] !== this.base) {
      this.checkCredit()
      prev.homes[this.seat].pads.forEach((pad, j) => {
        const next = this.base.pads[j]
        if (pad.creature && !pad.lifted && (next.lifted || next.creature !== pad.creature))
          this.lostRates.set(pad.creature, income(this.market, pad, now(), this.base.cycle))
      })
      const u = promotion(prev.homes[this.seat], this.base)
      const pending = this.pendingPad
      if (pending) {
        const slot = this.base.pads.findIndex(
          (p, i) =>
            p.creature === pending.id &&
            (pending.slot === 255 || pending.slot === i) &&
            (!prev.homes[this.seat].pads[i].creature || u?.pad === i),
        )
        if (slot >= 0) {
          if (performance.now() - pending.at < 15000)
            placed(
              slot,
              u?.pad === slot
                ? u.gain
                : income(this.market, this.base.pads[slot], now(), this.base.cycle),
              store.prefs.reduce,
            )
          this.pendingPad = undefined
        }
      }
      if (u)
        this.once('promotion:' + u.pad + ':' + u.at, () => {
          this.promoted = { ...u, expires: performance.now() + 15000 }
        })
    }
    const slot = next.r.street.findIndex((o) => o.airdrop && o.creature)
    if (slot >= 0) {
      const o = next.r.street[slot]
      this.drop = { slot, item: o.creature, listedAt: o.listedAt }
    }
    if (prev && this.live && this.drop && slot < 0) {
      for (const b of next.av) {
        const j = airBag(b)
        if (j < 0 || !prev.av[b.seat] || airBag(prev.av[b.seat]) >= 0 || !b.room.equals(this.key))
          continue
        if (b.carry[j] === this.drop.item && now() >= this.drop.listedAt) this.dropWon(b.seat)
      }
    }
    if (prev) for (const { name, data } of deriveEvents(this.seat, prev, next)) this.event(name, data)
  }
  attestation?: Awaited<ReturnType<typeof attestRoom>> | false
  private drawUI = () => {}
  private async verifyStreet(check?: Promise<NonNullable<Game['attestation']>>) {
    const client = this.access.client
    this.attestation = undefined
    const result = await (check ??
      attestRoom(client.er.rpcEndpoint, new PublicKey(this.m.room)).catch(() => false as const))
    if (client === this.access.client) {
      this.attestation = result
      this.dirty = true
    }
  }
  constructor(
    readonly access: Access,
    readonly m: Match,
    readonly draw: Awaited<ReturnType<typeof arena>>,
    readonly sound: Sound,
    check?: Promise<NonNullable<Game['attestation']>>,
  ) {
    void this.verifyStreet(check)
    this.key = new PublicKey(m.room)
    this.seat = m.seat
    this.names = MAP.bases.map((_, i) =>
      i === m.seat
        ? 'You'
        : i < m.players.length
          ? runnerName(m.players[i])
          : names[i - m.players.length + 1],
    )
  }
  get me() {
    return this.av[this.seat]
  }
  get base() {
    return this.homes[this.seat]
  }
  coaching = false
  private showIncomeUntil = 0
  private megaWaves = new Set<number>()
  rides = 0
  private jukeUntil = 0
  private spent = false
  get canJuke() {
    return !this.spent && jukeReady(this.me)
  }
  get danger() {
    return bagEscape(this.r, this.me, this.base.upgrades[0], Date.now() / 1000)
  }
  private promoted?: NonNullable<ReturnType<typeof promotion>> & { expires: number }
  get undo() {
    const u = this.promoted
    if (!u || performance.now() >= u.expires) return
    const p = this.base.pads[u.pad]
    if (
      p.creature === u.id &&
      p.placedAt === u.at &&
      this.base.bench[u.src - 12] === u.benched &&
      !p.insuredUntil &&
      !p.lev &&
      !p.claim &&
      !p.lifted
    )
      return u
  }
  undoPromotion() {
    const u = this.undo
    if (u && !this.busy && rules.atBase(xy(this.me), this.seat)) void this.act('unstore', u.src, u.pad)
  }
  private grabReady = 0
  private raidReady = new Map<number, number>()
  get intent(): ReturnType<typeof context> {
    const action = context(this.r, this.av, this.seat, now(), this.homes, Date.now())
    if (action.cmd === 'grab') {
      const target: XY =
        action.id === MAP.insiderSlot
          ? [this.r.insiderX, this.r.insiderZ]
          : sockets[this.r.street[action.id!].socket]
      if (this.level || !rules.within(xy(this.xy), target, MAP.grabRadius))
        return { cmd: '', label: 'Closer' }
    }
    const t = performance.now()
    if (action.cmd === 'yoink' || action.cmd === 'grab' || action.cmd === 'runaway') {
      if (t < this.stunnedUntil) return { cmd: '', label: 'Stunned' }
      const ready = action.cmd === 'yoink' ? this.raidReady.get(action.id!) || 0 : this.grabReady
      if (t < ready)
        return {
          cmd: '',
          label: action.cmd === 'yoink' ? 'Tagged · ' + Math.ceil((ready - t) / 1000) + 's' : 'Wait',
        }
    }
    return action
  }
  get stale() {
    return this.interrupted || Date.now() - this.lastUpdate > 4500
  }
  // Running to a deck can push the wave's arrival back over the limit. Commit to the climb for that Crash.
  private climbing = 0
  get refugeAction() {
    const label = this.destination?.label || ''
    if (label.startsWith('High ground')) return 'Safe'
    if (/^(Nearest green|You won’t)/.test(label)) return 'Climb'
    if (label.startsWith('Ride the Crash')) return 'Ride'
    return ''
  }
  get goal() {
    const goal = this.destination
    if (!goal) return null
    const pos = xy(this.xy),
      a = this.me
    // A chase goes straight at the thief. Everything else on the street keeps to the centre lane.
    const wave =
      this.r.crashEnd && this.refugeAction === 'Climb'
        ? this.r.crashAt +
          MAP.crash.warn +
          (rules.arrivalMs(a.z, this.r.crashKind) ?? 0) / 1000 -
          Date.now() / 1000 -
          0.8
        : Infinity
    const reach = Math.max(0, wave) * 0.8 * rules.runSpeed(this.base.upgrades[0], loot(a))
    const next = goal.defend ? goal.at : streetLane(pos, goal.at, reach)
    return { ...goal, step: aroundGates(pos, next, this.r.gateUntil, now()) }
  }
  private get destination(): {
    at: XY
    label: string
    id?: number
    priority?: boolean
    next?: NextAction
    actor?: string
    defend?: boolean
    eta?: number
  } | null {
    const r = this.r,
      a = this.me,
      pos = xy(this.xy),
      thief = thiefOf(this.av, this.seat)
    const raider = this.av.find((b) => b.yoinkSeat === this.seat + 1)
    const arrival = r.crashAt + MAP.crash.warn + rules.arrivalMs(a.z, r.crashKind)! / 1000 - now()
    if (
      r.crashEnd &&
      a.z <= MAP.streetTop &&
      (a.level === 4 || this.danger || arrival < 7 || this.climbing === r.crashAt) &&
      arrival > -MAP.crash.tailMs / 1000
    ) {
      const p = [...refuges].sort((a, b) => length(pos, [a[0], a[1]]) - length(pos, [b[0], b[1]]))[0]
      return {
        priority: true,
        at: [p[0], p[1]],
        label:
          a.level === 4
            ? 'High ground · Safe'
            : this.danger
              ? 'You won’t make it. Climb, then home'
              : 'Nearest green candle',
      }
    }
    if (thief)
      return {
        priority: true,
        defend: true,
        actor: 'chase:' + thief.seat,
        at: xy(thief),
        label: 'Bonk #' + (thief.seat + 1),
      }
    if (raider)
      return {
        priority: true,
        defend: true,
        at: xy(raider),
        actor: 'tag:' + raider.seat + ':' + raider.yoinkPad,
        label: 'Bonk #' + (raider.seat + 1) + ' · Pad ' + (raider.yoinkPad + 1),
      }
    if (this.challenge && this.av[this.challenge.seat]) {
      const { seat, pad, start } = this.challenge
      const left = Math.ceil((start - Date.now()) / 1000)
      return {
        priority: true,
        defend: true,
        at: xy(this.av[seat]),
        actor: 'challenge:' + seat + ':' + pad,
        label:
          this.names[seat] +
          ' is coming for pad ' +
          (pad + 1) +
          '!' +
          (left > 0 ? ' ' + left + 's' : ''),
      }
    }
    if (a.carrying && !this.routeShop && rules.atBase(xy(a), this.seat)) {
      const next = placementHint(
        this.intent,
        roomOnly(r, this.base, a.carryFrom[a.carrying - 1], now()),
        true,
      )
      if (next) return { at: next.destination === 'shop' ? MAP.pawnShop : pos, label: next.action, next }
    }
    if (a.carrying && a.carry.slice(0, a.carrying).includes(this.pinnedToy?.id ?? -1))
      this.pinnedToy = undefined
    if (a.carrying && !this.routeShop)
      return {
        next: {
          action: 'Home',
          destination: 'home',
          persistent: !roomOnly(r, this.base, a.carryFrom[a.carrying - 1], now()),
        },
        at:
          a.z <= MAP.vaultWallZ && r.vaultOpenUntil <= now()
            ? [MAP.vaultPlateIn[0], MAP.vaultPlateIn[1]]
            : MAP.bases[this.seat],
        label: roomOnly(r, this.base, a.carryFrom[a.carrying - 1], now())
          ? 'Bring it home · Room only'
          : 'Bring it home',
        id: a.carry[a.carrying - 1],
      }
    if (this.routeShop) {
      if (!rules.atShop(xy(a))) return { at: MAP.pawnShop, label: 'Pawn Shop', priority: true }
      this.routeShop = false
    }
    if (this.pinnedToy) {
      const { id, index, listedAt, socket } = this.pinnedToy
      const listing = r.street[index]
      const tier = Math.min(4, rules.tier(id))
      const at: XY = listing ? sockets[listing.socket] : [0, MAP.dToZ(tier * 600 + 30)]
      if (
        index >= 0
          ? listing?.creature !== id || listing.listedAt !== listedAt || listing.socket !== socket
          : length(pos, at) < 20
      )
        this.pinnedToy = undefined
      else if (at[1] <= MAP.vaultWallZ && r.vaultOpenUntil <= now() && a.z > MAP.vaultWallZ)
        return { at: [0, MAP.vaultPlate[1]], label: 'Vault' }
      else return { at, label: 'Scout', id, actor: 'listing:' + id + ':' + index }
    }
    if (this.pinnedBase >= 0) {
      const at = MAP.bases[this.pinnedBase]
      if (this.pinnedBase === this.seat ? !rules.atBase(xy(a), this.seat) : length(pos, at) > 65)
        return {
          priority: true,
          at,
          label:
            this.pinnedBase === this.seat
              ? 'Return home · Send It'
              : this.names[this.pinnedBase] + ' · Base',
        }
      this.pinnedBase = -1
    }
    const courier = this.av.find((b) => b.seat >= r.humans && airBag(b) >= 0)
    if (courier)
      return {
        priority: true,
        at: xy(courier),
        actor: 'courier:' + courier.seat,
        id: courier.carry[airBag(courier)],
        label: 'Steal it back · Touch ' + this.names[courier.seat],
      }
    const prize = r.street.find((o) => o.airdrop && o.creature)
    if (prize && prize.listedAt < r.endsAt)
      return {
        priority: true,
        at: sockets[prize.socket],
        id: prize.creature,
        label:
          prize.listedAt > now()
            ? (prize.creature === MAP.award ? 'The Tolyscar · ' : 'Airdrop · ') +
              (prize.listedAt - now()) +
              's'
            : 'Grab ' + (prize.creature === MAP.award ? 'The Tolyscar!' : 'the Airdrop!'),
      }
    if (
      !r.crashEnd &&
      r.crashAt < r.endsAt &&
      r.crashAt + MAP.crash.warn - now() <= 10 &&
      !a.yoinkSeat
    ) {
      const at = rideGoal(
        pos,
        this.base.upgrades[0],
        loot(a),
        r.crashAt + MAP.crash.warn - Date.now() / 1000,
      )
      if (at) return { priority: true, at, label: 'Ride the Crash · +35 pts · candle' }
      const pick = nearbyRaid(
        r,
        this.av,
        this.homes,
        this.seat,
        pos,
        now(),
        (i) => (this.raidReady.get(i) ?? 0) > performance.now(),
        this.market,
        true,
      )
      if (pick)
        return {
          priority: true,
          at: pick.at,
          label: this.names[pick.i] + '’s base unguarded',
          id: pick.id,
        }
      if (a.z > MAP.streetTop) return { at: MAP.bases[this.seat], label: 'Stay dry · Keep earning Wen' }
    }
    const rival = MAP.bases.findIndex((_, i) => i !== this.seat && rules.atBase(xy(a), i))
    if (rival >= 0 && !a.carrying) {
      const c = this.intent
      if (
        c.cmd === 'yoink' &&
        (!this.coaching || r.yoinks[this.seat] || length(xy(this.av[rival]), MAP.bases[rival]) > 150)
      )
        return {
          at: MAP.bases[rival],
          next: placementHint(c, roomOnly(r, this.base, rival + 1, now()), false),
          label: roomOnly(r, this.base, rival + 1, now())
            ? 'Hold to Yoink · Room only'
            : 'Hold to Yoink',
          id: this.homes[rival].pads[c.pad!].creature,
        }
      if (a.yoinkSeat || (!this.coaching && c.label !== 'Empty'))
        return { at: MAP.bases[rival], label: this.names[rival] + ' · ' + c.label }
    }
    if (a.z <= MAP.vaultWallZ && r.vaultOpenUntil <= now())
      return { at: [MAP.vaultPlateIn[0], MAP.vaultPlateIn[1]], label: 'Open exit · Stand on gold' }
    if (this.coaching && r.deliveries[this.seat]) {
      if (!this.showIncomeUntil) this.showIncomeUntil = now() + 4
      if (now() < this.showIncomeUntil)
        return {
          at: MAP.bases[this.seat],
          label: 'Collect',
          next: { action: 'Collect', destination: 'bank', persistent: true },
        }
      if (!r.yoinks[this.seat]) {
        const raid = raidGoal(
          this.av,
          this.homes,
          this.seat,
          pos,
          now(),
          (i) => (this.raidReady.get(i) ?? 0) > performance.now() || r.gateUntil[i] > now(),
        )
        if (raid)
          return {
            priority: true,
            at: raid.at,
            label:
              'Raid ' +
              this.names[raid.i] +
              (roomOnly(r, this.base, raid.i + 1, now()) ? ' · Room only' : ' · Hold to steal'),
          }
      }
    }
    const h = this.base
    if (!this.coaching || r.yoinks[this.seat]) {
      const pick = nearbyRaid(
        r,
        this.av,
        this.homes,
        this.seat,
        pos,
        now(),
        (i) => (this.raidReady.get(i) ?? 0) > performance.now(),
        this.market,
      )
      // The lava street is the main move: suggest a raid only when a rival base is right here or the street is empty.
      const streetOpen =
        r.street.some((o) => o.creature) &&
        h.pads.slice(0, rules.padCap(h.upgrades[2])).some((p) => !p.creature)
      if (pick && (pick.seconds <= 6 || !streetOpen))
        return {
          priority: true,
          at: pick.at,
          id: pick.id,
          eta: pick.seconds,
          label: r.crashEnd
            ? this.names[pick.i] + '’s base unguarded'
            : 'Raid ' +
              this.names[pick.i] +
              (roomOnly(r, this.base, pick.i + 1, now())
                ? ' · Room only'
                : ' · +' + pick.rate + ' Wen/s'),
        }
    }
    if (h.pads.slice(0, rules.padCap(h.upgrades[2])).every((p) => p.creature)) {
      const f = h.upgrades[2]
      if (f < 2 && h.cash + h.pile >= rules.upgradeCost(2, f))
        return { priority: true, at: MAP.bases[this.seat], label: 'Build floor ' + (f + 2) }
      return { priority: true, at: MAP.pawnShop, label: 'Pads full · Sell or Moonswap' }
    }
    const candidate = this.intent
    if (candidate.cmd === 'grab') {
      const o = candidate.id === MAP.insiderSlot ? r.insider : r.street[candidate.id!]
      return {
        at: candidate.id === MAP.insiderSlot ? [r.insiderX, r.insiderZ] : sockets[o.socket],
        label: 'Grab now!',
        id: o.creature,
      }
    }
    const listings = r.street
      .map((o) => ({
        id: o.creature,
        at: sockets[o.socket],
        label: this.coaching && !r.deliveries[this.seat] ? 'Run here · Grab' : 'Best nearby income',
      }))
      .filter((o) => o.id)
    const near = listings.filter((o) => length(pos, o.at) < 300)
    const target = (near.length ? near : listings).sort((a, b) => {
      const cost = (o: typeof a) =>
        (length(pos, o.at) + 35) /
        Math.pow(
          (rules.rate(o.id) * mood(this.market, rules.creature(o.id).coin, now())) / 10000,
          r.deliveries[this.seat] ? 0.38 : 0.1,
        )
      return cost(a) - cost(b)
    })[0]
    if (target && target.at[1] <= MAP.vaultWallZ && now() >= r.vaultOpenUntil)
      return { at: [MAP.vaultPlate[0], MAP.vaultPlate[1]], label: 'Open the vault' }
    if (target && !this.coaching) {
      const c = rules.creature(target.id)
      if (mood(this.market, c.coin, now()) > 10000) target.label = 'Hot ' + c.symbol
    }
    return target || null
  }
  private interrupted = false
  private lastStream = 0
  private watchGeneration = 0
  private stopped = false
  private retryAt = 0
  private failures = 0
  private readonly lifecycle = new AbortController()
  resyncs = 0
  start(state: Awaited<ReturnType<typeof snapshot>>) {
    localStorage.setItem('crasho.home.' + this.access.session.owner, this.m.home)
    this.homes = state.homes
    this.av = state.av
    this.reset()
    this.update(state.r)
    if (this.ended) return
    this.coaching = !localStorage.getItem('crasho.learn.online')
    localStorage.setItem('crasho.learn.online', 'played')
    this.subscribe()
    void this.oracle()
    this.oracleTimer = window.setInterval(() => void this.oracle(), 7500)
    const options = { signal: this.lifecycle.signal }
    window.addEventListener('offline', () => this.interrupt(), options)
    window.addEventListener(
      'online',
      () => {
        this.retryAt = 0
        void this.poll()
      },
      options,
    )
    this.pollId = window.setInterval(() => void this.poll(), 1000)
    this.frame(performance.now())
  }
  private interrupt() {
    if (this.interrupted || this.stopped) return
    this.interrupted = true
    this.dirty = true
    this.keys.clear()
    this.stick = [0, 0]
    this.held = this.holdStart = 0
    this.raid = -1
    this.pending = []
    this.watchGeneration++
    void this.watch?.().catch(() => {})
    this.watch = undefined
  }
  private subscribe() {
    const generation = ++this.watchGeneration
    this.lastStream = Date.now()
    this.watch = this.access.client.watch(
      this.key,
      this.r.homes,
      (s) => {
        if (this.stopped || generation !== this.watchGeneration) return
        if (s.home) this.setHome(s.home)
        if (s.avatar) this.avatar(s.avatar)
        if (s.room) {
          this.lastStream = Date.now()
          this.update(s.room)
        }
      },
      (name, d) => {
        if (!this.stopped && generation === this.watchGeneration) this.event(name, d)
      },
    )
  }
  private async reconnect() {
    const { client, session } = this.access
    // A new authenticated connection also discards the old socket and cached blockhash.
    const next = await deadline(client.fork(), 8000, 'Rollup login')
    const { r, av, homes } = await deadline(snapshot(next, session.owner, this.m), 6500, 'Room sync')
    if (this.stopped || !navigator.onLine) return
    if (
      r.ticks < this.r.ticks ||
      (r.status === 'live' && r.ticks === this.r.ticks) ||
      r.status === 'open' ||
      r.status === 'seeded'
    )
      throw Error('Waiting for a newer rollup tick.')
    this.access.client = next
    void this.verifyStreet()
    this.av = av
    this.homes = homes
    this.reset()
    this.interrupted = false
    this.resyncs++
    this.update(r)
    if (this.ended) return
    this.subscribe()
    void this.oracle()
    this.toast('Rollup reconnected · Room #' + r.id + ' · Seat ' + this.seat)
  }
  private setHome(h: HomeState) {
    const seat = this.r.homes.findIndex((k) => k.equals(h.key))
    if (seat < 0) return
    this.homes[seat] = h
    this.accountEvents()
    if (seat === this.seat) this.dirty = true
  }
  private unchecked = new Set<string>()
  private checking = false
  // step() intentionally returns before confirmation. Batch reads off the
  // input path to surface program errors without delaying prediction.
  private async receipts() {
    if (this.checking || !this.unchecked.size) return
    this.checking = true
    const batch = Array.from(this.unchecked).slice(0, 64)
    try {
      const { value } = await this.access.client.er.getSignatureStatuses(batch)
      let error = ''
      for (const [i, status] of value.entries()) {
        if (!status) continue
        this.unchecked.delete(batch[i])
        if (status.err) error = reason(JSON.stringify(status.err))
      }
      if (error && !this.ended && !this.pendingEnd) {
        this.reset()
        this.toast(error, 'deny')
      }
    } catch {
      /* A missed receipt is retried. The subscribed avatar remains authoritative. */
    } finally {
      this.checking = false
    }
  }
  private polling = false
  async poll() {
    if (this.polling || this.stopped || Date.now() < this.retryAt) return
    if (!navigator.onLine) return this.interrupt()
    this.polling = true
    try {
      if (this.stale || Date.now() - this.lastStream > 4500) {
        this.interrupt()
        await this.reconnect()
      } else {
        const generation = this.watchGeneration
        const { client, session } = this.access
        const prior = this.av.slice(),
          oldHomes = this.homes.slice()
        void this.receipts()
        void client
          .market()
          .then((m) => {
            if (generation === this.watchGeneration) this.market = m
          })
          .catch(() => {})
        const { r, av, homes } = await deadline(
          snapshot(client, session.owner, this.m),
          4000,
          'Room sync',
        )
        if (this.stopped || generation !== this.watchGeneration) return
        homes.forEach((h, i) => {
          if (oldHomes[i] === this.homes[i]) this.setHome(h)
        })
        for (const a of av) if (prior[a.seat] === this.av[a.seat]) this.avatar(a, true)
        this.update(r)
      }
      this.failures = 0
    } catch (error) {
      if (this.stopped) return
      if (this.stale || Date.now() - this.lastStream > 4500) this.interrupt()
      if (this.interrupted) {
        this.retryAt = Date.now() + Math.min(8000, 1000 * 2 ** this.failures++)
        if (this.failures === 2) this.toast(reason(error), 'deny')
      }
    } finally {
      if (!this.stopped && this.live && now() >= this.r.endsAt) await this.readFinal()
      this.polling = false
    }
  }
  async readFinal() {
    const r = await this.access.client.room(this.key, 'base').catch(() => null)
    if (r && ['ended', 'settled'].includes(r.status)) this.update(r)
  }
  private readonly points = pointLane(pointToast)
  private shownPoints?: number
  private update(r: RoomState) {
    if (
      this.ended ||
      (this.r && r.ticks < this.r.ticks) ||
      (this.live && ['open', 'seeded'].includes(r.status))
    )
      return
    if (!this.r || r.status !== this.r.status || r.ticks > this.r.ticks) this.lastUpdate = Date.now()
    // Private rollup ticks can publish a new runaway without a log
    // notification. Its id is monotonic and also appears in Liquidated.
    if (this.live && this.r) {
      const drop = r.street.find((o) => o.airdrop && o.creature)
      if (drop && !this.r.street.some((o) => o.airdrop && o.creature))
        if (drop.listedAt < r.endsAt) {
          notifyFeed({ kind: 'drop', seconds: drop.listedAt - now() })
          const notice = { kind: 'incoming', msg: 'Drop', k: drop.creature, i: this.seat }
          this.sound.event(notice)
          if (!this.panel) celebrate(notice)
        }
      for (const o of r.runaways) {
        if (o.creature && !this.r.runaways.some((old) => old.id === o.id && old.creature))
          this.liquidation(o.id, o.from - 1, o.creature)
      }
    }
    if (r.crashMega && r.crashEnd) this.megaWaves.add(r.crashes)
    const total = r.points[this.seat]
    if (this.shownPoints !== undefined && total > this.shownPoints) {
      const gain = rankGain(
        ranks(this.r).map((x) => x.i),
        ranks(r).map((x) => x.i),
        this.seat,
        this.names,
      )
      if (gain) pointToast(gain)
      const lines = scoreLines(total - this.shownPoints, r.credits?.[this.seat])
      const heist = heistDelta(lines, r.yoinks[this.seat] - this.r.yoinks[this.seat])
      if (heist) announce('Heist +' + heist + ' pts', 3000, true)
      for (const line of lines) {
        const [amount, category] = line.split(' · ')
        if (category !== 'match points')
          this.credits.set(category, (this.credits.get(category) || 0) + Number(amount))
        if (!heist) this.points(performance.now(), true, line)
      }
    }
    this.shownPoints = Math.max(this.shownPoints ?? 0, total)
    this.r = r
    this.accountEvents()
    if (r.status === 'ended' || r.status === 'settled') {
      this.finish()
      return
    }
    if (r.status !== 'live') return
    if (!this.live) {
      this.live = true
      this.drawUI = hud(this)
      this.controls()
      this.lastPacket = performance.now()
    }
    if (r.crashEnd) this.siren(r.crashAt, !!r.crashMega, r.crashKind)
    if (r.rainStart + 20 > now()) this.rain(r.rainStart)
  }
  private avatar(a: AvatarState, poll = false) {
    const old = this.av[a.seat]
    if (
      a.steps < old.steps ||
      a.respawns < old.respawns ||
      (poll &&
        a.steps === old.steps &&
        a.respawns === old.respawns &&
        a.carrying !== old.carrying &&
        Date.now() - this.lastAction < 550)
    )
      return
    this.av[a.seat] = a
    this.accountEvents()
    if (a.seat !== this.seat) return
    if (!loot(a)) {
      this.spent = false
      this.jukeUntil = 0
    }
    // The decoder includes the crank's crash_n and saved_riders. State 3 is
    // the paid transition. Being dry in the plaza never earns these points.
    const paid = a as AvatarState & { crashN: number; savedRiders: number }
    if (a.crashState === 3 && paid.crashN)
      this.once('ride:' + paid.crashN, () => {
        this.rides++
        const points = 35 + 15 * paid.savedRiders + (this.megaWaves.has(paid.crashN) ? 50 : 0)
        this.toast('Safe! +' + points + ' pts · Candle ride', 'clear')
      })
    if ((a.grabbedSlot || 0) > (old.grabbedSlot || 0)) {
      this.grabReady = performance.now() + 250
      // A Legendary or better in hand gets its name on screen. The Tolyscar has its own card (dropWon).
      const k = a.carry[a.carrying - 1]
      if (
        k &&
        k !== MAP.award &&
        a.carrying > old.carrying &&
        !a.carryFrom[a.carrying - 1] &&
        !this.panel
      )
        celebrate({ kind: 'grab', msg: '', k, i: this.seat })
    }
    a.tagSlots?.forEach((slot, victim) => {
      if (slot > (old.tagSlots?.[victim] || 0)) this.raidReady.set(victim, performance.now() + 8000)
    })
    // The rollup confirms our steps a round trip late, while we keep running ahead. A confirmed position that is
    // one of our own steps in flight is an acknowledgement, not a correction: only a respawn, or a position we never
    // sent (a sweep, a gate eject, a rejected step) pulls the runner back. Otherwise the runner twitches backwards.
    const ours =
      a.respawns === old.respawns &&
      ((a.x === this.sent[0] && a.z === this.sent[1]) ||
        this.pending.some((pt) => pt[0] === a.x && pt[1] === a.z))
    if (
      !ours &&
      (a.respawns !== old.respawns || a.level !== this.level || length(xy(a), xy(this.xy)) > 8)
    ) {
      this.reset()
      // A closed gate ejects visitors and also increments respawns. Only lava stuns.
      if ((a.sweptSlot || 0) > (old.sweptSlot || 0)) {
        this.lostOnSweep = old.carrying
        this.swept(a.respawns)
      }
      return
    }
    if (a.steps > old.steps) {
      this.lastAck = performance.now()
      const j = this.pending.findIndex((pt) => pt[0] === a.x && pt[1] === a.z)
      if (j >= 0) this.pending.splice(0, j + 1)
      if (!this.pending.length) this.sent = xy(a)
    }
  }
  private reset() {
    this.xy = { x: this.me.x, z: this.me.z }
    this.level = this.me.level
    this.floor = this.level === 4 ? 0 : Math.max(0, this.level - 1)
    this.credit = this.me.steps ? 0 : 100
    this.sent = xy(this.me)
    this.pending = []
    this.lastAck = performance.now()
    this.release()
  }
  private transaction(name: string, sig: string) {
    if (name === 'Step') this.unchecked.add(sig)
    if (name === 'grab') this.grabReceipt = sig
    this.sigs = retainActions(this.sigs, name, sig)
    this.dirty = true
  }
  // The SDK may confirm an already processed transaction if its cached
  // blockhash and the entire instruction are identical. Proof scrolls off
  // after five steps, so track gameplay receipts independently for this room.
  private confirmedActions = new Set<string>()
  private lastAction = 0
  private sendStep(t: number) {
    const dash = t < this.jukeUntil && loot(this.me)
    if (t - this.lastPacket < (dash ? 70 : 124)) return
    const dt = t - this.lastPacket
    this.lastPacket = t
    if (this.pending.length && t - this.lastAck > 1400) {
      this.reset()
      return
    }
    const lvl = this.base.upgrades[0],
      stolen = loot(this.me)
    const runMs = dt + (dash ? Math.min(130, dt) : 0)
    this.credit = stride(this.credit, runMs, lvl, stolen)
    const dest = limited(this.sent, xy(this.xy), runMs, lvl, stolen)
    const site = MAP.bases.findIndex((_, i) => rules.atBase(dest, i))
    let level = rules.onHighGround(dest) ? 4 : site >= 0 ? 1 + Math.round(this.floor) : 0
    if (this.level !== 4 && level !== 4)
      level = Math.min(this.level + 1, Math.max(this.level - 1, level))
    if (site < 0 && level > 0 && level !== 4) {
      this.xy = { x: this.sent[0], z: this.sent[1] }
      this.floor = Math.max(0, this.floor - 1)
      return
    }
    if (
      this.me.level !== 4 &&
      level !== 4 &&
      dest[1] <= MAP.streetTop &&
      sweepDue(this.r, this.me.z, Date.now())
    )
      return
    const cost = Math.floor(length(dest, this.sent)) + (this.level === level ? 0 : 20)
    if (
      !cost ||
      cost > this.credit ||
      this.pending.length >= 3 ||
      length(xy(this.me), dest) > 0.8 * rules.maxStep(100, lvl, stolen)
    )
      return
    this.credit -= cost
    if (!this.pending.length) this.lastAck = t
    this.sent = dest
    this.level = level
    this.pending.push(dest)
    const generation = this.watchGeneration
    void this.access.client
      .step(this.actor, dest[0], dest[1], level | (dash ? 0x80 : 0))
      .then((sig) => this.transaction('Step', sig))
      .catch((e) => {
        if (generation !== this.watchGeneration) return
        this.reset()
        this.toast(reason(e), 'deny')
      })
  }
  private steer = steering()
  private manualUntil = 0
  private lastFrame = 0
  private lastUi = 0
  private frame = (t: number) => {
    if (this.stopped) return
    if (this.live && now() >= this.r.endsAt + 2) {
      this.pendingEnd = true
      this.cleanup()
      this.sound.pause()
      results(this)
      return
    }
    requestAnimationFrame(this.frame)
    const dt = Math.min(0.15, (t - this.lastFrame) / 1000)
    this.lastFrame = t
    if (!this.live) return
    if (this.refugeAction === 'Climb') this.climbing = this.r.crashAt
    const [padX, padZ] = this.padInput(dt)
    let h = +this.keys.has(3) - +this.keys.has(2) + this.stick[0] + padX,
      v = +this.keys.has(0) - +this.keys.has(1) + this.stick[1] + padZ
    if (h || v || this.panel || this.held || this.stale || document.querySelector('#proof[open]'))
      this.auto = false
    // Assist movement only. The player still chooses every interaction.
    if (this.auto) {
      const cmd = this.intent.cmd
      const here = this.routeShop
        ? rules.atShop(xy(this.me))
        : this.pinnedBase >= 0
          ? rules.atBase(xy(this.me), this.pinnedBase)
          : !!cmd && ['grab', 'place', 'tag', 'yoink', 'runaway'].includes(cmd)
      if (here || this.leg !== this.routeKey()) this.auto = false
    }
    const goal = this.auto ? this.goal : null
    if (goal) {
      const dx = goal.step[0] - this.xy.x,
        dz = this.xy.z - goal.step[1]
      const d = Math.hypot(dx, dz)
      if (length(xy(this.xy), goal.at) <= 7) this.auto = false
      else if (d) {
        h = (dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)) / d
        v = (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d
      }
    }
    const l = Math.max(1, Math.hypot(h, v)),
      a = this.me
    if (!this.stale && t >= this.stunnedUntil && now() < this.r.endsAt) {
      const speed = rules.runSpeed(this.base.upgrades[0], loot(a))
      const s = (0.8 * speed * dt * (t < this.jukeUntil && loot(a) ? 2 : 1)) / l
      const basis = this.auto ? this.yaw : this.steer(h, v, this.yaw, t < this.manualUntil)
      if ((h || v) && t >= this.manualUntil && !store.prefs.reduce)
        this.yaw = followYaw(this.yaw, basis + Math.atan2(h, v), dt)
      const { minX, maxX, minZ, maxZ } = MAP.bounds
      const x = Math.max(
        minX,
        Math.min(maxX, this.xy.x + s * (h * Math.cos(basis) + v * Math.sin(basis))),
      )
      const z = Math.max(
        minZ,
        Math.min(maxZ, this.xy.z + s * (h * Math.sin(basis) - v * Math.cos(basis))),
      )
      const next = xy({ x, z })
      const closed = MAP.bases.some(
        (_, i) => this.r.gateUntil[i] > now() && rules.atBase(next, i) && !rules.atBase(xy(a), i),
      )
      const vault = this.r.vaultOpenUntil <= now() && next[1] > MAP.vaultWallZ !== a.z > MAP.vaultWallZ
      // Run ahead of the confirmed position by up to about half a second of steps in flight, so a slow round
      // trip doesn't freeze the runner; each packet is still limited to a legal stride from the last one sent.
      if (!closed && !vault && length(xy(a), next) <= 36) this.xy = { x, z }
      else if (closed || vault) this.xy = { x: a.x, z: a.z }
      const here = MAP.bases.findIndex((_, i) => rules.atBase(xy(this.xy), i))
      this.floor =
        here < 0
          ? 0
          : walkFloor(
              (this.xy.x - MAP.bases[here][0]) / 10,
              (this.xy.z - MAP.bases[here][1]) / 10,
              this.homes[here].upgrades[2],
              this.floor,
            )
      if (h || v || this.r.crashEnd) this.overview = false
      this.sendStep(t)
      if (this.holdStart && this.held && !this.finishing && t - this.holdStart >= this.holdMs) {
        const j = this.me.yoinkSeat - 1
        if (
          j >= 0 &&
          Math.abs(this.floor - rules.floorOf(this.me.yoinkPad)) < 0.05 &&
          rules.atBase(xy(this.me), j) &&
          eligible(this.homes[j], this.me.yoinkPad, now(), this.seat)
        )
          void this.act('finish')
        else if (t - this.holdStart > this.holdMs + 800) {
          this.release()
          this.toast('Hold expired. Check the pad.', 'deny')
        }
      }
    }
    this.draw(
      this.r,
      this.homes,
      this.market,
      this.av,
      this.seat,
      this.xy,
      this.names,
      t / 1000,
      this.yaw,
      this.jump > t ? Math.sin(((this.jump - t) * Math.PI) / 570) * 1.18 : 0,
      this.goal?.at ?? null,
      this.floor,
      this.overview,
      this.preferred,
      this.highlightedRefuge,
    )
    if (a.level === 4) this.highlightedRefuge = undefined
    this.points(t, rules.atBase(xy(this.me), this.seat))
    if (t - this.lastUi > 90 || this.dirty) {
      this.drawUI()
      this.lastUi = t
      this.dirty = false
    }
  }
  toast(msg: string, kind = '', id = 0) {
    if (this.ended || (this.pendingEnd && msg !== 'GAME OVER')) return
    if (kind === 'gift' || (!this.panel && (kind !== 'liquid' || msg.endsWith(this.names[this.seat]))))
      celebrate({ kind, msg, k: id, i: this.seat })
    this.sound.event({ kind, msg, k: id, i: this.seat })
    // A delayed bell event can arrive after the results card has replaced play.
    if (msg === 'GAME OVER' && document.getElementById('net-results')) return
    if (this.panel && kind === 'liquid' && !msg.endsWith(this.names[this.seat])) return
    announce(
      (id ? face(id) : '') + escape(msg),
      2250,
      msg === 'GAME OVER' || kind === 'warning' || msg.endsWith('grabbed the Airdrop!'),
    )
  }
  private once(k: string, f: () => void) {
    if (this.ledger.once(k)) f()
  }
  private siren(at: number, _mega: boolean, kind: number) {
    this.once('wave' + at, () => {
      if (!this.panel) celebrate({ kind: 'crash', msg: '', k: 0, i: this.seat })
      this.sound.event({ kind: 'warning', msg: 'MARGIN CALL!', k: 0, i: this.seat })
      if (kind === 2) this.sound.event({ kind: 'hit', msg: '', k: 0, i: this.seat })
    })
  }
  private rain(t: number) {
    this.once('rain' + t, () => this.toast('Green Candle Rain · Chase the gold!', 'gift'))
  }
  private stunnedUntil = 0
  lostOnSweep = 0
  get stunSeconds() {
    return Math.max(0, (this.stunnedUntil - performance.now()) / 1000)
  }
  private swept(n: number) {
    this.once('swept' + n, () => {
      this.stunnedUntil = performance.now() + 1200
      this.toast('Swept! Stunned for 1.2 s.', 'hit')
    })
  }
  private liquidation(id: number, seat: number, creature: number) {
    this.once('liquidated' + id, () =>
      this.toast('LIQUIDATED · ' + this.names[seat], 'liquid', creature),
    )
  }
  private dropWon(seat: number) {
    const drop = this.drop
    if (!drop || !this.av[seat] || !this.ledger.once('drop:' + drop.slot + ':' + drop.listedAt)) return
    this.dropWinners.push({ ...drop, seat })
    const feed = { kind: 'pickup' as const, actor: seat, local: this.seat, item: drop.item }
    notifyFeed(feed)
    if (seat === this.seat) {
      const notice = { kind: 'gift', msg: 'You grabbed the Airdrop!', k: drop.item, i: seat, feed }
      this.sound.event(notice)
      if (!this.panel) celebrate(notice)
    }
    this.dirty = true
  }
  private event(name: string, d: any) {
    if (!this.ledger.accept(name, d)) return
    const i = this.seat,
      k = Number(d.creature || 0)
    if (
      name === 'grabbed' &&
      this.drop &&
      d.room?.equals(this.key) &&
      d.slot === this.drop.slot &&
      k === this.drop.item &&
      now() >= this.drop.listedAt &&
      this.av[d.seat]?.room.equals(this.key)
    )
      this.dropWon(d.seat)
    if (name === 'crashSiren') this.siren(Number(d.launch) - 5, d.mega, d.kind)
    if (name === 'greenCandleRain') this.rain(Number(d.start))
    if (name === 'moonswapLanded' && Number(d.seat) === i && k && this.swapInputs.length === 3) {
      this.swapResult = k
      this.changePanel('reveal')
      return
    }
    if (['airdropLanded', 'moonswapLanded'].includes(name) && Number(d.seat) === i)
      this.toast(
        (name === 'airdropLanded' ? 'Welcome draw' : 'Moonswap') +
          (k ? ' · ' + rules.creature(k).name : ' landed!'),
        'gift',
        k,
      )
    if (name === 'yoinkAlert' && d.victim === i)
      this.toast(
        'Raid! ' + this.names[d.thief] + ' · Pad ' + (d.pad + 1) + ' · Tag to defend!',
        'warning',
      )
    if (name === 'rainCoin' && d.seat === i) this.toast('Rain · +' + d.value + ' Wen', 'coin')
    if (name === 'yoinkBroken' && d.thief === i) {
      this.raid = -1
      this.release()
      this.toast('Yoink interrupted!', 'deny')
    }
    if (name === 'listed') this.toast('Listed! Fresh bags on the street.', 'listed')
    // The avatar update carries the exact sweep slot, even when a log arrives first.
    if (name === 'yoinked' && d.victim === i)
      this.toast('Bonk #' + (d.thief + 1) + ' to get it back!', 'rug', k)
    if (name === 'rugged' && d.victim === i) {
      const pad = this.base.pads.find((p) => p.creature === k && p.lifted === d.thief + 1)
      const rate = pad
        ? income(this.market, { ...pad, lifted: 0 }, now(), this.base.cycle)
        : this.lostRates.get(k)
      this.lastLoss = 'Stolen by #' + (d.thief + 1)
      this.raidOutcome = this.lastLoss + (rate ? ' −' + rate + '/s' : '')
      notifyFeed({ kind: 'stolen', rate })
      this.lostRates.delete(k)
      this.sound.event({ kind: 'rug', msg: 'Stolen', i, k })
    }
    if (name === 'rugged' && d.thief === i) this.toast(bankMessage(d.bonus), 'win', k)
    if (name === 'tagged' && d.owner === i) {
      this.defended++
      this.raidOutcome = 'Bag recovered'
    }
    if (name === 'tagged' && (d.owner === i || d.thief === i)) {
      const feed = { kind: 'tag' as const, actor: d.owner, victim: d.thief, item: k, local: i }
      notifyFeed(feed)
      this.sound.event({
        kind: d.owner === i ? 'return' : 'hit',
        msg: d.owner === i ? 'Bag recovered' : 'Bag lost',
        i,
        k,
        feed,
      })
    }
    if (name === 'liquidated') this.liquidation(Number(d.runaway), Number(d.seat), k)
    if (name === 'sentIt' && d.seat === i)
      this.toast(
        'Send It · ' + d.lev + (Number(d.entry) > 0 ? '× active' : '× armed. Waiting for a new price.'),
        'send',
      )
    if (name === 'gameOver')
      this.once('bell', () => {
        this.toast('GAME OVER', 'win')
      })
  }
  private cancelRaid() {
    const j = this.raid
    this.raid = -1
    if (j >= 0 && !this.ended)
      void this.access.client
        .yoinkCancel(this.actor, this.r.homes[j])
        .then((sig) => this.transaction('cancel', sig))
        .catch((e) => this.toast(reason(e), 'deny'))
  }
  release() {
    if (!this.finishing && this.holdStart) this.cancelRaid()
    this.held = 0
    this.holdStart = 0
    this.dirty = true
  }
  interact() {
    if (this.stale || this.held || this.busy || this.panel || this.ended) return
    this.auto = false
    const c = this.intent
    if (!c.cmd && c.label === 'Base full') {
      this.routeShop = true
      this.auto = true
      return
    }
    if (this.refugeAction || (!c.cmd && this.me.carrying)) {
      this.auto = this.refugeAction !== 'Safe'
      return
    }
    if (!c.cmd) return
    this.held = performance.now()
    void this.act(c.cmd, c.cmd === 'place' ? this.preferred : c.id, c.pad)
  }
  async act(cmd: string, id = 0, arg = 0) {
    if (!this.live || this.busy || this.ended || this.stale || now() >= this.r.endsAt) return
    this.auto = false
    const c = this.access.client,
      s = this.actor,
      r = this.r,
      b = this.base,
      p = b.pads[id],
      t = now(),
      a = this.me
    const k = sources(b)[id],
      hold = this.held,
      home = rules.atBase(xy(a), this.seat),
      shop = !a.level && rules.atShop(xy(a))
    let tx: Promise<string>,
      label = '',
      kind = cmd,
      icon = 0
    switch (cmd) {
      case 'grab':
      case 'runaway':
        if (this.intent.cmd !== cmd || this.intent.id !== id) return
        icon = (cmd === 'runaway' ? r.runaways[id] : id === MAP.insiderSlot ? r.insider : r.street[id])
          .creature
        tx = cmd === 'runaway' ? c.grabRunaway(s, id) : c.grab(s, id)
        label = 'Grabbed! Run home.'
        break
      case 'tag':
        if (this.intent.cmd !== cmd || this.intent.id !== id) return
        tx = c.tag(s, id)
        break
      case 'place': {
        if (this.intent.cmd !== cmd) return
        const from = a.carryFrom[a.carrying - 1]
        const temporary = roomOnly(r, b, from, t)
        if (!temporary && id !== 255 && (rules.floorOf(id) !== a.level - 1 || p.creature)) return
        icon = a.carry[a.carrying - 1]
        if (temporary) label = 'Room only · +' + rules.rate(icon) * 60 + ' Wen earned'
        else this.pendingPad = { id: icon, slot: id, at: performance.now() }
        tx = c.place(s, id, from ? r.homes[from - 1] : null, from ? from - 1 : undefined)
        if (!from)
          label =
            id === 255
              ? 'Delivered · Check your base'
              : 'Placed · Floor ' + a.level + ' · Spot ' + (id + 1)
        break
      }
      case 'yoink':
        if (this.intent.cmd !== cmd || this.intent.pad !== arg || this.intent.id !== id) return
        this.holdMs = rules.yoinkHoldMs(arg)
        tx = c.yoinkStart(s, id, arg, r.homes[id])

        kind = 'hold'
        break
      case 'finish':
        if (!a.yoinkSeat) return
        this.finishing = true
        tx = c.yoinkFinish(s, r.homes[a.yoinkSeat - 1])
        label = 'Yoink! Get home before they tag you.'
        kind = 'lift'
        break
      case 'lock':
        if (!home || b.cash < 500 || b.lockReady > t) return
        tx = c.lock(s)
        label = 'Diamond Lock · ' + rules.lockSecs(b.upgrades[2], b.upgrades[3]) + ' s'
        break
      case 'collect':
        if (!b.pile) return
        tx = c.collect(s)

        break
      case 'sell':
        if (!shop || !k || id >= 20 || arg !== k || !settled(b, id)) return
        tx = c.sell(s, id)
        icon = k
        label = 'Sold · +' + rules.sellValue(k) + ' Wen'
        break
      case 'insure':
        if (!home || !k || !settled(b, id) || p.owned || p.insuredUntil > t || b.cash < rules.premium(k))
          return
        tx = c.insure(s, id)
        label = 'Rug Insurance active'
        break
      case 'cold':
        if (!home || !k || !settled(b, id) || !b.cold.includes(0)) return
        tx = c.toCold(s, id)
        label = 'Stored in Cold Wallet'
        break
      case 'unstore':
        if (!home || !canRestore(b, id, arg)) return
        tx = c.unstore(s, id, arg)
        label = (b.pads[arg].creature ? 'Exchanged with spot ' : 'Restored to spot ') + (arg + 1)
        break
      case 'airdrop':
        if (b.vrfKind || !rules.airdropDue(b)) return
        tx = c.claimAirdrop(s)
        this.toast('Welcome draw · Waiting for MagicBlock VRF', kind)
        break
      case 'swap': {
        const ids = this.swap.map((j) => sources(b)[j])
        if (
          !shop ||
          b.vrfKind ||
          ids.length !== 3 ||
          new Set(this.swap).size !== 3 ||
          this.swap.some((j) => j >= 20 || !settled(b, j)) ||
          ids.some((x) => !x || rules.tier(x) > 2 || rules.tier(x) !== rules.tier(ids[0])) ||
          b.cash < rules.moonswapFee(ids)
        )
          return
        this.swapInputs = ids
        tx = c.moonswap(s, [this.swap[0], this.swap[1], this.swap[2]])
        this.toast('Moonswap · VRF rolling', kind)
        break
      }
      case 'cycle':
        if (!home || !this.canCycle || this.panel !== 'cycleInfo') return
        tx = c.nextCycle(s)
        label = 'NEXT CYCLE!'
        kind = 'win'
        break
      case 'send':
        if (
          !home ||
          !p ||
          !settled(b, id) ||
          !k ||
          p.lifted ||
          b.pads.some((x) => x.lev) ||
          b.sendReady > t ||
          !this.validPrice(rules.creature(k).coin) ||
          !canSend(this.market, rules.creature(k).coin, t) ||
          ![2, 5, 10].includes(arg)
        )
          return
        tx = c.sendIt(s, id, arg as 2 | 5 | 10)
        break
      case 'upgrade': {
        const u = b.upgrades
        if (!home || u[id] >= levels[id] || b.cash < rules.upgradeCost(id, u[id])) return
        tx = c.upgrade(s, id)
        label =
          id >= 2
            ? 'Lock now ' + rules.lockSecs(u[2] + +(id === 2), u[3] + +(id === 3)) + ' s'
            : 'Upgrade confirmed'
        break
      }
      default:
        return
    }
    this.busy = this.dirty = true
    try {
      const sig = await tx
      if (this.confirmedActions.has(sig)) {
        if (cmd === 'yoink') this.release()
        this.toast('Already processed · No new transaction. Try again in a moment.', 'deny')
        void this.poll()
        return
      }
      this.confirmedActions.add(sig)
      this.transaction(cmd, sig)
      if (cmd === 'collect') {
        this.pendingCredit = { cash: b.cash, collectRem: b.collectRem, until: performance.now() + 4500 }
        this.checkCredit()
      } else this.pendingCredit = undefined
      if (cmd === 'upgrade' && id === 2) {
        this.changePanel('')
        this.overview = true
        this.sound.fanfare()
      }
      if (cmd === 'finish') this.raid = -1
      if (cmd === 'swap' || cmd === 'sell') this.swap = []
      this.lastAction = Date.now()
      if (cmd === 'yoink') {
        this.raid = id
        if (!hold || this.held !== hold) return this.cancelRaid()
        this.holdStart = performance.now()
      }
      if (label) this.toast(label, kind, icon)
      void this.poll()
    } catch (e) {
      this.toast(reason(e), 'deny')
      if (cmd === 'place') this.pendingPad = undefined
      if (cmd === 'finish') this.cancelRaid()
      if (cmd === 'yoink') this.release()
    } finally {
      this.busy = false
      this.dirty = true
      if (cmd === 'finish') {
        this.release()
        this.finishing = false
      }
    }
  }
  get canCycle() {
    const b = this.base,
      card = rules.cards[b.cycle],
      pool = sources(b).filter((_, j) => settled(b, j))
    return (
      !!card &&
      b.cash >= card[0] &&
      !this.me.carrying &&
      !this.me.yoinkSeat &&
      !b.vrfKind &&
      !b.pads.some((p) => p.lifted || p.claim) &&
      card[1].every((id) => {
        const j = pool.indexOf(id)
        if (j < 0) return false
        pool.splice(j, 1)
        return true
      })
    )
  }
  changePanel(v: string) {
    if (
      this.panel &&
      (!v || this.panel === v) &&
      this.raidOutcome &&
      document.querySelector('[data-go=ackRaid]')
    ) {
      announce(this.raidOutcome, 4500, true)
    }
    this.auto = false
    this.keys.clear()
    this.stick = [0, 0]
    this.release()
    this.panel = v === this.panel ? '' : v
    this.dirty = true
  }
  private controls() {
    const abort = new AbortController(),
      o = { signal: abort.signal }
    this.cleanup = () => abort.abort()
    // Android Back dismisses the open surface. Only the explicit Leave
    // confirmation should navigate out of a running room.
    history.pushState({ room: this.r.id }, '')
    window.addEventListener(
      'popstate',
      () => {
        if (this.ended) return
        history.pushState({ room: this.r.id }, '')
        const proof = document.querySelector<HTMLDetailsElement>('#proof[open]')
        const settings = document.querySelector<HTMLButtonElement>('#modal [data-go=close]')
        if (proof) proof.open = false
        else if (settings) settings.click()
        else this.changePanel(this.panel ? '' : 'exit')
      },
      o,
    )
    document.getElementById('labels')?.addEventListener(
      'click',
      (event) => {
        const target = (event.target as HTMLElement).dataset.crown
        if (target && !this.panel) {
          this.auto = false
          this.pinnedBase = Number(target)
        }
      },
      o,
    )
    const jump = () => {
      if (this.canJuke) {
        if (!this.stale && !this.panel) {
          this.spent = true
          this.jukeUntil = performance.now() + 1200
          this.toast('Juke! · 1.2 s', 'juke')
        }
        return
      }
      if (performance.now() > this.jump) this.jump = performance.now() + 570
    }
    const press = (n: number) => {
      if (n === 15) {
        this.changePanel(this.panel ? '' : 'exit')
        return
      }
      if (this.panel) return
      if (n >= 10) {
        this.changePanel(['base', 'cycleInfo', 'book', 'scores', 'market'][n - 10])
        return
      }
      if (n === 9) this.auto = !this.auto
      else this.auto = false
      if (n === 4) jump()
      if (n === 5) this.interact()
      if (n === 6) void this.act('lock')
      if (n === 7) void this.act('collect')
      if (n === 8) this.yaw = 0
    }
    const blocked = () => !!document.querySelector('#modal article,#proof[open]')
    let heldPad = new Set<number>()
    this.padInput = (dt) => {
      const pad = navigator.getGamepads?.()?.find((p) => p?.connected)
      const next = new Set<number>()
      pad?.buttons.forEach((button, j) => {
        if (!button.pressed) return
        next.add(j)
        const n = store.prefs.buttons.indexOf(j)
        if (n >= 0 && !heldPad.has(j) && !blocked()) press(n + 4)
      })
      const hand = store.prefs.buttons[1]
      if (heldPad.has(hand) && !next.has(hand)) this.release()
      heldPad = next
      if (!pad || this.panel || blocked()) return [0, 0]
      const axis = (j: number) => (Math.abs(pad.axes[j] || 0) > 0.15 ? pad.axes[j] : 0)
      if (axis(2)) {
        this.manualUntil = performance.now() + 900
        this.yaw -= axis(2) * dt * 2.88 * store.prefs.sens
        this.auto = false
      }
      return [axis(0), -axis(1)]
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
        const n = keyId(store.prefs.keys, e.code)
        if (blocked()) {
          const proof = document.querySelector<HTMLDetailsElement>('#proof[open]')
          if (proof && (n === 15 || e.code === 'Escape')) proof.open = false
          return
        }
        if (n < 0) {
          if (e.code === 'KeyH' && !this.panel) this.overview = !this.overview
          if (e.code === 'Escape' && this.panel) this.changePanel('')
          return
        }
        if (!this.panel) e.preventDefault()
        if (n < 4 && !this.panel) this.keys.add(n)
        press(n)
      },
      o,
    )
    window.addEventListener(
      'keyup',
      (e) => {
        const n = keyId(store.prefs.keys, e.code)
        this.keys.delete(n)
        if (n === 5) this.release()
      },
      o,
    )
    window.addEventListener(
      'blur',
      () => {
        this.auto = false
        this.keys.clear()
        this.stick = [0, 0]
        this.release()
      },
      o,
    )
    const stick = document.getElementById('net-stick')!,
      thumb = stick.firstElementChild as HTMLElement
    let joystick = -1,
      look = -1,
      lx = 0,
      hand = -1
    window.addEventListener(
      'pointerdown',
      (e) => {
        const el = e.target as HTMLElement
        if (this.panel) return
        if (el.closest('#net-action')) {
          if (el.closest('button:disabled')) return
          if (!this.intent.cmd) {
            this.auto = true
            this.dirty = true
            return
          }
          hand = e.pointerId
          this.interact()
        }
        if (el.closest('#net-jump')) {
          this.auto = false
          jump()
        }
        if (el === stick || el === thumb) {
          joystick = e.pointerId
          stick.setPointerCapture(e.pointerId)
          moveStick(e)
        }
        if (el.tagName === 'CANVAS') {
          look = e.pointerId
          lx = e.clientX
        }
      },
      o,
    )
    const moveStick = (e: PointerEvent) => {
      const b = stick.getBoundingClientRect(),
        dx = e.clientX - b.left - b.width / 2,
        dy = e.clientY - b.top - b.height / 2,
        k = Math.max(43, Math.hypot(dx, dy))
      this.stick = [dx / k, -dy / k]
      thumb.style.translate = (dx * 41) / k + 'px ' + (dy * 41) / k + 'px'
    }
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId === joystick) moveStick(e)
        if (e.pointerId === look) {
          this.manualUntil = performance.now() + 900
          this.auto = false
          this.yaw -= (e.clientX - lx) * 0.006 * store.prefs.sens
          lx = e.clientX
        }
      },
      o,
    )
    const release = (e: PointerEvent) => {
      if (e.pointerId === hand) {
        hand = -1
        this.release()
      }
      if (e.pointerId === joystick) {
        joystick = -1
        this.stick = [0, 0]
        thumb.style.translate = '0px 0px'
      }
      if (e.pointerId === look) look = -1
    }
    window.addEventListener('pointerup', release, o)
    window.addEventListener('pointercancel', release, o)
  }
  finish(over?: Over) {
    if (over) {
      this.over = over
      if (this.live) this.event('gameOver', over)
    }
    if (!this.ended) {
      this.ended = true
      this.live = false
      this.stop()
      this.sound.fanfare()
    }
    results(this)
  }
  stop() {
    this.stopped = true
    this.lifecycle.abort()
    this.watchGeneration++
    clearInterval(this.pollId)
    clearInterval(this.oracleTimer)
    this.cleanup()
    void this.watch?.().catch(() => {})
    this.watch = undefined
    this.sound.pause()
  }
}
