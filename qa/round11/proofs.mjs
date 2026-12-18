// Read back the host's rollup confirmations and final UI signatures.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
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
const out = "../qa/round11/";
const get = (f) => readFileSync(out + f, "utf8");
const events = get("browser.jsonl").trim().split("\n").map(JSON.parse);
const room = events.find((x) => x.type === "live" && x.index === 13).id;
const signatures = [
  ...Array.from(
    get("host.log").matchAll(
      /room (\d+) (seal confirmed|reseed requested|start confirmed|endByHost confirmed) (\w+)/g,
    ),
    ([, n, cmd, sig]) => ({ room: Number(n), cmd, sig, who: "host" }),
  ),
  ...events
    .filter((e) => e.type === "proof" && e.index === 13)
    .map(({ who, cmd, sig }) => ({ who, cmd, sig, room })),
];
const proofs = [];
for (const row of signatures) {
  const { result: t } = await c.er._rpcRequest("getTransaction", [
    row.sig,
    {
      encoding: "json",
      maxSupportedTransactionVersion: 1,
      commitment: "confirmed",
    },
  ]);
  const logs = t?.meta.logMessages ?? [];
  const verified =
    !!t &&
    t.meta.err === null &&
    t.transaction.message.accountKeys.includes(String(P.room(row.room)));
  const info = {
    ...row,
    verified,
    slot: t?.slot,
    blockTime: t?.blockTime,
    err: t?.meta.err,
    instructions: logs.filter((x) => x.includes("Instruction: ")),
  };
  if (row.cmd === "endByHost confirmed") info.logs = logs;
  if (!verified)
    console.log("unconfirmed", row.room, row.cmd, row.sig.slice(0, 9));
  proofs.push(info);
}
console.log(
  "read back",
  proofs.filter((p) => p.verified).length,
  "of",
  signatures.length,
);
writeFileSync(
  out + "rollup-proofs.json",
  JSON.stringify(proofs, null, 2) + "\n",
);
process.exit(0);
