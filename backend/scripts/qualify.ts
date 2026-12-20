import { type CrashoClient, type Seat, MAP, P, rules, decodeAvatar, decodeRoom } from '../sdk/src/index.ts';
import { legalStep } from '../server/src/bots.ts';
import { setTimeout as sleep } from 'node:timers/promises';

// Play the public street. Each participant signs its own moves. Reserve
// separate targets in memory and only count confirmed on-chain deliveries.
export async function qualify(games: { c: CrashoClient; me: Seat }[], end: number) {
  const {
      c,
      me: { room },
    } = games[0],
    targets = new Map<number, number>(),
    ms = Number((await c.config()).slotMs);
  const joined = games.map((g) => g.me.seat);
  const keys = [room, ...joined.map((i) => P.avatar(room, i))];
  const actions: string[] = [],
    last = new Map<number, number>();
  while (Date.now() < (end - 2) * 1000) {
    const { context, value } = await c.er.getMultipleAccountsInfoAndContext(keys, 'confirmed');
    if (value.some((v) => !v)) break;
    const r = decodeRoom(c.program, room, value[0]!.data);
    if (r.status !== 'live') break;
    if (joined.every((i) => r.deliveries[i] > 0)) return actions;
    await Promise.all(
      games.map(async ({ c, me }, index) => {
        const i = me.seat,
          a = decodeAvatar(c.program, keys[index + 1], value[index + 1]!.data),
          pos: [number, number] = [a.x, a.z];
        const now = Math.floor(Date.now() / 1000);
        if (r.deliveries[i]) return;
        if (a.sweptSlot && (context.slot - a.sweptSlot) * ms < 1400) return;
        if (r.crashEnd > now && now >= r.crashAt + 4) return;
        try {
          let dest: readonly [number, number],
            level = 0;
          if (a.carrying) {
            targets.delete(i);
            if (rules.atBase(pos, i)) {
              if (a.level === 1) {
                actions.push(await c.place(me, 255));
                return;
              }
              dest = pos;
              level = 1;
            } else dest = MAP.bases[i];
          } else {
            let slot = targets.get(i);
            if (slot === undefined || !r.street[slot]?.creature) {
              const taken = new Set(targets.values());
              slot = r.street
                .map((l, j) => ({
                  l,
                  j,
                  d: Math.hypot(...rules.socketPos(l.socket).map((x, k) => x - pos[k])),
                }))
                .filter(({ l, j }) => !!l.creature && !l.airdrop && l.socket < 72 && !taken.has(j))
                .sort((a, b) => a.d - b.d)[0]?.j;
              if (slot === undefined) return;
              targets.set(i, slot);
            }
            dest = rules.socketPos(r.street[slot].socket);
            if (!a.level && rules.within(pos, dest, MAP.grabRadius - 2)) {
              const current = await c.room(room);
              if (current?.street[slot]?.creature && current.street[slot].socket === r.street[slot].socket)
                actions.push(await c.grab(me, slot));
              return;
            }
          }
          const dt = Math.min(1000, (context.slot - (last.get(i) ?? 0)) * ms),
            stride = Math.floor(dt * 0.065) - (level !== a.level ? 21 : 0);
          if (stride < 1) return;
          const k = Math.min(1, stride / Math.max(1, Math.hypot(dest[0] - a.x, dest[1] - a.z)));
          const next: [number, number] = [
            Math.round(a.x + k * (dest[0] - a.x)),
            Math.round(a.z + k * (dest[1] - a.z)),
          ];
          if (!legalStep(a, r, next, level, now, context.slot, ms)) {
            targets.delete(i);
            return;
          }
          await c.step(me, ...next, level, true);
          last.set(i, context.slot);
        } catch (e) {
          console.warn(
            'Guest action',
            i,
            String(e)
              .split('\n')[0]
              .replace(/token=[^& ]+/g, 'token=…'),
          );
        }
      }),
    );
    await sleep(350);
  }
  throw Error('Missing qualified seat. Do not count this run as delivered.');
}
