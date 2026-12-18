import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import '../style.css'
import './online.css'
import { P } from '@crasho/sdk'
import { btn, icon, ico } from '../ui/icons'
import { face } from '../ui/hud'
import { restore } from '../save'
import { Sound } from '../audio'
import { ui, fill } from './ui'
import { arena } from './arena'
import { Game } from './match'
import {
  guest,
  connect,
  authorize,
  wallets,
  address,
  escape,
  server,
  reason,
  type Mode,
  type Access,
} from './network'
import { names } from '../game/state'

export function start(mode: Mode) {
  restore()
  const connected = sessionStorage.getItem('crasho.wallet')
  let socket: WebSocket | undefined,
    game: Game | undefined,
    cancelled = false,
    phase = 'wallet',
    probe = 0
  const sound = new Sound()
  const modeTitle = mode === 'bots' ? 'Solo vs 7 bots' : 'Play online · PvP'
  const back = () => {
    cancelled = true
    clearInterval(probe)
    game?.stop()
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'leave' }))
    socket?.close()
    location.replace(location.pathname)
  }
  const screen = (title: string, content: string, hero = 6) => {
    ui.innerHTML =
      '<div class="net-screen lobby"><section class="net-card" id="net-lobby">' +
      ico('cancel', 'Back to title', 'X') +
      face(hero) +
      '<div class="net-eyebrow">' +
      modeTitle +
      ' · DEVNET</div><h2>' +
      title +
      '</h2>' +
      content +
      '</section></div>'
  }
  const choose = () => {
    phase = 'wallet'
    screen(
      'Pick your wallet',
      '<p>One signature. The server pays the fees.<br>Every move runs on MagicBlock.</p>' +
        (connected
          ? btn(
              'wallet:' + wallets().findIndex((w) => w.name === connected),
              'Continue with ' + escape(connected),
              'yellow',
            )
          : '') +
        btn('guest', icon('Rocket') + 'Play as guest', 'lime') +
        '<small>Guest wallet - devnet, no real money</small>' +
        btn('connect', icon('Wallet') + 'Connect wallet') +
        '<small>Phantom or Solflare · Solana devnet</small>',
      1,
    )
  }
  const error = (e: unknown) => {
    if (cancelled) return
    clearInterval(probe)
    if (game?.live || game?.ended) {
      game.offline = true
      if (game.ended || game.pendingEnd) fill('settlement', escape(reason(e)))
      else game.toast(reason(e), 'deny')
      return
    }
    phase = 'error'
    game?.stop()
    socket?.close()
    screen(
      'Can’t join',
      '<p class="net-error">' +
        escape(reason(e)) +
        '</p>' +
        btn('retry', icon('RotateCw') + 'Retry', 'lime') +
        btn('cancel', 'Back to title'),
      2,
    )
  }
  choose()
  ui.onclick = (e) => {
    const a = (e.target as Element).closest('button')?.dataset.go
    if (a === 'cancel') back()
    if (a === 'retry') location.reload()
    if (a === 'connect') {
      const w = wallets()
      screen(
        'Connect wallet',
        w.length
          ? w.map((v, i) => btn('wallet:' + i, icon('Wallet') + escape(v.name), 'lime')).join('') +
              btn('back', 'Back')
          : '<p>No devnet wallet found. Enable Phantom or Solflare, or use a guest wallet.</p>' +
              btn('back', 'Back'),
      )
    }
    if (a === 'back') choose()
    if ((a === 'guest' || a?.startsWith('wallet:')) && phase === 'wallet') {
      sound.start()
      phase = 'auth'
      screen(
        'Starting session',
        '<p>Waiting for the sponsored signature and Solana confirmation…</p><div class="net-loader"></div>' +
          btn('cancel', 'Cancel'),
      )
      void (async () => {
        const identity = a === 'guest' ? guest() : await connect(Number(a.split(':')[1]))
        const access = await authorize(identity)
        if (a === 'guest') {
          sessionStorage.removeItem('crasho.owner')
          sessionStorage.removeItem('crasho.wallet')
        } else {
          sessionStorage.setItem('crasho.owner', String(identity.owner))
          sessionStorage.setItem('crasho.wallet', wallets()[Number(a!.split(':')[1])].name)
        }
        if (cancelled) return
        queue(access)
      })().catch(error)
    }
  }
  function queue(access: Access) {
    const { session, client } = access
    phase = 'queue'
    screen(
      'Finding runners',
      '<p id="net-status">Connecting to matchmaking…</p><div id="candles"></div><div id="net-seats"></div>' +
        btn('cancel', 'Cancel'),
    )
    const ws = (socket = new WebSocket(server.replace(/^http/, 'ws') + '/mm'))
    const stage = arena()
    stage.catch(error)
    ws.onopen = () =>
      ws.send(JSON.stringify({ type: 'queue', mode, wallet: String(session.owner), name: 'Degen' }))
    ws.onerror = () => error(Error('Game server offline'))
    ws.onclose = () => {
      if (!cancelled && phase !== 'error' && !game?.over) error(Error('Game server offline'))
    }
    ws.onmessage = async (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'error') {
          if (game?.pendingEnd) game.stop()
          throw Error(msg.message)
        }
        const chart = (stage: number) =>
          fill(
            'candles',
            ['Queued', 'Open', 'VRF', 'Rollup', 'Live']
              .map(
                (s, i) =>
                  '<div class="' +
                  (stage >= i ? 'lit' : '') +
                  '"><i style="height:' +
                  (12 + i * 8) +
                  'px"></i>' +
                  s +
                  '</div>',
              )
              .join(''),
          )
        if (msg.type === 'queued') chart(0)
        if (msg.type === 'queued')
          fill(
            'net-status',
            'Queue position #' +
              msg.position +
              ' · ' +
              (mode === 'pvp' ? 'Looking for humans…' : 'Calling the bots…'),
          )
        if (msg.type === 'matched') {
          phase = 'opening'
          const steps = [
            'Opening room on Solana',
            'Seeding with MagicBlock VRF',
            'Delegating to the rollup',
          ]
          const progress = (n: number) =>
            fill(
              'net-status',
              steps
                .map(
                  (s, i) =>
                    '<span class="' +
                    (i === n ? 'active' : '') +
                    '">' +
                    (i < n ? '✓ ' : i === n ? '● ' : '○ ') +
                    s +
                    '</span>',
                )
                .join(''),
            )
          chart(1)
          progress(0)
          fill(
            'net-seats',
            '<b>' +
              msg.players.length +
              (msg.players.length === 1 ? ' player' : ' players') +
              ' found · ' +
              msg.bots +
              ' bots</b><br>' +
              msg.players
                .map((p: string) =>
                  address(
                    p,
                    p === String(session.owner)
                      ? 'You · ' + p.slice(0, 5) + '…'
                      : 'Degen · ' + p.slice(0, 5) + '…',
                  ),
                )
                .join(' · ') +
              '<small>' +
              names.slice(1, msg.bots + 1).join(' · ') +
              '</small>',
          )
          // The server batches opening/seed/delegation into one message. Observe the
          // candidate PDA on Solana and only advance if this exact seat list matches.
          let busy = false,
            known: number | undefined
          probe = window.setInterval(async () => {
            if (busy) return
            busy = true
            try {
              const id = known ?? Number((await client.config()).rooms.toString()) - 1
              if (id < 0) return
              const r = await client.room(P.room(id), 'base')
              if (
                phase === 'opening' &&
                r &&
                r.humans === msg.players.length &&
                msg.players.every((p: string, i: number) => p === String(r.players[i]))
              ) {
                known = id
                chart(r.status === 'open' ? 2 : 3)
                progress(r.status === 'open' ? 1 : 2)
              }
            } catch {
            } finally {
              busy = false
            }
          }, 700)
        }
        if (msg.type === 'match') {
          clearInterval(probe)
          chart(3)
          phase = 'join'
          fill('net-status', 'Delegated · Waiting for the first crank…')
          if (
            msg.baseUrl !== access.health.baseUrl ||
            msg.erUrl.split('?')[0] !== access.health.erUrl.split('?')[0]
          )
            throw Error('Server changed networks during the match.')
          game = new Game(access, msg, await stage, sound)
          await game.start()
          if (!game.live && !game.ended)
            fill('net-status', 'Delegated · Waiting for the rollup to start…')
          phase = 'play'
          setInterval(() => {
            if (game?.live && !game.pendingEnd) {
              sound.schedule()
              sound.mix()
            }
          }, 40)
        }
        if (msg.type === 'over' && game && msg.roomId === game.m.roomId) {
          if (!game.ended) await game.readFinal()
          game.finish(msg)
        }
      } catch (e) {
        error(e)
      }
    }
  }
  addEventListener('pagehide', () => {
    cancelled = true
    game?.stop()
    socket?.close()
  })
}
