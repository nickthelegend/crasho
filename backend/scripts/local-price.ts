// The bundled local ER has no SOL publisher. Route exactly that read to the
// public TEE. All transactions, subscriptions and other reads stay local.
import { createServer } from 'node:http';
import { FEEDS } from '../sdk/src/index.ts';
export function priceBridge() {
  const feed = String(FEEDS[0]);
  const headers = { 'content-type': 'application/json' };
  return createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = [];
      for await (const part of req) chunks.push(part);
      const body = Buffer.concat(chunks);
      const payload = JSON.parse(body.toString());
      const local = await fetch('http://127.0.0.1:19141', { method: 'POST', headers, body });
      const raw = await local.text();
      if (!body.includes(feed)) {
        res.writeHead(local.status, headers).end(raw);
        return;
      }
      // Preserve rentEpoch and other exact u64s across JSON round trips.
      const exact = (str: string) =>
        JSON.parse(str, ((_: string, v: any, ctx: any) =>
          typeof v === 'number' && !Number.isSafeInteger(v) ? (JSON as any).rawJSON(ctx.source) : v) as any);
      const data = exact(raw);
      for (const call of Array.isArray(payload) ? payload : [payload]) {
        if (!['getMultipleAccounts', 'getAccountInfo'].includes(call.method)) continue;
        const multi = call.method === 'getMultipleAccounts';
        const i = (multi ? call.params[0] : [call.params[0]]).indexOf(feed);
        if (i < 0) continue;
        const reply = Array.isArray(data) ? data.find((x) => x.id === call.id) : data;
        if (!reply.result) continue;
        const remote = await fetch('https://devnet-tee.magicblock.app', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'getAccountInfo',
            params: [feed, { encoding: call.params[1]?.encoding || 'base64' }],
          }),
          signal: AbortSignal.timeout(5000),
        });
        const value = exact(await remote.text()).result.value;
        if (value?.owner !== 'PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd')
          throw Error('SOL oracle unavailable');
        console.log('SOL oracle read', value.owner, value.data[1], value.data[0].length);
        if (multi) reply.result.value[i] = value;
        else reply.result.value = value;
      }
      res.writeHead(local.status, headers).end(JSON.stringify(data));
    } catch {
      res.writeHead(502).end();
    }
  });
}

// A read through the bridge is cached by the legacy ER. Relay real publisher
// changes to the local subscription as well, so a second room sees fresh SOL.
import WebSocket, { WebSocketServer } from 'ws';
export function priceSubscriptions() {
  const server = new WebSocketServer({ host: '127.0.0.1', port: 19163 });
  server.on('connection', (client) => {
    const local = new WebSocket('ws://127.0.0.1:19142');
    const pending: string[] = [];
    const subs = new Map<number, unknown>();
    let next = 2_000_000_000,
      busy = false;
    async function update() {
      if (busy || !subs.size || client.readyState !== WebSocket.OPEN) return;
      busy = true;
      try {
        for (const [subscription, params] of subs) {
          const response = await fetch('https://devnet-tee.magicblock.app', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: 1, jsonrpc: '2.0', method: 'getAccountInfo', params }),
            signal: AbortSignal.timeout(3000),
          });
          const raw = await response.text();
          const value = JSON.parse(raw).result?.value;
          if (value?.owner !== 'PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd') continue;
          const result = JSON.parse(raw, ((_: string, v: any, ctx: any) =>
            typeof v === 'number' && !Number.isSafeInteger(v)
              ? (JSON as any).rawJSON(ctx.source)
              : v) as any).result;
          client.send(
            JSON.stringify({
              jsonrpc: '2.0',
              method: 'accountNotification',
              params: { subscription, result },
            }),
          );
        }
      } catch {
        /* A missed update must produce a gap. */
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(update, 1000);
    local.on('open', () => pending.splice(0).forEach((x) => local.send(x)));
    local.on('message', (x) => client.send(String(x)));
    local.on('error', () => client.terminate());
    local.on('close', () => client.terminate());
    client.on('close', () => {
      clearInterval(timer);
      local.terminate();
    });
    client.on('error', () => client.terminate());
    client.on('message', (x) => {
      const { method, params, id } = JSON.parse(String(x));
      if (method === 'accountSubscribe' && params[0] === String(FEEDS[0])) {
        subs.set(++next, params);
        client.send(JSON.stringify({ jsonrpc: '2.0', id, result: next }));
        console.log('Subscribed to SOL');
        return;
      }
      if (method === 'accountUnsubscribe' && subs.delete(params[0])) {
        client.send(JSON.stringify({ jsonrpc: '2.0', id, result: true }));
        return;
      }
      if (local.readyState === WebSocket.OPEN) local.send(String(x));
      else pending.push(String(x));
    });
  });
  return () => {
    for (const socket of server.clients) socket.terminate();
    server.close();
  };
}
