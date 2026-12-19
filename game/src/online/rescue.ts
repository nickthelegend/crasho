import { P, type HomeState } from '@crasho/sdk'
import { PublicKey } from '@solana/web3.js'
import { connect, guest, reason, rescueClient, wallets } from './network'

// My Base is rendered as HTML by the title. Delegate only its own rescue action.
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

if (typeof document !== 'undefined')
  document.addEventListener('click', async (event) => {
    const button = (event.target as Element)?.closest?.<HTMLButtonElement>('button[data-rescue]')
    if (!button || button.disabled) return
    const status = button.nextElementSibling!
    const show = (text: string) => {
      status.textContent = text
    }
    button.disabled = true
    try {
      const room = new PublicKey(button.dataset.room!)
      const owner = new PublicKey(button.dataset.rescue!)
      const chosen = sessionStorage.getItem('crasho.wallet')
      const identity = chosen
        ? await connect(
            wallets().find((w) => w.name === chosen),
            undefined,
            true,
          )
        : guest()
      if (!owner.equals(identity.owner)) throw Error('Reconnect the wallet that owns this Home.')
      const client = await rescueClient()
      const home = await client.home(P.home(owner), 'er')
      if (!home?.owner.equals(owner) || !home.inRoom.equals(room))
        throw Error('The room changed. Reopen My Base to refresh.')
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
