// Offline checks against archived observations, no RPC calls.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (f) => readFileSync(f, "utf8");
const json = (f) => JSON.parse(read(f + ".json"));
const rows = read("wallet/events.jsonl").trim().split("\n").map(JSON.parse);
for (const room of [68, 71]) {
  const { bot, tx, programAt, runnerDistance } = json("catch-" + room + "-1");
  assert.equal(bot.room, room);
  assert(tx.logs.some((l) => l.endsWith("Instruction: GrabRunaway")));
  assert(
    tx.events.some(
      (e) =>
        e.name === "runawayCaught" &&
        e.data.runaway === bot.runaway &&
        e.data.seat === bot.seat,
    ),
  );
  assert.deepEqual(bot.predicted, programAt);
  const [x, z] = bot.from;
  const firstLeg = Math.floor(Math.hypot(x, 540 - z));
  const streetDistance = (tx.blockTime - bot.start) * 29 - firstLeg;
  assert(streetDistance > 0 && streetDistance < 1353);
  assert.deepEqual(programAt, [0, 540 - streetDistance]);
  assert.equal(
    runnerDistance,
    Math.hypot(bot.runner[0], bot.runner[1] - programAt[1]),
  );
  assert(runnerDistance <= 11);
  assert.equal(bot.level, 0);
  assert.equal(tx.signature, bot.signature);
  console.log(
    "Catch",
    tx.slot,
    bot.seat,
    bot.runaway,
    programAt,
    runnerDistance,
  );
}
const proof = json("wallet/proofs");
const host = read("drill-host.log");
for (const phase of ["start", "abort"]) {
  const attempts = [
    ...host.matchAll(
      new RegExp("room 69 " + phase + " attempt (\\d).*fetch failed", "g"),
    ),
  ].map((m) => +m[1]);
  assert.deepEqual(attempts, [1, 2, 3, 4, 5, 6]);
  console.log(phase, attempts);
}
const states = rows.filter(
  (r) => r.type === "timeline" && r.state.some((a) => a[0] === 69),
);
const seq = [];
for (const x of states) {
  const release = x.state.find((s) => s[0] === 69)[2];
  if (release && release !== seq.at(-1)) seq.push(release);
}
assert.deepEqual(seq, ["recovering", "escalated", "recovering", "released"]);
assert.equal(json("escalated").recovering[0].release, "escalated");
const escalated = states.find((r) =>
  r.data.recovering.some((x) => x.release === "escalated"),
);
const unbound = states.find((r) =>
  r.data.recent.some((x) => x.id === 69 && x.release === "released"),
);
assert(
  escalated.homes.every((h) => h.binding === escalated.data.recovering[0].room),
);
assert.equal(unbound.homes.length, 2);
assert(
  unbound.homes.every((h) => h.binding === "11111111111111111111111111111111"),
);
assert.equal(proof.recovery.length, 4);
assert(
  proof.recovery[0].tx.logs.some((l) => l.endsWith("Instruction: AbortRoom")),
);
assert(
  proof.recovery[1].tx.logs.some((l) =>
    l.endsWith("Instruction: ReleaseHomes"),
  ),
);
assert(unbound.homes.every((h) => proof.recovery[1].tx.keys.includes(h.key)));
assert(
  proof.recovery[3].tx.logs.some((l) => l.endsWith("Instruction: CloseRoom")),
);
console.log("Recovery", seq, "both Homes unbound");
for (const w of [390, 1440]) {
  const page = rows.filter((r) => r.width === w);
  const signed = page.filter((x) => x.type === "signed");
  assert.equal(signed.length, 1);
  assert.equal(page.filter((x) => x.type === "sponsor-response").length, 1);
  assert.equal(
    page.filter((x) => x.type === "wallet" && x.event === "declined").length,
    1,
  );
  assert.deepEqual(
    page.filter((r) => r.m?.type === "match").map((r) => r.m.roomId),
    [69, 70],
  );
  const u = proof.players.find((a) => a.owner === signed[0].owner);
  assert.equal(u.balance, 0);
  assert.equal(u.base.fee, 15000);
  assert.equal(u.base.keys[0], proof.host);
  assert.equal(u.base.signature, signed[0].signature);
  assert(u.moves.length && u.moves.every((t) => t.keys[0] === u.signer));
  const count = (name) =>
    u.moves.filter((t) =>
      t.logs.some((l) => l.endsWith("Instruction: " + name)),
    ).length;
  assert.equal(count("Step"), w === 390 ? 5 : 3);
  assert.equal(count("ClaimAirdrop"), 1);
  assert(
    page.some(
      (x) =>
        x.m?.type === "over" &&
        x.m.roomId === 70 &&
        x.m.settledBy === "magic action",
    ),
  );
  assert(
    page.filter((x) => x.type === "screen").every((x) => x.ui.scroll <= w),
  );
  console.log(
    w,
    "wallet",
    u.owner,
    "signer",
    u.signer,
    "transactions",
    u.moves.length,
  );
}
assert(
  !rows.some((r) =>
    ["failure", "console-error", "page-error"].includes(r.type),
  ),
);
assert.equal(rows.at(-1).type, "done");
for (const n of [68, 70])
  assert(
    json("settled-" + n).logs.some((l) =>
      l.endsWith("Instruction: SettleRoom"),
    ),
  );
console.log(
  "Both settled rooms confirmed. No wallet run page or console errors.",
);
const perf = json("software-frames");
assert.deepEqual(perf.errors, []);
assert.equal(perf.room, 71);
assert.equal(perf.over.roomId, perf.room);
assert.equal(perf.over.settledBy, "magic action");
assert(
  json("settled-" + perf.room).logs.some((l) =>
    l.endsWith("Instruction: SettleRoom"),
  ),
);
assert.equal(perf.samples.length, 4);
for (const mode of ["title", "solo"])
  for (const width of [390, 1440]) {
    const r = perf.samples.find((s) => s.mode === mode && s.width === width);
    assert.match(r.renderer, /SwiftShader/);
    assert.equal(r.height, width === 390 ? 844 : 900);
    assert(r.seconds >= 60 && r.visible);
    const sorted = r.frames.slice().sort((a, b) => a - b);
    assert(sorted.reduce((a, b) => a + b, 0) > 59000);
    const q = (f) => sorted[Math.ceil(f * sorted.length) - 1];
    assert.equal(r.medianFps, 1000 / q(0.5));
    assert.equal(r.p5Fps, 1000 / q(0.95));
    assert.equal(r.p95ms, q(0.95));
    assert.equal(r.worstMs, q(1));
    for (const [ms, key] of [
      [33.5, "over33"],
      [50, "over50"],
      [100, "over100"],
    ]) {
      assert.equal(sorted.filter((t) => t > ms).length, r[key]);
    }
    console.log(
      "SwiftShader",
      mode,
      width,
      sorted.length,
      "intervals",
      r.medianFps.toFixed(1),
      "median FPS",
      r.p5Fps.toFixed(1),
      "p5 FPS",
    );
  }
