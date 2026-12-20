import { Buffer } from 'buffer'
import { Transaction } from '@solana/web3.js'
import { connect, rescueClient, walletLabel, wallets } from '../online/network'
import { reserveQuote } from '../../../backend/sdk/src/claim'

// The public endpoint is shareable. Locally derive the exact wire from finalized
// accounts before asking any third-party fee payer to review the transaction.
export function claimControls(
  mount: HTMLElement,
  id: number,
  row: { seat: number; owner: string; unlockAt?: number; units: number },
  refresh: () => Promise<void>,
) {
  const status = document.createElement('span')
  const choices = wallets().map((wallet) => {
    const button = document.createElement('button')
    button.textContent = 'Sponsor base claim · ' + walletLabel(wallet.name)
    button.onclick = async () => {
      choices.forEach((b) => (b.disabled = true))
      status.textContent = 'Checking devnet reserve…'
      try {
        const user = await connect(wallet, undefined, true)
        const c = await rescueClient()
        const read = () => reserveQuote(c, id, row.seat, user.owner)
        const q = await read()
        if (!q.pending) return await refresh()
        if (
          !q.tx ||
          q.owner !== row.owner ||
          q.pending !== row.units ||
          q.unlockAt !== row.unlockAt ||
          q.unlockAt > q.now
        )
          throw Error('Reserve unavailable')
        const tx = Transaction.from(Buffer.from(q.tx, 'base64'))
        if ((await c.base.simulateTransaction(tx)).value.err) throw Error('Simulation failed')
        const before = tx.serializeMessage()
        const signed = await user.sign(tx)
        if (!before.equals(signed.serializeMessage()) || !signed.verifySignatures())
          throw Error('Claim changed')
        const signature = await c.base.sendRawTransaction(signed.serialize())
        status.textContent = 'Awaiting finalization…'
        const outcome = await c.base.confirmTransaction(
          { signature, blockhash: tx.recentBlockhash!, lastValidBlockHeight: q.lastValidBlockHeight! },
          'finalized',
        )
        if (outcome.value.err || (await read()).pending) throw Error('Still pending')
        await refresh()
      } catch {
        // A worker may have won the race. Recheck both the bit and the ATA receipt.
        status.textContent = 'Claim unconfirmed. Refresh to check the recipient.'
        const c = await rescueClient().catch(() => null)
        if (c && (await reserveQuote(c, id, row.seat).catch(() => null))?.pending === 0) await refresh()
      } finally {
        choices.forEach((b) => (b.disabled = false))
      }
    }
    return button
  })
  mount.append(...choices, status)
}
