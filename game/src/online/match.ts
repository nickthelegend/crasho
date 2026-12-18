import { P, MAP, rules, CATALOG, type RoomState, type AvatarState } from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import { Sound } from '../audio'
import { names } from '../game/state'
import { nearestSpot, walkFloor } from '../game/home'
import { decode, sensible } from '../market/oracle'
import { escape, now, short, reason, type Access, type Match, type Over } from './network'
import { xy, limited, loot, context, length, levels, fresh, eligible, thiefOf, type XY } from './rules'
import { face } from '../ui/hud'
import type { arena } from './arena'
import { hud, results } from './ui'

export class Game {
  key: PublicKey
  r!: RoomState
  av: AvatarState[] = []
  seat: number
  names: string[]
  sigs: { name: string; sig: string }[] = []
  xy = { x: 0, z: 0 }
  yaw = 0
  floor = 0
  overview = false
  holdMs = 1500
  private credit = 0
  references = new Map<number, number>()
  get previousLayout() {
    return this.base.pads.length < rules.padCap(rules.upgradeMax[2])
  }
  get preferred() {
    if (this.previousLayout) return this.base.pads.slice(0, 4).findIndex((p) => !p.creature)
    const [x, z] = MAP.bases[this.seat]
    return nearestSpot(
      this.base.upgrades[2],
      (j) => !!this.base.pads[j].creature,
      (this.xy.x - x) / 10,
      (this.xy.z - z) / 10,
      this.floor,
    )
  }
  async oracle() {
    const er = this.access.client.er
    try {
      const keys = CATALOG.coins.map((c) => new PublicKey(c.feed))
      const rows = await er.getMultipleAccountsInfo(keys)
      const sol = await er.getAccountInfo(keys[0])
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
      this.decimals.clear()
      this.references.clear()
    }
  }
  validPrice(i: number) {
    const exp = this.decimals.get(i)
    return (
      exp !== undefined &&
      sensible(CATALOG.coins[i].symbol, Number(this.r.coinPrice[i]) / 10 ** exp, this.references.get(i))
    )
  }

  keys = new Set<string>()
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
  panel = ''
  dirty = true
  private watch?: () => Promise<void>
  private pollId = 0
  private oracleTimer = 0
  private cleanup = () => {}
  private seen = new Set<string>()
  private lastPacket = 0
  private lastAck = 0
  private pending: XY[] = []
  private sent: XY = [0, 0]
  private flash = 0
  private drawUI = () => {}
  constructor(
    readonly access: Access,
    readonly m: Match,
    readonly draw: Awaited<ReturnType<typeof arena>>,
    readonly sound: Sound,
  ) {
    this.key = new PublicKey(m.room)
    this.seat = m.seat
    this.names = MAP.bases.map((_, i) =>
      i === m.seat
        ? 'You'
        : i < m.players.length
          ? 'Degen ' + short(m.players[i])
          : names[i - m.players.length + 1],
    )
  }
  get me() {
    return this.av[this.seat]
  }
  get base() {
    return this.r.bases[this.seat]
  }
  get intent() {
    return context(this.r, this.av, this.seat, now(), this.floor)
  }
  get stale() {
    return Date.now() - this.lastUpdate > 4500
  }
  get goal(): { at: XY; label: string; id?: number } | null {
    const r = this.r,
      a = this.me,
      pos = xy(this.xy),
      thief = thiefOf(this.av, this.seat)
    if (thief) return { at: xy(thief), label: 'Catch ' + this.names[thief.seat] }
    if (r.crashTop) {
      const p = [...MAP.highGround].sort(
        (a, b) => length(pos, [a[0], a[1]]) - length(pos, [b[0], b[1]]),
      )[0]
      return { at: [p[0], p[1]], label: a.high ? 'High ground · Safe' : 'Nearest green candle' }
    }
    const rival = MAP.bases.findIndex((_, i) => i !== this.seat && rules.atBase(xy(a), i))
    if (rival >= 0 && !a.carrying) {
      const c = this.intent
      if (c.cmd === 'yoink')
        return { at: MAP.bases[rival], label: 'Hold to Yoink', id: r.bases[rival].pads[c.pad!].creature }
      if (c.label !== 'Empty')
        return { at: MAP.bases[rival], label: this.names[rival] + ' · ' + c.label }
    }
    if (a.carrying)
      return { at: MAP.bases[this.seat], label: 'Bring it home', id: a.carry[a.carrying - 1] }
    const target = r.street
      .map((o, i) => ({ id: o.creature, at: MAP.slots[i], label: 'Grab a brainrot' }))
      .filter((o) => o.id)
      .sort((a, b) => length(pos, a.at) - length(pos, b.at))[0]
    if (target?.at === MAP.slots[MAP.vaultSlot] && now() >= r.vaultOpenUntil)
      return { at: [MAP.vaultPlate[0], MAP.vaultPlate[1]], label: 'Open the vault' }
    return target || null
  }
  async start() {
    const { client } = this.access
    if (
      !this.key.equals(P.room(this.m.roomId)) ||
      !P.avatar(this.key, this.seat).equals(new PublicKey(this.m.avatar))
    )
      throw Error('Matchmaker returned the wrong room or avatar.')
    const [r, av] = await Promise.all([client.room(this.key), client.avatars(this.key)])
    if (
      !r ||
      !r.players[this.seat].equals(this.access.session.owner) ||
      !av[this.seat].authority.equals(this.access.session.owner)
    )
      throw Error('This room does not contain your seat.')
    this.av = av
    this.reset()
    this.update(r)
    if (this.ended) return
    void this.oracle()
    this.oracleTimer = window.setInterval(() => void this.oracle(), 7500)
    this.watch = client.watch(
      this.key,
      (s) => {
        if (this.ended) return
        if (s.avatar) this.avatar(s.avatar)
        if (s.room) this.update(s.room)
      },
      (name, d) => this.event(name, d),
    )
    this.pollId = window.setInterval(() => void this.poll(), 1000)
    this.frame(performance.now())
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
    if (this.polling || this.ended) return
    this.polling = true
    void this.receipts()
    try {
      const before = this.lastUpdate,
        prior = this.av.slice()
      const [r, av] = await Promise.all([
        this.access.client.room(this.key),
        this.access.client.avatars(this.key).catch(() => null),
      ])
      if (this.ended) return
      if (av) for (const a of av) if (prior[a.seat] === this.av[a.seat]) this.avatar(a, true)
      if (r && (!this.live || r.status !== 'live' || before === this.lastUpdate)) this.update(r)
      if (this.live && now() >= this.r.endsAt) await this.readFinal()
    } catch {
      if (this.live && now() >= this.r.endsAt) await this.readFinal()
    } finally {
      this.polling = false
    }
  }
  async readFinal() {
    const r = await this.access.client.room(this.key, 'base').catch(() => null)
    if (r && ['ended', 'settled'].includes(r.status)) this.update(r)
  }
  private update(r: RoomState) {
    if (
      this.ended ||
      (this.r && r.ticks < this.r.ticks) ||
      (this.live && ['open', 'seeded'].includes(r.status))
    )
      return
    this.r = r
    this.lastUpdate = Date.now()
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
    if (r.crashTop) this.siren(r.crashAt, r.mega)
    if (r.rainUntil > now()) this.rain(r.rainUntil)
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
    if (a.seat !== this.seat) return
    if (a.respawns !== old.respawns || length(xy(a), xy(this.xy)) > 80) {
      this.reset()
      if (a.respawns !== old.respawns) this.swept(a.respawns)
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
    this.floor = 0
    this.credit = 0
    this.sent = xy(this.me)
    this.pending = []
    this.lastAck = performance.now()
    this.release()
  }
  private transaction(name: string, sig: string) {
    if (name === 'Step') this.unchecked.add(sig)
    this.sigs.unshift({ name, sig })
    this.sigs.length = Math.min(this.sigs.length, 5)
    this.dirty = true
  }
  private lastAction = 0
  private sendStep(t: number) {
    if (t - this.lastPacket < 124) return
    const dt = t - this.lastPacket
    this.lastPacket = t
    if (this.pending.length && t - this.lastAck > 1400) {
      this.reset()
      return
    }
    const lvl = this.base.upgrades[0],
      stolen = loot(this.me)
    this.credit = rules.spendStride(this.credit, 0, dt, lvl, stolen) ?? 0
    const dest = limited(this.sent, xy(this.xy), dt, this.base.upgrades[0], loot(this.me))
    if (!length(dest, this.sent)) return
    // Even if an earlier packet was dropped, stay within the smallest
    // step window measured from the last acknowledged avatar.
    if (
      this.pending.length >= 4 ||
      length(xy(this.me), dest) > 0.8 * rules.maxStep(100, this.base.upgrades[0], loot(this.me))
    )
      return
    const left = rules.spendStride(this.credit, Math.floor(length(dest, this.sent)), 0, lvl, stolen)
    if (left === null) return
    this.credit = left
    if (!this.pending.length) this.lastAck = t
    this.sent = dest
    this.pending.push(dest)
    void this.access.client
      .step(this.key, this.seat, dest[0], dest[1], rules.onHighGround(dest), this.access.session)
      .then((sig) => this.transaction('Step', sig))
      .catch((e) => {
        this.reset()
        this.toast(reason(e), 'deny')
      })
  }
  private lastFrame = 0
  private lastUi = 0
  private frame = (t: number) => {
    if (this.ended) return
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
    const key = (a: string, b: string) => +(this.keys.has(a) || this.keys.has(b))
    const h = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') + this.stick[0],
      v = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') + this.stick[1]
    const l = Math.max(1, Math.hypot(h, v)),
      a = this.me
    if (!this.stale && now() < this.r.endsAt) {
      const speed =
        Math.floor((MAP.runSpeed * (100 + 12 * this.base.upgrades[0])) / 100) * (loot(a) ? 0.75 : 1)
      const s = (0.8 * speed * dt) / l
      const { minX, maxX, minZ, maxZ } = MAP.bounds
      const x = Math.max(
        minX,
        Math.min(maxX, this.xy.x + s * (h * Math.cos(this.yaw) + v * Math.sin(this.yaw))),
      )
      const z = Math.max(
        minZ,
        Math.min(maxZ, this.xy.z + s * (h * Math.sin(this.yaw) - v * Math.cos(this.yaw))),
      )
      if (length(xy(a), [x, z]) < 62) this.xy = { x, z }
      const here = MAP.bases.findIndex((_, i) => rules.atBase(xy(this.xy), i))
      this.floor =
        here < 0
          ? 0
          : walkFloor(
              (this.xy.x - MAP.bases[here][0]) / 10,
              (this.xy.z - MAP.bases[here][1]) / 10,
              this.r.bases[here].upgrades[2],
              this.floor,
            )
      if (h || v || this.r.crashTop) this.overview = false
      this.sendStep(t)
      if (this.holdStart && this.held && !this.finishing && t - this.holdStart >= this.holdMs) {
        const j = this.me.yoinkSeat - 1
        if (
          j >= 0 &&
          Math.abs(this.floor - rules.floorOf(this.me.yoinkPad)) < 0.05 &&
          rules.atBase(xy(this.me), j) &&
          eligible(this.r, j, this.me.yoinkPad, now())
        )
          void this.act('finish')
        else if (t - this.holdStart > this.holdMs + 800) {
          this.release()
          this.toast('Yoink interrupted. Check the pad.', 'deny')
        }
      }
    }
    this.draw(
      this.r,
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
    )
    if (t - this.lastUi > 90 || this.dirty) {
      this.drawUI()
      this.lastUi = t
      this.dirty = false
    }
  }
  toast(msg: string, kind = '', id = 0) {
    if (this.ended || this.pendingEnd) return
    this.sound.event({ kind, msg, k: id, i: this.seat })
    const el = document.getElementById('toast')!
    el.innerHTML = (id ? face(id) : '') + escape(msg)
    clearTimeout(this.flash)
    this.flash = window.setTimeout(() => el.replaceChildren(), 2250)
  }
  private once(k: string, f: () => void) {
    if (!this.seen.has(k)) {
      this.seen.add(k)
      f()
    }
  }
  private siren(at: number, mega: boolean) {
    this.once('wave' + at, () =>
      this.toast(mega ? 'MARGIN CALL! · MEGA CRASH' : 'Nana · MARGIN CALL!', 'warning'),
    )
  }
  private rain(t: number) {
    this.once('rain' + t, () => this.toast('Green Candle Rain · Double Wen!', 'gift'))
  }
  private swept(n: number) {
    this.once('swept' + n, () => this.toast('Swept! Back to base.', 'hit'))
  }
  private event(name: string, d: any) {
    const i = this.seat,
      k = Number(d.creature || 0)
    if (name === 'crashSiren') this.siren(Number(d.at), d.mega)
    if (name === 'greenCandleRain') this.rain(Number(d.until))
    if (name === 'listed') this.toast('Listed! Fresh bags on the street.', 'listed')
    if (name === 'swept' && d.seat === i) this.swept(Math.max(this.me.respawns, this.base.swept, 1))
    if (name === 'yoinked' && d.victim === i)
      this.toast('Catch ' + this.names[d.thief] + '! Tag to recover.', 'rug', k)
    if (name === 'rugged' && d.victim === i)
      this.toast('YOU GOT RUGGED! ' + this.names[d.thief] + ' got away.', 'rug', k)
    if (name === 'rugged' && d.thief === i)
      this.toast('Yoink banked! +' + d.bonus + ' Wen bonus', 'win', k)
    if (name === 'tagged' && (d.owner === i || d.thief === i))
      this.toast(
        d.owner === i ? 'Tagged! Bag recovered.' : 'Tagged! Bag returned.',
        d.owner === i ? 'return' : 'hit',
        k,
      )
    if (name === 'liquidated') this.toast('LIQUIDATED · ' + this.names[d.seat], 'liquid', k)
    if (name === 'sentIt' && d.seat === i)
      this.toast('Sent It · ' + d.lev + '×. What could go wrong?', 'send')
    if (name === 'gameOver')
      this.once('bell', () => {
        this.toast('GAME OVER', 'win')
        void this.poll()
      })
  }
  release() {
    this.held = 0
    this.holdStart = 0
    this.dirty = true
  }
  interact() {
    if (this.held || this.busy || this.panel || this.ended) return
    const c = this.intent
    if (!c.cmd) return
    this.held = performance.now()
    void this.act(c.cmd, c.cmd === 'place' ? this.preferred : c.id, c.pad)
  }
  async act(cmd: string, id = 0, arg = 0) {
    if (!this.live || this.busy || this.ended || this.stale || now() >= this.r.endsAt) return
    const { client: c, session: s } = this.access,
      i = this.seat,
      r = this.r,
      b = this.base,
      p = b.pads[id],
      k = p?.creature,
      key = this.key,
      t = now()
    const hold = this.held
    let tx: Promise<string>,
      label = '',
      kind = cmd,
      icon = 0
    switch (cmd) {
      case 'grab':
        if (this.intent.cmd !== cmd || this.intent.id !== id) return
        icon = r.street[id].creature
        tx = c.grab(key, i, id, s)
        label = 'Grabbed! Run home.'
        break
      case 'tag':
        if (this.intent.cmd !== cmd || this.intent.id !== id) return
        tx = c.tag(key, i, id, s)
        label = 'Tagged!'
        break
      case 'place':
        if (this.intent.cmd !== cmd) return
        icon = this.me.carry[this.me.carrying - 1]
        if (id !== 255 && (id >= rules.padCap(b.upgrades[2]) || p?.creature)) return
        if (this.previousLayout && id !== this.preferred) return
        tx = c.place(key, i, s, id)
        label =
          'Placed · ' +
          (id === 255 ? 'First free' : 'Floor ' + (1 + rules.floorOf(id)) + ' · Spot ' + (id + 1))
        break
      case 'yoink':
        if (this.intent.cmd !== cmd || !eligible(r, id, arg, t)) return
        this.holdMs = rules.yoinkHoldMs(arg)
        tx = c.yoinkStart(key, i, id, arg, s)
        label = 'Keep holding to Yoink'
        kind = 'hold'
        break
      case 'finish':
        this.finishing = true
        tx = c.yoinkFinish(key, i, s)
        label = 'Yoink! Get home before they tag you.'
        kind = 'lift'
        break
      case 'lock':
        if (b.lockReady > t) return
        tx = c.lock(key, i, s)
        label = 'Diamond Lock · Base protected'
        break
      case 'sell':
        if (!k || arg !== k) return
        tx = c.sell(key, i, id, s)
        label = 'Sold · +' + rules.sellValue(k) + ' Wen'
        icon = k
        break
      case 'send':
        if (
          !k ||
          p.levUntil > t ||
          !this.validPrice(rules.creature(k).coin) ||
          !fresh(r, rules.creature(k).coin, t) ||
          ![2, 5, 10].includes(arg)
        )
          return
        tx = c.sendIt(key, i, id, arg as 2 | 5 | 10, k, s)
        label = 'Sent It · ' + arg + '×'
        icon = k
        break
      case 'upgrade':
        if (id === 2 && this.previousLayout) return
        if (b.upgrades[id] >= levels[id] || b.cash < BigInt(rules.upgradeCost(id, b.upgrades[id])))
          return
        tx = c.upgrade(key, i, id, s)
        label = id === 2 ? 'Floor ' + (b.upgrades[2] + 2) + ' built!' : 'Upgrade confirmed'
        break
      default:
        return
    }
    this.busy = this.dirty = true
    try {
      this.transaction(cmd, await tx)
      if (cmd === 'upgrade' && id === 2) {
        this.changePanel('')
        this.overview = true
        this.sound.fanfare()
      }
      this.lastAction = Date.now()
      if (cmd === 'yoink') {
        if (!hold || this.held !== hold) return
        this.holdStart = performance.now()
      }
      this.toast(label, kind, icon)
      void this.poll()
    } catch (e) {
      this.toast(reason(e), 'deny')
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
  changePanel(v: string) {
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
    const jump = () => {
      if (performance.now() > this.jump) this.jump = performance.now() + 570
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return
        if (e.code === 'Tab') e.preventDefault()
        if (e.code === 'Escape') {
          this.changePanel(this.panel ? '' : 'exit')
          return
        }
        if (e.code === 'KeyU' || e.code === 'KeyM' || e.code === 'Tab') {
          this.changePanel(e.code === 'Tab' ? 'scores' : e.code === 'KeyU' ? 'base' : 'market')
          return
        }
        if (this.panel) return
        this.keys.add(e.code)
        if (e.code === 'KeyH') this.overview = !this.overview
        if (e.code === 'KeyE') this.interact()
        if (e.code === 'KeyL') void this.act('lock')
        if (e.code === 'Space') {
          e.preventDefault()
          jump()
        }
        if (e.code === 'KeyQ') this.yaw = 0
      },
      o,
    )
    window.addEventListener(
      'keyup',
      (e) => {
        this.keys.delete(e.code)
        if (e.code === 'KeyE') this.release()
      },
      o,
    )
    window.addEventListener(
      'blur',
      () => {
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
          hand = e.pointerId
          this.interact()
        }
        if (el.closest('#net-jump')) jump()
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
          this.yaw -= (e.clientX - lx) * 0.006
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
    if (over) this.over = over
    if (!this.ended) {
      this.ended = true
      this.live = false
      this.stop()
      this.sound.fanfare()
    }
    results(this)
  }
  stop() {
    clearInterval(this.pollId)
    clearInterval(this.oracleTimer)
    this.cleanup()
    void this.watch?.().catch(() => {})
    this.watch = undefined
    this.sound.pause()
  }
}
