import { P, rules, type HomeState } from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import { connect, guest, homeForOwner, reason, server, wallets } from './network'

const coreLink = (asset: PublicKey, label: string) =>
  '<a target="_blank" rel="noopener noreferrer" href="https://core.metaplex.com/explorer/' +
  asset +
  '?env=devnet">' +
  label +
  ' ↗</a>'

// My Base is rendered as HTML by the title. Verify the current Home again before asking for a signature.
export function rescueButton(home: HomeState & { rescue?: boolean }) {
  if (!home.rescue || !home.inRoom || String(home.inRoom) === String(PublicKey.default)) return ''
  const owner = new PublicKey(home.owner)
  const room = new PublicKey(home.inRoom)
  return (
    '<section><p>Your Home is still in a finished or stalled room. Bring it back to Solana to play again.</p>' +
    '<button class="lime" data-rescue="' +
    owner +
    '" data-room="' +
    room +
    '">Rescue my Home</button><p role="status"></p></section>'
  )
}

export function claimButton(h: HomeState, src: number, id: number) {
  if (h.claimSeq === undefined || String(h.inRoom) !== String(PublicKey.default)) return ''
  return (
    '<small>Claiming removes this copy and its income. CRASHO covers devnet fees and rent. Your wallet signs once.</small>' +
    '<button class="lime" data-claim="' +
    new PublicKey(h.owner) +
    '" data-src="' +
    src +
    '" data-id="' +
    id +
    '" data-seq="' +
    h.claimSeq +
    '">Claim as a Solana asset</button><small role="status"></small>'
  )
}

export function claimedAssets(h: HomeState) {
  if (!h.claimSeq) return ''
  const owner = new PublicKey(h.owner)
  const count = h.claimSeq
  return (
    '<details><summary>Core claims · ' +
    count +
    '</summary>' +
    Array.from(
      { length: Math.min(20, count) },
      (_, i) => '<div>' + coreLink(P.owned(owner, count - 1 - i), 'Claim #' + (count - i)) + '</div>',
    ).join('') +
    '</details>'
  )
}

if (typeof document !== 'undefined')
  document.addEventListener('click', async (event) => {
    const button = (event.target as Element)?.closest?.<HTMLButtonElement>(
      'button[data-rescue], button[data-claim]',
    )
    if (!button || button.disabled) return
    const status = button.nextElementSibling!
    const show = (text: string) => {
      status.textContent = text
    }
    button.disabled = true
    try {
      const owner = new PublicKey(button.dataset.rescue || button.dataset.claim!)
      const chosen = sessionStorage.getItem('crasho.wallet')
      const identity = chosen
        ? await connect(
            wallets().find((w) => w.name === chosen),
            undefined,
            true,
          )
        : guest()
      if (!owner.equals(identity.owner)) throw Error('Reconnect the wallet that owns this Home.')
      const { home, client, rescue, delegated } = await homeForOwner(owner)
      if (button.dataset.claim) {
        const src = Number(button.dataset.src),
          id = Number(button.dataset.id),
          seq = Number(button.dataset.seq)
        const creature =
          src < 12 ? home.pads[src]?.creature : rules.stored([...home.bench, ...home.cold][src - 12]).id
        if (
          delegated ||
          !home.inRoom.equals(PublicKey.default) ||
          home.claimSeq !== seq ||
          creature !== id
        )
          throw Error('Your copy changed. Reopen My Base to refresh.')
        show('Claiming ' + rules.creature(id).name + ' on Solana…')
        const { asset } = await client.sponsoredClaim(server, src, id, seq, identity)
        const stash = button.closest('.stash')
        if (stash)
          stash.innerHTML =
            '<b>' +
            rules.creature(id).name +
            ' claimed</b> ' +
            coreLink(asset, 'View Core asset') +
            '<small>Reopen My Base to refresh your balance.</small>'
        return
      }
      const room = new PublicKey(button.dataset.room!)
      if (!rescue || !home.inRoom.equals(room))
        throw Error('The room changed. Reopen My Base to refresh.')
      if (!delegated) {
        show('Clearing the room binding on Solana…')
        await client.unjoinHome(room, identity)
        button.remove()
        show('Your Home is free. Reopen My Base to refresh.')
        return
      }
      show('Asking the rollup to release your Home…')
      const signature = await client.ownerReleaseHome(room, undefined, identity)
      show('Release sent. Waiting for Solana…')
      for (let attempt = 0; attempt < 20; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 1000))
        const released = await client.home(P.home(owner), 'base')
        if (released?.owner.equals(owner) && released.inRoom.equals(PublicKey.default)) {
          button.remove()
          show('Your Home is back. Reopen My Base to see your balance.')
          return
        }
      }
      show(
        'Release confirmed on MagicBlock. Reopen My Base shortly to check Solana. Receipt ' + signature,
      )
    } catch (error) {
      show(reason(error))
      button.disabled = false
    }
  })
