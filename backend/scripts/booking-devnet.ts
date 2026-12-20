// Operator-run only. One real devnet transfer. No faucets, deployment or retries with a new signature.
import { readFileSync, realpathSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { checkSignature } from '../sdk/src/manifest.ts';
import { executable, idlHash } from '../server/src/release.ts';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import assert from 'node:assert/strict';
import { P, PROGRAM_ID } from '../sdk/src/index.ts';
import { nightBanner } from '../sdk/src/banner.ts';
import { payment, placementMessage, PRICE, DEVNET, banners, type Booking } from '../server/src/booking.ts';
import { guest, join, baseUrl, sleep, server } from './guest.ts';
import { qualify } from './qualify.ts';
import { auditRoom } from './room-audit.ts';

const site = 'https://crasho.vercel.app';
const txUrl = (s: string, er = false) =>
  'https://explorer.solana.com/tx/' +
  s +
  (er ? '?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app' : '?cluster=devnet');
async function request(path: string, body?: object) {
  const response = await fetch(server + path, {
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
    ...(body
      ? { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || 'Server unavailable');
  return data;
}
const post = (body: object) => request('/booking', body);
async function run() {
  const [, , path, count = '4'] = process.argv;
  const n = Number(count);
  if (!path || !Number.isInteger(n) || n < 4 || n > 8 || process.argv.length > 4)
    throw Error('Usage: booking-devnet.ts <disposable-sponsor-path> [4..8]');
  if (
    [path, resolve(path)].some((p) => p.toLowerCase().split(/[\\/]/).includes('.keys')) ||
    realpathSync(path).toLowerCase().split('/').includes('.keys')
  )
    throw Error('Refusing .keys paths');
  assert.equal(server, 'https://crasho.201-18-198-162.sslip.io');
  const rpc = new Connection(baseUrl, 'confirmed');
  assert.equal(await rpc.getGenesisHash(), DEVNET);
  const health = await request('/health');
  assert(health.ok && health.program === String(PROGRAM_ID) && health.release?.slot);
  const program = await rpc.getAccountInfo(P.programData, 'finalized');
  assert(
    program &&
      program.data[12] === 1 &&
      health.release.program === String(PROGRAM_ID) &&
      health.release.idlHash === idlHash &&
      health.release.programHash === executable(program.data.subarray(45)) &&
      health.release.slot === Number(program.data.readBigUInt64LE(4)),
  );
  checkSignature(health.release, program.data.subarray(13, 45));
  const quota = await request('/quota');
  assert(
    quota.available && Math.min(quota.ipRemaining, quota.dayRemaining) >= quota.eightFreshLamports,
    'Insufficient hosted sponsorship for the booked roster',
  );
  const sponsor = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
  const owner = String(sponsor.publicKey),
    treasury = 'BGjDQKRS5qVLb3AZ4ucWLjiEQwomypDcgo25t7LhB1Nx';
  const config = await rpc.getAccountInfo(P.config, 'finalized');
  assert(
    config?.owner.equals(PROGRAM_ID) && !config.data.subarray(8, 40).equals(sponsor.publicKey.toBuffer()),
  );
  assert(
    owner !== health.host && owner !== treasury && (await rpc.getBalance(sponsor.publicKey)) >= PRICE + 5000,
  );
  const { launch } = await import('../../game/tests/browser.mjs');
  const browser = await launch();
  try {
    const banner = 1,
      art = banners[banner];
    const bytes = Buffer.from(await (await fetch(site + art.art)).arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), art.digest);
    const start = Math.floor(Date.now() / 1000) + 360;
    const q: Booking = await post({ action: 'quote', sponsor: owner, banner, start });
    const text = ['CRASHO night', q.id, start, art.digest, q.issued, q.expires, owner, treasury, PRICE].join(
      ' ',
    );
    assert(
      /^[a-f0-9]{32}$/.test(q.id) &&
        q.price === PRICE &&
        q.start === start &&
        q.treasury === treasury &&
        q.sponsor === owner &&
        q.cap === 1 &&
        q.banner === banner &&
        q.digest === art.digest &&
        q.art === art.art,
    );
    assert(
      q.expires > Date.now() / 1000 + 30 &&
        q.expires <= q.issued + 240 &&
        q.memo.startsWith(text + ' ') &&
        nacl.sign.detached.verify(
          Buffer.from(text),
          bs58.decode(q.memo.slice(text.length + 1)),
          new PublicKey(treasury).toBytes(),
        ),
    );
    const dir = 'evidence/booking-' + q.id;
    mkdirSync(dir, { recursive: true });
    const invite = site + '/?online=pvp&night=' + q.id;
    console.log('Quote', q, 'Invite', invite, 'Start', new Date(start * 1000).toISOString());
    const tx = payment(q);
    tx.feePayer = sponsor.publicKey;
    tx.recentBlockhash = (await rpc.getLatestBlockhash()).blockhash;
    tx.sign(sponsor);
    const signature = bs58.encode(tx.signature!);
    writeFileSync(dir + '/intent.json', JSON.stringify({ q, signature, invite }, null, 2), { flush: true });
    await post({ action: 'intent', id: q.id, signature });
    console.log('Payment', txUrl(signature));
    try {
      await rpc.sendRawTransaction(tx.serialize());
    } catch {
      console.warn('Uncertain send. Reconciling the one signed payment.');
    }
    const read = () => request('/booking/' + q.id);
    let paid = await read();
    for (let i = 0; i < 60 && !paid.payment; i++) {
      await post({ action: 'verify', id: q.id, signature }).catch(() => {});
      paid = await read();
      if (!paid.payment) await sleep(2000);
    }
    assert(
      paid.payment === signature && paid.status === 'paid',
      'Unresolved payment. Do not pay again. Check the saved signature.',
    );
    const context = await browser.newContext({ viewport: { width: 1100, height: 400 } });
    const pages = await Promise.all(
      Array.from({ length: n }, async () => {
        const p = await context.newPage();
        assert((await p.goto(invite, { waitUntil: 'domcontentloaded' }))?.ok());
        return p;
      }),
    );
    const users = await Promise.all(
      pages.map(async (page, i) => {
        const g = await guest(Keypair.generate());
        const { signer, owner } = g.session;
        const signature = bs58.encode(
          nacl.sign.detached(Buffer.from('CRASHO night ' + q.id + ' ' + owner), signer.secretKey),
        );
        await post({
          action: 'register',
          id: q.id,
          owner: String(owner),
          signer: String(signer.publicKey),
          signature,
        });
        return g;
      }),
    );
    const roster = users.map((g) => String(g.session.owner));
    const games = (await Promise.all(users.map((g) => join(g, roster, q.id)))).sort(
      (a, b) => a.me.seat - b.me.seat,
    );
    const { id, end, c } = games[0],
      bound = await read();
    assert(
      bound.room === id &&
        bound.status === 'bound' &&
        games.every((g) => g.id === id) &&
        bound.digest === art.digest,
    );
    const live = await c.room(P.room(id));
    assert(live && live.started >= start - 5 && live.started <= start + 120);
    console.log('Live room', id, live.started, 'humans', live.humans, 'bots', 8 - live.humans);
    // Render the identical arena texture in each headless guest's page. Label
    // these explicitly as automated views. Browser secrets never leave Node.
    await Promise.all(
      pages.map(async (page, i) => {
        await page.setContent(
          '<body style="background:#251333"><img hidden id="art" src="data:image/webp;base64,' +
            bytes.toString('base64') +
            '"></body>',
        );
        const img = await page.locator('#art').elementHandle();
        await img.evaluate((el: HTMLImageElement) => el.decode());
        const canvas = await page.evaluateHandle(nightBanner, {
          img,
          name: 'Sponsored by ' + owner.slice(0, 6) + '…' + owner.slice(-4),
        });
        await canvas.evaluate((el: HTMLCanvasElement) => {
          document.body.append(el);
        });
        await page.locator('canvas').screenshot({ path: dir + '/headless-' + i + '.png' });
        const { owner: participant, signer } = users[i].session;
        const signature = bs58.encode(
          nacl.sign.detached(placementMessage(bound, String(participant), 'headless'), signer.secretKey),
        );
        await post({
          action: 'placement',
          id: q.id,
          owner: String(participant),
          kind: 'headless',
          signature,
        });
      }),
    );
    const actions = await qualify(games, end);
    console.log(
      'Confirmed guest actions',
      actions.map((s) => txUrl(s, true)),
    );
    await sleep(Math.max(0, end * 1000 - Date.now()));
    for (let i = 0; i < 120; i++) {
      const recap = await read();
      if (recap.status.startsWith('refund')) throw Error('Booking credited: ' + recap.credit);
      if (recap.status === 'delivered' && recap.awards?.every((x: any) => x.ranked && (!x.prize || x.paid))) {
        console.log('Recap', server + '/recap/' + q.id, site + '/replay/' + id, recap.kpis);
        assert(recap.kpis.qualified === n && recap.placements === n && recap.payment === signature);
        const audit = await auditRoom(id, n);
        const receipt = {
          recap,
          audit,
          actions,
          payment: txUrl(signature),
          settlement: txUrl(recap.settlement),
          bell: txUrl(audit.bells[0], true),
          links: recap.links.map((l: any) =>
            l.kind === 'account'
              ? 'https://explorer.solana.com/address/' + l.value + '?cluster=devnet'
              : txUrl(l.value, l.kind === 'er'),
          ),
        };
        writeFileSync(dir + '/receipt.json', JSON.stringify(receipt, null, 2));
        console.log(JSON.stringify(receipt, null, 2));
        return;
      }
      await sleep(4000);
    }
    throw Error('Receipt pending. Check ' + server + '/recap/' + q.id);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(String(e).replace(/token=[^&\s]+/g, 'token=…'));
  process.exitCode = 1;
});
