import { PublicKey } from '@solana/web3.js'
import { placed, nightKey } from '../../../backend/sdk/src/night.ts'
import { nightBanner } from '../../../backend/sdk/src/banner.ts'
import type { Session } from '@crasho/sdk'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import { art, hashes, bookingRequest, treasury } from './booking'
import { read, server } from './network'
import type { Scene } from 'three'

const id = new URLSearchParams(location.search).get('night')
const link = document.createElement('a')
link.style.cssText =
  'position:fixed;z-index:90;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);padding:4px 12px;background:#281736;color:#fff4ce;border:2px solid #fff4ce;border-radius:20px;font:900 12px Nunito,sans-serif;max-width:92vw;white-space:nowrap;text-align:center'
link.target = '_blank'
link.rel = 'noopener'
let seatSession: Session | undefined
let sponsor: { name: string; banner: number } | undefined
function verifyTerms(q: any) {
  if (!q.escrow) return
  const first = q.start === q.first
  const text = [
    'CRASHO night',
    first ? q.id : q.pair,
    q.first,
    hashes[q.banner],
    q.issued,
    q.expires,
    q.sponsor,
    treasury,
    10000000,
    'v2',
    first ? (q.pair ?? '-') : q.id,
    q.crew,
    q.rehearsal ? 1 : 0,
    '4-8/1-attended/2-browser/1200s',
    ...(q.renews ? [q.renews] : []),
  ].join(' ')
  const signature = q.memo.split(' ').at(-1)
  if (
    q.treasury !== treasury ||
    String(nightKey(q)) !== q.escrow ||
    q.memo !== text + ' ' + signature ||
    (!first && (!q.pair || q.start !== q.first + 604800)) ||
    !nacl.sign.detached.verify(
      new TextEncoder().encode(text),
      bs58.decode(signature),
      new PublicKey(treasury).toBytes(),
    )
  )
    throw Error('Unverified organizer terms')
}
function show(q: any) {
  verifyTerms(q)
  if (q.id !== id || !q.payment || !art[q.banner] || q.art !== art[q.banner])
    throw Error('Invalid night')
  const name = q.crew
    ? q.crew.replaceAll('_', ' ')
    : 'Sponsored by ' + q.sponsor.slice(0, 6) + '…' + q.sponsor.slice(-4)
  sponsor = { name, banner: q.banner }
  link.href = server + '/recap/' + id
  link.textContent =
    name +
    (seatSession && q.selected?.includes(String(seatSession.owner))
      ? ' · selected'
      : seatSession && q.blocked?.includes(String(seatSession.owner))
        ? ' · blocked'
        : seatSession && q.waiting?.includes(String(seatSession.owner))
          ? ' · waiting'
          : '') +
    ' · ' +
    (q.started
      ? q.bots + ' bots'
      : q.status === 'bound'
        ? 'in play'
        : q.ready + ' ready · ' + q.waitlist + ' waiting') +
    ' · ' +
    (q.status === 'paid'
      ? new Date(q.start * 1000).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          timeZoneName: 'short',
        })
      : q.status) +
    (q.mate && q.start < q.mate.start && q.status !== 'paid'
      ? ' · next ' + new Date(q.mate.start * 1000).toLocaleDateString() + ' · calendar'
      : '') +
    ' ↗'
  if (!link.isConnected) document.body.append(link)
  if (q.status === 'bound')
    ((link.style.top = 'auto'), (link.style.bottom = 'max(5px,env(safe-area-inset-bottom))'))
}
export async function visit() {
  if (!id || !/^[a-f0-9]{32}$/.test(id)) return
  const key = 'crasho.night.' + id
  const token = localStorage.getItem(key) || crypto.randomUUID()
  localStorage.setItem(key, token)
  show(await bookingRequest({ action: 'invite', id, token }))
}
export async function registerNight(session: Session, user?: import('./network').Identity) {
  seatSession = session
  const owner = String(session.owner),
    signer = String(session.signer.publicKey)
  const signature = bs58.encode(
    nacl.sign.detached(
      new TextEncoder().encode('CRASHO night ' + id + ' ' + owner),
      session.signer.secretKey,
    ),
  )
  show(await bookingRequest({ action: 'register', id, owner, signer, signature }))
  const timer = setInterval(async () => {
    try {
      const q = await read('/booking/' + id)
      show(q)
      if (['delivered', 'refunded', 'refund pending'].includes(q.status)) clearInterval(timer)
      if (q.status === 'delivered' && user && id && q.qualified?.includes(owner)) {
        const equip = document.createElement('button')
        equip.style.cssText = link.style.cssText
        equip.style.bottom = '52px'
        equip.textContent = 'Equip free crew pennant'
        equip.onclick = async () => {
          equip.disabled = true
          try {
            await equipPennant(user, id)
            equip.textContent = 'Pennant equipped'
            setTimeout(() => equip.remove(), 2500)
          } catch {
            equip.textContent = 'Retry pennant'
            equip.disabled = false
          }
        }
        document.body.append(equip)
      }
    } catch {
      /* The queue socket is independent of the recap. */
    }
  }, 8000)
}
// Called once when the online arena is built after registration.
export async function installStreetBanner(world: Scene) {
  if (!sponsor) return
  const { banner, name } = sponsor
  const T = await import('three')
  const img = new Image()
  const bytes = await (await fetch(art[banner])).arrayBuffer()
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  if (digest !== hashes[banner]) throw Error('Wrong banner artwork')
  img.src = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
  await img.decode()
  const canvas = nightBanner({ img, name })
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const flag = new T.Mesh(
    new T.PlaneGeometry(10, 2.5),
    new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
  )
  flag.position.set(-12, 4.6, 42)
  flag.rotation.y = Math.PI / 6
  world.add(flag)
  URL.revokeObjectURL(img.src)
  // Acknowledge once the renderer actually draws this mesh.
  flag.onAfterRender = () => {
    flag.onAfterRender = () => {}
    void (async () => {
      const session = seatSession
      if (!session) return
      const q = await read('/booking/' + id)
      const owner = String(session.owner),
        kind = 'browser'
      verifyTerms(q)
      if (
        q.id !== id ||
        q.digest !== digest ||
        q.status !== 'bound' ||
        !q.roster.includes(owner) ||
        name !== q.sponsoredBy
      )
        throw Error('Wrong arena')
      const data = q.escrow
        ? placed(q, owner)
        : new TextEncoder().encode(['CRASHO placed', id, q.room, digest, owner, kind].join(' '))
      const signature = bs58.encode(nacl.sign.detached(data, session.signer.secretKey))
      for (let i = 0; i < 6; i++) {
        try {
          await bookingRequest({ action: 'placement', id, owner, kind, signature })
          return
        } catch (e) {
          if (i === 5) throw e
          await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
        }
      }
    })().catch(() => {
      link.textContent = 'Placement unconfirmed · open recap'
    })
  }
}

// Cosmetic only. The server checks the owner's signature and settled attendance.
export async function equipPennant(user: import('./network').Identity, night: string) {
  if (!user.signBooking || !/^[a-f0-9]{32}$/.test(night)) throw Error('Choose a delivered date')
  const at = Date.now()
  const signature = await user.signBooking(['CRASHO', 'equip', night, 0, at].join(' '))
  return bookingRequest({
    action: 'attest',
    id: night,
    kind: 'equip',
    count: 0,
    at,
    signature,
    owner: String(user.owner),
  })
}
const mounted = new WeakMap<Scene, { room: number; flags: import('three').Sprite[] }>()
export async function showPennants(world: Scene, room: import('@crasho/sdk').RoomState) {
  const last = mounted.get(world)
  if (last?.room === room.id) return
  for (const flag of last?.flags ?? []) {
    world.remove(flag)
    flag.material.map?.dispose()
    flag.material.dispose()
  }
  const entry = { room: room.id, flags: [] as import('three').Sprite[] }
  mounted.set(world, entry)
  const [{ MAP }, T] = await Promise.all([import('@crasho/sdk'), import('three')])
  await Promise.allSettled(
    room.players.slice(0, room.humans).map(async (owner, i) => {
      const p = await read('/pennant/' + owner)
      if (!p?.equippedAt || mounted.get(world) !== entry || !Number.isSafeInteger(p.room)) return
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 160
      const g = c.getContext('2d')!
      g.fillStyle = '#481950'
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(512, 0)
      g.lineTo(460, 80)
      g.lineTo(512, 160)
      g.lineTo(0, 160)
      g.fill()
      g.fillStyle = '#d0ff51'
      g.font = '900 45px Nunito, sans-serif'
      g.fillText(String(p.crew).replaceAll('_', ' '), 20, 66, 422)
      g.fillStyle = '#fff4ce'
      g.font = '900 33px Nunito, sans-serif'
      g.fillText('CREW NIGHT  #' + p.room, 20, 123, 422)
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      const flag = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
      const [x, z] = MAP.bases[i]
      flag.position.set(x / 10, 7.5, z / 10)
      flag.scale.set(5, 1.5625, 1)
      entry.flags.push(flag)
      world.add(flag)
    }),
  )
}
