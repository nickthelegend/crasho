// npx tsx scripts/claim-once.ts /absolute/path/to/disposable-devnet-wallet.json
import { readFileSync, realpathSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import { CORE, CrashoClient, P, rules } from '../sdk/src/index.ts';
import { baseUrl, guest, identity, join, server, sleep } from './guest.ts';

async function run() {
  const path = process.argv[2];
  if (!path || realpathSync(path).split('/').includes('.keys'))
    throw Error('Provide a separate disposable test key path.');
  let wallet: Keypair;
  try {
    wallet = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
  } catch {
    throw Error('Invalid test wallet file.');
  }
  const user = identity(wallet),
    key = P.home(user.owner);
  const c = await CrashoClient.connect({ baseUrl, erUrl: baseUrl, wallet: Keypair.generate() });
  const config = await c.config();
  if ([config.admin, config.host].some((k) => k.equals(user.owner))) throw Error('Use a disposable test wallet.');
  let home = await c.home(key);
  if (!home || (!home.airdrops && home.inRoom.equals(PublicKey.default) && !home.pads.some((p) => p.creature))) {
    const game = await join(await guest(wallet), [String(user.owner)]);
    // A solo guest is idle. Take the welcome draw inside the 30 s fresh-pad
    // protection window so a bot cannot steal the test copy before settlement.
    console.log('Waiting for the final 22 seconds to collect the first Airdrop in room', game.id);
    await sleep(Math.max(0, (game.end - 22) * 1000 - Date.now()));
    await game.c.claimAirdrop(game.me);
    await sleep(Math.max(0, game.end * 1000 - Date.now()));
  }
  for (let i = 0; i < 180; i++) {
    home = await c.home(key);
    if (home?.inRoom.equals(PublicKey.default)) break;
    await sleep(3000);
  }
  if (!home?.inRoom.equals(PublicKey.default)) throw Error('Waiting for settlement. Rerun with the same wallet.');
  if (home.claimSeq !== 0) throw Error('Already claimed. Refusing to export another copy.');
  const copy = home.pads
    .map((p, src) => ({
      src,
      id: p.creature,
      at: p.owned || !p.creature ? 0 : p.heldSince + rules.ownAfter(rules.tier(p.creature)),
    }))
    .filter((p) => p.id)
    .sort((a, b) => a.at - b.at)[0];
  if (!copy) throw Error('No Airdrop on a pad. Check My Base.');
  console.log('Claim eligible at', new Date(Math.max(Date.now(), copy.at * 1000)).toISOString());
  await sleep(Math.max(0, (copy.at + 10) * 1000 - Date.now()));
  const { asset, signature } = await c.sponsoredClaim(server, copy.src, copy.id, 0, user);
  const info = await c.base.getAccountInfo(asset);
  if (!info?.owner.equals(CORE) || !info.data.subarray(1, 33).equals(user.owner.toBuffer()))
    throw Error('Core owner mismatch');
  console.log(
    String(asset),
    'https://core.metaplex.com/explorer/' + asset + '?env=devnet',
    'https://explorer.solana.com/tx/' + signature + '?cluster=devnet',
  );
}
run().catch((e) => {
  console.error(
    String(e.message)
      .replace(/token=[^&\s]+/g, 'token=…')
      .split('\n')[0],
  );
  process.exitCode = 1;
});
