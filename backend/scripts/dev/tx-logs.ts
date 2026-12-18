// Recent Solana transactions touching an account, with their program logs (reads v1 transactions such as
// Magic Action settlements):   npx tsx scripts/dev/tx-logs.ts <address> [...]
const RPC = 'https://rpc.magicblock.app/devnet';
const call = async (method: string, params: unknown[]) => (await (await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
for (const a of process.argv.slice(2)) {
  const sigs = await call('getSignaturesForAddress', [a, { limit: 8 }]);
  console.log('==', a);
  for (const s of sigs) {
    const tx = await call('getTransaction', [s.signature, { maxSupportedTransactionVersion: 1, commitment: 'confirmed', encoding: 'json' }]);
    const logs = (tx?.meta?.logMessages ?? []).filter((l: string) => /Instruction:|error|failed|Error|insufficient|invoke \[1\]|Program log/i.test(l)).slice(0, 14);
    console.log(new Date(s.blockTime * 1000).toISOString().slice(11, 19), s.signature.slice(0, 12), s.err ? 'ERR ' + JSON.stringify(s.err) : 'ok', '\n   ' + logs.join('\n   '));
  }
}
