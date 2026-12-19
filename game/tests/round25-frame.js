// Production-compiled HUD driven by serialized local Rust test accounts.
// No wallet, transaction, network, external account, or simulated attestation.
import { Buffer } from 'buffer'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import '../src/style.css'
import '../src/online/online.css'
import '../src/ui/round14.css'
import '../src/ui/marketHud.css'
import '../src/ui/dialogs'
Object.assign(globalThis, { Buffer })
const { decodeRoom, decodeAvatar, decodeHome } = await import('@crasho/sdk')
const { Program } = await import('@coral-xyz/anchor')
const { PublicKey } = await import('@solana/web3.js')
const idl = (await import('../../backend/sdk/src/idl/crasho.json')).default
const { Game } = await import('../src/online/match')
const { arena } = await import('../src/online/arena')
const { hud, phoneSeal } = await import('../src/online/ui')
const { Sound } = await import('../src/audio')
const raw = await (await fetch('/frame.json')).json()
const program = new Program(idl, {})
const key = PublicKey.default
const read = (kind, decode) => raw[kind].map((buf) => decode(program, key, Buffer.from(buf, 'hex')))
const [r] = read('room', decodeRoom),
  homes = read('home', decodeHome),
  av = read('avatar', decodeAvatar)
const draw = await arena()
const g = new Game(
  { client: { er: { rpcEndpoint: location.origin } }, session: { token: key }, signature: '' },
  { seat: 0, room: key, erUrl: location.origin, players: [key] },
  draw,
  new Sound(),
)
Object.assign(g, { r, av, homes, lastUpdate: Date.now(), xy: av[0] })
const update = hud(g)
document.querySelector('#loading').remove()
const note = document.createElement('div')
note.style.cssText =
  'position:fixed;bottom:4px;z-index:9999;background:#261a38;color:white;padding:4px;font-size:12px;left:8px'
note.innerText = 'Local program test · no live room'
document.body.append(note)
g.siren(r.crashAt, !!r.crashMega, r.crashKind)
g.siren(r.crashAt, !!r.crashMega, r.crashKind)
window.renderFrame = (panel = '', yaw = 0) => {
  g.panel = panel
  g.yaw = yaw
  update()
  draw(r, homes, g.market, av, 0, g.xy, g.names, performance.now() / 1000, yaw, 0, g.goal?.at, 0, false)
}
window.renderFrame()
window.sealSpecimens = () => {
  // Fit-test typography separately. Never mark a local session as verified.
  const clock = document.querySelector('#net-clock')
  const host = document.querySelector('#net-play')
  const states = [undefined, false, 'sample']
  document.querySelector('#world').replaceChildren()
  document.querySelector('#labels').replaceChildren()
  host.replaceChildren()
  host.className = 'marketOn'
  host.style.cssText = 'background:#241833;color:white;display:block;text-align:center;padding-top:22px'
  host.innerText = 'Phone HUD · status label fit test'
  note.remove()
  const widths = []
  for (const [i, value] of states.entries()) {
    const node = clock.cloneNode(true)
    node.style.setProperty('top', 70 + i * 90 + 'px', 'important')
    const line = node.querySelector('.tee-state')
    line.innerHTML = phoneSeal(value)
    host.append(node)
    const range = document.createRange()
    range.selectNodeContents(line)
    const rect = range.getBoundingClientRect(),
      box = node.getBoundingClientRect()
    widths.push([
      line.textContent,
      rect.width,
      box.width,
      rect.left >= box.left && rect.right <= box.right,
    ])
  }
  return widths
}

// Project the real floor mesh at a reproducible left-edge camera angle.
// This separate component test has no HUD or room status.
window.floorSpecimen = async () => {
  const T = await import('three')
  const { makeHouse } = await import('../src/render/homes')
  const { measureLane } = await import('../src/ui/lane')
  document.body.replaceChildren()
  measureLane()
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.setSize(innerWidth, innerHeight)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100)
  scene.background = new T.Color(0x91dbff)
  scene.add(new T.HemisphereLight(0xd8efff, 0xffd89a, 2.3))
  const sun = new T.DirectionalLight(0xffe2b7, 2.2)
  sun.position.set(-4, 8, 4)
  scene.add(sun)
  const house = makeHouse(scene, 0, 0, 0x65baed)
  cam.position.set(2.6, 5.4, 23.5)
  cam.updateMatrixWorld()
  house.update(0, 1, 2, cam, true)
  const sign = house.root.children.find(
    (o) => o.geometry?.parameters?.width === 7.65 && o.geometry?.type === 'PlaneGeometry' && o.visible,
  )
  if (!sign) throw Error('Expected a visible, clamped floor sign')
  const x = (v) =>
    ((new T.Vector3(v, sign.position.y, sign.position.z).project(cam).x + 1) * innerWidth) / 2
  document.body.append(renderer.domElement)
  renderer.render(scene, cam)
  return [x(-3.825), x(sign.position.x - 3.825), x(sign.position.x + 3.825)]
}
