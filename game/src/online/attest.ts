import { Buffer } from 'buffer'
import { Connection, PublicKey, type AccountInfo } from '@solana/web3.js'
import { DELEGATION_PROGRAM, P, PROGRAM_ID } from '@crasho/sdk'
import idl from '../../../backend/sdk/src/idl/crasho.json'

const tee = 'https://devnet-tee.magicblock.app'

// The SDK exports only its Node barrel. Vite aliases this import to the isolated
// quote verifier, leaving the matchmaker out of the trust decision.
export async function attest(
  endpoint: string,
  verify = async (url: string) => {
    const { verifyTeeRpcIntegrity } = await import('crasho-tee-verify')
    await verifyTeeRpcIntegrity(url)
  },
) {
  const url = new URL(endpoint)
  if (url.origin !== tee || url.pathname !== '/' || url.username || url.password)
    throw Error('Unexpected TEE endpoint')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      verify(tee),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('TEE check timed out')), 20000)
      }),
    ])
    return new Date().toISOString()
  } finally {
    clearTimeout(timer)
  }
}

type Account = Pick<AccountInfo<Buffer>, 'owner' | 'lamports' | 'data'> | null
const record = (key: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from('delegation'), key.toBytes()], DELEGATION_PROGRAM)[0]

export function requireValidator(identity: PublicKey, config: Account, room: Account, secret: Account) {
  const disc = idl.accounts.find((a) => a.name === 'Config')!.discriminator
  if (
    identity.equals(PublicKey.default) ||
    !config?.owner.equals(PROGRAM_ID) ||
    !config.data.subarray(0, 8).equals(Buffer.from(disc)) ||
    !config.data.subarray(72, 104).equals(identity.toBuffer())
  )
    throw Error('Config validator mismatch')
  for (const a of [room, secret]) {
    if (
      !a?.owner.equals(DELEGATION_PROGRAM) ||
      !a.lamports ||
      a.data.length < 96 ||
      a.data.readBigUInt64LE(0) !== 100n ||
      !a.data.subarray(8, 40).equals(identity.toBuffer()) ||
      !a.data.subarray(40, 72).equals(PROGRAM_ID.toBuffer())
    )
      throw Error('Room delegation mismatch')
  }
}

// getIdentity is the validator of the pinned RPC, not the separate /fast-quote
// service key. Verify the same DCAP quote whose MRTD we show, with a fresh
// room- and identity-specific challenge. Never forward an auth token to Proof.
export async function attestRoom(endpoint: string, room: PublicKey) {
  let validator = '',
    measurement = ''
  const time = await attest(endpoint, async (origin) => {
    const readIdentity = async () => {
      const r = await fetch(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getIdentity', params: [] }),
      })
      const key = (await r.json()).result?.identity
      if (!r.ok || !key) throw Error('TEE identity unavailable')
      return new PublicKey(key)
    }
    const identity = await readIdentity()
    const nonce = crypto.getRandomValues(new Uint8Array(32))
    const challenge = Buffer.from(
      await crypto.subtle.digest(
        'SHA-512',
        new Uint8Array([...nonce, ...room.toBytes(), ...identity.toBytes()]),
      ),
    )
    const [{ Quote, getCollateral, verify }, result] = await Promise.all([
      import('@phala/dcap-qvl'),
      fetch(origin + '/quote?challenge=' + encodeURIComponent(challenge.toString('base64')), {
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      }),
    ])
    if (!result.ok) throw Error('TEE quote unavailable')
    const raw = Buffer.from((await result.json()).quote, 'base64')
    const collateral = await getCollateral('https://pccs.phala.network/tdx/certification/v4', raw)
    verify(raw, collateral, Math.floor(Date.now() / 1000))
    const report = Quote.parse(raw).report
    const td = report.asTd10() ?? report.asTd15()?.base
    if (!td || !challenge.equals(Buffer.from(td.reportData))) throw Error('Invalid TDX challenge')
    const base = new Connection('https://rpc.magicblock.app/devnet', 'confirmed')
    const [config, r, secret] = await base.getMultipleAccountsInfo([
      P.config,
      record(room),
      record(P.secret(room)),
    ])
    if (!(await readIdentity()).equals(identity)) throw Error('TEE identity changed')
    requireValidator(identity, config, r, secret)
    validator = String(identity)
    measurement = Buffer.from(td.mrTd).toString('hex')
  })
  return {
    time,
    validator,
    measurement,
    room: String(record(room)),
    secret: String(record(P.secret(room))),
  }
}
