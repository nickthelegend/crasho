// Run after draining the old queue. The host and admin can be on separate machines.
// Only public game/mint addresses pass between the two roles.
import { readFileSync } from 'node:fs';
import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import { BN } from '@coral-xyz/anchor';
import { CrashoClient, P } from '../sdk/src/index.ts';
import { Rankings, currentWeek, boardName } from '../server/src/soar.ts';
import { Wen } from '../server/src/wen.ts';
import { DEVNET } from '../server/src/booking.ts';
const [phase, path, gameKey, mintKey] = process.argv.slice(2);
if (!['inspect', 'init', 'transfer'].includes(phase) || !path)
  throw Error('reward-policy.ts inspect|transfer HOST_PATH or init ADMIN_PATH GAME MINT');
const wallet = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
const c = await CrashoClient.connect({
  baseUrl: 'https://rpc.magicblock.app/devnet',
  erUrl: 'https://devnet-tee.magicblock.app',
  wallet,
});
if ((await c.base.getGenesisHash()) !== DEVNET) throw Error('Expected devnet');
const cfg = await c.config(),
  admin = cfg.admin;
if (!wallet.publicKey.equals(phase === 'init' ? admin : cfg.host)) throw Error('Incorrect operator role');
const ranks = new Rankings(c, wallet);
const game = phase === 'init' ? new PublicKey(gameKey) : ranks.game;
const mint = phase === 'init' ? new PublicKey(mintKey) : new Wen(c, wallet, cfg.erValidator).mint;
const sdk = ranks.sdk,
  g = await sdk.fetchGameAccount(game);
const count = g.leaderboardCount.toNumber();
if (g.meta.title !== 'CRASHO' || !count) throw Error('Expected initialized CRASHO game');
const board = await sdk.fetchLeaderBoardAccount(sdk.utils.deriveLeaderBoardAddress(new BN(count), game)[0]);
if (board.description !== boardName(currentWeek() + 1)) throw Error('Prepare current and next board first');
console.log({ game: String(game), mint: String(mint), policy: String(P.policy), lastBoard: count });
const po = await (c.program.account as any).policy.fetchNullable(P.policy);
if (phase === 'init' && !po) {
  const ix = await (c.program.methods as any)
    .initPolicy(game, mint, new BN(currentWeek()), new BN(count - 1))
    .accountsPartial({ admin, config: P.config, policy: P.policy })
    .instruction();
  console.log('Policy initialized', await c.sendBase(new Transaction().add(ix), [wallet]));
}
if (phase === 'transfer') {
  await ranks.checkPolicy(mint);
  if (!g.auth.some((k) => k.equals(wallet.publicKey))) throw Error('Expected existing host authority');
  const { transaction } = await sdk.updateGameAccount(game, wallet.publicKey, undefined, [P.policy]);
  console.log('SOAR authority transferred', await c.sendBase(transaction, [wallet]));
  await ranks.load();
}
