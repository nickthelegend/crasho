// Compare archived browser frames, history and separate Solana account reads.
// Run with --final to require all thirteen completed matches.
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const json = (f) => JSON.parse(readFileSync(f + ".json", "utf8"));
const log = readFileSync("browser.jsonl", "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
const history = json("history");
const passes = log.filter((r) => r.type === "pass");
const sessions = new Map();
const regression = process.argv.includes("--bot-check");
const rows = [];
for (const { index, id } of passes) {
  const { live, latest, closed, frames, homes } = json("room-" + id);
  const base = existsSync("base-" + id + ".json") ? json("base-" + id) : null;
  const settle = existsSync("settle-" + id + ".json")
    ? json("settle-" + id)
    : null;
  const mode = regression || [11, 12].includes(index) ? "bots" : "pvp";
  assert.equal(live.mode, mode);
  assert.deepEqual(
    closed,
    history.recent.find((x) => x.id === id),
  );
  assert.equal(live.players.length, mode === "bots" ? 1 : 2);
  assert.equal(closed.release, "released");
  const messages = log.filter((e) => e.type === "match" && e.roomId === id);
  for (const e of messages) {
    const owner = e.players[e.seat];
    if (!sessions.has(e.who)) sessions.set(e.who, owner);
    assert.equal(sessions.get(e.who), owner);
    assert.equal(
      homes.find((h) => h.owner === owner).inRoom,
      "11111111111111111111111111111111",
    );
  }
  assert.equal(new Set(messages.map((e) => e.who)).size, live.players.length);
  if (base) {
    assert.equal(base.key, live.room);
    assert.equal(base.status, "settled");
    assert.deepEqual(base.points, closed.points);
    assert.equal(base.winner, closed.winner);
    const ranks = base.points
      .map((points, seat) => ({
        seat,
        points,
        wen: base.score[seat],
        deliveries: base.deliveries[seat],
      }))
      .sort(
        (a, b) =>
          b.points - a.points || b.deliveries - a.deliveries || a.seat - b.seat,
      )
      .map((r, i) => ({ ...r, rank: i + 1 }));
    assert.deepEqual(ranks, closed.ranks);
    assert.equal(ranks[0].seat, base.winner);
  }
  if (settle) {
    assert.equal(settle.room, live.room);
    assert.ok(settle.logs.includes("Program log: Instruction: SettleRoom"));
    assert.ok(
      settle.logs.includes("Program log: Instruction: ProcessUndelegation"),
    );
  }
  for (const f of frames.filter(Boolean)) {
    assert.equal(f.roomId, id);
    assert.equal(f.settledBy, closed.settledBy);
    assert.equal(f.winner, closed.winner);
    assert.deepEqual(f.points, closed.points);
    assert.deepEqual(f.ranks, closed.ranks);
  }
  const counts = { ok: {}, failed: {} };
  for (const bot of latest.bots)
    for (const [outcome, actions] of [
      ["ok", bot.actions],
      ["failed", bot.failed],
    ]) {
      for (const [cmd, count] of Object.entries(actions))
        counts[outcome][cmd] = (counts[outcome][cmd] || 0) + count;
    }
  rows.push({
    index,
    id,
    mode,
    room: live.room,
    retries: closed.retries,
    frames: frames.filter(Boolean).length,
    winner: closed.winner,
    points: closed.points,
    release: closed.release,
    settledBy: closed.settledBy,
    snapshotSlot: base?.slot,
    settleSignature: settle?.signature,
    botSampleTick: latest.tick,
    counts,
  });
}
if (process.argv.includes("--final") || regression) {
  assert.equal(log.at(-1).type, "done");
  assert.equal(new Set(sessions.values()).size, regression ? 1 : 2);
  assert.equal(passes.length, regression ? 1 : 13);
  assert.equal(history.recent.length, passes.length);
  assert.equal(history.live.length, 0);
  assert.equal(history.recovering.length, 0);
  for (const r of rows) {
    assert.equal(r.frames, r.mode === "pvp" ? 2 : 1);
    assert.ok(r.snapshotSlot);
    assert.ok(r.settleSignature);
    assert.equal(r.settledBy, "magic action");
    const received = log.filter((e) => e.type === "over" && e.roomId === r.id);
    assert.equal(new Set(received.map((e) => e.who)).size, r.frames);
    for (const e of received) {
      assert.equal(e.winner, r.winner);
      assert.deepEqual(e.points, r.points);
      assert.deepEqual(
        e.ranks,
        history.recent.find((row) => row.id === r.id).ranks,
      );
    }
  }
}
writeFileSync(
  "verified.json",
  JSON.stringify({ players: Object.fromEntries(sessions), rows }, null, 2) +
    "\n",
);
console.log(
  "Verified",
  rows.length,
  "closed rooms,",
  rows.reduce((n, r) => n + r.frames, 0),
  "over frames,",
  rows.filter((r) => r.snapshotSlot).length,
  "account reads,",
  rows.filter((r) => r.settleSignature).length,
  "settlement transactions",
);
