import { moment } from './ui/moments'
import { store } from './save'
import type { Notice } from './game/state'
const notes = [65, 65, 72, 0, 68, 70, 72, 75, 72, 0, 77, 75, 68, 0, 65, 0],
  roots = [41, 37, 44, 39]
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
type Bus = 'music' | 'voice' | 'effects'
export class Sound {
  ctx?: AudioContext
  master?: GainNode
  buses = {} as Record<Bus, GainNode>
  beat = 0
  next = 0
  warning = 0
  chase = false
  start() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext())
      const compressor = c.createDynamicsCompressor()
      compressor.connect(c.destination)
      this.master = c.createGain()
      this.master.connect(compressor)
      for (const k of ['music', 'effects', 'voice'] as Bus[]) {
        this.buses[k] = c.createGain()
        this.buses[k].connect(this.master)
      }
      this.next = c.currentTime + 0.04
    }
    this.mix()
    void this.ctx.resume()
  }
  pause() {
    void this.ctx?.suspend()
  }
  mix() {
    if (!this.ctx) return
    const pf = store.prefs,
      t = this.ctx.currentTime
    this.master!.gain.setTargetAtTime(pf.mute ? 0 : pf.volume / 100, t, 0.018)
    for (const k of ['music', 'effects', 'voice'] as Bus[])
      this.buses[k].gain.setTargetAtTime(
        (pf[k] / 100) * (k === 'music' && this.warning > t ? 0.35 : 1),
        t,
        0.05,
      )
  }
  tone(
    f: number,
    end: number,
    d: number,
    g: number,
    w: OscillatorType = 'sine',
    delay = 0,
    bus: Bus = 'effects',
  ) {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = w
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(end, t + d * 0.82)
    v.gain.setValueAtTime(0.0001, t)
    v.gain.exponentialRampToValueAtTime(g, t + 0.009)
    v.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(v).connect(this.buses[bus])
    o.start(t)
    o.stop(t + d + 0.01)
  }
  noise(d: number, g: number, delay: number, filter = 3200, bus: Bus = 'music') {
    const c = this.ctx
    if (!c) return
    const t = c.currentTime + delay,
      b = c.createBuffer(1, Math.ceil(d * c.sampleRate), c.sampleRate),
      a = b.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = (1 - i / a.length) ** 3 * (Math.random() - 0.5) * g
    const src = c.createBufferSource(),
      hp = c.createBiquadFilter()
    src.buffer = b
    hp.type = 'highpass'
    hp.frequency.value = filter
    src.connect(hp).connect(this.buses[bus])
    src.start(t)
  }
  schedule() {
    const c = this.ctx
    if (!c || c.state !== 'running') return
    if (this.next < c.currentTime - 0.1) this.next = c.currentTime + 0.01
    while (this.next < c.currentTime + 0.1) {
      const n = this.beat++ % 128,
        j = n % 8,
        delay = Math.max(0, this.next - c.currentTime),
        f = notes[n % 16],
        r = roots[Math.floor(n / 8) % 4]
      if (f && n < 120) {
        const a = hz(f + (n >= 64 && n < 96 ? 12 : 0))
        this.tone(a * 1.027, a, 0.26, 0.155, 'triangle', delay, 'music')
        this.tone(a * 2, a * 2, 0.075, 0.033, 'sine', delay, 'music')
      }
      if ([0, 3, 6, 7].includes(j) && this.warning < c.currentTime) {
        this.tone(145, 47, 0.137, 0.44, 'sine', delay, 'music')
        this.tone(hz(r), hz(r), 0.46, 0.24, 'sine', delay, 'music')
      }
      if (j === 4) {
        this.noise(0.19, 0.62, delay, 1800)
        this.tone(185, 117, 0.13, 0.2, 'triangle', delay, 'music')
      }
      this.noise(0.058, 0.22, delay + (j % 2 ? 0.028 : 0), 6800)
      if (n % 32 >= 28) this.noise(0.043, 0.18, delay + 0.125, 7200)
      if (j % 2)
        for (const add of [12, 15, 19])
          this.tone(hz(r + add), hz(r + add), 0.16, 0.034, 'triangle', delay, 'music')
      if (this.chase) this.tone(hz(58 - j), hz(57 - j), 0.14, 0.032, 'square', delay, 'music')
      this.next += 0.25
    }
  }
  // Hand-scored syllables. A pitched glottal source feeds parallel vocal resonators.
  shout(kind: string) {
    const c = this.ctx
    if (!c) return
    const vowels: Record<string, number[]> = {
      m: [260, 1020, 2200],
      a: [770, 1210, 2680],
      e: [590, 1940, 2640],
      i: [360, 2310, 3050],
      o: [470, 815, 2550],
      u: [370, 790, 2390],
      r: [460, 1260, 1540],
      l: [420, 1170, 2290],
      uh: [600, 1210, 2440],
    }
    const bear = kind === 'warning'
    const parts =
      kind === 'warning'
        ? 'm80 a165 r90 !65 i115 m62 _80 !45 o299 l124'
        : kind === 'rug'
          ? 'i46 u122 _25 !27 a110 !45 _34 r98 uh205 !97'
          : 'm64 e144 !90 !80 _48 !81 a142 i131 !53 uh102 l100'
    let t = 0
    for (const part of parts.split(' ')) {
      const [, ph, ms] = part.match(/(\D+)(\d+)/)!,
        d = Number(ms) / 1000
      if (ph === '!') this.noise(d, 0.93, t, 2590, 'voice')
      else if (vowels[ph]) {
        const st = c.currentTime + t,
          o = c.createOscillator(),
          gain = c.createGain()
        o.type = 'sawtooth'
        o.frequency.setValueAtTime((bear ? 132 : 243) + Math.sin(7 * t) * (bear ? 29 : 47), st)
        o.frequency.linearRampToValueAtTime(
          (bear ? 143 : 269) + Math.sin(7 * (t + d)) * (bear ? 34 : 52),
          st + d,
        )
        gain.gain.setValueAtTime(0, st)
        gain.gain.linearRampToValueAtTime(0.64, st + 0.012)
        gain.gain.linearRampToValueAtTime(0.6, st + d - 0.01)
        gain.gain.linearRampToValueAtTime(0, st + d)
        for (const freq of vowels[ph]) {
          const f = c.createBiquadFilter()
          f.type = 'bandpass'
          f.frequency.value = freq * (bear ? 0.91 : 1.12)
          f.Q.value = 6
          o.connect(f).connect(gain)
        }
        gain.connect(this.buses.voice)
        o.start(st)
        o.stop(st + d)
      }
      t += d
    }
  }
  chirp(k: number) {
    const f = 420 * 2 ** ([0, 5, -3, 4, -2, 5, 6, 2, -4, 3, -1, 1, -6, -2, -5, 3, -7][k % 17] / 12)
    this.tone(f, f * 1.4, 0.16, 0.22, 'triangle', 0, 'voice')
    this.tone(f * 1.3, f * 0.93, 0.22, 0.2, 'triangle', 0.119, 'voice')
  }
  event(a: Notice) {
    if (!this.ctx) return
    const special = moment(a)
    if (special) {
      special[1].forEach((n, i) =>
        this.tone(
          hz(n),
          hz(n) * 1.04,
          0.27,
          0.23,
          a.kind === 'liquid' ? 'sawtooth' : 'triangle',
          i * 0.086,
        ),
      )
      return
    }
    if (a.kind === 'warning') {
      this.warning = this.ctx.currentTime + 5
      this.mix()
      this.shout('warning')
      for (let j = 0; j < 5; j++) {
        this.tone(460, 898, 0.68, 0.23, 'triangle', j)
        this.tone(905, 491, 0.36, 0.199, 'triangle', j + 0.59)
      }
    } else if (a.kind === 'rug' || a.kind === 'cycle') {
      this.shout(a.kind)
      if (a.kind === 'cycle') this.fanfare()
    } else if (['hit', 'crash', 'liquid', 'deny'].includes(a.kind)) {
      this.tone(273, 43, 0.78, 0.32, 'sawtooth')
      this.noise(0.76, 0.56, 0, 510, 'effects')
    } else if (a.kind === 'lock' || a.kind === 'hold' || a.kind === 'lift') {
      this.tone(136, 720, 0.241, 0.241, 'square')
      this.tone(781, 171, 0.33, 0.126, 'triangle', 0.13)
    } else if (['gift', 'swap', 'win', 'return', 'upgrade', 'clear'].includes(a.kind)) this.fanfare()
    else if (a.kind === 'grab') this.chirp(a.k)
    else {
      this.tone(872, 1131, 0.144, 0.16)
      this.tone(1318, 1613, 0.249, 0.151, 'sine', 0.08)
    }
  }
  fanfare() {
    ;[65, 68, 72, 77].forEach((n, j) =>
      this.tone(hz(n), hz(n) * 1.012, 0.42, 0.21, 'triangle', j * 0.085),
    )
  }
}
