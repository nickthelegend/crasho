// Simulation only. Reuse the public shape of room 91's tick with a disposable
// user as trigger signer. A closed room cannot exercise the new CRASHO handler.
import { Keypair, TransactionMessage, VersionedTransaction } from '@solana/web3.js';
import { CrashoClient, PROGRAM_ID } from '../sdk/src/index.ts';
import { baseUrl, erUrl } from './guest.ts';

const wallet = Keypair.generate();
const { er } = await CrashoClient.connect({ baseUrl, erUrl, wallet });
const sig = 'dzmA9L2ekmZJ7FT9X5emTBTLLNvMcoYABUHDaeBHvKndvQMMV1ZBUhTAVjyc8BgTrvJjJum9riFvh6qnmvyG17u';
const old = await er.getTransaction(sig, { maxSupportedTransactionVersion: 0 });
if (!old) throw Error('Room 91 receipt unavailable');
const message = TransactionMessage.decompile(old.transaction.message);
const [trigger, tick] = message.instructions;
if (
  String(trigger.programId) !== 'eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf' ||
  trigger.data.toString('hex') !== '01' ||
  !trigger.keys[1].isSigner ||
  !tick.programId.equals(PROGRAM_ID)
)
  throw Error('Unexpected reference instructions');
trigger.keys[1].pubkey = message.payerKey = wallet.publicKey;
message.recentBlockhash = (await er.getLatestBlockhash()).blockhash;
const tx = new VersionedTransaction(message.compileToLegacyMessage());
tx.sign([wallet]);
const { value } = await er.simulateTransaction(tx, { sigVerify: true });
console.log(JSON.stringify({ err: value.err, logs: value.logs, units: value.unitsConsumed }));
if (!value.err) throw Error('Unexpectedly accepted user trigger');
