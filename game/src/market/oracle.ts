import { addresses, coins, traditional } from './accounts'
export type Quote = {
  raw: string
  conf: string
  exp: number
  time: number
  price: number
  closed?: boolean
  sampled?: number
  gap?: boolean
}
export type Feed = Record<string, Quote[]>
export function decode(data: string): Quote {
  const bytes = Uint8Array.from(atob(data), (s) => s.charCodeAt(0))
  const tag = bytes[40]
  if (
    (bytes.length !== 144 && !(tag === 1 && bytes.length === 143)) ||
    tag > 1 ||
    [234, 161, 14, 36, 172, 239, 15, 232].some((b, i) => bytes[i] !== b)
  )
    throw Error('Invalid PriceUpdateV2')
  const v = new DataView(bytes.buffer),
    // Anchor discriminator, authority, verification enum, optional signature count, feed ID.
    off = 8 + 32 + 1 + (tag === 0 ? 1 : 0) + 32
  const raw = v.getBigInt64(off, true),
    exp = v.getInt32(off + 16, true)
  if (raw <= 0 || exp < 0 || exp > 18) throw Error('Invalid price')
  return {
    raw: String(raw),
    conf: String(v.getBigUint64(off + 8, true)),
    exp,
    time: Number(v.getBigInt64(off + 20, true)),
    price: Number(raw) / 10 ** exp,
  }
}
export function sensible(coin: string, n: number, reference?: number) {
  if (!Number.isFinite(n) || n <= 0 || n > 1e8 || (coin === 'SOL' && (n < 0.1 || n > 100000)))
    return false
  return reference === undefined || (n / reference > 0.5 && n / reference < 2)
}
export function formatPrice(n: number) {
  return n.toLocaleString(
    'en-US',
    n >= 1
      ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
      : { minimumSignificantDigits: 4, maximumSignificantDigits: 4 },
  )
}
export function ratio(a: Quote, b: Quote, bp: number) {
  const n =
    BigInt(a.raw) * 10n ** BigInt(b.exp) * 10000n -
    BigInt(b.raw) * 10n ** BigInt(a.exp) * BigInt(10000 + bp)
  return n < 0n ? -1 : n > 0n ? 1 : 0
}
export function mood(q: Quote[] = []) {
  if (q.length < 61) return 1
  const a = q.at(-1)!,
    b = q.at(-61)!
  return ratio(a, b, 20) > 0 ? 1.5 : ratio(a, b, -20) < 0 ? 0.7 : 1
}
export function change(q: Quote[] = [], n = 60) {
  return q.length <= n ? null : 100 * (q.at(-1)!.price / q.at(-1 - n)!.price - 1)
}
function log(x: number) {
  let k = 0
  while (x < 1) {
    k--
    x *= 2
  }
  while (x >= 2) {
    k++
    x /= 2
  }
  const z = (x - 1) / (x + 1)
  let term = z,
    v = 0
  for (let j = 1; j <= 31; j += 2) {
    v += term / j
    term *= z * z
  }
  return 2 * v + k * 0.6931471805599453
}
export function rv(q: Quote[] = []) {
  if (q.length < 61) return 0
  let v = 0
  for (let i = q.length - 60; i < q.length; i++) v += log(q[i].price / q[i - 1].price) ** 2
  return Math.sqrt(v)
}
export function accept(prev: Feed, values: any[], now: number): Feed {
  const feed: Feed = {}
  coins.forEach((coin, i) => {
    const old = prev[coin] || []
    try {
      const [b64, enc] = values[i].data
      if (enc !== 'base64') return
      const q = decode(b64)
      if (!sensible(coin, q.price, old.at(-1)?.price)) {
        if (old.length) feed[coin] = [{ ...old.at(-1)!, closed: true }]
        return
      }
      if (traditional.has(coin) && q.time < Math.floor(now / 1000) - 3) {
        const last = old.at(-1)
        feed[coin] = [{ ...(last && last.time > q.time ? last : q), closed: true }]
        return
      }
      if (
        q.time < Math.floor(now / 1000) - 3 ||
        q.time > Math.floor(now / 1000) + 2 ||
        q.time < (old.at(-1)?.time || 0)
      )
        return
      feed[coin] = appendSample(old, q, now)
    } catch {}
  })
  return feed
}
// Keep raw observations across host changes. The game gets only the contiguous
// suffix after a real gap. Never fill missing seconds with invented prices.
export function appendSample(old: Quote[], q: Quote, now: number) {
  const last = old.at(-1)
  const gap =
    !!last &&
    (!!last.closed || now - (last.sampled ?? last.time * 1000) > 10000 || q.time - last.time > 10)
  const same = last?.sampled !== undefined && Math.floor(last.sampled / 1000) === Math.floor(now / 1000)
  return [
    ...(last?.closed ? [] : same ? old.slice(-301, -1) : old.slice(-300)),
    { ...q, sampled: now, gap: gap || !!(same && last?.gap) },
  ]
}
export function continuous(row: Quote[]) {
  const j = row.findLastIndex((q) => q.gap)
  const usable = j > 0 ? row.slice(j) : row
  // Rounding response times to seconds can put sample 61 slightly before
  // the full minute. Keep it in history but wait before enabling leverage.
  const first = usable[0]?.sampled,
    last = usable.at(-1)?.sampled
  return usable.length >= 61 && first !== undefined && last !== undefined && last - first < 60000
    ? usable.slice(-60)
    : usable
}
export function subscribe(send: (feed: Feed) => void) {
  const endpoints = ['https://devnet-tee.magicblock.app', 'https://mainnet-tee.magicblock.app']
  let seq = 0,
    host = 0,
    back = 0,
    history: Feed = {},
    timer: ReturnType<typeof setTimeout>,
    stopped = false
  async function poll() {
    const id = ++seq,
      now = Date.now()
    if (host && now - back >= 30000) {
      host = 0
      back = now
    }
    try {
      const r = await fetch(endpoints[host], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id,
          method: 'getMultipleAccounts',
          params: [Object.values(addresses), { encoding: 'base64' }],
        }),
        signal: AbortSignal.timeout(2400),
      })
      const data = await r.json()
      if (seq !== id) return
      if (!r.ok || data.id !== id || data.result?.value?.length !== coins.length) throw Error()
      const received = accept(history, data.result.value, Date.now())
      Object.assign(history, received)
      if (!Object.values(received).some((row) => !row.at(-1)?.closed)) throw Error()
      send(Object.fromEntries(Object.entries(received).map(([coin, q]) => [coin, continuous(q)])))
    } catch {
      if (seq === id) {
        send({})
        host = 1 - host
        back = now
      }
    } finally {
      if (!stopped) timer = setTimeout(poll, Math.max(30, 1000 - (Date.now() - now)))
    }
  }
  void poll()
  return () => {
    seq++
    stopped = true
    clearTimeout(timer)
  }
}
