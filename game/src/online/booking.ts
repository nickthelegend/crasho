import { Buffer } from 'buffer'
import { Connection, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import { btn, ico, icon } from '../ui/icons'
import { connect, escape, read, reason, server, walletLabel, wallets } from './network'

const treasury = 'BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx'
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
  let selected = 0,
    time = localDate(Date.now() + 900000),
    busy = false
  let saved = JSON.parse(localStorage.getItem(key) || 'null') as { id: string; signature: string } | null
  const list = wallets()
  const display = (html: string) => {
    body.innerHTML =
      '<strong>Devnet test · No monetary value</strong>' + html + '<output aria-live="polite"></output>'
  }
  const offer = () =>
    display(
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
        ' 0–4 · 1 PvP room</div><small>Five minutes, free entry. Full refund below four ready players, no qualifying play or fewer than two signed placement reports. Devnet operator custody.</small>' +
        btn('chooseNight', icon('Wallet') + ' 0.01 SOL', 'wide lime') +
        btn('findNight', 'My bookings', 'wide') +
        '<a target="_blank" rel="noopener" href="' +
        escape(server + '/order') +
        '">$79 two-date pilot ↗</a>',
    )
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
    const q = await bookingRequest({ action: 'quote', sponsor, banner, start })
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
    ].join(' ')
    const signature = q.memo.split(' ').at(-1)
    const memo = text + ' ' + signature
    if (
      !nacl.sign.detached.verify(Buffer.from(text), bs58.decode(signature), new PublicKey(treasury).toBytes())
    )
      throw Error('Unsigned booking terms')
    if (
      !/^[a-f0-9]{32}$/.test(q.id) ||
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
    const tx = new Transaction({ feePayer: user.owner, ...(await rpc.getLatestBlockhash()) }).add(
      SystemProgram.transfer({ fromPubkey: user.owner, toPubkey: new PublicKey(treasury), lamports: price }),
      new TransactionInstruction({
        keys: [],
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        data: Buffer.from(memo),
      }),
    )
    if (!sheet.isConnected) return
    const signed = await user.sign(tx)
    if (Date.now() / 1000 > q.expires - 25) throw Error('Quote expired. Request another quote.')
    saved = { id: q.id, signature: bs58.encode(signed.signature!) }
    localStorage.setItem(key, JSON.stringify(saved))
    display('<p>Confirming 0.01 devnet SOL…</p>' + btn('refreshNight', 'Refresh', 'wide'))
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
  let orders: { id: string; payment: string; start: number; status: string; connected: string[] }[] = []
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
                (q.status === 'paid'
                  ? q.connected
                      .map((o) =>
                        btn(
                          'preferNight' + i + '-' + q.connected.indexOf(o),
                          'Prioritize ' + escape(o.slice(0, 6) + '…' + o.slice(-4)),
                          'wide',
                        ),
                      )
                      .join('')
                  : ''),
            )
            .join('') || 'No payments found.') + btn('returnNight', 'Back', 'wide'),
        )
      }
      if (a.startsWith('openNight')) {
        const q = orders[Number(a.slice(9))]
        saved = { id: q.id, signature: q.payment }
        await status()
      }
      if (a.startsWith('preferNight')) {
        const [i, j] = a.slice(11).split('-').map(Number),
          q = orders[i],
          owners = [q.connected[j]],
          at = Math.floor(Date.now() / 1000)
        const signature = await organizer!.signBooking!(['CRASHO priority', q.id, at, ...owners].join(' '))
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
          '<p>0.01 devnet SOL · ' +
            escape(new Date(time).toLocaleString()) +
            '</p>' +
            (list
              .map((w, i) => btn('payNight' + i, 'Pay with ' + escape(walletLabel(w.name)), 'wide lime'))
              .join('') || 'Connect a devnet wallet.') +
            btn('returnNight', 'Back', 'wide'),
        )
      }
      if (a.startsWith('payNight')) await pay(Number(a.slice(8)))
      if (a === 'copyNight') {
        await navigator.clipboard.writeText(invite(saved!.id))
        body.querySelector('output')!.textContent = 'Copied'
      }
      if (a === 'refreshNight') await status()
      if (a === 'anotherNight' || a === 'returnNight') offer()
    } catch (err) {
      fail(err)
    } finally {
      busy = false
    }
  }
  sheet.oninput = (e) => {
    if ((e.target as HTMLInputElement).type === 'datetime-local') time = (e.target as HTMLInputElement).value
  }
  if (saved) void status().catch(fail)
  else offer()
}
