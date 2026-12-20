import { Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction as createAta,
  createCloseAccountInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  createTransferInstruction,
  createSetAuthorityInstruction,
  AuthorityType,
  getAssociatedTokenAddressSync as ata,
  getMint,
  MINT_SIZE,
  TOKEN_PROGRAM_ID,
  unpackAccount,
} from '@solana/spl-token';
import {
  EPHEMERAL_SPL_TOKEN_PROGRAM_ID as ESPL,
  delegateSpl,
  transferSpl,
  withdrawSpl,
  undelegateIx,
  deriveEphemeralAta,
  deriveRentPda,
  deriveVault,
  initEphemeralAtaIx,
  delegateEphemeralAtaIx,
  createEataPermissionIx,
  decodeEphemeralAta,
  permissionPdaFromAccount,
  initRentPdaIx,
} from '@magicblock-labs/ephemeral-rollups-sdk';
import { P, DELEGATION_PROGRAM, PERMISSION_PROGRAM, type CrashoClient } from '../../sdk/src/index.ts';
import { productKey } from './soar.ts';
import { setTimeout as sleep } from 'node:timers/promises';

export type RecordLink = (label: string, value: string, kind?: 'tx' | 'er' | 'account') => void;
export const memo = (text: string) =>
  new TransactionInstruction({
    programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
    keys: [],
    data: Buffer.from(text),
  });
async function waitFor<T>(what: string, f: () => Promise<T | false>) {
  for (let i = 0; i < 75; i++) {
    const v = await f();
    if (v !== false) return v;
    await sleep(800);
  }
  throw Error('WEN timeout waiting for ' + what);
}
export class Wen {
  readonly mint: PublicKey;
  constructor(
    readonly c: CrashoClient,
    readonly host: Keypair,
    readonly validator: PublicKey,
  ) {
    this.mint = /^https?:\/\/(localhost|127\.0\.0\.1):/.test(c.base?.rpcEndpoint ?? '')
      ? productKey(host, 'wen').publicKey
      : new PublicKey('EXH7RRBikastpFnqNP5fUBwCtXFHRRQm1cpYe3xRkqCG');
  }
  async check(setup = false) {
    const { base, er } = this.c,
      owner = this.host.publicKey,
      mint = this.mint;
    const local = [base, er].every((c) =>
      ['localhost', '127.0.0.1'].includes(new URL(c.rpcEndpoint).hostname),
    );
    if (
      !local &&
      (new URL(er.rpcEndpoint).origin !== 'https://devnet-tee.magicblock.app' ||
        String(this.validator) !== 'MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo' ||
        (await base.getGenesisHash()) !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
    )
      throw Error('Expected devnet and its TEE validator for WEN');
    if (!local) {
      const { verifyTeeRpcIntegrity } = await import('@magicblock-labs/ephemeral-rollups-sdk');
      await verifyTeeRpcIntegrity(new URL(er.rpcEndpoint).origin);
    }
    if (!(await base.getAccountInfo(ESPL))?.executable || !(await er.getAccountInfo(ESPL))?.executable)
      throw Error('Ephemeral SPL unavailable on Solana or ER');
    const send = async (tx: Transaction, extra: Keypair[] = []) =>
      console.log('WEN', await this.c.sendBase(tx, [this.host, ...extra]));
    if (setup && !(await base.getAccountInfo(mint))) {
      await send(
        new Transaction().add(
          SystemProgram.createAccount({
            fromPubkey: owner,
            newAccountPubkey: mint,
            space: MINT_SIZE,
            lamports: await base.getMinimumBalanceForRentExemption(MINT_SIZE),
            programId: TOKEN_PROGRAM_ID,
          }),
          createInitializeMint2Instruction(mint, 0, owner, null),
          createAta(owner, ata(mint, owner), owner, mint),
          createMintToInstruction(mint, ata(mint, owner), owner, 1000000n),
          memo('CRASHO WEN · devnet only · no monetary value'),
        ),
        [productKey(this.host, 'wen')],
      );
    }
    const token = await getMint(base, mint, 'confirmed');
    if (token.decimals || token.freezeAuthority || token.supply > 1000000n || (!setup && token.mintAuthority))
      throw Error('Wrong or uncapped WEN mint');
    if (!setup) {
      const info = await base.getAccountInfo(ata(mint, P.policy, true), 'finalized');
      const pool = await (this.c.program.account as any).pool.fetchNullable(P.pool, 'finalized');
      if (
        !info ||
        unpackAccount(ata(mint, P.policy, true), info).amount < BigInt(pool?.reserved.toString() ?? 0) + 9n
      )
        throw Error('Prefund policy vault');
      // A rotated operator may have no private source. Base delivery remains available.
      return;
    }
    const [source] = deriveEphemeralAta(owner, mint);
    if (setup && !(await base.getAccountInfo(source))) {
      const [rent] = deriveRentPda();
      if (!(await base.getAccountInfo(rent))) await send(new Transaction().add(initRentPdaIx(owner, rent)));
      const topUp = 10000000 - (await base.getBalance(rent));
      if (topUp > 0)
        await send(
          new Transaction().add(
            SystemProgram.transfer({ fromPubkey: owner, toPubkey: rent, lamports: topUp }),
          ),
        );
      const ixs = await delegateSpl(owner, mint, 1000000n, {
        payer: owner,
        validator: this.validator,
        private: true,
        idempotent: false,
        initVaultIfMissing: !(await base.getAccountInfo(deriveVault(mint)[0])),
      });
      await send(new Transaction().add(...ixs));
    }
    if (
      !(await base.getAccountInfo(source))?.owner.equals(DELEGATION_PROGRAM) ||
      !(await base.getAccountInfo(permissionPdaFromAccount(source)))?.owner.equals(PERMISSION_PROGRAM)
    )
      throw Error('WEN treasury delegation or privacy permission missing');
    await waitFor('private treasury', async () => {
      const key = ata(mint, owner),
        info = await er.getAccountInfo(key);
      return !!info && unpackAccount(key, info).amount >= 5n;
    });
  }
  async balance(owner: PublicKey) {
    const key = ata(this.mint, owner);
    const info = await this.c.base.getAccountInfo(key, 'confirmed');
    if (!info) return { mint: String(this.mint), ata: String(key), amount: null };
    const token = unpackAccount(key, info);
    if (!token.owner.equals(owner) || !token.mint.equals(this.mint)) throw Error('Wrong WEN account');
    return { mint: String(this.mint), ata: String(key), amount: String(token.amount) };
  }

  // Operator-only migration. The deterministic relay can be resumed after
  // a lost acknowledgement. The final transfer and revocation are atomic.
  async bootstrap() {
    const { base } = this.c,
      payer = this.host.publicKey,
      mint = this.mint;
    const policy = await (this.c.program.account as any).policy.fetch(P.policy);
    if (!policy.mint.equals(mint)) throw Error('Unexpected policy mint');
    const token = await getMint(base, mint, 'finalized');
    if (!token.mintAuthority) {
      await this.check();
      return;
    }
    if (
      !token.mintAuthority.equals(payer) ||
      token.freezeAuthority ||
      token.decimals ||
      token.supply > 1000000n
    )
      throw Error('Unexpected WEN authority or supply');
    await this.check(true);
    const relay = productKey(this.host, 'reserve/v4'),
      owner = relay.publicKey,
      amount = 9000n;
    const a = await this.commitRelay(relay, amount, 'Bootstrap', console.log);
    if (a.amount !== amount) throw Error('Unexpected reserve relay balance');
    const receiving = ata(mint, owner),
      vault = ata(mint, P.policy, true);
    const tx = new Transaction().add(
      ...(await withdrawSpl(owner, mint, amount, { idempotent: false })),
      createAta(payer, vault, P.policy, mint),
      createTransferInstruction(receiving, vault, owner, amount),
      createCloseAccountInstruction(receiving, payer, owner),
      createSetAuthorityInstruction(mint, payer, AuthorityType.MintTokens, null),
      memo('CRASHO v4 devnet reserve and issuance cap'),
    );
    console.log('Reserve and revocation', await this.c.sendBase(tx, [this.host, relay]));
  }
  private async commitRelay(
    relay: Keypair,
    amount: bigint,
    label: string,
    link: RecordLink,
    consumed = false,
  ) {
    const { base } = this.c,
      owner = relay.publicKey,
      payer = this.host.publicKey,
      mint = this.mint;
    const [key] = deriveEphemeralAta(owner, mint),
      receiving = ata(mint, owner);
    let state = await base.getAccountInfo(key, 'confirmed');
    if (consumed && !state) throw Error('Missing pending relay');
    if (!state) {
      const init = new Transaction().add(
        createAta(payer, receiving, owner, mint),
        initEphemeralAtaIx(key, owner, mint, payer),
        createEataPermissionIx(key, payer),
        delegateEphemeralAtaIx(payer, key, this.validator),
      );
      link(label + ' delegate', await this.c.sendBase(init, [this.host]));
      state = await base.getAccountInfo(key, 'confirmed');
    }
    if (state?.owner.equals(DELEGATION_PROGRAM)) {
      if (!(await base.getAccountInfo(permissionPdaFromAccount(key)))?.owner.equals(PERMISSION_PROGRAM))
        throw Error('Missing WEN privacy permission');
      const recipient = await recipientConnection(this.c, relay);
      await waitFor('private receiving ATA', async () => {
        const a = await recipient.getAccountInfo(receiving);
        return !!a && unpackAccount(receiving, a).owner.equals(owner);
      });
      const ixs = consumed
        ? []
        : await transferSpl(payer, owner, mint, amount, {
            visibility: 'private',
            fromBalance: 'ephemeral',
            toBalance: 'ephemeral',
          });
      const sig = await this.c.sendEr(new Transaction().add(...ixs, undelegateIx(owner, mint)), [
        this.host,
        relay,
      ]);
      link(label + ' private transfer', sig, 'er');
    }
    const committed = await waitFor('eATA commit', async () => {
      const a = await base.getAccountInfo(key, 'confirmed');
      return a?.owner.equals(ESPL) && decodeEphemeralAta(a);
    });
    if (!committed.owner.equals(owner) || !committed.mint.equals(mint)) throw Error('WEN relay mismatch');
    return committed;
  }
  /** A single-use, host-controlled receiving account per podium seat. The ER transfer
   * and undelegation are atomic. Withdrawal, forwarding and ATA closure are atomic
   * too. Never redelegate a spent eATA, even after a lost acknowledgement. */
  async pay(id: number, seat: number, player: PublicKey, units: number, link: RecordLink) {
    const { base, er } = this.c,
      payer = this.host.publicKey,
      mint = this.mint,
      amount = BigInt(units);
    const room = P.room(id),
      proof = P.awards(room),
      receipt = await (this.c.program.account as any).entitlements.fetchNullable(proof, 'confirmed'),
      award = receipt?.awards[seat];
    if (
      !receipt?.room.equals(room) ||
      ![1, 3].includes(receipt.policy) ||
      !award ||
      !award.owner.equals(player) ||
      award.seat !== seat ||
      award.units !== units ||
      units <= 0
    )
      throw Error('Missing or mismatched settled WEN entitlement');
    const relay = productKey(this.host, 'prize/' + id + '/' + seat),
      owner = relay.publicKey;
    const [key] = deriveEphemeralAta(owner, mint),
      target = ata(mint, player),
      receiving = ata(mint, owner);
    const label = 'WEN · seat ' + seat + ' · ' + units,
      tag = 'CRASHO WEN ' + id + '/' + seat + ' ' + units + ' ' + player;
    const state = await base?.getAccountInfo(key, 'confirmed');
    if (award.consumed & 2 && (!state || (state.owner.equals(ESPL) && !decodeEphemeralAta(state).amount))) {
      link(label + ' redeemed', String(proof), 'account');
      link(label + ' player ATA', String(target), 'account');
      return;
    }
    link(label + ' relay', String(key), 'account');
    if (
      !state &&
      (process.env.CRASHO_BASE_PRIZES === '1' ||
        !(await base.getAccountInfo(deriveEphemeralAta(payer, mint)[0])))
    ) {
      const tx = await claimPrize(this.c, id, seat, player, payer, mint);
      link(label + ' base withdrawal', await this.c.sendBase(tx, [this.host]));
      link(label + ' player ATA', String(target), 'account');
      return;
    }
    const committed = await this.commitRelay(relay, amount, label, link, !!(award.consumed & 2));
    let sig: string;
    if (committed.amount === amount) {
      const vault = ata(mint, P.policy, true);
      const redeem = await (this.c.program.methods as any)
        .redeem(seat, true)
        .accountsPartial({ payer, policy: P.policy, receipt: proof })
        .remainingAccounts(
          [vault, target, P.policy, TOKEN_PROGRAM_ID, P.pool, P.config].map((pubkey, i) => ({
            pubkey,
            isSigner: false,
            isWritable: i < 2 || i === 4,
          })),
        )
        .instruction();
      const withdraw = await withdrawSpl(owner, mint, amount, { idempotent: false });
      sig = await this.c.sendBase(
        new Transaction().add(
          createAta(payer, target, player, mint),
          ...withdraw,
          createAta(payer, vault, P.policy, mint),
          createTransferInstruction(receiving, vault, owner, amount),
          ...(award.consumed & 2 ? [] : [redeem]),
          createCloseAccountInstruction(receiving, payer, owner),
          memo(tag),
        ),
        [this.host, relay],
      );
    } else if (award.consumed & 2 && !committed.amount) {
      const info = await base.getAccountInfo(receiving);
      if (info && !unpackAccount(receiving, info).amount)
        link(
          label + ' relay rent',
          await this.c.sendBase(
            new Transaction().add(createCloseAccountInstruction(receiving, payer, owner)),
            [this.host, relay],
          ),
        );
      link(label + ' redeemed', String(proof), 'account');
      return;
    } else {
      // Recovery requires a successful host-signed receipt, never a balance guess.
      const rows = await base.getSignaturesForAddress(key, { limit: 20 }, 'confirmed');
      const found = rows.find((r) => !r.err && r.memo?.endsWith(tag));
      if (!found) throw Error('No withdrawal receipt for spent WEN relay');
      const receipt = await base.getTransaction(found.signature, {
        commitment: 'confirmed',
        maxSupportedTransactionVersion: 0,
      });
      if (!receipt?.transaction.message.staticAccountKeys[0].equals(payer)) throw Error('Wrong WEN sponsor');
      sig = found.signature;
    }
    const confirmed = await (this.c.program.account as any).entitlements.fetch(proof, 'confirmed');
    if (!(confirmed.awards[seat].consumed & 2)) throw Error('WEN redemption not confirmed');
    link(label + (award.consumed & 2 ? ' reserve replenishment' : ' withdrawal'), sig);
    link(label + ' player ATA', String(target), 'account');
  }
}

async function recipientConnection(c: CrashoClient, relay: Keypair) {
  if (!c.er.rpcEndpoint.includes('tee.')) return c.er;
  const { rollupUrl } = await import('../../sdk/src/index.ts');
  const { Connection } = await import('@solana/web3.js');
  return new Connection(await rollupUrl(new URL(c.er.rpcEndpoint).origin, relay), 'confirmed');
}

// Anyone can pay fees after the ten-minute head start. The program derives the
// actual recipient, mint, amount and consumption bit from the settled record.
export async function claimPrize(
  c: CrashoClient,
  id: number,
  seat: number,
  player: PublicKey,
  payer: PublicKey,
  mint: PublicKey,
) {
  const target = ata(mint, player);
  const redeem = await (c.program.methods as any)
    .redeem(seat, true)
    .accountsPartial({ payer, policy: P.policy, receipt: P.awards(P.room(id)) })
    .remainingAccounts(
      [ata(mint, P.policy, true), target, P.policy, TOKEN_PROGRAM_ID, P.pool, P.config].map((pubkey, i) => ({
        pubkey,
        isSigner: false,
        isWritable: i < 2 || i === 4,
      })),
    )
    .instruction();
  return new Transaction().add(createAta(payer, target, player, mint), redeem);
}
