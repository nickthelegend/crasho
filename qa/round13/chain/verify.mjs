// From repository root, before committing. Use BASE_REF to compare to the pre-upgrade commit after review.
import { execFileSync } from 'node:child_process';
import { readFileSync as read } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const path = 'backend/sdk/src/idl/crasho.json';
const ref = process.env.BASE_REF || 'HEAD';
const old = JSON.parse(execFileSync('git', ['show', ref + ':' + path]));
const built = JSON.parse(read(path));
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const stable = (type) => JSON.parse(JSON.stringify(type, (k, v) => (k === 'docs' ? undefined : v)));
console.log('Baseline', execFileSync('git', ['rev-parse', ref]).toString().trim());
for (const name of ['Home', 'Profile', 'Week', 'Config', 'Keeper', 'Market', 'Pad', 'WeekEntry']) {
  const find = (d) => d.types.find((x) => x.name === name);
  assert(find(old));
  assert.deepEqual(stable(find(old)), stable(find(built)));
  assert.deepEqual(
    old.accounts.find((x) => x.name === name),
    built.accounts.find((x) => x.name === name),
  );
  console.log(
    'IDENTICAL schema and discriminator where applicable',
    name,
    find(built).type.fields.length,
    'fields',
    digest(JSON.stringify(stable(find(built)))),
  );
}
assert.deepEqual(read(path), read('backend/target/idl/crasho.json'));
console.log('SDK IDL == target IDL', digest(read(path)));
const elf = read('backend/target/deploy/crasho.so');
assert.equal(elf.readUInt32LE(48), 3);
console.log('SBPF v3', elf.length, 'bytes', digest(elf));
const { cut_slot, rows } = JSON.parse(read('qa/round12/tick-cu.json'));
const filtered = rows.filter((x) => x.slot >= cut_slot);
const quantile = (arr, p) => arr[Math.ceil(arr.length * p) - 1];
let peak;
for (const bell of [false, true]) {
  const group = filtered.filter((x) => x.bell === bell);
  const ok = group.filter((x) => !x.err).sort((a, b) => a.cu - b.cu);
  const last = ok.at(-1);
  if (!bell) peak = last.cu;
  console.log({
    cut_slot,
    bell,
    n: group.length,
    failures: group.length - ok.length,
    median: quantile(ok, 0.5).cu,
    p90: quantile(ok, 0.9).cu,
    p99: quantile(ok, 0.99).cu,
    max: last.cu,
    slot: last.slot,
    signature: last.sig,
  });
}
const log = read('qa/round13/chain/all-rust.log', 'utf8');
assert.match(log, /test result: ok\. \d+ passed; 0 failed; 0 ignored/);
const tab = Array.from(log.matchAll(/LOAD (\w+) (\d+) (\d+) (\d+)$/gm), (m) => ({
  case: m[1],
  pads: Number(m[2]),
  median_ns: Number(m[3]),
  p95_ns: Number(m[4]),
}));
assert.equal(tab.length, 10);
console.table(tab);
const max = (n) => Math.max(...tab.filter((t) => t.pads === n).map((t) => t.median_ns));
const estimate = Math.ceil(peak * Math.max(1, max(12) / max(3)));
console.log(
  'Heuristic only. Historical peak x worst native median ratio',
  max(12),
  '/',
  max(3),
  '=>',
  estimate,
  'CU. +30% stress',
  Math.ceil(estimate * 1.3),
  'CU.',
);
