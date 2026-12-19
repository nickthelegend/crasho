import { CrashoClient, P, DELEGATION_PROGRAM, decodeHome } from '../../../backend/sdk/src/index.ts';
import { createRequire } from 'node:module';
const { Keypair } = createRequire(process.cwd() + '/package.json')('@solana/web3.js');
async function read() {
  const c = await CrashoClient.connect({
    baseUrl: 'https://rpc.magicblock.app/devnet',
    erUrl: 'https://devnet-tee.magicblock.app',
    wallet: Keypair.generate(),
  });
  const cfg = await c.config();
  const out: any = {
    utc: new Date().toISOString(),
    host: String(cfg.host),
    rooms: Number(cfg.rooms.toString()),
    accounts: [],
  };
  const rows = await c.base.getMultipleAccountsInfo(
    Array.from({ length: out.rooms + 1 }, (_, i) => P.room(i)),
    'confirmed',
  );
  out.occupied = rows.flatMap((a, i) => (a ? [{ id: i, size: a.data.length, owner: String(a.owner) }] : []));
  out.validator = String(cfg.erValidator);
  out.slotMs = cfg.slotMs;
  for (const { id } of out.occupied.filter((p: any) => p.size === 2160)) {
    const key = P.room(id),
      r = await c.room(key, 'base');
    if (!r) {
      out.accounts.push({ id, closed: true });
      continue;
    }
    const keys = [key, ...r.homes, ...P.avatars(key), P.secret(key)];
    const b = await c.base.getMultipleAccountsInfoAndContext(keys, 'confirmed');
    const e = await c.er.getMultipleAccountsInfoAndContext([key, ...r.homes], 'confirmed');
    const er = await c.room(key, 'er');
    out.accounts.push({
      id,
      room: String(key),
      status: r.status,
      started: r.started,
      er: er?.status,
      erOwner: String(e.value[0]?.owner),
      humans: r.humans,
      created: r.created,
      endsAt: r.endsAt,
      baseSlot: b.context.slot,
      erSlot: e.context.slot,
      delegated: b.value.slice(1).filter((v) => v?.owner.equals(DELEGATION_PROGRAM)).length,
      parts: keys.map((key, i) => {
        const a = b.value[i],
          h = i > 0 && i <= 8 && e.value[i]?.data.length === 912 ? decodeHome(c.program, key, e.value[i]!.data) : null;
        return {
          key: String(key),
          size: a?.data.length,
          owner: String(a?.owner),
          home: h
            ? {
                baseBinding: String(decodeHome(c.program, key, a!.data).inRoom),
                owner: String(h.owner),
                inRoom: String(h.inRoom),
                cash: h.cash,
              }
            : undefined,
        };
      }),
    });
  }
  console.log(JSON.stringify(out, null, 2));
}
read().catch((e) => {
  console.error(e.message.replace(/token=[^&\s]+/gi, '[redacted]'));
  process.exitCode = 1;
});
