// Local oracle transport only. The stock service speculates before the first
// valid slot. Wait one observed slot before forwarding every unmodified send.
// No dropping, retrying, signing, synthetic responses or success filtering.
import { createServer } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
export function oracleGate() {
  const url = 'http://127.0.0.1:19151',
    headers = { 'content-type': 'application/json' };
  const slot = async () =>
    Number(
      (
        await (
          await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSlot' }),
          })
        ).json()
      ).result,
    );
  let attempts = 0;
  const server = createServer(async (req, res) => {
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = Buffer.concat(chunks),
        call = JSON.parse(body.toString());
      if (call.method === 'sendTransaction') {
        attempts++;
        const start = await slot();
        for (let n = 0; n < 100 && (await slot()) <= start; n++) await sleep(5);
      }
      const reply = await fetch(url, { method: 'POST', headers, body });
      res.writeHead(reply.status, headers).end(await reply.text());
    } catch {
      res.writeHead(502).end();
    }
  });
  server.on('close', () => console.log('ER oracle RPC sends', attempts));
  return server;
}
