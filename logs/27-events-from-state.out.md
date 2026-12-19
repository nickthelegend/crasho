Implemented Round 16a. Online toasts now derive from account subscriptions and polling, with program logs retained as a secondary source.

**Live proof:** Hosted room 86 completed and settled by Magic Action. The browser displayed 16 toast lines, including five listings, an Airdrop reward and GAME OVER. An independent account-only observer verified three listings and the bell.

- [Full toast report](qa/round16a/toasts.md)
- [Listed screenshot](qa/round16a/listed.jpg)
- [Airdrop screenshot](qa/round16a/airdrop.jpg)
- [GAME OVER screenshot](qa/round16a/bell.jpg)
- [Settled results](qa/round16a/results.jpg)

**Checks passed:** TypeScript, all 59 tests, and the production build.

**Honest gaps:** The guest shield prevented incoming raids. Raid-related transitions, Moonswap, Send It and Rain coin were unit-tested but not demonstrated live. The browser received raw log notifications during this run, unlike the judge’s earlier probe.

No backend changes, deployment or commit. All processes stopped.