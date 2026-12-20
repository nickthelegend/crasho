import {
  CrashoClient,
  DELEGATION_PROGRAM,
  PROGRAM_ID,
  P,
  SESSION_PROGRAM,
  createSessionIx,
  validateEnrollment,
  type Session,
} from '@crasho/sdk'
import { Keypair, PublicKey, Transaction } from '@solana/web3.js'
import { getWallets } from '@wallet-standard/app'
import type {
  StandardConnectFeature,
  StandardEventsFeature,
  StandardDisconnectFeature,
} from '@wallet-standard/features'
import type {
  SolanaSignTransactionFeature,
  SolanaSignMessageFeature,
} from '@solana/wallet-standard-features'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import {
  SolanaMobileWalletAdapterWalletName,
  createDefaultAuthorizationCache,
  createDefaultChainSelector,
  createDefaultWalletNotFoundHandler,
  registerMwa,
} from '@solana-mobile/wallet-standard-mobile'
import { deadline } from './retry'
import { restMessage, quotaError } from '../../../backend/sdk/src/quota'
import idl from '../../../backend/sdk/src/idl/crasho.json'

export const server = (import.meta.env.VITE_CRASHO_SERVER || 'http://localhost:8787').replace(/\/$/, '')
export const short = (s: string) => s.slice(0, 4) + '…' + s.slice(-4)
export const escape = (s: unknown) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
export const address = (p: PublicKey | string, label?: string) =>
  '<a target="_blank" rel="noopener noreferrer" href="https://explorer.solana.com/address/' +
  encodeURIComponent(String(p)) +
  '?cluster=devnet" title="Solana Explorer">' +
  escape(label || short(String(p))) +
  ' ↗</a>'
export const now = () => Math.floor(Date.now() / 1000)
export type Mode = 'bots' | 'pvp'
export type Match = {
  roomId: number
  room: string
  seat: number
  avatar: string
  home: string
  players: string[]
  erUrl: string
  baseUrl: string
  mode: Mode
}
export type Over = { winner?: number; points?: number[]; roomId: number; settledBy?: string }
export type Identity = {
  wallet?: string
  valid?: () => boolean
  owner: PublicKey
  sign: (tx: Transaction) => Promise<Transaction>
  signBooking?: (text: string) => Promise<string>
}
export function reason(e: unknown) {
  const m = e instanceof Error ? e.message : String(e)
  const rest = quotaError(m)
  if (rest) return rest
  const code = m.match(/custom program error: (0x[0-9a-f]+|\d+)|"Custom":(\d+)|Error Number: (\d+)/i)
  const entry = idl.errors.find(
    (a) =>
      m.includes('Error Code: ' + a.name) ||
      m === a.name ||
      a.code === Number(code?.[1] || code?.[2] || code?.[3]),
  )
  if (entry) return entry.msg
  if (
    /reject(ed)? by user|user rejected|declin|cancelled|denied.*sign/i.test(m) ||
    (e as { code?: number })?.code === 4001
  )
    return 'Wallet signature cancelled. Retry to review the same request.'
  if (/waiting for the room back on Solana/i.test(m))
    return 'Settlement timed out. The room has not returned to Solana.'
  // A dropped connection between the game server and Solana is not an expired transaction.
  if (/Room failed:.*(fetch failed|failed to fetch|ECONNRESET|ETIMEDOUT|socket hang up)/i.test(m))
    return 'The game server lost its connection to Solana while opening your room. Retry in a moment.'
  if (/block\s*hash|block height/i.test(m)) return 'The transaction expired before Solana accepted it.'
  if (/Room failed:.*(immutable|rollup rejected the transaction: Simulation failed)/i.test(m))
    return 'The rollup refused to start the room. Your Home may still be returning to Solana.'
  if (/one sponsored session/i.test(m))
    return 'This wallet can request one sponsored session every ten minutes. Wait before retrying.'
  if (/Home is already in a room/i.test(m))
    return 'Your Home is still in a room. You can join once it returns to Solana.'
  if (/failed to fetch|fetch failed|timeout|timed out/i.test(m))
    return 'Connection interrupted. Check your connection and retry.'
  return m
    .split('\n')[0]
    .replace(/token=[^&\s]+/g, 'token=…')
    .slice(0, 210)
}
// Keep the escape hatch available even if the matchmaker itself is gone.
export function rescueClient(delegated = false) {
  return CrashoClient.connect({
    baseUrl: 'https://rpc.magicblock.app/devnet',
    erUrl: delegated ? 'https://devnet-tee.magicblock.app' : 'https://rpc.magicblock.app/devnet',
    wallet: Keypair.generate(),
  })
}
export async function read(path: string) {
  try {
    const r = await fetch(server + path, { signal: AbortSignal.timeout(9000), cache: 'no-store' })
    if (!r.ok) throw Error((await r.json().catch(() => null))?.error || 'Game server offline')
    return await r.json()
  } catch (err) {
    if (!path.startsWith('/home/')) throw err
    const { home, rescue } = await homeForOwner(new PublicKey(path.slice(6)))
    return { ...home, rescue: Boolean(rescue) }
  }
}
export async function homeForOwner(owner: PublicKey) {
  let client = await rescueClient()
  const key = P.home(owner)
  const base = await client.base.getAccountInfo(key, 'confirmed')
  const delegated = base?.owner.equals(DELEGATION_PROGRAM) ?? false
  if (!delegated && !base?.owner.equals(PROGRAM_ID)) throw Error('Home unavailable.')
  if (delegated) client = await rescueClient(true)
  const home = await client.home(key, delegated ? 'er' : 'base')
  if (!home?.owner.equals(owner)) throw Error('Home owner mismatch.')
  const current = await client.base.getAccountInfo(key, 'confirmed')
  if (!current?.owner.equals(base!.owner)) throw Error('Home changed layers. Refresh and retry.')
  const rescue = await client.rescueReady(home, delegated, now())
  return { home, client, rescue, delegated }
}
export function guest(): Identity {
  const key = 'crasho.devnet.guest'
  const old = localStorage.getItem(key)
  const kp = old ? Keypair.fromSecretKey(bs58.decode(old)) : Keypair.generate()
  if (!old) localStorage.setItem(key, bs58.encode(kp.secretKey))
  return {
    owner: kp.publicKey,
    signBooking: async (text) => {
      if (!/^CRASHO (RSVP|equip) /.test(text)) throw Error('Invalid RSVP')
      return bs58.encode(nacl.sign.detached(new TextEncoder().encode(text), kp.secretKey))
    },
    sign: async (tx) => {
      tx.partialSign(kp)
      return tx
    },
  }
}
// Solana Mobile: on Android Chrome (Seeker, or any phone with Seed Vault, Phantom or Solflare) the Mobile Wallet
// Adapter registers as one more Wallet Standard wallet. It only registers in a secure context on Android, so desktop
// is unchanged. The app identity is what the phone wallet shows on its approval sheet.
if (typeof window !== 'undefined')
  registerMwa({
    appIdentity: {
      name: 'CRASHO',
      uri: new URL('./', location.href).href,
      icon: 'brand/favicon-64.png',
    },
    authorizationCache: createDefaultAuthorizationCache(),
    chains: ['solana:devnet'],
    chainSelector: createDefaultChainSelector(),
    onWalletNotFound: createDefaultWalletNotFoundHandler(),
  })
// Keep one compact, identifiable handle per leaderboard row. The link exposes the full account.
export const runnerName = (s: string) => s.slice(0, 4) + '…'
export const walletLabel = (name: string) =>
  name === SolanaMobileWalletAdapterWalletName ? 'Phone wallet' : name.split(/\s+/).slice(0, 2).join(' ')
export const walletList = (buttons: string[]) =>
  buttons.slice(0, 4).join('') +
  (buttons.length > 4
    ? '<details><summary>More</summary>' + buttons.slice(4).join('') + '</details>'
    : '')
const registry = getWallets()
export const wallets = () =>
  registry.get().filter((w) => w.features['standard:connect'] && w.features['solana:signTransaction'])
type Wallet = ReturnType<typeof wallets>[number]
let unsubscribe: (() => void) | undefined
function forget() {
  unsubscribe?.()
  unsubscribe = undefined
  sessionStorage.removeItem('crasho.wallet')
  sessionStorage.removeItem('crasho.owner')
}
export async function disconnectWallet() {
  const w = wallets().find((v) => v.name === sessionStorage.getItem('crasho.wallet'))
  forget()
  const f = w?.features as Partial<StandardDisconnectFeature> | undefined
  await f?.['standard:disconnect']?.disconnect()
}
export async function connect(
  w: Wallet | undefined,
  onLost?: () => void,
  oneShot = false,
): Promise<Identity> {
  if (!w) throw Error('Wallet unavailable. Reopen your wallet, then reconnect.')
  const wrongNetwork = 'Switch your wallet to Solana devnet, then reconnect.'
  if (!w.chains.includes('solana:devnet')) throw Error(wrongNetwork)
  const f = w.features as StandardConnectFeature &
    SolanaSignTransactionFeature &
    Partial<StandardEventsFeature>
  const { accounts } = await f['standard:connect'].connect()
  const account = accounts.find(
    (a) => a.chains.includes('solana:devnet') && a.features.includes('solana:signTransaction'),
  )
  if (!account) throw Error(accounts.length ? wrongNetwork : 'Wallet disconnected. Reconnect to play.')
  const owner = new PublicKey(account.publicKey)
  if (owner.toBase58() !== account.address) throw Error('Wallet address does not match its public key.')
  if (!oneShot) unsubscribe?.()
  let active = true
  const valid = () =>
    active &&
    w.chains.includes('solana:devnet') &&
    w.accounts.some((a) => a.address === account.address && a.chains.includes('solana:devnet'))
  if (!oneShot)
    unsubscribe = f['standard:events']?.on('change', (e) => {
      if (
        e.accounts?.some((a) => a.address === account.address && a.chains.includes('solana:devnet')) !==
          false &&
        e.chains?.includes('solana:devnet') !== false &&
        valid()
      )
        return
      active = false
      forget()
      onLost?.()
    })
  return {
    owner,
    wallet: w.name,
    valid,
    signBooking: async (text) => {
      if (!valid() || !/^CRASHO (bookings|priority|RSVP|confirm|equip) /.test(text))
        throw Error('Invalid booking message')
      const feature = (w.features as Partial<SolanaSignMessageFeature>)['solana:signMessage']
      if (!feature)
        throw Error('Use a wallet with message signing, or find the payment signature in your wallet.')
      const [signed] = await feature.signMessage({ account, message: new TextEncoder().encode(text) })
      return bs58.encode(signed.signature)
    },
    sign: async (tx) => {
      if (!valid()) throw Error('Wallet disconnected. Reconnect to play.')
      // A phone wallet reports its real capabilities only after it connects; one that can only sign-and-send
      // would broadcast the sponsor's transaction itself, so refuse it plainly instead.
      const signer = (w.features as Partial<SolanaSignTransactionFeature>)['solana:signTransaction']
      if (!signer)
        throw Error('This wallet can’t sign without sending. Use Seed Vault, Phantom or Solflare.')
      const [signed] = await signer.signTransaction({
        account,
        chain: 'solana:devnet',
        transaction: tx.serialize({ requireAllSignatures: false }),
      })
      if (!valid()) throw Error('Wallet disconnected. Reconnect to play.')
      const result = Transaction.from(signed.signedTransaction)
      if (
        !result.serializeMessage().equals(tx.serializeMessage()) ||
        !result.signatures.some((x) => x.publicKey.equals(owner) && !!x.signature) ||
        !result.verifySignatures(false)
      )
        throw Error('Wallet changed or did not sign the transaction.')
      return result
    },
  }
}
// Only authorize a sponsored CRASHO session. Never sign arbitrary instructions supplied by a server.
function validate(tx: Transaction, host: PublicKey, owner: PublicKey) {
  const ix = tx.instructions[0],
    signer = ix?.keys[1]?.pubkey
  if (
    !signer ||
    !ix.programId.equals(SESSION_PROGRAM) ||
    !tx.feePayer?.equals(host) ||
    host.equals(owner) ||
    !tx.verifySignatures(false)
  )
    throw Error('Invalid session sponsor.')
  validateEnrollment(tx, owner)
  const expected = createSessionIx(P.sessionToken(signer, owner), signer, host, owner, 3600)
  const expiry = Number(
    new DataView(ix.data.buffer, ix.data.byteOffset, ix.data.byteLength).getBigInt64(10, true),
  )
  if (
    ix.keys.length !== expected.keys.length ||
    ix.keys.some(
      (k, i) =>
        !k.pubkey.equals(expected.keys[i].pubkey) ||
        k.isSigner !== expected.keys[i].isSigner ||
        k.isWritable !== expected.keys[i].isWritable,
    ) ||
    ix.data.length !== 19 ||
    Buffer.compare(ix.data.subarray(0, 10), expected.data.subarray(0, 10)) !== 0 ||
    ix.data[18] !== 0 ||
    expiry <= now() ||
    expiry > now() + 3660
  )
    throw Error('Unexpected session instructions. Nothing signed.')
}
// Scoped to this wallet instance and tab. A failed RPC must not request a second signature.
const unsigned = new WeakMap<
  Identity,
  { request: Awaited<ReturnType<typeof CrashoClient.requestSponsoredSession>>; baseUrl: string }
>()
const pending = new WeakMap<
  Identity,
  { submit: () => Promise<Session>; signature: string; expires: number; baseUrl: string }
>()
export async function authorize(user: Identity, step: (text: string) => void) {
  if (user.valid && !user.valid()) throw Error('Wallet disconnected. Reconnect to play.')
  const night = invited()
    ? await read('/booking/' + new URLSearchParams(location.search).get('night'))
    : undefined
  if (
    night &&
    (night.status !== 'paid' || night.start <= now() || (!night.escrow && night.start > now() + 1800))
  )
    throw Error('Check in during the final 30 minutes. Practice is available before then.')
  if (night?.escrow) {
    const owner = String(user.owner)
    const signature = await user.signBooking!('CRASHO RSVP ' + night.id + ' ' + owner)
    const { bookingRequest } = await import('./booking')
    const { promoted } = await bookingRequest({ action: 'rsvp', id: night.id, owner, signature })
    if (night.start > now() + 1800) throw Error('Free RSVP saved. Check in during the final 30 minutes.')
    if (!promoted) throw Error('Free RSVP saved. Waiting for organizer promotion.')
  }
  const validThrough = night ? night.start + 420 : now() + 360
  step('Checking the game server')
  const quota = await read('/quota?wallet=' + user.owner).catch(() => null)

  const health = await read('/health').catch(() => {
    throw Error('Game server offline')
  })
  if (!health.ok || health.program !== String(PROGRAM_ID))
    throw Error('Game server program does not match CRASHO.')
  const { verifyAdmission } = await import('../replay/history')
  await verifyAdmission(health.release)
  const { owner } = user
  const cache = 'crasho.session.soar.' + owner
  let session: Session | undefined
  let signature = ''
  const previous = JSON.parse(sessionStorage.getItem(cache) || 'null')
  const admission =
    previous?.expires > validThrough && previous.server === server ? quota?.returning : quota?.fresh
  if (!night && (admission?.available ?? quota?.available) === false)
    throw Error(restMessage(quota.resetSeconds))
  if (previous?.expires > validThrough && previous.server === server) {
    const signer = Keypair.fromSecretKey(bs58.decode(previous.key))
    session = { signer, owner, token: P.sessionToken(signer.publicKey, owner) }
    signature = previous.signature
  }
  if (!session) {
    let request = pending.get(user)
    if (!request || request.expires <= validThrough || request.baseUrl !== health.baseUrl) {
      let offer = unsigned.get(user)
      if (!offer || offer.baseUrl !== health.baseUrl) {
        step('Requesting a sponsored session')
        offer = {
          request: await CrashoClient.requestSponsoredSession(
            server,
            health.baseUrl,
            owner,
            3600,
            night?.id,
          ),
          baseUrl: health.baseUrl,
        }
        unsigned.set(user, offer)
      }
      const submit = await offer
        .request(async (tx) => {
          validate(tx, new PublicKey(health.host), owner)
          step('Approve session and SOAR registration')
          return user.sign(tx)
        })
        .catch((e) => {
          if (/expired|blockhash/i.test(String(e))) unsigned.delete(user)
          throw e
        })
      unsigned.delete(user)
      request = { submit, signature: submit.signature, expires: now() + 3500, baseUrl: health.baseUrl }
      pending.set(user, request)
    }
    step('Confirming the session on Solana')
    signature = request.signature
    try {
      session = await request.submit()
    } catch (e) {
      if (/block\s*hash|expired|block height/i.test(String(e))) pending.delete(user)
      throw e
    }
    pending.delete(user)
    sessionStorage.setItem(
      cache,
      JSON.stringify({
        key: bs58.encode(session.signer.secretKey),
        expires: request.expires,
        server,
        signature,
      }),
    )
  }
  if (invited()) await (await import('./bookingInvite')).registerNight(session, user)
  step('Connecting to the MagicBlock rollup')
  const client = await deadline(
    CrashoClient.connect({
      baseUrl: health.baseUrl,
      erUrl: health.erUrl,
      wallet: session.signer,
    }),
    15000,
    'Rollup connection',
  )
  return { client, session, health, signature }
}
export type Access = Awaited<ReturnType<typeof authorize>>

function invited() {
  return (
    typeof location !== 'undefined' &&
    new URLSearchParams(location.search).get('online') === 'pvp' &&
    new URLSearchParams(location.search).has('night')
  )
}
if (invited()) void import('./bookingInvite').then((m) => m.visit()).catch(() => {})
