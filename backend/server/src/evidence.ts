import { PROGRAM_ID } from '../../sdk/src/index.ts';
import type { PublicKey } from '@solana/web3.js';
import idl from '../../sdk/src/idl/crasho.json' with { type: 'json' };

export function scopedEvents(logs: string[], room: PublicKey) {
  const stack: string[] = [],
    events: { name: string; body: Buffer }[] = [];
  for (const line of logs ?? []) {
    const m = line.match(/^Program (\w+) invoke /);
    if (m) stack.push(m[1]);
    else if (/^Program \w+ (success|failed)/.test(line)) stack.pop();
    else if (stack.at(-1) === String(PROGRAM_ID) && line.startsWith('Program data: ')) {
      const b = Buffer.from(line.slice(14), 'base64');
      if (!b.subarray(8, 40).equals(room.toBuffer())) continue;
      const event = idl.events.find((e) => b.subarray(0, 8).equals(Buffer.from(e.discriminator)));
      if (event) events.push({ name: event.name, body: b.subarray(40) });
    }
  }
  return events;
}
