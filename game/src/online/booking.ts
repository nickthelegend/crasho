import { Buffer } from 'buffer'
import { fund, nightKey, refundNight } from '../../../backend/sdk/src/night.ts'
import { nightBanner } from '../../../backend/sdk/src/banner.ts'
import { Connection, PublicKey } from '@solana/web3.js'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import { btn, ico, icon } from '../ui/icons'
import { connect, escape, read, reason, server, walletLabel, wallets } from './network'

export const treasury =
  import.meta.env.VITE_CRASHO_TREASURY || 'BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx'
const price = 10_000_000
export const art = ['/art/creature-01-bonkcussion.webp', '/art/creature-02-hat-wif-no-dog.webp']
export const hashes = [
  '4a3eb476e56b3b1f86b28e3c185638be602494b5ff04268fe5adc445d2f3d3ca',
  '039eace82058bd8bb6332b4f2d00c7326e48b5f92d18197e7077e19d1e53ce3c',
]
const key = 'crasho.heist.receipt'
export async function bookingRequest(body: object) {
  const r = await fetch(server + '/booking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Booking unavailable')
  return data
}
function localDate(ms: number) {
  const d = new Date(ms)
  return new Date(ms - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export function openBooking(): void {
  const root = document.getElementById('dialog')!
  const sheet = document.createElement('section')
  sheet.className = 'net-pop'
  sheet.innerHTML =
    '<article><header>Host a heist' +
    ico('dismissNight', 'Close', 'X') +
    '</header><div class="net-scroll stage26" style="padding-inline:14px"></div></article>'
  root.replaceChildren(sheet)
  const body = sheet.querySelector<HTMLElement>('.net-scroll')!
  const crews = ['Bonk Club', 'Hat Crew', 'Street Kings', 'Moon Crew']
  let renews: string | undefined
  let pair = false,
    crew = crews[0]
  let selected = 0,
    time = localDate(Date.now() + 900000),
    busy = false
  let saved = JSON.parse(localStorage.getItem(key) || 'null') as { id: string; signature: string } | null
  const list = wallets()
  const display = (html: string) => {
    body.innerHTML =
      '<strong>Devnet test · No monetary value</strong>' + html + '<output aria-live="polite"></output>'
  }
  const offer = () => {
    display(
      '<div style="position:sticky;top:0;z-index:1;background:#281736;padding:5px">0.01 devnet SOL per date · <a href="' +
        escape(server + '/order') +
        '" target="_blank" rel="noopener">$79 pilot ↗</a></div>' +
        (renews ? '<p>New series linked to ' + escape(renews.slice(0, 8)) + '</p>' : '') +
        '<div id="night-preview"></div><label>Crew <select id="night-crew">' +
        crews.map((c) => '<option ' + (c === crew ? 'selected' : '') + '>' + c + '</option>').join('') +
        '</select></label>' +
        '<div style="display:flex;gap:10px;justify-content:center">' +
        art
          .map((src, i) =>
            btn(
              'art' + i,
              '<img width="76" height="76" style="object-fit:contain" alt="' +
                ['Bonkcussion', 'Hat Wif No Dog'][i] +
                '" src="' +
                src +
                '">' +
                (selected === i ? icon('Check') : ''),
              selected === i ? 'lime' : '',
            ),
          )
          .join('') +
        '</div>' +
        '<label>' +
        icon('CalendarDays') +
        ' <input aria-label="Local start time" style="max-width:85%;font:inherit" type="datetime-local" min="' +
        localDate(Date.now() + 360000) +
        '" max="' +
        localDate(Date.now() + 604800000) +
        '" value="' +
        time +
        '"></label>' +
        '<div>' +
        icon('Users') +
        ' 4–8 ' +
        icon('Bot') +
        ' 0–4 · One five-minute room per date · ' +
        escape(Intl.DateTimeFormat().resolvedOptions().timeZone) +
        '</div>' +
        '<label><input type="checkbox" id="night-pair" ' +
        (pair ? 'checked' : '') +
        '> Add a second date exactly seven days later</label>' +
        '<small>Free entry. Each payment stays in program escrow. Release needs four joined, settled play, one delivery or qualifying steal and two signed browser reports. Anyone can refund unreleased principal 20 minutes after the scheduled start. Network fees and receipt rent are extra.</small>' +
        btn('chooseNight', icon('Wallet') + (pair ? ' 0.02 SOL' : ' 0.01 SOL'), 'wide lime') +
        btn('findNight', 'My bookings', 'wide') +
        '<a target="_blank" rel="noopener" href="' +
        escape(server + '/order') +
        '">$79 two-date pilot ↗</a>',
    )
    const img = new Image(),
      mount = body.querySelector<HTMLElement>('#night-preview')!
    img.onload = () => {
      const sign = nightBanner({ img, name: crew })
      sign.style.width = 'min(300px,100%)'
      mount.replaceChildren(sign)
    }
    img.src = art[selected]
  }
  const invite = (id: string) => location.origin + '/?online=pvp&night=' + id
  async function status() {
    const { id, signature } = saved!
    if (!/^[a-f0-9]{32}$/.test(id)) throw Error('Invalid booking')
    const url = '/booking/' + id
    display('<div>Checking finalization…</div>' + btn('refreshNight', 'Refresh', 'wide'))
    let q = await read(url)
    if (!q.payment) {
      try {
        await bookingRequest({ action: 'verify', id, signature })
      } catch (e) {
        display(
          '<p>' +
            escape(reason(e)) +
            '</p>' +
            btn('refreshNight', 'Check payment', 'wide lime') +
            '<small>Keep this receipt. Do not pay again.</small><code style="overflow-wrap:anywhere">' +
            escape(signature) +
            '</code>',
        )
        return
      }
      q = await read(url)
    }
    if (q.payment !== signature) throw Error('Receipt mismatch')
    display(
      '<b>' +
        escape(q.sponsoredBy) +
        '</b><div>' +
        escape(q.status) +
        ' · ' +
        escape(new Date(q.start * 1000).toLocaleString()) +
        '</div><div>' +
        icon('Users') +
        ' ' +
        (q.started
          ? Number(q.kpis.joins) + ' joined · ' + Number(q.bots) + ' bots'
          : q.status.startsWith('refund')
            ? 'Did not start'
            : Number(q.registered) +
              ' RSVPs · ' +
              Number(q.ready) +
              ' ready · ' +
              Number(q.waitlist) +
              ' waiting') +
        '</div>' +
        (q.status === 'paid'
          ? btn('copyNight', icon('Copy') + ' Invite', 'wide lime') +
            '<input readonly aria-label="Invite" value="' +
            escape(invite(id)) +
            '">'
          : '') +
        '<a target="_blank" rel="noopener" href="' +
        escape(server + '/recap/' + id) +
        '">Public recap ↗</a>' +
        (q.mate
          ? '<a target="_blank" rel="noopener" href="' +
            escape(invite(q.mate.id)) +
            '">Other date · ' +
            escape(new Date(q.mate.start * 1000).toLocaleString()) +
            ' ↗</a>'
          : '') +
        (q.escrow && q.deadline <= Date.now() / 1000 && !['delivered', 'refunded'].includes(q.status)
          ? list
              .map((w, i) => btn('refundNight' + i, 'Refund via ' + escape(walletLabel(w.name))))
              .join('')
          : '') +
        btn('refreshNight', 'Refresh', 'wide') +
        btn('findNight', 'My bookings', 'wide') +
        btn('anotherNight', 'New booking', 'wide'),
    )
  }
  async function pay(index: number) {
    const start = Date.parse(time) / 1000,
      banner = selected
    const user = await connect(list[index], undefined, true)
    const sponsor = String(user.owner)
    const q = await bookingRequest({ action: 'quote', sponsor, banner, start, pair, crew, renews })
    const text = [
      'CRASHO night',
      q.id,
      start,
      hashes[banner],
      q.issued,
      q.expires,
      sponsor,
      treasury,
      price,
      'v2',
      q.pair ?? '-',
      crew.replaceAll(' ', '_'),
      0,
      '4-8/1-attended/2-browser/1200s',
      ...(renews ? [renews] : []),
    ].join(' ')
    const signature = q.memo.split(' ').at(-1)
    const memo = text + ' ' + signature
    if (
      !nacl.sign.detached.verify(
        Buffer.from(text),
        bs58.decode(signature),
        new PublicKey(treasury).toBytes(),
      )
    )
      throw Error('Unsigned booking terms')
    if (
      !/^[a-f0-9]{32}$/.test(q.id) ||
      q.renews !== renews ||
      q.rehearsal !== false ||
      q.crew !== crew.replaceAll(' ', '_') ||
      q.series !== q.id ||
      q.escrow !== String(nightKey(q)) ||
      q.deadline !== start + 1200 ||
      q.first !== start ||
      !!q.pair !== pair ||
      (pair && (!/^[a-f0-9]{32}$/.test(q.pair) || q.pair === q.id)) ||
      q.start !== start ||
      q.price !== price ||
      q.sponsor !== sponsor ||
      q.cap !== 1 ||
      q.treasury !== treasury ||
      q.digest !== hashes[banner] ||
      q.banner !== banner ||
      q.art !== art[banner] ||
      q.memo !== memo ||
      !(q.expires > Date.now() / 1000 && q.expires <= q.issued + 240)
    )
      throw Error('Unexpected quote')
    const rpc = new Connection('https://rpc.magicblock.app/devnet', 'confirmed')
    if ((await rpc.getGenesisHash()) !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
      throw Error('Wrong network')
    const tx = fund(q)
    tx.feePayer = user.owner
    tx.recentBlockhash = (await rpc.getLatestBlockhash()).blockhash
    const expected = tx.serializeMessage()
    if (!sheet.isConnected) return
    const signed = await user.sign(tx)
    if (!expected.equals(signed.serializeMessage()) || !signed.verifySignatures())
      throw Error('Payment changed')
    if (Date.now() / 1000 > q.expires - 25) throw Error('Quote expired. Request another quote.')
    saved = { id: q.id, signature: bs58.encode(signed.signature!) }
    localStorage.setItem(key, JSON.stringify(saved))
    display('<p>Confirming devnet escrow…</p>' + btn('refreshNight', 'Refresh', 'wide'))
    localStorage.setItem(key + '.' + q.id, JSON.stringify(saved))
    await bookingRequest({ action: 'intent', ...saved })
    try {
      await rpc.sendRawTransaction(signed.serialize())
    } catch {
      display(
        '<p>Broadcast uncertain. Checking the signed receipt. Do not pay again.</p>' +
          btn('refreshNight', 'Check payment', 'wide'),
      )
    }
    for (let i = 0; i < 24; i++) {
      try {
        await bookingRequest({ action: 'verify', ...saved })
        break
      } catch (e) {
        if (!String(e).includes('Awaiting finalization')) break
      }
      await new Promise((r) => setTimeout(r, 1500))
    }
    await status()
  }
  let organizer: Awaited<ReturnType<typeof connect>> | undefined
  let orders: {
    id: string
    payment: string
    start: number
    status: string
    mate?: { status: string }
    rehearsal?: boolean
    connected: string[]
    priority: string[]
    registeredOwners: string[]
    blocked: string[]
    selected: string[]
  }[] = []
  const fail = (e: unknown) => {
    body.querySelector('output')!.textContent = reason(e)
  }
  sheet.onclick = async (e) => {
    e.stopPropagation()
    const a = (e.target as Element).closest('button')?.dataset.go
    if (a === 'dismissNight') {
      sheet.remove()
      return
    }
    if (!a || busy) return
    busy = true
    try {
      if (a.startsWith('refundNight') && saved) {
        const q = await read('/booking/' + saved.id)
        const user = await connect(list[Number(a.slice(11))], undefined, true)
        if (q.id !== saved.id || q.payment !== saved.signature || String(user.owner) !== q.sponsor)
          throw Error('Connect original buyer')
        const rpc = new Connection('https://rpc.magicblock.app/devnet', 'confirmed')
        const tx = refundNight(q)
        tx.feePayer = user.owner
        tx.recentBlockhash = (await rpc.getLatestBlockhash()).blockhash
        const bytes = tx.serializeMessage(),
          signed = await user.sign(tx)
        if (!bytes.equals(signed.serializeMessage())) throw Error('Unexpected refund message')
        await rpc.sendRawTransaction(signed.serialize())
        body.querySelector('output')!.textContent = 'Refund submitted. Refresh after finalization.'
      }
      if (a === 'copyDraft')
        await navigator.clipboard.writeText(
          crew +
            ' · ' +
            new Date(time).toString() +
            (pair ? ' and ' + new Date(Date.parse(time) + 604800000).toString() : '') +
            ' · ' +
            server +
            '/order',
        )
      if (a === 'findNight') {
        display(
          '<p>Sign a message to list this wallet’s orders, or paste the payment signature.</p>' +
            list.map((w, i) => btn('historyNight' + i, escape(walletLabel(w.name)), 'wide')).join('') +
            '<input aria-label="Payment signature" id="night-payment">' +
            btn('lookupNight', 'Find receipt', 'wide') +
            btn('returnNight', 'Back', 'wide'),
        )
      }
      if (a === 'lookupNight') {
        const signature = body.querySelector<HTMLInputElement>('#night-payment')!.value.trim()
        const { id } = await bookingRequest({ action: 'lookup', signature })
        if (!id) throw Error('No indexed receipt yet. Check finalization before retrying.')
        saved = { id, signature }
        await status()
      }
      if (a.startsWith('historyNight')) {
        organizer = await connect(list[Number(a.slice(12))], undefined, true)
        const owner = String(organizer.owner),
          at = Math.floor(Date.now() / 1000)
        const signature = await organizer.signBooking!('CRASHO bookings ' + owner + ' ' + at)
        orders = (await bookingRequest({ action: 'history', owner, at, signature })).filter(
          (q: any) => q.payment,
        )
        display(
          (orders
            .map(
              (q, i) =>
                btn(
                  'openNight' + i,
                  escape(new Date(q.start * 1000).toLocaleString() + ' · ' + q.status),
                  'wide',
                ) +
                (q.status === 'delivered' && (!q.mate || q.mate.status === 'delivered') && !q.rehearsal
                  ? btn('renewNight' + i, 'Book two more dates')
                  : '') +
                (q.status === 'delivered' ? btn('attestNight' + i, 'Confirm attendance') : '') +
                (q.status === 'paid'
                  ? '<div id="desk' +
                    i +
                    '">' +
                    q.registeredOwners
                      .map((o, j) =>
                        btn(
                          'preferNight' + i + '-' + j,
                          (q.priority.includes(o) ? q.priority.indexOf(o) + 1 + ' · ' : '') +
                            escape(o.slice(0, 6) + '…' + o.slice(-4)) +
                            ' · ' +
                            (q.selected.includes(o)
                              ? 'selected'
                              : q.blocked.includes(o)
                                ? 'blocked'
                                : q.connected.includes(o)
                                  ? 'waiting'
                                  : 'offline'),
                          'wide',
                        ),
                      )
                      .join('') +
                    btn('saveNight' + i, 'Save ordered priority', 'lime') +
                    '</div>'
                  : ''),
            )
            .join('') || 'No payments found.') + btn('returnNight', 'Back', 'wide'),
        )
      }
      if (a.startsWith('renewNight')) {
        renews = orders[Number(a.slice(10))].id
        pair = true
        offer()
      }
      if (a.startsWith('attestNight')) {
        const q = orders[Number(a.slice(11))]
        const value = prompt('How many roster members attended? (0 to 8)')
        if (value === null) return
        if (!/^[0-8]$/.test(value)) throw Error('Enter a count from 0 to 8')
        const count = Number(value),
          at = Date.now(),
          owner = String(organizer!.owner)
        const signature = await organizer!.signBooking!(['CRASHO', 'confirm', q.id, count, at].join(' '))
        await bookingRequest({
          action: 'attest',
          kind: 'confirm',
          id: q.id,
          count,
          at,
          signature,
          owner,
        })
        alert('Attendance saved')
      }
      if (a.startsWith('openNight')) {
        const q = orders[Number(a.slice(9))]
        saved = { id: q.id, signature: q.payment }
        await status()
      }
      if (a.startsWith('preferNight')) {
        const [i, j] = a.slice(11).split('-').map(Number),
          q = orders[i],
          wallet = q.registeredOwners[j]
        if (q.priority.includes(wallet)) q.priority = q.priority.filter((o) => o !== wallet)
        else if (q.priority.length < 8) q.priority.push(wallet)
        else throw Error('Eight priorities maximum')
        q.registeredOwners.forEach((o, k) => {
          const b = body.querySelector<HTMLButtonElement>('[data-go="preferNight' + i + '-' + k + '"]')!
          b.innerText =
            (q.priority.includes(o) ? q.priority.indexOf(o) + 1 + ' · ' : '') +
            b.innerText.replace(/^\d+ · /, '')
        })
      }
      if (a.startsWith('saveNight')) {
        const q = orders[Number(a.slice(9))],
          owners = q.priority,
          at = Math.floor(Date.now() / 1000)
        const signature = await organizer!.signBooking!(
          ['CRASHO priority', q.id, at, ...owners].join(' '),
        )
        await bookingRequest({ action: 'priority', id: q.id, at, owners, signature })
        body.querySelector('output')!.textContent =
          'Priority replacement saved. Other seats follow check-in order.'
      }
      if (a.startsWith('art')) {
        selected = Number(a.slice(3))
        offer()
      }
      if (a === 'chooseNight') {
        if (!(Date.parse(time) > Date.now() + 300000))
          throw Error('Choose a time at least five minutes ahead.')
        display(
          '<p>' +
            (pair ? '0.02' : '0.01') +
            ' devnet SOL plus rent and fees · ' +
            escape(new Date(time).toLocaleString()) +
            (pair ? ' and ' + escape(new Date(Date.parse(time) + 604800000).toLocaleString()) : '') +
            '</p>' +
            (list
              .map((w, i) => btn('payNight' + i, 'Pay with ' + escape(walletLabel(w.name)), 'wide lime'))
              .join('') ||
              'Use a Solana Wallet Standard wallet with transaction and message signing on devnet.') +
            btn('copyDraft', 'Copy draft') +
            btn('returnNight', 'Back', 'wide'),
        )
      }
      if (a.startsWith('payNight')) await pay(Number(a.slice(8)))
      if (a === 'copyNight') {
        await navigator.clipboard.writeText(invite(saved!.id))
        body.querySelector('output')!.textContent = 'Copied'
      }
      if (a === 'refreshNight') await status()
      if (a === 'anotherNight') renews = undefined
      if (a === 'anotherNight' || a === 'returnNight') offer()
    } catch (err) {
      fail(err)
    } finally {
      busy = false
    }
  }
  sheet.onchange = (e) => {
    const field = e.target as HTMLInputElement
    if (field.id === 'night-pair') {
      pair = field.checked
      if (!pair) renews = undefined
      offer()
    }
    if (field.id === 'night-crew') {
      crew = field.value
      offer()
    }
  }
  sheet.oninput = (e) => {
    if ((e.target as HTMLInputElement).type === 'datetime-local')
      time = (e.target as HTMLInputElement).value
  }
  if (saved) void status().catch(fail)
  else offer()
}
