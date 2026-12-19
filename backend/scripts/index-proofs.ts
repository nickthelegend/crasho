import { Proofs } from '../server/src/proofs.ts';
const proofs = new Proofs(
  process.env.CRASHO_DATA_DIR || './data',
  process.env.CRASHO_BASE_URL || 'https://rpc.magicblock.app/devnet',
  'https://devnet-tee.magicblock.app',
);
for (const id of process.argv.slice(2).map(Number)) {
  try {
    console.log(id, JSON.stringify(await proofs.build(id)));
  } catch (e) {
    console.error(id, String(e));
    process.exitCode = 1;
  }
}
