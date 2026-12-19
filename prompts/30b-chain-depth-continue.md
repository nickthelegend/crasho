# Round 19 (continued): MagicBlock depth a judge can see

You are continuing a round another session started and could not finish. Read, in order:
`CLAUDE`-style context is not needed; read `prompts/30-chain-depth.md` (the full spec), `qa/round16/judge-2-chain.md`
(the judge report it answers), then `git diff` and `git status` in this worktree — that uncommitted work is the
previous session's partial implementation (new `backend/programs/crasho/src/ownership.rs` and `catalog_v1.rs`,
`game/public/owned/v1/*.json` metadata, `backend/sdk/bench/tick.mjs`, `qa/round19/*` CU baselines, and edits to
`lib.rs`, `game.rs`, `economy.rs`, `error.rs`). **It does not compile yet** (`cargo test --lib` fails in `lib.rs`
where `closed_rescue(signer, h.owner, …, now)` was pasted into functions that have no `signer`, `h` or `now`). Keep what
is sound, fix or rewrite what isn't, and finish the spec.

Scope changes from `prompts/30-chain-depth.md`:
- **Skip item 6 (the Hydra branch) entirely.** Claude handles it. Don't write tests or probe programs for it.
- Code style: match the existing files (rustfmt-style spacing, comments like the surrounding code); run `cargo fmt` on
  files you add.
- The Pad `_pad` bytes the previous session reused as a Home journal exist on every devnet Home today and are zero —
  that's fine to reuse, but prove with a test that a zeroed journal reads as "no history" and that no existing field
  moves (account size and field offsets unchanged).

Everything else in `prompts/30-chain-depth.md` stands: Owned → Metaplex Core claim, frozen versioned catalog,
compute cut with before/after CU (the local bench), `/replay/<room>` provably-fair page, TEE attestation via
`verifyTeeRpcIntegrity` (or server-side with /health if it can't run in the browser), per-IP/owner room cap,
cross-room insurance reciprocity, bot-copy limits, owner rescue for a base-bound Home, docs that match reality.
Same rules: you never deploy, never send devnet transactions with the host key, never open `backend/.keys`; Claude
reviews, commits and deploys. Write `qa/round19/REPORT.md` with the CU table, replay proof, attestation result and a
precise list of what Claude must deploy and verify on devnet. All checks (`cargo test`, backend `npm test` +
`npx tsc --noEmit -p .`, game `npx tsc --noEmit`, `npm test`, `npm run build`) must pass. Don't commit or deploy.
Stop every process you start.
