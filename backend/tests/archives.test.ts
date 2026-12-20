import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { P } from '../sdk/src/index.ts';
import { check, parseTrace, rulesFor, catalogDigest } from '../../game/src/replay/draw.ts';

for (const id of [91, 109, 110, 111, 113, 114])
  test('finalized devnet room ' + id + ' verifies all draws', () => {
    const record = JSON.parse(readFileSync(new URL('./archives/' + id + '.json', import.meta.url), 'utf8'));
    const bytes = Buffer.from(record.archive, 'base64');
    assert(bytes.subarray(8, 40).equals(P.room(id).toBuffer()));
    const version = rulesFor(bytes, record.slot);
    assert.equal(version, id < 110 ? 1 : id<113?2:3);
    const { checks } = check(parseTrace(bytes), bytes, version);
    assert.equal(checks.length, id === 111 ? 215 : id>=113?236:216);
    assert.deepEqual(
      checks.filter((x) => !x.ok),
      [],
    );
  });
test('unknown deployments, versions and catalogs fail closed', () => {
  for (const slot of [undefined, 0, 534821624, 534879906])
    assert.throws(() => rulesFor(Buffer.alloc(260), slot), /Unsupported/);
  const header = Buffer.concat([Buffer.alloc(250), Buffer.from([255, 3]), catalogDigest]);
  assert.equal(rulesFor(header), 3);
  header[252] ^= 1;
  assert.throws(() => rulesFor(header), /Unsupported/);
});

test('v3 publishes the sampled window, refuses a missing roll and detects a changed roll or drop', () => {
  const archived = JSON.parse(readFileSync(new URL('./archives/110.json', import.meta.url), 'utf8'));
  const legacy = Buffer.from(archived.archive, 'base64');
  const one = Buffer.concat([
    Buffer.from([255, 3]),
    catalogDigest,
    Buffer.from([4, 0]),
    Buffer.alloc(32),
    legacy.subarray(250),
  ]);
  const bytes = Buffer.concat([legacy.subarray(0, 250), one]);
  bytes.writeUInt16LE(one.length, 248);
  const records = parseTrace(bytes);
  assert.throws(() => check(records, bytes, 3), /wave/);
  const siren = records.find((r) => r.kind === 'siren')!;
  assert(siren.kind === 'siren');
  const sample = Buffer.alloc(22);
  sample[0] = 3;
  sample.writeUInt32LE(1700000000, 1);
  sample.writeBigUInt64LE(6000000000n, 5);
  sample.writeInt32LE(-80, 13);
  sample.writeUInt16LE(3200, 17);
  sample[19] = 77;
  sample[20] = 1;
  const trace = Buffer.concat([
    bytes.subarray(0, 351),
    Buffer.from([1]),
    sample,
    Buffer.from([5, 0, 1, 0, 0, 0, 0, 5, 6, 1, 6, 2]),
    legacy.subarray(283),
  ]);
  trace.writeUInt16LE(trace.length - 250, 248);
  const decoded = parseTrace(trace);
  const first = decoded.find((r) => r.kind === 'siren');
  assert(first?.kind === 'siren' && first.wave);
  assert.equal(first.wave.bp, -80);
  assert.equal(first.wave.px, 6000000000n);
  const filtered = decoded.filter((x) => x.kind !== 'siren' || x === first);
  const outcome = check(filtered, trace, 3);
  assert.match(outcome.waves[0], /SOL −0.8% in 30 s/);
  assert.match(outcome.drops[0], /seat 2/);
  assert(outcome.checks.some((x) => x.label.includes('Contested') && x.ok === false));
  first.wave.roll = (Number(outcome.checks.find((x) => x.label.includes('roll'))!.expected) + 1) % 100;
  assert(check(filtered, trace, 3).checks.some((x) => x.label.includes('roll') && x.ok === false));
});

test('local validator booking retains a replayable v3 street, starter draw and wave', () => {
  const fixture = JSON.parse(readFileSync(new URL('./archives/local-v3.json', import.meta.url), 'utf8'));
  const bytes = Buffer.from(fixture.archive, 'base64');
  assert(bytes.subarray(8, 40).equals(P.room(fixture.room).toBuffer()));
  assert.equal(rulesFor(bytes), 3);
  const { checks, waves } = check(parseTrace(bytes), bytes, 3);
  assert.equal(checks.length, 52);
  assert.equal(checks.filter(x => x.label.startsWith('Base starter')).length, 4);
  assert.deepEqual(checks.filter(x => !x.ok), []);
  assert.match(waves[0], /history incomplete.*Slow.*roll 36/);
});
