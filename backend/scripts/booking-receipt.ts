// Read only. Rebuilds receipt.json for a delivered booking (no payment, no transactions).
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { auditRoom } from './room-audit.ts';
import { server } from './guest.ts';
const txUrl = (s: string, er = false) =>
  'https://explorer.solana.com/tx/' + s +
  (er ? '?cluster=custom&customUrl=https%3A%2F%2Fdevnet-tee.magicblock.app' : '?cluster=devnet');
const [, , id] = process.argv;
if (!/^[0-9a-f]{32}$/.test(id ?? '')) throw Error('Usage: booking-receipt.ts BOOKING_ID');
const recap = await (await fetch(server + '/booking/' + id)).json();
assert(recap.status === 'delivered' && recap.kpis.qualified === recap.placements, 'Booking not delivered');
const audit = await auditRoom(recap.room, recap.placements);
const receipt = {
  recap,
  audit,
  payment: txUrl(recap.payment),
  settlement: txUrl(recap.settlement),
  bell: txUrl(audit.bells[0], true),
  links: recap.links.map((l: any) =>
    l.kind === 'account' ? 'https://explorer.solana.com/address/' + l.value + '?cluster=devnet' : txUrl(l.value, l.kind === 'er')),
};
writeFileSync('evidence/booking-' + id + '/receipt.json', JSON.stringify(receipt, null, 2));
console.log(JSON.stringify({ payment: receipt.payment, settlement: receipt.settlement, bell: receipt.bell, kpis: recap.kpis, room: recap.room, status: recap.status }, null, 2));
