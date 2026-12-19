# Round 26 · CRASHO

The busy Practice HUD fell from **66 to 10 words on desktop** and **49 to 10 on phone**. The most text in a default modal was **18 words**. All 94 sockets match between the Rust program and the SDK. The minimum centre distance is **8.0 m**.

[Street comparison](compare-lane.jpg) · [Standings comparison](compare-scores.jpg) · [Your creature comparison](compare-away.jpg) · [Phone title comparison](compare-title.jpg)

## Checks

| Command | Result |
| --- | --- |
| Backend `cargo test` | 94 passed, 0 failed, 1 ignored. The ignored test requires a captured devnet market workload. |
| Backend `npm test` | 49 passed, 0 failed |
| Backend `npx tsc --noEmit -p .` | Passed, 0 errors |
| Game `npx tsc --noEmit` | Passed, 0 errors |
| Game `npm test` | 109 unit tests passed, 0 failed. The browser suite also passed 72 views at two sizes. |
| Game `npm run build` | Passed, 2,123 modules transformed |
| Game `npm run qa:round26` | 144 full-size JPEGs plus four separate comparisons. Folder size 4,570,922 bytes including this report. |
| Offline production smoke test | Both sizes passed title settings, bindings, mode switch, Practice launch, menu, base, inventory, creature, standings, rules, market and Auto toggling. |

## Measurements

Each pair gives **desktop / phone** at 1440×900 and 390×844. The D and P links open the captures. The browser ran the same seeded scene against the pre-edit and current game sources. A dash marks a view that previously shared a larger panel or had no standalone screen. The four comparisons use original Round 25 JPEGs at left and new captures at right. Their game states can differ.

The test walks rendered DOM text nodes. It counts words in labels, buttons and scrollable content, including units such as m and /s. It skips numbers, numeric magnitude suffixes, hidden content and collapsed details. The HUD limit is 12 and the default dialog limit is 25. The HUD includes active feed lines and the central banner. Art, canvas lettering, 3D signs, accessible names and hover titles are separate from the DOM count. The test checks hover titles separately.

Practice uses local inventory, points, prices, history and notices. Room screens use serialized local Rust test accounts. Wallet, matchmaking, replay and leaderboard views use offline fixtures. These captures do not establish a live attestation, wallet connection or settlement. No deployment, key access, devnet transaction or commit was performed.


## Title and lobby

| Screen | Before | After | What changed |
| --- | --- | --- | --- |
| Title [D](d-title.jpg) [P](p-title.jpg) | 26 / 26 | 6 / 6 | START defaults to Solo vs 7 bots. Switch mode above it. Left rail for Base, leaders and settings. |
| My Base [D](d-my-base.jpg) [P](p-my-base.jpg) | 406 / 406 | 4 / 4 | Best creature, Wen, season points and START. Holdings and claims sit in Details. |
| Leaderboard [D](d-leaderboard.jpg) [P](p-leaderboard.jpg) | 39 / 39 | 17 / 17 | Top eight, avatars and wins. Expand a player for best value and account. |
| Weekly standings [D](d-week.jpg) [P](p-week.jpg) | 19 / 19 | 4 / 4 | Calendar tab, ranked accounts and leading coins. |
| Connected wallet [D](d-wallet.jpg) [P](p-wallet.jpg) | 34 / 34 | 9 / 9 | Wallet symbol, account and actions. |
| Wallet disconnected [D](d-disconnected.jpg) [P](p-disconnected.jpg) | 9 / 9 | 4 / 4 | Reconnect action and wallet icon. |
| Wallet picker [D](d-pick-wallet.jpg) [P](p-pick-wallet.jpg) | 33 / 33 | 8 / 8 | Guest or connection controls. Extra providers fold into More. |
| Title room limit [D](d-title-quota.jpg) [P](p-title-quota.jpg) | — | 5 / 5 | Clock, Practice and Back. |
| Lobby [D](d-lobby.jpg) [P](p-lobby.jpg) | 36 / 36 | 10 / 10 | Portrait, network and guest or wallet choice. |
| Connect wallet [D](d-connect.jpg) [P](p-connect.jpg) | 25 / 25 | 5 / 5 | Provider buttons or one unavailable state. |
| Finding runners [D](d-finding.jpg) [P](p-finding.jpg) | 10 / 10 | 4 / 4 | Portrait, short phase, progress bar and Cancel. |
| Can’t join [D](d-failure.jpg) [P](p-failure.jpg) | 18 / 18 | 12 / 12 | Retry, wallet choice and exit. Diagnostics collapsed. |
| Free rooms used [D](d-quota.jpg) [P](p-quota.jpg) | 27 / 27 | 13 / 13 | Clock status and Practice shortcut. Diagnostics collapsed. |

## Play

| Screen | Before | After | What changed |
| --- | --- | --- | --- |
| Common entrance [D](d-street.jpg) [P](p-street.jpg) | 46 / 34 | 4 / 4 | Radar, one objective, shield clock, rank and wallet in corners. |
| Rare entrance [D](d-gate.jpg) [P](p-gate.jpg) | 46 / 35 | 4 / 4 | Unstocked gap, coloured arch and separate floor band. |
| Street stock [D](d-lane.jpg) [P](p-lane.jpg) | 46 / 34 | 4 / 4 | Open central lane, staggered sockets and contextual rate label. |
| Home approach [D](d-base-play.jpg) [P](p-base-play.jpg) | 46 / 30 | 4 / 4 | Numbered base signs and contextual Home action. |
| Crash [D](d-crash.jpg) [P](p-crash.jpg) | 52 / 31 | 5 / 5 | Red countdown with seconds, one coin and Ride action. |
| Busy Practice [D](d-busy.jpg) [P](p-busy.jpg) | 66 / 49 | 10 / 10 | Loaded runner, active Crash, filled floors, two feed lines and one banner. |
| Room HUD [D](d-room-play.jpg) [P](p-room-play.jpg) | 43 / 19 | 5 / 5 | Same corner controls, room radar, on-chain countdown and TEE status. |

## Practice screens

| Screen | Before | After | What changed |
| --- | --- | --- | --- |
| Your base [D](d-home.jpg) [P](p-home.jpg) | 149 / 149 | 15 / 15 | Wen, Collect, four upgrade cards, Cycle, draw and shop. |
| Upgrades [D](d-upgrade.jpg) [P](p-upgrade.jpg) | 43 / 43 | 15 / 15 | Four core cards and the existing Practice magnet control. |
| Inventory [D](d-inventory.jpg) [P](p-inventory.jpg) | — | 2 / 2 | Numbered creature tiles with storage icons. |
| Garage skins [D](d-skins.jpg) [P](p-skins.jpg) | 31 / 31 | 9 / 9 | Swatches and trophy thresholds. |
| Your creature [D](d-item.jpg) [P](p-item.jpg) | 33 / 33 | 11 / 11 | Art, rarity, income, sale price, multipliers and protection. |
| Creature away from home [D](d-away.jpg) [P](p-away.jpg) | 45 / 45 | 14 / 14 | Return route and locked local actions. |
| Rug Insurance [D](d-cover.jpg) [P](p-cover.jpg) | 35 / 35 | 7 / 7 | Cover time, value and premium chips. |
| Send It [D](d-send.jpg) [P](p-send.jpg) | 38 / 38 | 8 / 8 | Entry and liquidation numbers above the multiplier confirmation. |
| Next Cycle [D](d-cycle.jpg) [P](p-cycle.jpg) | 49 / 49 | 9 / 9 | Required art, price, reset warning and hold to confirm. |
| Airdrop [D](d-gift.jpg) [P](p-gift.jpg) | 52 / 52 | 2 / 2 | Last draw artwork and countdown. Practice awards the welcome draw automatically. |
| Heist menu [D](d-menu.jpg) [P](p-menu.jpg) | 26 / 26 | 18 / 18 | Short action grid and Resume. |
| Settings [D](d-settings.jpg) [P](p-settings.jpg) | 53 / 53 | 7 / 7 | Sound controls with icon tabs for display and controls. |
| Display [D](d-display.jpg) [P](p-display.jpg) | — | 10 / 10 | Quality, scale and visual toggles. |
| Controls [D](d-inputs.jpg) [P](p-inputs.jpg) | — | 10 / 10 | Sensitivity, input options and bindings shortcut. |
| Bindings [D](d-bind.jpg) [P](p-bind.jpg) | 60 / 48 | 18 / 18 | Action glyphs, key caps and controller numbers. |
| How to play [D](d-help.jpg) [P](p-help.jpg) | 46 / 49 | 4 / 4 | Four illustrated steps, one action at a time. |
| Town standings [D](d-scores.jpg) [P](p-scores.jpg) | 116 / 116 | 17 / 17 | Top three highlighted, personal row and expandable details. |
| Match point rules [D](d-rules.jpg) [P](p-rules.jpg) | — | 9 / 9 | Five scoring rows behind the information icon. |
| Season [D](d-season.jpg) [P](p-season.jpg) | 88 / 88 | 16 / 16 | Ranked avatars and season totals. |
| Local top 50 [D](d-local.jpg) [P](p-local.jpg) | 59 / 59 | 2 / 2 | Score history with dates and stats on demand. |
| Coin Wars [D](d-wars.jpg) [P](p-wars.jpg) | 149 / 149 | 2 / 2 | Ranked coin logos and totals. Expand for personal contribution. |
| Scout a base [D](d-base.jpg) [P](p-base.jpg) | 24 / 24 | 7 / 7 | Runner name, creature tiles and route button. |
| Collection [D](d-book.jpg) [P](p-book.jpg) | 256 / 256 | 9 / 9 | Rarity bands, section counters and locked silhouettes. |
| Collection detail [D](d-detail.jpg) [P](p-detail.jpg) | 24 / 24 | 7 / 7 | Creature preview, compact stats, sound and route controls. |
| Pawn Shop [D](d-pawn.jpg) [P](p-pawn.jpg) | 115 / 115 | 4 / 4 | Art and price tiles with a single Sell action. |
| Moonswap [D](d-swap.jpg) [P](p-swap.jpg) | 124 / 124 | 3 / 3 | Filtered trade selection with fee and selection count. |
| Check the trade [D](d-confirm.jpg) [P](p-confirm.jpg) | 15 / 15 | 6 / 6 | Selected art and value, with a second check for Cycle ingredients. |
| Moonswap reveal [D](d-reveal.jpg) [P](p-reveal.jpg) | 16 / 16 | 5 / 5 | Result art, short name, rarity and Done. |
| Live market [D](d-market.jpg) [P](p-market.jpg) | 70 / 70 | 2 / 2 | Logos, prices and percentage changes. Closed cards show clocks. |
| Rug receipts [D](d-receipt.jpg) [P](p-receipt.jpg) | 25 / 25 | 2 / 2 | Lost creature, net loss and share icon. |
| Share card [D](d-share.jpg) [P](p-share.jpg) | 20 / 20 | 2 / 2 | Canvas preview with share, save and copy icons. |
| Diamond Lock [D](d-lockInfo.jpg) [P](p-lockInfo.jpg) | — | 2 / 2 | Lock, duration or cooldown and price. |
| Restoring town [D](d-restore.jpg) [P](p-restore.jpg) | 8 / 8 | 3 / 3 | Recovery icon and Retry. |
| Town paused [D](d-pause.jpg) [P](p-pause.jpg) | 14 / 14 | 3 / 3 | Artwork and Resume. |

## Room screens and proof

| Screen | Before | After | What changed |
| --- | --- | --- | --- |
| Room base [D](d-room-base.jpg) [P](p-room-base.jpg) | 305 / 305 | 15 / 15 | Upgrade cards, draw, Cycle and Pawn Shop. Inventory has its own tab. |
| Room inventory [D](d-room-inventory.jpg) [P](p-room-inventory.jpg) | — | 2 / 2 | Art and numbered positions across pads and storage. |
| Room creature [D](d-room-item.jpg) [P](p-room-item.jpg) | — | 11 / 11 | Rate, price, multipliers, insurance and storage. |
| Match points [D](d-room-scores.jpg) [P](p-room-scores.jpg) | 78 / 78 | 17 / 17 | Eight avatars and scores. Expand a row to pin its base. |
| Room scoring rules [D](d-room-rules.jpg) [P](p-room-rules.jpg) | — | 9 / 9 | Five icon rows and Back. |
| Room market [D](d-room-market.jpg) [P](p-room-market.jpg) | 97 / 97 | 2 / 2 | Quote cards and closed indicators. |
| Room collection [D](d-room-book.jpg) [P](p-room-book.jpg) | 247 / 247 | 9 / 9 | Discovery counts and silhouettes by tier. |
| Room collection detail [D](d-room-detail.jpg) [P](p-room-detail.jpg) | 8 / 8 | 5 / 5 | Artwork, rarity and rate. |
| Match in progress [D](d-room-exit.jpg) [P](p-room-exit.jpg) | 59 / 63 | 4 / 4 | Time, icon shortcuts and Resume. |
| Room Pawn Shop [D](d-room-pawn.jpg) [P](p-room-pawn.jpg) | — | 4 / 4 | Price cards, Sell and Moonswap tab. |
| Room Moonswap [D](d-room-swapShop.jpg) [P](p-room-swapShop.jpg) | — | 3 / 3 | Three selections and fee with locked states. |
| Room Airdrop [D](d-room-gift.jpg) [P](p-room-gift.jpg) | — | 3 / 3 | Art, countdown and welcome draw action. |
| Room Diamond Lock [D](d-room-lockInfo.jpg) [P](p-room-lockInfo.jpg) | — | 3 / 3 | Time, lock price and Back. |
| Room Cycle confirmation [D](d-room-cycleInfo.jpg) [P](p-room-cycleInfo.jpg) | 16¹ | 8 / 8 | Requirement art, reset warning and confirmation replace the browser prompt. |
| Room reveal [D](d-room-reveal.jpg) [P](p-room-reveal.jpg) | 16 / 16 | 5 / 5 | Art, rarity, result and Done. |
| Built on MagicBlock [D](d-room-proof.jpg) [P](p-room-proof.jpg) | 72 / 72 | 11 / 11 | TEE status, Solana account links, grouped receipt links and expandable oracle icons. |
| Podium [D](d-room-results.jpg) [P](p-room-results.jpg) | 114 / 114 | 10 / 10 | Top three, personal totals, replay and home controls. Settlement and ranks in Details. |
| Street replay [D](d-replay.jpg) [P](p-replay.jpg) | 111 / 111 | 18 / 18 | Verification counts and receipt link. Expand technical data, proof or draws. |

¹ The old native confirmation had 16 words on both devices. Its replacement is a game dialog.

## Smaller surfaces

These counts cover individual labels or a representative event. Repeated instances of the same control share one entry. The visible feed, banner and floor controls are also counted in the busy screen above.

| Surface | Before | After | Behavior |
| --- | --- | --- | --- |
| Three score notices together | 8 | 3 | The feed retains the latest two and removes them after 2.5 seconds. |
| Overtake notice | 5 | 2 | Passed Benny → #1 |
| Collection notice | 2 | 1 | Amount plus collected |
| Heist notice | 1 | 1 | Amount plus heist |
| Price pump toast | 7 | 2 | Coin and pumping |
| Yield roll-up | 2 | 2 | Animated amount and Wen/s |
| Welcome draw toast | 4–5 | 2 | Creature thumbnail and draw label |
| Tag banner | 3 | 1 | TAGGED! |
| Heist and survival banners | 2 each | 2 each | One centre banner for 1.2 seconds |
| Legendary, liquidation, swap and drop banners | 1 each | 1 each | Art and event only |
| Crash alert | 2 | 1 | CRASH! plus a separate timed capsule |
| Three-floor placement sheet | 11 | 0 | Layers, numbers and locks. Full floors disappear. |
| Rescue Home control | 21 | 5 | Stalled status and Rescue my Home |
| Claim asset control | 22 | 6 | Removal and income warning, then claim |
| Core claims summary | 2 | 2 | Count with expandable links |
| Price hover | 4 | 2 | Live market. A quote card uses the symbol. |
| Rank, gift, menu, lock and sound hovers | 1–2 | 1–2 | Standings, Airdrop, Menu, Diamond Lock and Sound |
| Base, book and shop shortcuts | 1–2 | 1–2 | Icon buttons with Base & shop, Collection and Pawn Shop hovers |
| Title rail and dialog navigation | 1–3 | 1–3 | Base, leaderboard, settings, tabs, close, previous, next, back and information controls |
| Action and binding hovers | — | 1–3 | Auto, view, guide skip, undo, pin, listen, share, copy, save, reset and binding actions |
| Explorer, proof and receipt hovers | Variable | 1–3 | Short product or receipt label. The full destination remains on the link. |

## Street and controls

- The street spans 264 m at 10 decimetres per metre. The plaza mouth is at z = 540 dm and the end wall is at −2,100 dm. Rust defines socket positions. The SDK mirrors them and the TS test compares all 94 entries with the Rust fixture.
- Counts stay at 24 Common, 24 Rare, 24 Epic, 20 Legendary and 2 Vault sockets. The program still lists 40 at a time. Columns at x = ±4 and ±12 m alternate with a 3 m offset and 8 m row pitch. Each 48 m band ends with 12 m of clear approach. The Vault has a 24 m band. Temporary drops do not add fixed pads.
- Both test suites check 4,371 unique pairs. Practice checks 50 stock refreshes and approaches each socket from the plaza using movement physics. The Vault test opens the gate for the approach. Practice saves migrate old paired discs without rerolling.
- The 13 pairs of refuges avoid socket centres. The Vault wall is at 240 m and its plates at 234 and 246 m. The Insider reveal range is 6 m. The Crash still travels 264,000 mm with a 2.5 s tail. Grab and tag reach retain their prior program values of 11 and 21 dm. Movement speeds and the 60 s runaway lifetime are unchanged, so a runaway from the plaza now expires before reaching the far turn.
- The single price chip follows the top carried creature or SOL, which drives Crash volatility. Online Auto assists movement only. Practice retains its existing autopilot. The original fonts, palette, logo, title artwork and creature assets remain in place.
- The account layout and instruction signatures are unchanged. The program, SDK and client must use the same street coordinates when released. The replay fixture reflects the new Insider depth. Historical rooms recorded with the compressed street can show a different Insider depth.
