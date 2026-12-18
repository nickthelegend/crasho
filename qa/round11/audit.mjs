// Read-only ER audit. Run from backend with node --import tsx ../qa/round11/audit.mjs ROOM ...
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { CrashoClient, P } from "../../backend/sdk/src/index.ts";
const { Keypair } = createRequire(
  new URL("../../backend/package.json", import.meta.url),
)("@solana/web3.js");
const { baseUrl, erUrl } = await (
  await fetch("http://127.0.0.1:8787/health")
).json();
const c = await CrashoClient.connect({
  baseUrl,
  erUrl,
  wallet: Keypair.generate(),
});
for (const id of process.argv.slice(2).map(Number)) {
  const key = P.room(id);
  const seen = new Set();
  const counts = {};
  const relevant = [];
  let before, low, high;
  for (let i = 0; i < 16; i++) {
    const batch = await c.er.getSignaturesForAddress(
      key,
      { limit: 1000, before },
      "confirmed",
    );
    if (!batch.length || seen.has(batch.at(-1).signature)) break;
    before = batch.at(-1).signature;
    for (const { signature, slot, blockTime, err } of batch) {
      if (seen.has(signature)) continue;
      seen.add(signature);
      high ??= slot;
      low = slot;
      if (!err) continue;
      const code =
        err.InstructionError?.[1]?.Custom ??
        err.InstructionError?.[1] ??
        JSON.stringify(err);
      counts[code] = (counts[code] || 0) + 1;
      // Reach, target, liquidation, ownership and compute failures, including any failed Tick.
      if (
        ![
          6006,
          6008,
          6012,
          6023,
          6032,
          3007,
          "ComputationalBudgetExceeded",
          "ProgramFailedToComplete",
        ].includes(code)
      )
        continue;
      const { result: t } = await c.er._rpcRequest("getTransaction", [
        signature,
        {
          encoding: "json",
          maxSupportedTransactionVersion: 1,
          commitment: "confirmed",
        },
      ]);
      if (!t) continue;
      const logs = t.meta.logMessages;
      const name = logs
        .find((x) => x.includes("Instruction: "))
        ?.split("Instruction: ")[1];
      const accounts = t.transaction.message.accountKeys;
      if (!accounts.includes(String(key))) continue;
      const seats = P.avatars(key).flatMap((a, i) =>
        accounts.includes(String(a)) ? [i] : [],
      );
      relevant.push({
        slot,
        blockTime,
        signature,
        code,
        name,
        seats,
        signer: accounts[0],
        logs,
      });
    }
    if (batch.length < 1000) break;
  }
  console.log(
    id,
    seen.size,
    low,
    high,
    counts,
    relevant.map((x) => x.name).join(","),
  );
  writeFileSync(
    "../qa/round11/audit-" + id + ".json",
    JSON.stringify(
      {
        id,
        room: String(key),
        high,
        low,
        transactions: seen.size,
        counts,
        relevant,
      },
      null,
      2,
    ) + "\n",
  );
}
process.exit(0);
