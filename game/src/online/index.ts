import { attestRoom } from './attest'
import { preferences } from '../ui/preferences'
import { PublicKey } from '@solana/web3.js'
import '@fontsource/lilita-one/latin-400.css'
import '@fontsource/nunito/latin-900.css'
import '../style.css'
import './online.css'
import '../ui/round14.css'
import '../ui/marketHud.css'
import '../ui/dialogs'
import { P, queueMessage } from '@crasho/sdk'
import nacl from 'tweetnacl'
import bs58 from 'bs58'
import { btn, icon, ico } from '../ui/icons'
import { face } from '../ui/hud'
import { restore, save, store } from '../save'
import { Sound } from '../audio'
import { ui, fill } from './ui'
import { arena } from './arena'
import { Game } from './match'
import {
  guest,
  connect,
  authorize,
  wallets,
  walletLabel,
  walletList,
  escape,
  server,
  reason,
  type Mode,
  type Access,
  type Match,
  type Identity,
  read,
} from './network'
import {
  attempts,
  delays,
  deadline,
  receipt,
  failedOpening,
  transient,
  wait,
  type RoomRecord,
} from './retry'
import { SponsorLimit } from './sponsor'
import { snapshot } from './snapshot'

export function start(mode: Mode) {
  const saved = restore()
  let listed = wallets()
  let socket: WebSocket | undefined,
    game: Game | undefined,
    cancelled = false,
    phase = 'wallet',
    probe = 0,
    attempt = 0,
    step = '',
    choice = '',
    identity: Identity | undefined,
    access: Access | undefined,
    stage: ReturnType<typeof arena> | undefined,
    assigned: Match | undefined,
    uncertainUntil = 0,
    launchError: Error | undefined
  const sound = new Sound()
  const settings = preferences(saved, sound, () => {})
  ui.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-go="preferences"]')) settings.open('settings')
    if ((e.target as HTMLElement).closest('[data-go="mute"]')) {
      store.prefs.mute = !store.prefs.mute
      sound.mix()
      save(saved)
    }
  })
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
      (content.includes('data-go="cancel"') ? '' : ico('cancel', 'Back to title', 'X')) +
      face(navigator.onLine ? hero : 1) +
      '<h2>' +
      title +
      '</h2>' +
      content +
      '</section></div>'
    // The wallet portrait may already be cached. A fully offline client
    // must still have a usable card when the image itself is unavailable.
    const portrait = ui.querySelector<HTMLImageElement>('#net-lobby > .face')!
    portrait.onerror = () => portrait.remove()
  }
  const choose = () => {
    phase = 'wallet'
    listed = wallets()
    const crew = mode === 'pvp' && new URLSearchParams(location.search).get('crew')
    const connected = sessionStorage.getItem('crasho.wallet')
    const selected = listed.findIndex((w) => w.name === connected)
    screen(
      new URLSearchParams(location.search).has('disconnected')
        ? 'Wallet disconnected'
        : crew
          ? 'Crew rematch'
          : 'Pick your wallet',
      '<p>' +
        (mode === 'bots' ? 'Solo vs 7 bots' : 'PvP') +
        ' · Solana devnet</p>' +
        (crew
          ? '<small>Public queue · Seats unreserved</small>' + btn('copyRematch', 'Copy invite')
          : mode === 'bots'
            ? '<small>Deliver or bank for Solo points · No WEN</small>'
            : '<small>WEN requires 2 qualifiers · Deliver or bank</small>') +
        (connected && selected >= 0
          ? btn('wallet:' + selected, escape(walletLabel(connected)), 'yellow')
          : '') +
        btn('guest', icon('Rocket') + 'Play as guest', 'lime') +
        btn('connect', icon('Wallet') + 'Connect wallet'),
      1,
    )
  }
  const error = async (e: unknown) => {
    if (cancelled) return
    clearInterval(probe)
    phase = 'error'
    game?.stop()
    socket?.close()
    const limit = SponsorLimit.from(e)
    const raw = limit?.detail ?? (e instanceof Error ? e.message : String(e))
    if (cancelled) return
    const detail = [
      step,
      'Attempt ' + attempt + ' of ' + attempts,
      raw.replace(/token=[^&\s]+/gi, 'token=…'),
    ].join(' · ')
    screen(
      limit ? 'Free rooms used' : 'Can’t join',
      '<p role="alert" class="net-error">' +
        (limit ? 'Online limit' : navigator.onLine ? 'Room unavailable' : 'Offline') +
        '</p>' +
        (limit ? btn('practice', icon('Play') + 'Practice', 'lime') : '') +
        btn('retry', icon('RotateCw') + 'Retry', limit ? '' : 'lime') +
        (limit ? btn('connect', 'Connect wallet') : btn('back', 'Choose another wallet')) +
        btn('cancel', 'Back to title') +
        '<details><summary>Details</summary><small>' +
        escape(detail) +
        '</small></details>',
      2,
    )
  }
  choose()
  ui.onclick = (e) => {
    const a = (e.target as Element).closest('button')?.dataset.go
    if (a === 'copyRematch') {
      const button = (e.target as Element).closest('button')!
      const invite = new URL(location.pathname, location.origin)
      const params = new URLSearchParams(location.search)
      for (const k of ['online', 'crew', 'invite']) {
        const value = params.get(k)
        if (value && /^[a-zA-Z0-9_-]{1,64}$/.test(value)) invite.searchParams.set(k, value)
      }
      if (!navigator.clipboard) button.textContent = 'Copy unavailable'
      else
        void navigator.clipboard.writeText(invite.href).then(
          () => (button.textContent = 'Copied'),
          () => (button.textContent = 'Copy unavailable'),
        )
    }
    if (a === 'cancel') back()
    if (a === 'practice' && phase === 'error') location.replace('?practice')
    if (a === 'retry' && phase === 'error') void begin()
    if (a === 'connect') {
      phase = 'wallet'
      const w = (listed = wallets())
      screen(
        'Connect wallet',
        w.length
          ? walletList(
              w.map((v, i) => btn('wallet:' + i, icon('Wallet') + escape(walletLabel(v.name)), 'lime')),
            ) + btn('back', 'Back')
          : '<p>Wallet unavailable</p>' + btn('back', 'Back'),
      )
    }
    if (a === 'back') choose()
    if ((a === 'guest' || a?.startsWith('wallet:')) && phase === 'wallet') {
      sound.start()
      choice = a
      identity = undefined
      access = undefined
      void begin()
    }
  }

  // A title selection applies to this entry only. Never retry a rejected consent automatically.
  const picked = sessionStorage.getItem('crasho.picked')
  sessionStorage.removeItem('crasho.picked')
  if (picked && !location.search.includes('disconnected')) {
    const i = listed.findIndex((w) => w.name === picked)
    if (picked === 'guest' || i >= 0)
      ui.querySelector<HTMLButtonElement>(
        '[data-go="' + (picked === 'guest' ? 'guest' : 'wallet:' + i) + '"]',
      )?.click()
  }
  let elapsedTimer = 0
  function showRoster(players: number, bots: number) {
    phase = 'opening'
    progress('Waiting for Solana confirmation')
    fill(
      'net-seats',
      icon('Users') +
        players +
        (players === 1 ? ' human' : ' humans') +
        ' · ' +
        icon('Bot') +
        bots +
        (bots === 1 ? ' bot' : ' bots'),
    )
  }
  function progress(text: string, detail = '') {
    step = text
    fill('net-attempt', attempt > 1 ? attempt + '/' + attempts : '')
    const title = ui.querySelector('#net-lobby h2')
    if (title)
      title.textContent =
        phase === 'opening' || text.startsWith('Opening room')
          ? 'Opening room'
          : phase === 'join'
            ? 'Joining room'
            : phase === 'queue' || text.startsWith('Queue position')
              ? 'Finding runners'
              : 'Getting ready'
    fill('net-status', escape(text) + (detail ? '<small>' + escape(detail) + '</small>' : ''))
  }
  function closeTicket() {
    clearInterval(probe)
    socket?.close()
    socket = undefined
  }
  async function begin() {
    phase = 'auth'
    const started = performance.now()
    clearInterval(elapsedTimer)
    elapsedTimer = window.setInterval(() => {
      const el = document.getElementById('waitTime')
      if (!el || cancelled) return clearInterval(elapsedTimer)
      el.textContent = Math.floor((performance.now() - started) / 1000) + 's'
    }, 500)
    for (attempt = 1; attempt <= attempts && !cancelled; attempt++) {
      launchError = undefined
      screen(
        'Finding runners',
        '<small id="net-attempt"></small><p id="net-status" role="status"></p><div class="net-loader"></div><small>Devnet · <time id="waitTime">0s</time></small><div id="net-seats"></div><small role="status" id="entryTEE"></small>' +
          btn('cancel', 'Cancel'),
      )
      try {
        progress('Connecting your wallet')
        const index = Number(choice.split(':')[1])
        identity ??=
          choice === 'guest'
            ? guest()
            : await connect(listed[index], () => {
                cancelled = true
                closeTicket()
                game?.stop()
                location.replace('?online=' + mode + '&disconnected')
              })
        if (cancelled) return
        access ??= await authorize(identity, progress)
        if (cancelled) return
        if (choice === 'guest') {
          sessionStorage.removeItem('crasho.owner')
          sessionStorage.removeItem('crasho.wallet')
        } else {
          sessionStorage.setItem('crasho.owner', String(identity.owner))
          sessionStorage.setItem('crasho.wallet', identity.wallet!)
        }
        const m = await findRoom(access)
        if (cancelled) return
        if (m.mode !== mode) throw Error('Matchmaker returned the wrong room mode.')
        if (
          m.baseUrl !== access.health.baseUrl ||
          m.erUrl.split('?')[0] !== access.health.erUrl.split('?')[0]
        )
          throw Error('Server changed networks during the match.')
        assigned = m
        phase = 'join'
        progress('Checking seat ' + m.seat + ' in room #' + m.roomId)
        fill('entryTEE', 'TEE pending')
        const check = attestRoom(access.client.er.rpcEndpoint, new PublicKey(m.room)).catch(
          () => false as const,
        )
        void check.then((result) => {
          if (assigned === m && !cancelled) fill('entryTEE', result ? 'TEE verified' : 'TEE failed')
        })
        stage ??= arena().catch((e) => {
          stage = undefined
          throw e
        })
        const draw = await stage
        const until = Date.now() + 65000
        while (!cancelled) {
          if (launchError) throw launchError
          const state = await deadline(
            snapshot(access.client, access.session.owner, m),
            8500,
            'Reading delegated accounts',
          )
          if (cancelled) return
          if (launchError) throw launchError
          if (state.r.status === 'live' && state.r.winner === 254) {
            game = new Game(access, m, draw, sound, check)
            game.start(state)
            phase = 'play'
            const music = setInterval(() => {
              if (cancelled || game?.ended) return clearInterval(music)
              if (game?.live && !game.pendingEnd) {
                sound.schedule()
                sound.mix()
              }
            }, 40)
            void follow(game)
            return
          }
          if (state.r.status === 'ended' || state.r.status === 'settled')
            throw Error('This room has ended.')
          if (Date.now() > until) throw Error('Rollup start timed out.')
          progress('Room #' + m.roomId + ' delegated', 'Waiting for start')
          await wait(800)
        }
      } catch (e) {
        closeTicket()
        if (cancelled) return
        const failure = SponsorLimit.from(launchError) ?? SponsorLimit.from(e) ?? e
        if (!transient(failure) || attempt === attempts) return error(failure)
        const delay = delays[attempt - 1]
        progress('Retry')
        await wait(delay)
      }
    }
  }

  async function findRoom(access: Access): Promise<Match> {
    const owner = String(access.session.owner)
    progress('Checking for your seat')
    // A ticket can be accepted just before the socket closes. /rooms lists
    // rooms after delegation, so allow time for the missing assignment to appear.
    let history: RoomRecord[]
    let otherRoom: RoomRecord | undefined
    do {
      const { live, recent }: { live: RoomRecord[]; recent: RoomRecord[] } = await read('/rooms')
      if (cancelled) throw Error('Cancelled')
      history = recent
      otherRoom = live.find(
        (r) =>
          !r.error &&
          r.players.includes(owner) &&
          r.mode !== mode &&
          ['delegated', 'live'].includes(r.status),
      )
      const existing = live.find(
        (r) =>
          !r.error &&
          r.players.includes(owner) &&
          r.mode === mode &&
          ['delegated', 'live'].includes(r.status),
      )
      if (existing) {
        const seat = existing.players.indexOf(owner)
        uncertainUntil = 0
        return {
          roomId: existing.id,
          room: existing.room,
          seat,
          players: existing.players,
          mode,
          avatar: String(P.avatar(P.room(existing.id), seat)),
          home: String(P.home(access.session.owner)),
          erUrl: access.health.erUrl,
          baseUrl: access.health.baseUrl,
        }
      }
      if (assigned) {
        const failed = recent.find((r) => r.id === assigned?.roomId && r.room === assigned.room)
        if (!failed) return assigned
        assigned = undefined
        if (failed.error) throw Error('Room failed: ' + failed.error)
      }
      if (Date.now() >= uncertainUntil) break
      progress('Looking for the room after a lost connection', 'Waiting for delegation')
      await wait(2000)
    } while (!cancelled)
    if (cancelled) throw Error('Cancelled')
    // Don't open a replacement while the server is recovering a failed room.
    // A failed delegation leaves the Home bound until the host aborts and
    // releases it. Waiting is not a queue attempt. Keep the same session and
    // never interpret a missing read of a previously bound Home as release.
    const startedWaiting = Date.now()
    let bound = false
    while (!cancelled) {
      const home = await deadline(
        access.client.home(P.home(access.session.owner)),
        8000,
        'Checking Home',
      )
      if (!home) {
        if (bound) throw Error('Home read not ready. Checking again.')
        break
      }
      if (!home.owner.equals(access.session.owner)) throw Error('Home owner mismatch.')
      // The matchmaker holds the other mode's seat until release and reports our queue position.
      if (home.inRoom.equals(PublicKey.default) || String(home.inRoom) === otherRoom?.room) break
      bound = true
      const failed = failedOpening(history, String(home.inRoom), owner)
      const elapsed = Math.floor((Date.now() - startedWaiting) / 1000)
      if (failed) {
        if (elapsed >= 90)
          throw Error(
            'Room #' +
              failed.id +
              ' never started. Your Home is returning. If it stays stuck, open My Base for rescue.',
          )
        progress(
          'Room #' + failed.id + ' failed to open',
          'Waiting for the host to release your Home · ' + elapsed + 's',
        )
      } else {
        if (elapsed >= 12) throw Error('Home is already in a room. Waiting for release.')
        progress('Waiting for the previous room to release your Home')
      }
      await wait(2000)
    }
    if (cancelled) throw Error('Cancelled')
    phase = 'queue'
    progress('Connecting to matchmaking')
    return new Promise<Match>((resolve, reject) => {
      const ws = (socket = new WebSocket(server.replace(/^http/, 'ws') + '/mm'))
      let roster: string[] | undefined
      let consentRequested = false
      let sent = false,
        matched = false
      const fail = (e: unknown) => {
        clearTimeout(timer)
        if (socket !== ws || cancelled) return
        clearInterval(probe)
        if (sent && !matched) uncertainUntil = Date.now() + 22000
        reject(e)
      }
      const timeout = () => fail(Error('Matchmaking timed out.'))
      let timer = window.setTimeout(timeout, 10000)
      ws.onopen = () => {
        if (socket !== ws || cancelled) return
        ws.send(
          JSON.stringify({
            type: 'queue',
            mode,
            wallet: owner,
            signer: String(access.session.signer.publicKey),
            name: 'Degen',
          }),
        )
        sent = true
      }
      ws.onerror = ws.onclose = () => fail(Error('Matchmaking WebSocket disconnected.'))
      ws.onmessage = (event) => {
        if (socket !== ws || cancelled) return
        try {
          const msg = JSON.parse(event.data)
          clearTimeout(timer)
          if (msg.type === 'raid' && game) {
            game.challenge = msg.seat < 0 ? undefined : msg
          } else if (msg.type === 'error') {
            sent = false
            uncertainUntil = 0
            launchError = SponsorLimit.from(msg.message) ?? Error(msg.message)
            if (game) {
              game.offline = true
              game.toast(reason(launchError), 'deny')
            } else {
              assigned = undefined
              fail(launchError)
            }
          } else if (msg.type === 'challenge' && !matched) {
            const s = access.session
            const signature = bs58.encode(
              nacl.sign.detached(
                queueMessage(s.owner, s.signer.publicKey, mode, msg.nonce),
                s.signer.secretKey,
              ),
            )
            ws.send(JSON.stringify({ type: 'proof', signature }))
            timer = window.setTimeout(timeout, 20000)
            progress('Verifying your session')
          } else if (msg.type === 'join' && matched && roster && !consentRequested) {
            consentRequested = true
            timer = window.setTimeout(timeout, 115000)
            progress('Confirming your seat on Solana')
            void access.client
              .signJoin(access.session, msg, new PublicKey(access.health.host), mode, roster)
              .then((signature) => {
                if (socket === ws && !cancelled && ws.readyState === WebSocket.OPEN) {
                  localStorage.setItem('crasho.home.' + owner, '1')
                  ws.send(JSON.stringify({ type: 'consent', signature }))
                }
              })
              .catch(fail)
          } else if (msg.type === 'phase' && matched) {
            timer = window.setTimeout(timeout, 115000)
            progress('Opening room', msg.status)
          } else if (msg.type === 'queued') {
            timer = window.setTimeout(timeout, 55000)
            progress(
              Number.isInteger(msg.position) ? 'Queue position #' + msg.position : 'Finding runners',
              msg.blocked
                ? 'Waiting for the room on this wallet or network to finish'
                : mode === 'pvp'
                  ? 'Looking for humans'
                  : 'Calling the bots',
            )
          } else if (msg.type === 'matched' && !matched) {
            roster = msg.players
            matched = true
            uncertainUntil = Date.now() + 95000
            timer = window.setTimeout(timeout, 115000)
            showRoster(msg.players.length, Number(msg.bots))
            let busy = false,
              known: number | undefined
            probe = window.setInterval(async () => {
              if (busy) return
              busy = true
              try {
                const id = known ?? Number((await access.client.config()).rooms.toString()) - 1
                if (id < 0) return
                const r = await access.client.room(P.room(id), 'base')
                if (
                  socket === ws &&
                  phase === 'opening' &&
                  r &&
                  (r.status === 'open' || r.status === 'seeded') &&
                  r.mode === mode &&
                  r.humans === msg.players.length &&
                  msg.players.every((p: string, i: number) => p === String(r.players[i]))
                ) {
                  known = id
                  progress(
                    'Room #' + id + ' on Solana',
                    r.status === 'open' ? 'Waiting for the VRF seed' : 'Waiting for rollup delegation',
                  )
                }
              } catch {
                /* Keep the last verified step until the socket reports a result. */
              } finally {
                busy = false
              }
            }, 1200)
          } else if (msg.type === 'match') {
            clearInterval(probe)
            uncertainUntil = 0
            sent = false
            resolve(msg)
          } else if (msg.type === 'over' && game && msg.roomId === game.m.roomId) {
            if (!game.ended) void game.readFinal().then(() => game?.finish(msg))
            else game.finish(msg)
          } else throw Error('Unexpected matchmaking response.')
        } catch (e) {
          fail(e)
        }
      }
    })
  }

  // /mm has no subscribe-only operation. Requeueing would create a new room.
  // Follow the same id over HTTP if the ticket socket vanished or missed the bell.
  async function follow(g: Game) {
    const stopAt = (g.r.endsAt + 300) * 1000
    while (!cancelled && !g.over && Date.now() < stopAt) {
      if (socket?.readyState !== WebSocket.OPEN || g.ended || g.pendingEnd) {
        try {
          const { live, recent } = await read('/rooms')
          if (cancelled || g.over) return
          const final = receipt(recent, g.m.roomId, g.m.room, g.seat, String(g.access.session.owner))
          if (final) {
            if (!g.ended) await g.readFinal()
            g.finish(final)
            return
          }
          g.offline = !live.some((r: RoomRecord) => r.id === g.m.roomId && r.room === g.m.room)
          const failed = recent.find(
            (r: RoomRecord) => r.id === g.m.roomId && r.room === g.m.room && r.error,
          )
          if (failed && (g.ended || g.pendingEnd)) {
            fill('settlement', 'Settlement unconfirmed')
            return
          }
        } catch {
          g.offline = true
        }
      }
      await wait(g.ended || g.pendingEnd ? 2500 : 5000)
    }
    if (!cancelled && !g.over) fill('settlement', 'Settlement unconfirmed')
  }
  addEventListener('pagehide', () => {
    cancelled = true
    game?.stop()
    closeTicket()
  })
}
