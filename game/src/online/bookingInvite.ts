import type { Session } from '@crasho/sdk'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import { art, bookingRequest } from './booking'
import { read, server } from './network'
import type { Scene } from 'three'

const id = new URLSearchParams(location.search).get('night')
const link = document.createElement('a')
link.style.cssText =
  'position:fixed;z-index:90;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);padding:4px 12px;background:#281736;color:#fff4ce;border:2px solid #fff4ce;border-radius:20px;font:900 12px Nunito,sans-serif;max-width:92vw;white-space:nowrap;text-align:center'
link.target = '_blank'
link.rel = 'noopener'
let sponsor: { name: string; banner: number } | undefined
function show(q: any) {
  if (q.id !== id || !q.payment || !art[q.banner] || q.art !== art[q.banner]) throw Error('Invalid night')
  const name = 'Sponsored by ' + q.sponsor.slice(0, 6) + '…' + q.sponsor.slice(-4)
  sponsor = { name, banner: q.banner }
  link.href = server + '/booking/' + id
  link.textContent =
    name +
    ' · ' +
    q.bots +
    ' bots · ' +
    (q.status === 'paid'
      ? new Date(q.start * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : q.status) +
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
export async function registerNight(session: Session) {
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
  img.src = art[banner]
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const c = canvas.getContext('2d')!
  c.fillStyle = '#251333'
  c.fillRect(0, 0, 1024, 256)
  c.strokeStyle = '#fff0cc'
  c.lineWidth = 18
  c.strokeRect(0, 0, 1024, 256)
  c.drawImage(img, 16, 16, 224, 224)
  c.fillStyle = '#c5ff50'
  c.font = '72px "Lilita One",sans-serif'
  c.fillText('RIVALRY NIGHT', 252, 110, 730)
  c.fillStyle = '#fff0cc'
  c.font = 'bold 48px Nunito,sans-serif'
  c.fillText(name, 252, 188, 730)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const flag = new T.Mesh(new T.PlaneGeometry(10, 2.5), new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
  flag.position.set(-12, 4.6, 42)
  flag.rotation.y = Math.PI / 6
  world.add(flag)
}
