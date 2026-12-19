// Read-only. All confirmed ER transactions touching the room, once per signature.
// Include failed sends and scheduler retries, even when a block has many attempts.
import { P } from '../sdk/src/index.ts';
const url = process.env.CRASHO_ER_URL || 'https://devnet-tee.magicblock.app';
for (const value of process.argv.slice(2)) {
  const id = Number(value),
    seen = new Set<string>(),
    errors = new Map<string, number>();
  let before: string | undefined,
    failed = 0;
  for (;;) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 1,
        jsonrpc: '2.0',
        method: 'getSignaturesForAddress',
        params: [String(P.room(id)), { commitment: 'finalized', limit: 1000, before }],
      }),
      signal: AbortSignal.timeout(20000),
    });
    const rows = (await response.json()).result;
    if (!response.ok || !Array.isArray(rows)) throw Error('ER history unavailable');
    for (const t of rows) {
      if (seen.has(t.signature)) continue;
      seen.add(t.signature);
      if (t.err) {
        failed++;
        const key = JSON.stringify(t.err);
        errors.set(key, (errors.get(key) || 0) + 1);
      }
    }
    if (rows.length < 1000) break;
    if (before === rows.at(-1).signature) throw Error('Stale cursor');
    before = rows.at(-1).signature;
  }
  if (!seen.size) throw Error('Missing room history');
  console.log(
    JSON.stringify({
      id,
      failed,
      total: seen.size,
      percent: (100 * failed) / seen.size,
      underTarget: failed * 200 < seen.size,
      errors: Object.fromEntries(errors),
    }),
  );
}
