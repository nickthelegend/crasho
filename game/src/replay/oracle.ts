import { Buffer } from 'buffer'
import { Message, PublicKey } from '@solana/web3.js'
import { PROGRAM_ID } from '@crasho/sdk'
import bs58 from 'bs58'
import nacl from 'tweetnacl'
import idl from '../../../backend/sdk/src/idl/crasho.json'
import type { RecordV1 } from './draw'

export const oracle = 'vrfkfM4uoisXZQPrFiS2brY4oMkU9EWjyvmvqaFd5AS'
const vrf = 'Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz'
const cb = Buffer.from(idl.instructions.find((i) => i.name === 'reseed_callback')!.discriminator)
type Ix = { programIdIndex: number; accounts: number[]; data: string }
export type Tx = {
  slot?: number
  blockTime?: number | null
  transaction: {
    signatures: string[]
    message: {
      header: {
        numRequiredSignatures: number
        numReadonlySignedAccounts: number
        numReadonlyUnsignedAccounts: number
      }
      recentBlockhash: string
      instructions: Ix[]
      accountKeys: string[]
    }
  }
  meta: {
    err: unknown
    logMessages: string[]
    innerInstructions: { index: number; instructions: Ix[] }[]
  }
}
export type Receipt = { signature: string; output: Buffer }
export function callbacks(t: Tx, signature: string, room: PublicKey, key?: PublicKey): Receipt[] {
  const { message, signatures } = t.transaction
  const keys = message.accountKeys
  if (t.meta.err || keys[0] !== oracle || message.header.numRequiredSignatures < 1) return []
  const out: Receipt[] = []
  for (const inner of t.meta.innerInstructions ?? []) {
    const parent = message.instructions[inner.index]
    if (keys[parent?.programIdIndex] !== vrf || parent.accounts[0] !== 0) continue
    for (const ix of inner.instructions) {
      if (
        keys[ix.programIdIndex] !== String(PROGRAM_ID) ||
        keys[ix.accounts[1]] !== String(room) ||
        (key ? keys[ix.accounts[2]] !== String(key) : ix.accounts.length !== 2)
      )
        continue
      const data = Buffer.from(bs58.decode(ix.data))
      if (
        data.length !== 40 ||
        !data
          .subarray(0, 8)
          .equals(
            key ? cb : Buffer.from(idl.instructions.find((i) => i.name === 'seed_callback')!.discriminator),
          )
      )
        continue
      if (
        signature !== signatures[0] ||
        !nacl.sign.detached.verify(
          new Message(message).serialize(),
          bs58.decode(signature),
          bs58.decode(oracle),
        )
      )
        throw Error('Invalid oracle transaction signature.')
      out.push({ signature, output: data.subarray(8) })
    }
  }
  return out
}

export function requireSeeds(records: RecordV1[], receipts: Receipt[]) {
  const seeds = records.filter((r) => r.kind === 'seed')
  if (
    !seeds.length ||
    seeds.length !== receipts.length ||
    seeds.some((r, i) => !r.output.equals(receipts[i].output)) ||
    new Set(receipts.map((r) => r.signature)).size !== receipts.length
  )
    throw Error('Oracle callbacks do not match the released seed history in order.')
}
