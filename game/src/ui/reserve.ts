import { P } from '@crasho/sdk'
import { connect, escape, read, wallets, walletLabel } from '../online/network'
import type { Game } from '../online/match'
import { btn } from './icons'

// A quote only tells us whether the server supports this path. Build from
// finalized devnet accounts again at click time, never sign a server payload.
export async function showReserve(g: Game, unlockAt: number, units: number) {
  const mount = document.getElementById('reserve')
  if (!mount || mount.dataset.busy || !Number.isSafeInteger(unlockAt) || unlockAt <= 0) return
  const {
    seat,
    r: { id },
  } = g
  const owner = String(g.me.authority)
  const q = await read('/wen/' + id + '/' + seat).catch(() => undefined)
  if (!mount.isConnected || mount.dataset.busy || mount.dataset.closed) return
  if (
    !q ||
    q.id !== id ||
    q.seat !== seat ||
    q.owner !== owner ||
    q.receipt !== String(P.awards(g.key)) ||
    q.pending !== units ||
    q.unlockAt !== unlockAt ||
    !Number.isSafeInteger(q.now)
  )
    return
  const label =
    'Unlocks ' +
    new Date(unlockAt * 1000).toLocaleString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short',
    })
  mount.innerHTML =
    '<small>' +
    escape(label) +
    '</small>' +
    btn('reserveClaim', 'Claim ' + units + ' WEN', 'lime', q.now < unlockAt)
  mount.onclick = async (e) => {
    const action = (e.target as Element).closest('button')?.dataset.go
    if (action !== 'reserveClaim' || q.now < unlockAt) return
    mount.dataset.busy = 'true'
    const list = wallets()
    mount.innerHTML =
      '<b>' +
      units +
      ' devnet WEN · No cash value</b><small>Fee payer</small>' +
      (list.map((w, i) => btn('fee:' + i, escape(walletLabel(w.name)))).join('') ||
        'Wallet unavailable') +
      btn('cancelClaim', 'Back')
    mount.onclick = async (event) => {
      const key = (event.target as Element).closest('button')?.dataset.go
      if (key === 'cancelClaim') {
        delete mount.dataset.busy
        void showReserve(g, unlockAt, units)
      }
      if (!key?.startsWith('fee:')) return
      mount.onclick = null
      mount.textContent = 'Checking reserve…'
      try {
        const user = await connect(list[Number(key.split(':')[1])], undefined, true)
        const { reserveQuote } = await import('../../../backend/sdk/src/claim')
        const latest = await reserveQuote(g.access.client, id, seat, user.owner)
        if (
          !mount.isConnected ||
          mount.dataset.closed ||
          !latest.tx ||
          latest.pending !== units ||
          latest.owner !== owner ||
          latest.unlockAt !== unlockAt ||
          latest.now < unlockAt
        )
          throw Error()
        const { Transaction } = await import('@solana/web3.js')
        const { Buffer } = await import('buffer')
        const signed = await user.sign(Transaction.from(Buffer.from(latest.tx, 'base64')))
        await g.access.client.base.sendRawTransaction(signed.serialize())
        if (!mount.dataset.closed) mount.textContent = 'Payment pending'
      } catch {
        if (!mount.dataset.closed) mount.textContent = 'Claim unconfirmed'
      }
      delete mount.dataset.busy
    }
  }
}
