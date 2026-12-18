// Run alongside live.mjs using cd backend && node --import tsx ../qa/round11/observe.mjs.
// An independent read-only SDK connection samples Solana before the host reclaims accounts.
import { createRequire } from "node:module";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { CrashoClient, P, decodeRoom } from "../../backend/sdk/src/index.ts";
const { Keypair } = createRequire(
  new URL("../../backend/package.json", import.meta.url),
)("@solana/web3.js");
const out = process.argv.includes("--bot-check")
  ? "../qa/round11/guard/"
  : "../qa/round11/";
const read = async (path) =>
  (
    await fetch("http://127.0.0.1:8787" + path, {
      signal: AbortSignal.timeout(6000),
    })
  ).json();
const { baseUrl, erUrl } = await read("/health");
const c = await CrashoClient.connect({
  baseUrl,
  erUrl,
  wallet: Keypair.generate(),
});
const save = (file, x) =>
  writeFileSync(out + file + ".json", JSON.stringify(x, null, 2) + "\n");
async function settlement(id) {
  const key = P.room(id);
  const rows = await c.base.getSignaturesForAddress(
    key,
    { limit: 15 },
    "confirmed",
  );
  for (const row of rows.filter((r) => !r.err)) {
    const { result: t } = await c.base._rpcRequest("getTransaction", [
      row.signature,
      {
        encoding: "json",
        maxSupportedTransactionVersion: 1,
        commitment: "confirmed",
      },
    ]);
    const logs = t?.meta?.logMessages || [];
    if (
      t &&
      !t.meta.err &&
      logs.some((l) => l.includes("Instruction: SettleRoom")) &&
      logs.includes("Program " + c.program.programId + " success")
    ) {
      console.log("settled", id, row.signature);
      save("settle-" + id, {
        room: String(key),
        signature: row.signature,
        slot: t.slot,
        blockTime: t.blockTime,
        logs,
      });
      return;
    }
  }
}
async function sample(id) {
  const key = P.room(id);
  const { context, value } = await c.base.getAccountInfoAndContext(
    key,
    "confirmed",
  );
  if (!value?.owner.equals(c.program.programId)) return;
  const r = decodeRoom(c.program, key, value.data);
  if (r.status !== "settled") return;
  const {
    points,
    winner,
    score,
    deliveries,
    ticks,
    crashes,
    liquidated,
    swept,
    reseeds,
    started,
    endsAt,
  } = r;
  save("base-" + id, {
    slot: context.slot,
    key: String(key),
    status: r.status,
    started,
    endsAt,
    points,
    winner,
    score,
    deliveries,
    ticks,
    crashes,
    liquidated,
    swept,
    reseeds,
  });
  console.log("base snapshot", id, context.slot, points, winner);
}
const start = Date.now();
let done = false;
do {
  let interval = 4000;
  try {
    const { live, recent } = await read("/rooms");
    for (const row of live) {
      if (
        !row.endsAt ||
        row.endsAt * 1000 - Date.now() > 6000 ||
        existsSync(out + "base-" + row.id + ".json")
      )
        continue;
      interval = 350;
      await sample(row.id);
    }
    for (const row of recent.filter(
      (r) =>
        r.status === "closed" && !existsSync(out + "settle-" + r.id + ".json"),
    ))
      await settlement(row.id);
    const last = readFileSync(out + "browser.jsonl", "utf8")
      .trim()
      .split("\n")
      .at(-1);
    done = ["done", "failure"].includes(JSON.parse(last).type) && !live.length;
  } catch (e) {
    console.log(
      new Date().toISOString(),
      e.message.replace(/token=[^&\s]*/g, "token=[redacted]"),
    );
  }
  if (!done) await wait(interval);
} while (!done && Date.now() - start < 95 * 60000);
process.exit(0);
