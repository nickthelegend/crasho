import { createRequire } from "node:module";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { CrashoClient, P } from "../../backend/sdk/src/index.ts";
const { Keypair, PublicKey } = createRequire(
  new URL("../../backend/package.json", import.meta.url),
)("@solana/web3.js");
const health = await (await fetch("http://127.0.0.1:8787/health")).json();
const c = await CrashoClient.connect({ ...health, wallet: Keypair.generate() });
const dir = "../qa/round12/";
const save = (file, data) =>
  writeFileSync(dir + file + ".json", JSON.stringify(data, null, 2) + "\n");
async function fetchTx(rpc, sig) {
  const { result: t } = await rpc._rpcRequest("getTransaction", [
    sig,
    {
      commitment: "confirmed",
      encoding: "json",
      maxSupportedTransactionVersion: 1,
    },
  ]);
  assert(t, sig);
  assert.equal(t.meta.err, null);
  const logs = t.meta.logMessages;
  const events = logs
    .filter((l) => l.startsWith("Program data: "))
    .map((l) => {
      try {
        return c.program.coder.events.decode(l.slice(14));
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  return {
    signature: sig,
    slot: t.slot,
    blockTime: t.blockTime,
    keys: t.transaction.message.accountKeys,
    events,
    logs,
    fee: t.meta.fee,
  };
}
const catchLines = ["solo-host.log", "fps-host.log", "drill-host.log"]
  .filter((f) => existsSync(dir + f))
  .flatMap((f) => readFileSync(dir + f, "utf8").split("\n"))
  .filter((l) => l.includes("runaway caught "));
for (const line of catchLines) {
  const bot = JSON.parse(line.slice(line.indexOf("{")));
  const tx = await fetchTx(c.er, bot.signature);
  const event = tx.events.find((x) => x.name === "runawayCaught");
  assert(event);
  assert.equal(event.data.seat, bot.seat);
  assert.equal(event.data.runaway, bot.runaway);
  assert.equal(tx.keys[0], health.host);
  assert(tx.keys.includes(String(P.avatar(P.room(bot.room), bot.seat))));
  const [x, z] = bot.from;
  const distance =
    29 * (tx.blockTime - bot.start) - Math.floor(Math.hypot(x, 540 - z));
  assert(distance > 0);
  const leg = Math.trunc((2320 * 1540) / 2640);
  const programAt = [0, 540 - Math.abs(((distance + leg) % (2 * leg)) - leg)];
  const result = {
    bot,
    programAt,
    runnerDistance: Math.hypot(bot.runner[0], bot.runner[1] - programAt[1]),
    tx,
  };
  console.log(bot, tx.slot, tx.blockTime, programAt, event);
  save("catch-" + bot.room + "-" + bot.runaway, result);
}
for (const id of process.argv.slice(2).map(Number)) {
  const r = P.room(id);
  const rows = await c.base.getSignaturesForAddress(
    r,
    { limit: 50 },
    "confirmed",
  );
  for (const x of rows.filter((x) => !x.err)) {
    const tx = await fetchTx(c.base, x.signature);
    if (tx.logs.some((l) => l.endsWith("Instruction: SettleRoom"))) {
      save("settled-" + id, tx);
      console.log("settled", id, x.signature);
      break;
    }
  }
}
if (process.env.SERIES) {
  const name = process.env.SERIES;
  const events = readFileSync(dir + name + "/events.jsonl", "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse);
  const host = readFileSync(dir + "drill-host.log", "utf8");
  const failed = events.find(
    (e) => e.type === "timeline" && e.data.recovering.length,
  )?.data.recovering[0];
  const live = events.find((e) => e.type === "live").live;
  const results = {
    failed: failed.id,
    live: live.id,
    host: health.host,
    players: [],
    recovery: [],
  };
  for (const [, op, sig] of host.matchAll(
    new RegExp(
      "room " +
        failed.id +
        "( never started: aborted on the rollup| release Homes [^ ]+| close confirmed) (\\w+)",
      "g",
    ),
  )) {
    const tx = await fetchTx(op.includes("close") ? c.base : c.er, sig);
    results.recovery.push({ op, tx });
    console.log(
      op,
      tx.slot,
      tx.logs.filter((l) => l.includes("Instruction: ")).slice(0, 2),
    );
  }
  for (const e of events.filter((e) => e.type === "signed")) {
    const owner = new PublicKey(e.owner);
    const signer = new PublicKey(e.signer);
    const seat = live.players.indexOf(e.owner);
    assert(seat >= 0);
    const base = await fetchTx(c.base, e.signature);
    assert.equal(base.keys[0], health.host);
    assert(base.keys.includes(e.owner) && base.keys.includes(e.signer));
    const balance = await c.base.getBalance(owner);
    const rows = await c.er.getSignaturesForAddress(
      signer,
      { limit: 50 },
      "confirmed",
    );
    const moves = [];
    for (const r of rows.filter((x) => !x.err)) {
      const tx = await fetchTx(c.er, r.signature);
      if (
        tx.keys[0] !== e.signer ||
        !tx.keys.includes(String(P.avatar(P.room(live.id), seat)))
      )
        continue;
      moves.push(tx);
    }
    console.log(
      "wallet",
      seat,
      balance,
      moves.length,
      moves
        .map((x) => x.logs.find((l) => l.includes("Instruction: ")))
        .slice(0, 2),
    );
    assert(
      moves.some((t) => t.logs.some((l) => l.endsWith("Instruction: Step"))),
    );
    results.players.push({
      owner: e.owner,
      seat,
      signer: e.signer,
      balance,
      base,
      moves,
    });
  }
  save(name + "/proofs", results);
}
process.exit(0);
