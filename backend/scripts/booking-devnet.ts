// Operator-run only. One real devnet transfer. No faucets, deployment or retries with a new signature.
import { readFileSync, realpathSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { checkApproval } from '../sdk/src/manifest.ts';
import { executable, idlHash } from '../server/src/release.ts';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import nacl from 'tweetnacl';
import bs58 from 'bs58';
import assert from 'node:assert/strict';
import { P, PROGRAM_ID } from '../sdk/src/index.ts';

import { nightKey } from '../sdk/src/night.ts';
import { payment, PRICE, DEVNET, banners, type Booking } from '../server/src/booking.ts';
import { baseUrl, sleep, server } from './guest.ts';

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
  const refund = process.env.CRASHO_REFUND_DRILL === '1';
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
  await checkApproval(rpc, health.release, program.data.subarray(13, 45));
  const quota = await request('/quota');
  assert(
    quota.available && Math.min(quota.ipRemaining, quota.dayRemaining) >= quota.eightFreshLamports,
    'Insufficient hosted sponsorship for the booked roster',
  );
  const sponsor = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
  const owner = String(sponsor.publicKey),
    treasury = process.env.CRASHO_TREASURY_ADDRESS;
  assert(
    treasury && health.treasury === treasury && health.host !== treasury,
    'Pin the separate treasury address',
  );
  const config = await rpc.getAccountInfo(P.config, 'finalized');
  assert(
    config?.owner.equals(PROGRAM_ID) && !config.data.subarray(8, 40).equals(sponsor.publicKey.toBuffer()),
  );
  assert(
    owner !== health.host &&
      owner !== treasury &&
      (await rpc.getBalance(sponsor.publicKey)) >=
        PRICE + 5000 + (await rpc.getMinimumBalanceForRentExemption(145)),
  );
  const { launch } = await import('../../game/tests/browser.mjs');
  const browser = refund ? undefined : await launch();
  try {
    const banner = 1,
      art = banners[banner];
    const bytes = Buffer.from(await (await fetch(site + art.art)).arrayBuffer());
    assert.equal(createHash('sha256').update(bytes).digest('hex'), art.digest);
    const start = Math.floor(Date.now() / 1000) + 360;
    const q: Booking = await post({
      action: 'quote',
      sponsor: owner,
      banner,
      start,
      rehearsal: true,
      crew: 'Hat Crew',
    });
    const text = [
      'CRASHO night',
      q.id,
      start,
      art.digest,
      q.issued,
      q.expires,
      owner,
      treasury,
      PRICE,
      'v2',
      '-',
      'Hat_Crew',
      1,
      '4-8/1-attended/2-browser/1200s',
    ].join(' ');
    assert(
      /^[a-f0-9]{32}$/.test(q.id) &&
        q.escrow === String(nightKey(q)) &&
        q.deadline === q.start + 1200 &&
        q.rehearsal &&
        !q.pair &&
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
    if (refund) {
      const { drill } = await import('./refund-drill.ts');
      await drill(q, rpc, sponsor, dir, read);
      return;
    }
    const timings = Array.from({ length: n }, () => ({
      guestAt: 0,
      matchedAt: 0,
      playableAt: 0,
      firstInputAt: 0,
    }));
    const pages = await Promise.all(
      Array.from({ length: n }, async (_, i) => {
        const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, hasTouch: true });
        const p = await ctx.newPage();
        p.setDefaultTimeout(30000);
        p.on('pageerror', (e) => console.warn('Browser', i, e.message.slice(0, 120)));
        assert((await p.goto(invite, { waitUntil: 'domcontentloaded' }))?.ok());
        p.on('websocket', (ws) =>
          ws.on('framereceived', ({ payload }) => {
            try {
              if (JSON.parse(String(payload)).type === 'matched') timings[i].matchedAt = Date.now();
            } catch {}
          }),
        );
        timings[i].guestAt = Date.now();
        await p.locator('[data-go=guest]').click();
        await p.waitForSelector('#net-play', {
          timeout: Math.max(60000, start * 1000 - Date.now() + 150000),
        });
        timings[i].playableAt = Date.now();
        return p;
      }),
    );
    const bound = await read(),
      id = bound.room;
    assert(
      Number.isSafeInteger(id) &&
        bound.status === 'bound' &&
        bound.roster.length === n &&
        bound.digest === art.digest,
    );
    const actions: { browser: number; at: number; control: string }[] = [];
    await Promise.all(
      pages.map(async (p, i) => {
        const began = Date.now();
        let capture = 0,
          locked = 0;
        while (Date.now() < began + 330000 && (await p.locator('#net-play').isVisible())) {
          const ui = await p.evaluate(() => ({
            hand: document.querySelector<HTMLElement>('#net-action')?.innerText ?? '',
            ready: !!document.querySelector('#net-action:enabled'),
            auto: document.querySelector('[data-go=auto]')?.getAttribute('aria-pressed'),
            alarm: !!document.querySelector('#net-play.surge'),
            challenge: document.querySelector('#net-tip')?.textContent ?? '',
          }));
          if (Date.now() - began > [3500, 93000, 208000][capture]) {
            await p.screenshot({ path: dir + '/arena-' + i + '-' + capture++ + '.png' });
          }
          const use = ui.ready && /Grab|Place|Tag|Yoink|Steal|Catch|Climb|Hold|Bank/i.test(ui.hand);
          const defend =
            !use && Date.now() - locked > 60000 && /defend|incoming|coming for/i.test(ui.challenge);
          const selector = use
            ? '#net-action'
            : defend
              ? '#net-lock'
              : ui.auto === 'false' && !ui.alarm
                ? '[data-go=auto]'
                : null;
          if (selector) {
            if (defend) locked = Date.now();
            const button = p.locator(selector);
            if ((await button.isVisible()) && (await button.isEnabled())) {
              await button
                .click({ delay: use && /yoink|steal|hold/i.test(ui.hand) ? 3300 : 80, timeout: 5000 })
                .then(() => {
                  timings[i].firstInputAt ||= Date.now();
                  actions.push({ browser: i, at: Date.now(), control: use ? ui.hand : selector });
                })
                .catch(() => {});
            }
          }
          await sleep(450);
        }
      }),
    );
    writeFileSync(dir + '/browser-inputs.json', JSON.stringify({ actions, timings }, null, 2));
    for (let i = 0; i < 120; i++) {
      const recap = await read();
      if (recap.status.startsWith('refund')) throw Error('Booking credited: ' + recap.credit);
      if (recap.status === 'delivered' && recap.awards?.every((x: any) => x.ranked && (!x.prize || x.paid))) {
        console.log('Recap', server + '/recap/' + q.id, site + '/replay/' + id, recap.kpis);
        assert(
          recap.kpis.qualified === n &&
            recap.browserPlacements === n &&
            recap.evidence.length === n &&
            recap.release &&
            recap.payment === signature,
        );
        const audit = await auditRoom(id, n);
        const receipt = {
          recap,
          audit,
          timings,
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
        assert(
          audit.report.rawPass && audit.report.adjustedPass,
          'Release failure threshold missed. Evidence retained.',
        );
        assert(
          timings.every(
            (t) => t.matchedAt && t.firstInputAt >= t.matchedAt && t.firstInputAt - t.matchedAt < 25000,
          ),
          'Matched to first input exceeded 25s or was not measured',
        );
        assert(audit.sustained, 'Sustained play gate missed. Evidence retained.');
        return;
      }
      await sleep(4000);
    }
    throw Error('Receipt pending. Check ' + server + '/recap/' + q.id);
  } finally {
    await browser?.close();
  }
}
run().catch((e) => {
  console.error(String(e).replace(/token=[^&\s]+/g, 'token=…'));
  process.exitCode = 1;
});
