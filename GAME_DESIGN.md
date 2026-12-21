# CRASHO

**Release design · Phase 0 · Single-player browser practice with seven local rivals**

[CHARACTERS.md](CHARACTERS.md) controls names and the 16 core designs. [ECONOMY.md](ECONOMY.md) controls systems and numbers. [BRIEF.md](BRIEF.md) supplies the world and live oracle. [BUSINESS.md](BUSINESS.md) supplies the hooks and future boundaries. The [asset manifest](design/assets.csv) lists planned work. No assets or gameplay implementation are part of this design pass.

**Build order for readers** · §2 map · §3 movement, listings and Yoink · §4 live prices, the Crash and Send It · §5 money, progression and 30-minute ledger · §6 rivals · §7 screens, copy and hooks · §8 motion and voices · §9 art · §10 rules, saves and extensions · §11 acceptance.

## 1 · The fantasy

The first thing you see on Degen Street is a tomato in rocket boots staring at a sports car made of lasagna. It has a five-year plan. You have five seconds. On the rooftop, Nana Margin Call pulls a megaphone out of her tracksuit. Your best earner has just read its own chart, jumped off the pad and started sprinting for the clock tower. Short Sally is climbing through your garage door. Somewhere behind the bridge a wall of red candlesticks starts moving. You could get to safety easily if you dropped the puppy, but the puppy is making 30 Wen a second.

### First lap and long game

- One click starts at home. The welcome Airdrop opens on pad 1. Trace the nearest Green listing, carry it back, place and Collect. The first 40 seconds teach movement and income. At **“MARGIN CALL!”** point to a roof. From the plaza, watch the Crash break into red wax at the seam.
- At the first bank show Waiting For A Tweet Cheese and Foundation Sold Noodles on the Next Cycle card. On first seeing a rival pad, display its sell value and eligibility. Teach Send It only once its feed is ready. At 9:30 of active play, preview the shield expiry with **“30s left in the tutorial bull market.”** Leave Diamond Lock, Rug Insurance and Cold Wallet one tap away.
- Every minute, choose between a deeper run, a raid or a defence. The ordinary 48 s Crash and 60 s listings realign every four minutes. Permanent goals are 16 core discoveries across sessions, ten Cycles, five unlockable base finishes and local bragging rights. A wipe never ends play.
- Display **“Practice mode: no real money”** throughout. Wen is a local score currency. The Cold Wallet is an in-game storage shelf. No sign-in, real wallet, token, payments, ads, prize, trading link, investment return or external ownership. Playing, protection and sharing are free of real charges.

## 2 · Plaza and Degen Street

### Survey and collision

Use horizontal metres (x,d), with +x right when facing down the street, +d toward the Rug Vault and y up. Map to Three.js (x,y,−d). Ground is y = 0. Intervals include the near boundary and exclude the far one, except at the end wall. Inset solid perimeters by the 0.35 m runner radius. Pads, signs, cash, effects, actors and decorative props never block movement. Block the outer perimeter, base walls and closed gates, street shoulders, raised shelter sides and Rug Vault wall. Keep trucks and building art outside playable space or under decks.

The **plaza** spans x = −32…32 and d = −48…0. The Crash stops at the 28 m opening at d = 0, x = −14…14. A checker stripe marks dry ground at d < 0. The Pawn Shop counter is at (0,−18), the standings pole at (0,−32) and an overhead ticker at (0,−46). Leave the central court clear for diagonal chases. A blue pavement arrow points to your gate. All eight bases are colourful open-front garages with a single central entrance.

| Row d | West, centre x = −23 | East, centre x = +23 |
|---|---|---|
| −6 | 0 · You, blue hoodie | 1 · 100x Larry |
| −18 | 2 · Stable Sid | 3 · Forever Bag Benny |
| −30 | 4 · Copy Cat Carl | 5 · Diamond Dan |
| −42 | 6 · Airdrop Andy | 7 · Short Sally |

- Each base occupies absolute x = 15…31 and row d ±5. Side, back and front walls cannot be jumped. The only door is at absolute x = 15, row d ±2. Recessed floor arrows lead from each pad to the door. Open or locked, the **home stripe** is the owner's 4 m wide exterior apron from absolute x = 14…15, aligned to the door. Crossing onto it counts as reaching home. Spawn, recover and collect the pile at its centre, facing the street. Home actions work inside the owner's lot and on that stripe even when the gate is shut.
- Twelve 2 m sockets, row-major, at absolute x = 20, 23, 26, 29 for each of row d −3, row d, row d +3. Start with the first four open. Cover others with numbered steel caps. The home panel is available from the stripe or a terminal at absolute x = 17, row centre. Paint a **gate clock** over every door, plus name, score and seat icon. All finishes share these bounds.
- An attacker's shortest straight run between adjacent same-side door centres is 12 m. Opposite doors are 30 m apart. No shortcut through another lot. The outside stripe can receive cargo but cannot be used to steal through a wall.

### Five blocks, 264 m end to end

Degen Street is 44 m wide, x = −22…22. The centre 8 m is a straight sprint lane to the Rug Vault door. Listings sit in four columns at x = ±7 m and ±20 m, so the outer pair is a long walk across the lava from the lane. Each boundary has a bright floor inlay, painted icon, overhead name and distance. Zones use floor colours. Creature rarity uses separate badges and one to five stars.

| Block and depth | Floor and sign | Landmark, sound and paired refuge centres d | Listings by ID |
|---|---|---|---|
| Green · 0–60 · 60 m | Turf #79CB66, sneaker | Fountain top at 30, spray and plinks. Fruit stalls at 10, 50 | Common 01–04 |
| Yellow · 60–120 · 60 m | Yellow #F3CC51, clock | Clock tower stairs at 90, double chime. Food truck roofs at 70, 110 | Rare 05–08 |
| Orange · 120–180 · 60 m | Orange #F39048, hard hat | Construction scaffolding at 150, wrench clinks. Rooftop stands at 130, 170 | Epic 09–11 |
| Red · 180–240 · 60 m | Red #C95345, arch | Both bridge arches at 210, tyre rumble overhead. Billboard maintenance decks at 190, 230 | Legendary 12–14 |
| Rug Vault · 240–264 · 24 m | Ink #31243C, keyhole | Two steel service roofs at 252, a deep latch thump. The end wall at 264 splits to emit the crash | Mythic 15–16 |

**Billboards.** Six pairs face both directions at d = 20, 60, 100, 140, 180 and 220, west then east in the oracle order in §4. Each shows the coin, all linked faces, USD quote, signed 60 s change and a 12-candle chart. Group the last 60 genuine one-second samples into five-second open/high/low/close buckets. Leave incomplete buckets blank. No fabricated candles, including on the title. Reuse one quote source for billboards, inspection, ticker and mood.

**Refuges.** At each of the 13 listed centres, mirror one on each side, giving 26 shelters. Each spans centre d ±3. Across that strip, walk from absolute x = 4 to 10 up a linear ramp from y = 0 to 4.6, then stand on the level deck out to x = 14. Model steps, simulate a smooth slope at full horizontal speed. Enter via the inner foot, walk or jump off any edge. No invisible railing. Top faces have white chevrons and a shield. Stripe the ramp at the current safe height. A foot marker changes from a warning triangle to a solid shield when safe. During a Mega Crash, all decks and their ramps extend as specified in §4. The yellow route always targets the full-height deck. Nana Margin Call stands on an inaccessible rooftop above the west bridge at y = 8. Her warning cut-in is visible everywhere.

**Escape audit.** Between normal decks the largest longitudinal gap to a ramp edge is 7 m. Inside the end room it is 9 m. Even from an outer wall beside the gap, going diagonally to the inner foot then straight up costs at most `√(10² + 9²) + 6 = 19.46 m`. At 5.25 m/s plus 0.15 s acceleration allowance that is under 3.86 s. Use the near edge of the ramp as a waypoint, with 0.4 m steering inset for AI. For ledges use centre-point support, permit a grounded approach only at the foot, and allow a drop from above. Do not inflate the ramp footprint by the capsule radius. At the gate always choose a refuge on the current side. From the plaza spawn a Green listing lies within 22 m at refresh. A full return trip to d = 258 at starting speed with one rider takes roughly 80 s before stops, so the safest Rug Vault route includes a roof.

**Rug Vault door.** Solid wall across d = 240 with a 6 m clear central opening, x = −3…3. Two flush brass plates, centres (0,234) and (0,246), radius 1.6. One grounded runner standing on either plate for 0.60 s continuously is sufficient. A brass ring fills, the slab lifts for 0.30 s, then the passage is traversable for exactly 8.00 s for everyone. Display its remaining time on both faces. At expiry block entry and animate down for 0.30 s. Resolve anyone within 0.40 m of the plane to 0.41 m on the side their centre has reached, exact tie toward home. No crush damage. After closing, wait 1.50 s before accepting a fresh hold. A plate must be vacated before it can trigger again. No extensions or stored progress while busy. Either direction can reopen it. From rest, a full stack can cross in well under 2 s of open time. The inner plate and roof remain usable with the door shut. The flood passes through the grate regardless of door state.

## 3 · Run, grab, climb, bank

### Handling and view

| Parameter | Shipping value |
|---|---|
| Runner | 1.65 m tall, upright capsule radius 0.35 m, no runner-to-runner collision. Movement relative to camera yaw. Opposing keys cancel, clamp vector length to 1, analog dead zone 0.15 rescaled to 0–1 |
| Run | Automatic sprint at 7.0 m/s initially. Approach desired horizontal velocity by 32 m/s² on ground, brake at 42 m/s² on released input, 14 m/s² in air. No stamina. Turn mesh at up to 720°/s. Wall slide removes inward velocity |
| Jump | 7.0 m/s launch, gravity 22 m/s², terminal fall 24 m/s. Approx. 1.1 m rise, 0.64 s level flight. 100 ms coyote time and 120 ms jump buffer, one per press, no air jump. No fall damage. High ground requires stairs |
| Load | 1, 2, 3 riders multiply speed by 0.92, 0.84, 0.76 respectively, applied once after upgrades. No jump penalty. Carry 1 initially. Any Yoinked cargo replaces the entire stack modifier with ×0.75, regardless of count. No throwing, shove or manual discard |
| Camera | Third person, initial yaw toward Degen Street, aim 1.25 m up plus 0.6 m forward. Desktop boom 6.4 m, pitch 22° down, 58° vertical FOV. Portrait boom 7.4 m, pitch 28°, 65°. Add 0.35 m boom and 0.15 m aim height per rider. Near/far 0.08/340 m |
| Tracking | Target half-life 75 ms. Horizontal drag right looks right, up looks up. Mouse 0.18°/CSS px, touch 0.24°, stick 165°/s. Pitch 8°–58° down. Unlimited yaw. Recenter behind facing in 0.25 s on command. No forced turns while running home. Sphere sweep radius 0.22 m shortens boom immediately to min 0.65 m, restores with 140 ms half-life. Fade intervening awnings and local stack to 25% if they cover the reticle |
| Readability | Head stack rests at 1.90, 2.68, 3.46 m above feet, 0.72 m max body size, newest on top. A projected ground ring and home arrow remain visible under the stack. Only feet determine ground and flood contact |

### Stock and custody

**40 fresh listings each minute.** Fill at t = 0 and every 60 active seconds even during a Crash. Show **“New listings in 0:42”** and the current number left per zone, especially “Rug Vault · empty”. Pulse rims at 5 s. Reroll unclaimed stock and empties only. A taken disc stays empty. Water passes over listings. Carried, stored and runaway creatures never reroll.

Use five-row bags. Each row is one minute of counts in Green / Yellow / Orange / Red / Rug Vault order. Shuffle rows without replacement using a separate saved bag per mode. This preserves the specified global shares while keeping species in their proper zones.

| Mode | Five minutes of draws | Totals per 200 | Shares in % |
|---|---|---|---|
| Normal | 4 × (22,11,5,2,0) and 1 × (22,12,4,1,1) | 110,56,24,9,1 | 55 / 28 / 12 / 4.5 / 0.5 |
| Next listing after a dump | 4 × (11,22,5,2,0) and 1 × (10,24,4,1,1) | 54,112,24,9,1 | 27 / 56 / 12 / 4.5 / 0.5 |
| Dev hour | 3 × (4,22,10,4,0) and 2 × (4,23,9,3,1) | 20,112,48,18,2 | 10 / 56 / 24 / 9 / 1 |

“Double Rare” doubles the Rare tier specifically. Dev hour doubles every tier above Common. The latter already includes the Rare boost and consumes a pending dump bonus without stacking. One full ordinary bag has exactly one Mythic. A mixed five-minute stretch need not. Only the Rug Vault can create one. Never guarantee a particular face.

- Each street block has 24 possible 1.6 m discs, paired at x = ±2.5 and local d = 2.5 + 5k, k = 0…11. In Red omit the pairs at 232.5 and 237.5 to clear the pressure plate. Red needs at most four sockets. The Rug Vault uses a single active disc at (±2.5,258), side chosen uniformly. Shuffle eligible positions and activate only the row count. Keep at least one of the first two Green pairs active, swapping the last selected disc into the nearest pair if necessary. Unused sockets are flush paint.
- Independently shuffle each zone's species list in complete sets then truncate the last set. Marginal chance per active disc is ¼, ¼, ⅓, ⅓ and ½ respectively. The 12 billboards show quotes, never future draws. Liquidations, Airdrops, Moonswaps and Yoinks are excluded from street share counts.

- **Grab** on a fresh interact press within 1.80 m horizontally and 0.65 m vertically of a stocked disc. Require grounded feet, available capacity and no intervening wall. Nearest wins, then smallest disc ID. Show the exact target's outline, face, tier, coin, projected Wen/s and fixed sell tag. Acquisition is immediate. Apply 0.25 s interaction cooldown. Concurrent claims resolve by rotating priority in §10. Losing the race costs nothing and shows the next free disc. No pickup by walking over one.
- **Home delivery.** Show Place all on the stripe and inside the owner's garage. Interact once to place street riders in pickup order on the lowest free sockets, starting with a selected empty socket within 1.8 m if present. Reaching the stripe secures Yoinked riders automatically first. Street riders still require Place. Full base overflow goes directly to the owner's non-earning Bench. Preview the split. Reserved sockets are never free.
- **Bench.** Group unlimited overflow by species and preserve unique IDs. At home, exchange a benched copy with a settled pad or place one on a free pad. The Bench accepts overflow or a one-for-one exchange only. The Bench earns nothing and cannot be raided. Mark required copies with a pin, taking Bench copies first, then lowest socket. A pin warns before a sale or Moonswap, never prevents a Yoink. No editing held or contested copies. A new Airdrop fills the lowest free pad or goes to the Bench automatically.
- **Collection.** First secure street placement, Airdrop, Moonswap output or delivered Yoink reveals the face forever. Mere sightings, lifts and lost riders leave silhouettes. Distinguish owned, placed, on Bench and in transit. Cold Wallet copies also count as owned. Only settled assets count for card requirements or transactions. Every incoming copy has one origin and one location.

**New-player shield and protection checks.** A new human profile is immune to incoming Yoinks for its first **600 active seconds**, across sessions. Bots are established residents. No action, including an outgoing raid, shortens this shield. It does not block a Crash or Send It liquidation. Each newly placed creature has **30 s** of individual protection, including new owners, first placement from overflow and tag returns. The UI shows the time remaining. To prevent perpetual safety by shuffling, record one protection grant per acquired copy per owner tenure. Voluntary moves, Bench swaps and Cold Wallet withdrawals resume the original deadline, never refresh it. A forced return grants a fresh 30 s. Only occupied, exposed, unclaimed earning pads are targets. No Yoink from reserves, Cold Wallet, a stack or the cash pile.

### Yoink · from pad to pursuit

**Read the room.** A visitor sees the gate clock before crossing. Near any rival pad, highlight the nearest eligible face, breaking ties by lower socket. Inspect the effective rate, fixed sell price and route home. A dotted line traces the exit and the shortest legal way back. No menu or purchase is required. A visible crossed hand explains Full stack, Locked, Reserved or Move closer.

1. **Commit.** Inside an open rival garage, grounded, within 1.60 m horizontally and 0.50 m vertically of an occupied pad, with line of sight and an empty carry slot, hold physical E, the contextual Yoink button or gamepad west continuously for **1.50 s = 90 ticks**. First valid hold reserves the instance and the defending base exclusively until cancellation, return or delivery. This limits each base to one outstanding loss. The owner sees the intruder's name, face and a draining 1.5 s bar immediately. A striped ring fills for both sides. The creature keeps earning on its pad until lift. Walk within range to line up an exit. Release, jump, lose focus, leave range, get tagged, open a modal, or have the gate close to cancel. Clear progress and reservation without penalty. Never retarget a held press.
2. **Lift.** On tick 90 atomically move the same instance into a tagged carry slot. Keep the source pad empty with a glowing return outline. Stop its production immediately. The victim receives **“YOU GOT RUGGED!”**, thief name, stolen face and name, lost Wen/s, direction, distance and the instruction **“Touch the thief. Reverse the transaction.”**. Nana Margin Call yells **“YOU GOT RUGGED!”**. The thief sees **“Get home · −25% speed. Bags are heavy.”**, distance and a home arrow. A white broken-chain icon, magenta glow and double trail identify each stolen rider for everyone. No score, sell rights, discovery or counter increment at lift.
3. **Run.** Each lifted creature consumes one ordinary slot. Additional lifts require a fresh hold and a free slot. Different owners may pursue the same carrier. One or more stolen copies set running speed to exactly 75% of the current unloaded speed, **5.25 m/s at Speed 0**. No other load penalty stacks. Keep movement, jumps, plates, cash collection and lock controls. The thief cannot hand off, discard, merge or sell the load, or start Next Cycle. The victim retains already produced cash. No production for either side in transit.
4. **Tag.** Automatic owner contact, no attack button. Check swept horizontal centre distance ≤1.65 m, vertical separation ≤1.30 m and clear line of sight across the entire movement segment. Only the original owner can tag a thief for that pad. Contact interrupts the hold and reclaims every copy the same thief took from that owner. A runner already touching the owner cannot start a hold. Tagging requires no free slot. Other owners’ riders and street cargo stay put. A stolen copy flies back to its reserved socket, starts earning next interval and leaves the thief's stack. The thief cannot start another hold in that same garage for 8 s. No movement stun or cash loss. A thief must leave contact before trying again.
5. **Finish.** First contact with the thief's home stripe transfers all remaining stolen instances to the thief, fills free pads then Bench and releases old sockets. Recalculate production with the new owner's multiplier. Show **“Yoink banked. Hostile acquisition.”** to the winner and **“Got away. New villain unlocked.”** with the face and new owner to the victim. Increment each winner's per-species **times yoinked** once per delivered copy. Track times lost separately. Never count an interrupted theft. Start 30 s placement safety, settle §5 bonuses and start the victim’s automatic **20 s** lock.
6. **Crash or tie.** When caught, destroy ordinary street riders and return each stolen rider to its own source, even behind a lock. Resolve events in order of contact along the tick's movement. If simultaneous, crash before tag before stripe. At the hold boundary a valid lock or tag beats lift. A tag after crossing never undoes a completed transfer. During pursuit both sides can still raid others. Block Next Cycle for participants in a hold or outstanding theft until every reservation involving them clears. Suspending or saving never settles a chase.

**Chase tuning.** From the centre of the closest middle-row pad, a straight 5 m exit and 12 m adjacent-door sprint take about 3.24 s at 5.25 m/s before cornering, plus the 1.50 s hold. Across the plaza, it takes 5.52 s from one door to the near edge of the opposite home stripe, 29 m away. On a straight pursuit an empty Speed 0 owner gains 1.75 m/s. From 6 m behind, contact takes (6 − 1.65) / 1.75 = 2.49 s. Cutting diagonally toward a thief’s gate beats following their footprints. A defender deep in Red should rely on the gate. Show the attacker’s destination even when pursuit is hopeless.

### Diamond Lock · buy time with the button

Press **L**, tap **Diamond Lock** or press gamepad left shoulder in play, anywhere in town. Each manual activation costs **500 Wen** from the bank, independent of rank. No hold. Show cost before pressing. Insufficient funds, active bars or cooldown reject without charge. When ready, immediately raise solid laser bars for **60 s** at rank 0, followed by **120 s** cooldown after the bars drop. With a funded base, activation at relative t = 0 means locked on [0,60), cooling on [60,180), ready at 180. Never refresh early. Upgrades extend only future active intervals. A rejected press displays the remaining time.

- A shut gate admits nobody, including its owner. The owner can exit and still use the exterior home stripe, terminal actions and cash pile. On activation, interrupt unfinished hostile holds and move visiting runners already inside to the nearest point on the outside apron, preserving cargo. No remote recall of completed lifts. Check contact at the landing point, never across the ejection path. Nobody can jump over, slip around or tag through laser bars.
- Over every base show a closed padlock and remaining seconds, then an open padlock with **Open · cooldown 1:59**, then **Open · ready**. Round up to whole seconds and pulse the final three. All eight states also appear in the standings. Never hide the target timer behind an alert. An intruder waiting at zero still needs to enter and start a new hold.
- Activation wins a same-tick entry race. Next Cycle drops active bars and preserves any remaining cooldown, starting a full 120 s cooldown if it ended a live lock. The automatic lock survives Next Cycle. The new-player shield never restarts.

**Robbed cooldown.** At confirmed loss immediately close the victim’s gate for 20 s at no charge. Use the same entry denial and visitor ejection as Diamond Lock. This timer runs alongside the manual active/cooldown timers and never resets either. Effective closure ends at the later active deadline. Show both timers if overlapping. An automatic lock cannot be purchased, shortened or converted into credit. A tag, cancelled hold or market liquidation never triggers it. Bounty, insurance and revenge settle only on confirmed loss.

## 4 · Crash and the real market

### Crash clock

In the ordinary schedule, Crash n starts at `T = 45 + 48 × (n − 1)` seconds, n starting at 1. At T − 5 freeze the latest **eligible** SOL volatility for this Crash, show height and speed, and have Nana Margin Call raise her megaphone and yell **“MARGIN CALL!”**. Five one-second siren beats, numerals 5 to 1, a red horizon and a refuge arrow precede launch. A market change or outage after the shout cannot move the goalposts.

For the last minute use 61 consecutive, fresh SOL closes ending at the warning sample. Define `rᵢ = ln(Pᵢ / Pᵢ₋₁)` and `RV₆₀ = √Σᵢ₌₁…₆₀ rᵢ²`. No annualisation or sign. Normalise `v = clamp(RV₆₀ / 0.006, 0, 1)`. No complete window means v = 0 for hazard sizing, with no displayed invented market value.

| SOL realised move | v | Height H = 2.10 × (1 + v) m | Speed S = 14 × (1 + 0.5v) m/s | Front reaches plaza after launch |
|---|---|---|---|---|
| 0 or baseline hazard | 0 | 2.10 | 14.0 | 18.86 s |
| 0.30% | 0.5 | 3.15 | 17.5 | 15.09 s |
| ≥0.60% | 1 | 4.20 | 21.0 | 12.57 s |

- A continuous wall of red wax with wicks advances from d = 264 toward home. For d ≥ 0 the danger interval is `[T + (264 − d)/S, T + (264 − d)/S + 2.50 s)`. Clip to the street. Check swept movement across the band each tick, including runners heading toward it. Safe if foot y ≥ H at contact or already at d < 0. Jumping from flat ground cannot clear even the smallest Crash. Stepping off a roof into the tail still loses. The last 0.5 s of foam remains dangerous until the shield reads **Clear**. Never use decorative spray as a hitbox.
- **Swept** — atomically return stolen copies and erase only street riders, record IDs for the report, cancel holds, disable control for 1.20 s and return to the home mark facing out. Keep both cash balances, uncontested pads, Collection, upgrades and score. No floor loot or second hit from the same Crash. Autopilot replans after recovery. **Saved** — record a save only on first surviving contact outside, payable when the Crash ends if never swept. Count protected cargo at first contact. **Home** — stayed clear of the band, no survival farming.
- End at trailing edge past d = 0, award once, show results for 3 s without stealing input. In play, show local time to arrival or local clear countdown, then mark the receding band behind anyone already clear. The Rug Vault end can be dry while the street entrance still floods.

### Oracle contract

Read the 12 accounts in exactly the order and spelling of the table in `BRIEF.md`, SOL, BTC, ETH, BONK, WIF, PENGU, JUP, DOGE, PEPE, HYPE, FARTCOIN, USELESS. Maintain one immutable account manifest in `src/market/` copied from that table. All SOL characters share one feed, likewise BTC and ETH. Only the browser oracle adapter touches the network.

1. While the town is active, issue one batched JSON-RPC POST per wall-clock second, `getMultipleAccounts`, all addresses and `{"encoding":"base64"}`, to `https://devnet-tee.magicblock.app`. Timeout 900 ms. On failure use `https://mainnet-tee.magicblock.app` on the next beat. Alternate on continued failure. Stay on healthy fallback for 30 s, then probe primary in place of one poll. Ignore late responses by sequence. Never block Play or a tick on I/O.
2. Require the matching result index, base64 data, 144 decoded bytes. Skip discriminator bytes 0–7 and authority 8–39. Tag at 40 is 0 for Partial with an extra signature-count byte, 1 for Full without it. Reject other tags. Feed ID starts at F = 42 or 41 respectively and spans 32 bytes. From F+32 read signed i64 price, unsigned u64 confidence at F+40, signed i32 exponent at F+48 and signed i64 publish time at F+52, little-endian. Ignore trailing padding. Use integer mantissas. **Price = raw × 10^(−exponent)**. SOL 5534500112 / 10⁸ = 55.34500112, BONK 19054 / 10¹⁰ = 0.0000019054. Preserve precision before display rounding.
3. Reject missing accounts, nonpositive price, exponent outside 0–18, older-than-3-s or more-than-2-s-future publish times against receipt UTC, and backwards publish times within a feed. A repeated fresh publication is still a genuine observation. Keep the last accepted observation for each successful one-second poll slot. Never backfill, interpolate, use a random walk or display cached quotes as live. A missed or invalid slot breaks that feed's continuous window. Clear windows on suspend, endpoint change or page restore.
4. **Unavailable** on a failed batch or no successful response for 3 s. Immediately set all moods to ×1, blank stale values to em dashes and show **“Market closed: live prices unavailable, retrying”**. Isolated bad accounts get the same treatment per affected coin plus its symbol on the banner. Keep other valid feeds live. New valid samples restore prices immediately. Show *Building 60 s history* and ×1 for each incomplete window. The first valid minute can affect income and the next unannounced Crash. No price history in the save is authoritative.
5. For each complete window use `Δ = 100 × (Pnow / P60sAgo − 1)` in percent. Compare unrounded integer ratios. **Pumping** above +0.20% pays ×1.5 with a dance and green sparks. **Flat** from −0.20% through +0.20% inclusive pays ×1. **Dumping** below −0.20% pays ×0.7 with a sulk and tiny personal rain cloud. Clamp final mood to [0.5, 2.0]. Re-evaluate once per accepted second. No stacking. Change reaction only on a state transition.
6. Supply game rules with tick-stamped validated decimal observations and availability, never asynchronous callbacks. Quantise v to nearest 0.0001 before locking the Crash. Store this integer decision in the replay with the observations. Display a sign, arrow, 2-decimal percent and full precision on inspect. Ticker prices use USD with grouping, 2 decimals for ≥1 and 4 significant digits for smaller amounts. Never round a positive quote to zero. Prefix oracle values with **USD**. Game amounts use **Wen**, never a currency symbol.

### Five-minute SOL events

Use **301 consecutive genuine one-second SOL observations**. Compare the newest to the observation exactly 300 s earlier with integer cross-products. The first complete window may trigger. Strictly below −1% fires a **Mega Crash**. Strictly above +1% starts **Green Candle Rain**. Exactly ±1% is quiet. Once either fires, require both 300 more eligible seconds and a reading back inside [−1%,+1%] before another trigger. Remember the return to range even if it happens during cooldown. Save the latch, cooldown, trigger observation ID and any pending event. No repeat from a held level, reload or endpoint switch. These are live observations, never random event rolls.

- **Mega Crash.** On detection display **“Blood in the streets. Rare listings ×2 next refresh.”** Reserve exactly the next 60 s listing boundary, including the current tick if it is a refresh. Immediately begin Nana Margin Call's normal 5 s warning unless a warning or band is already active. In that case finish it, leave 3 s dry, then warn. Replace the next unsounded ordinary warning. Snapshot v at the Mega warning, set height to **2 × H = 4.20–8.40 m** and use ordinary S and 2.50 s tail. Reset subsequent launches to 48 s after the actual Mega launch. No overlapping bands.
- **Counterplay.** At the first warning beat every refuge telescopes from y = 4.6 to **9.2 m** over 0.75 s. Model unfurling scaffold steps and lift the runner with the supporting surface. Ramp footprint, horizontal speed and travel time stay unchanged. Simulate a linear rise over the same 6 m run. Draw a double chevron, safe-height stripe, local ETA and big **MEGA**. Keep clear headroom above every deck. Nana Margin Call’s box and decorative bridge lift an equal amount. Lower together over 0.75 s after global clear. No fall, crushing or controller jump is required.
- **Green Candle Rain.** For **20 eligible seconds** emit one shared burst of five green Wen coins per second starting at onset, one per block including the Rug Vault. Values from shallow to deep are **50 / 100 / 200 / 400 / 800 Wen**, 100 coins, maximum **31,000 Wen** across all runners. Spawn above the lane at x = ±1.5, d chosen from enabled disc depths in that block or its midpoint if empty. Alternate side per burst. Land in 0.35 s, collect within 1.4 m on foot, expire after 3 s or event end, whichever comes first. First contact wins, money directly to bank, no Magnet, mood, Cycle or Send It modifier. The Crash still runs. In the closed Rug Vault, the coins rain inside it.
- **Outage.** Incomplete SOL history cannot start an event. Freeze affected market timers, unfired bonuses and rain pickups during loss of data. Resume rain and pending SOL effects after 301 consecutive valid samples. Ordinary listings use normal odds while the dump bonus is suspended. A Mega Crash already announced keeps its published geometry and finishes for safety. Keep ordinary movement, pad income at neutral affected mood, theft, clocks, Diamond Lock and the baseline Crash playable. Do not manufacture historical events during a gap. The scheduled Dev hour is a calendar event, independent of the oracle.

### Send It · the creature is the collateral

At an owned placed pad show **Send It** with 2x, 5x and 10x, original coin, exact entry, trigger price, countdown, projected Wen/s and the warning **“It can leave. It has legs.”** Show a confirmation with the literal loss condition. No default leverage, direction toggle, real position, cash-out, borrowing or auto-renewal. It is always a bet on an upward move in practice. One active contract per owner, accessible from every settled pad. Start only with a fresh complete 60 s window for that coin. Deduct no fee. After any end, an owner cooldown of 120 active seconds keeps a single safe streak from taking over the economy. Hide nothing behind a percentage rounded for display.

| Choice | Earning rate for up to 120 eligible seconds | Trigger at or below | Example for unboosted Waiting For A Tweet Cheese at flat mood |
|---|---|---|---|
| 2x | normal rate ×2 | entry ×0.995 (−0.5%) | 60 Wen/s |
| 5x | normal rate ×5 | entry ×0.998 (−0.2%) | 150 Wen/s |
| 10x | normal rate ×10 | entry ×0.999 (−0.1%) | 300 Wen/s |

1. Record positive decimal entry P₀, account, observation ID and contract ID. Compare every subsequent genuine sample to the **fixed entry**, never the trailing mood, last sample or local peak. Trigger if 10,000 × Pnow ≤ P₀ × (10,000 − threshold in basis points), after exponent alignment. Use 50, 20 or 10 bp. Evaluate a sample exactly at the expiry boundary before declaring survival. Keep already earned Wen. A successful finish returns to ordinary income. No extra prize.
2. On stale or missing data, freeze remaining leverage time and pay only normal neutral ×1 mood, with no leverage boost. Display **“Send It paused. Even the oracle went outside.”** Restore after a full fresh window. First compare that window’s current quote against the original entry, never interpolate a path through missing time. No liquidation from a stale price or unsampled intraminute excursion. A saved contract retains entry and time through reload.
3. During Send It, block voluntary sale, exchange, movement, Cold Wallet and cancellation. Active theft protection still applies. A lift suspends the contract and its boost while carried. On a tag or Crash return resume against original entry at the next eligible sample. Completed theft ends the contract without passing it to the thief. A Next Cycle confirmation explicitly forfeits active contracts. At equal tick, qualifying market liquidation on the pad beats hold completion, and cancels any reservation.
4. **LIQUIDATED.** Stop production immediately, clear the pad and consume the insurance policy without payout. The same instance screams, leaps **over** the gate in 0.60 s and lands at the exterior stripe. No gate or shield stops it. It then runs via (0,−2) and the street centre line toward d = 232 at **5 m/s**. For d ≥ 0 it is public and catchable by anyone, including the previous owner, via the normal Grab press within 1.8 m with a free slot. It ignores pads and crowds. At d = 232 turn back toward the entrance. Remove it on Crash contact or after 60 active seconds of running if uncaught. A grabbed runaway becomes ordinary cargo and can still be lost. No bonus listing, second asset, sale, insurance, Yoink score or revenge. Do not award another street-delivery score for a previously delivered ID.
5. **Readable chaos.** A visible price line drains toward the threshold. At 80% of the adverse distance, add a sweating face and **“One wick from cardio.”** On breach show coin, signed change since entry, multiplier, runner arrow and **LIQUIDATED**. Never force the camera away from a chase or a roof. On recapture display **“Position reopened. By hand.”**

## 5 · Wen, Next Cycle and score

### Every face has a price

Start at 0 Wen banked, 0 Wen in the pile, four pads, Carry 1, Speed 0, Diamond Lock time 0, Magnet 0 and zero Cycles. Each ordinary placed copy earns **base Wen/s × mood × 1.5ᴿ**, where R is completed Cycles. No extra tier factor. The table shows rates at R = 0. Each asset earns its own sale price in exactly 40 s at flat R0 on an ordinary pad. The normal listing mix has a mean printed rate of 77.225 Wen/s per copy, driven by a small number of expensive faces. Display the live **X Wen/s** above every placed creature in every base, plus a price-tag glyph. On focus, hover, tap or controller inspection, expand to name, coin, tier, base, mood, owner's multiplier, current rate and **Sell X Wen**. Show that fixed price beside the rate on listing, cargo, home, raid, shop, Collection, Airdrop and result cards. Label unplaced rates **If placed**. A stolen asset shows **Returning** or **In chase** at its former socket, never an earning float.

| ID · asset | Coin | Tier | Base Wen/s | Dump / pump Wen/s | Sale in Wen |
|---|---|---|---:|---:|---:|
| 01 · Priority Fee Plum | SOL | Common | 5 | 3.5 / 7.5 | 200 |
| 02 · Sir Bonkalot | BONK | Common | 6 | 4.2 / 9.0 | 240 |
| 03 · Hat Wif No Dog | WIF | Common | 7 | 4.9 / 10.5 | 280 |
| 04 · Tooty Liquidation | FARTCOIN | Common | 8 | 5.6 / 12.0 | 320 |
| 05 · Brain Freeze Huddle | PENGU | Rare | 25 | 17.5 / 37.5 | 1,000 |
| 06 · Waiting For A Tweet Cheese | DOGE | Rare | 30 | 21.0 / 45.0 | 1,200 |
| 07 · Ultra Rare Pepper | PEPE | Rare | 35 | 24.5 / 52.5 | 1,400 |
| 08 · Sir Uselessalot | USELESS | Rare | 40 | 28.0 / 60.0 | 1,600 |
| 09 · Foundation Sold Noodles | ETH | Epic | 120 | 84.0 / 180.0 | 4,800 |
| 10 · Octo Leverage | HYPE | Epic | 140 | 98.0 / 210.0 | 5,600 |
| 11 · Jupuary Jellyroll | JUP | Epic | 160 | 112.0 / 240.0 | 6,400 |
| 12 · Laser Eyes Meatballs | BTC | Legendary | 600 | 420.0 / 900.0 | 24,000 |
| 13 · Lasagna Lambo | SOL | Legendary | 700 | 490.0 / 1050.0 | 28,000 |
| 14 · Still Early Whale | BTC | Legendary | 800 | 560.0 / 1200.0 | 32,000 |
| 15 · Rugzilla | SOL | Mythic | 3,000 | 2100.0 / 4500.0 | 120,000 |
| 16 · Candle King of Crash | ETH | Mythic | 3,500 | 2450.0 / 5250.0 | 140,000 |

Rarity badges are Common lime #9EDB38 ★, Rare sky blue #60BFF5 ★★, Epic violet #A574F5 ★★★, Legendary gold #F4BC36 ★★★★, Mythic rainbow rim with a red #F43745 core ★★★★★. Use dark backplates and numerals for colour-independent reading.

**Pile → bank.** Sum rates without rounding and accrue every active tick, including time standing still and in menus. Each second coins arc into the owner's pile. Its floating amount is unbanked and cannot be stolen or spent. Walk within 0.90 m of your pile, or tap **Collect** from anywhere (physical F or right shoulder), to move the entire balance including fractions into the bank once. Magnet extends only automatic pickup. Continuous standing in range sweeps new income every tick, coalescing feedback to once per second. Show bank and pile separately, whole spendable Wen rounded down and float rates to two decimals with trailing zeros removed. Keep fractions until Next Cycle. No cap, interest or offline catch-up. Sales go directly to bank. When the pile would cover a shortfall, show **Collect X Wen** in place of the disabled purchase, then require a fresh buy action.

### Pawn Shop and Airdrop

- **Sell.** Stand within 2.2 m of the Pawn Shop. Select one settled pad or Bench copy. Show its exact fixed **40 × base Wen/s** cash value, rate lost and post-sale balance. Confirm to remove the copy and pay once. No price premium from mood or Next Cycle. For example, Waiting For A Tweet Cheese at R1 while pumping produces 67.50 Wen/s and still sells for 1,200 Wen. The sale buys 40 seconds of flat R0 production or just 17.78 seconds at that boosted rate. No direct creature purchases or bulk sales.
- **Moonswap.** At the same counter, insert three distinct settled instances of one tier. Duplicate species are fine. Pay **10 × (b₁ + b₂ + b₃) / 3 Wen** from the bank, where b is each selected copy’s printed base rate. Preserve exact thirds and show a ⅓ or ⅔ badge if needed. Insufficient funds or changed inputs cancel all four debits. Guaranteed one output of the next allowed tier. Common → Rare 05–08 at 25% each. Rare → Epic 09–11 at ⅓ each. Epic → Legendary 12–14 at ⅓ each. Legendary and Mythic have no output and cannot be inserted. Show **“Run the Rug Vault for Mythics”**. Only a Rug Vault listing creates a Mythic. A Yoink can relocate an existing one. No roll, code path or Airdrop can mint one elsewhere.
- **Trade value.** For uniform source species, three Commons average 19.50 Wen/s versus 32.50 out, three Rares 97.50 versus 140 and three Epics 420 versus 700. Three copies of Sir Uselessalot into Foundation Sold Noodles keep 120 Wen/s and free two sockets at a cost of 400 Wen. Three Priority Fee Plum copies cost 50 Wen to merge. Moonswap is the only way to convert duplicates into a higher tier. Sale simply removes them. High mood or a card pin can make a trade unattractive. Preview current lost rate, range of possible new rates, every face, sell values and probabilities. Require extra confirmation for pinned copies. A pinned sale or Moonswap lists the missing ingredient by name. Revalidate ownership and reservation before consuming anything. Commit input removal and output placement atomically. Fill lowest free pad then Bench. Play a skippable 1.50 s slot reveal after commit, no second draw on reload.
- **Airdrop.** Auto-deliver once on first join per profile and at each multiple of 300 active seconds across sessions and Cycles. First Airdrop in tier order **80 / 20 / 0 / 0 / 0%**, later **52 / 28 / 15 / 5 / 0%**. Roll 100 equal tickets then uniform species within tier. No pity modifier. Bots get independent rolls on this same schedule. Show countdown, odds and latest receipt. Opening the receipt never claims twice.

### Where the Wen goes

**Sources.** Pads and Cold Wallet accrue to the pile. Airdrops and listings add creatures. The Pawn Shop removes a copy and credits the bank. Green Candle Rain, bounties, revenge and Rug Insurance credit the bank directly. **Sinks.** Upgrades, Diamond Lock, Moonswap fees, premiums and Next Cycle permanently remove Wen. Each Moonswap also consumes three IDs for one new ID. Send It liquidation removes an earner from the owner's books and may destroy it. A Yoink transfers one existing copy, never its accumulated Wen. Record every bonus separately from the transfer.

| Decision | Exact cost and result | Edge cases and feedback |
|---|---|---|
| Rug Insurance | Buy on one owned, uncontested pad for **8 × base rate** from the bank. Coverage lasts **300 active seconds**. A completed theft pays its former owner **40 × base rate** once. Each pad copy may have its own policy | One live policy per ID, no stacking, refund or automatic renewal. Check coverage at confirmed delivery, not lift. End exclusive. Tag or Crash return leaves the original expiry. Sale, Moonswap, liquidation, ownership change and Next Cycle end the policy. Storage keeps the clock running. Show premium, payout, time left and exclusions before Buy |
| Cold Wallet | Two permanent empty bays per base, no fee. From home park a settled pad copy. The freed pad is reusable. Each stored copy earns **0.5 × base × mood × 1.5ᴿ** to the same pile. No Yoink or Send It inside | Withdraw at home to a free socket or exchange with a settled pad copy. No in-flight or active Send It copies. Stored copies count for Next Cycle, consume them at reset. Withdraw before selling or merging. The Bench is non-earning overflow only |
| Bounty | Every tick before new holds rank all eight by exact current production, including Cold Wallet, mood, Cycle and Send It. Highest positive total wears the crown. Tie goes to incumbent then lowest seat. No production means no crown | Freeze crown eligibility when a valid hold begins, before the asset stops earning. Delivery credits the thief **25% of the stolen copy's fixed sale value**. No deduction from victim. Shield and locks still apply |
| Revenge | On each confirmed loss, grant the victim a **90 active-second** ticket against that thief. Deliver a Yoink from that base before expiry for **2 × the newly taken copy's sale value**, on top of keeping it | One ticket per ordered pair. New loss refreshes, never stacks. Use the first successful counter-raid. Separate opponents track separately. Mark the correct garage and countdown. A tag, hold, failed delivery or expired attempt pays nothing. Revenge and bounty add independently |
| Robbed cooldown | **20 s** automatic protection from delivery. See §3 | No fee or manual cooldown reset. The 30 s new-pad grace at the receiving base runs independently |

**Worked settlement.** Insure Lasagna Lambo for 5,600 Wen. Short Sally gets it home before policy expiry. The former owner banks 28,000, the already-vacant pad is released and a revenge clock starts. If the owner later delivers Laser Eyes Meatballs from Short Sally while she carries the bounty, the owner earns 48,000 revenge + 6,000 bounty and keeps Laser Eyes Meatballs. Theft itself prints zero Wen. The policy breaks even at a one-in-five loss probability over its term. For a flat R0 Lasagna Lambo, storing for 60 seconds instead of exposing it gives up 21,000 Wen of income. The right choice depends on how long you expect to be away.

**Value shown on base signs and cards.** Bank + pile + 40 × sum of printed base rates of all settled owned copies on pads, Bench and Cold Wallet. In-transit copies count for neither side until resolved. Do not include upgrades, cosmetics, future income, insurance promises or temporary multipliers. Distinguish this liquidation value from the **production** crown. Use full-precision values internally, e.g. 1.2k Wen/s on a float and 1,200 Wen/s on inspection. Never label Wen as USD.

### Upgrade curves

Buy at home, one rank at a time. For purchase k starting at 1, charge **round-half-up(first price × 1.6^(k−1))** Wen from the original first price. Never compound rounded intermediate costs. Show before, after, cost and remainder. No credit, refunds or timed upgrades.

| Track | Exact successive Wen costs | Effect |
|---|---|---|
| Speed 0 → 6 | 400, 640, 1,024, 1,638, 2,621, 4,194 | +0.7 m/s per rank, 7.0 to 11.2 before load |
| Carry 1 → 3 | 8,000, 12,800 | 2, then 3 riders. One slot per copy |
| Base pads 4 → 12 | 5,000, 8,000, 12,800, 20,480, 32,768, 52,429, 83,886, 134,218 | Open next numbered socket |
| Diamond Lock time 0 → 4 | 3,000, 4,800, 7,680, 12,288 | 75, 90, 105, 120 s active. Always 120 s cooldown |
| Magnet 0 → 4 | 250, 400, 640, 1,024 | Pile radius 2, 4, 7, 12 m. No effect on rain, creatures, opponents or tags |

### Next Cycle cards

At home, empty-handed and clear of active theft claims, have the banked amount and the listed settled copies simultaneously. Collection history alone never counts. Duplicate requirements need distinct instances. Use the numbered faces below with full names on the live card.

| Next Cycle | Banked Wen | Copies needed | New multiplier, displayed |
|---:|---:|---|---:|
| 1 | 550,000 | 06 Waiting For A Tweet Cheese + 09 Foundation Sold Noodles | ×1.50 |
| 2 | 3,000,000 | 01 Priority Fee Plum + 07 Ultra Rare Pepper + 10 Octo Leverage + 12 Laser Eyes Meatballs | ×2.25 |
| 3 | 6,000,000 | 02 Sir Bonkalot + 05 Brain Freeze Huddle + 11 Jupuary Jellyroll + 13 Lasagna Lambo | ×3.38 |
| 4 | 10,000,000 | 03 Hat Wif No Dog + 04 Tooty Liquidation + 08 Sir Uselessalot + 14 Still Early Whale | ×5.06 |
| 5 | 16,000,000 | 09 + 10 + 12 + 15 Rugzilla | ×7.59 |
| 6 | 27,000,000 | 05 ×2 + 13 + 14 + 16 Candle King of Crash | ×11.39 |
| 7 | 44,000,000 | 09 ×2 + 10 ×2 + 15 + 16 | ×17.09 |
| 8 | 72,000,000 | 12 ×2 + 13 ×2 + 14 + 15 | ×25.63 |
| 9 | 115,000,000 | 11 ×2 + 14 ×2 + 15 + 16 ×2 | ×38.44 |
| 10 | 185,000,000 | 12 + 13 + 14 + 15 ×2 + 16 ×2 | ×57.67 |

Hold **Next Cycle** for 1 s on the itemised confirmation. Release, move away, receive a raid hold or lose focus to cancel. Revalidate immediately before committing. Reset **both cash balances, all pad, Bench and Cold Wallet copies including surplus, policies and Send It contracts, all five upgrade tracks and all pad openings above four**. Apply the lock rule in §3. Preserve running cooldowns, revenge deadlines, weekly totals and shield age. Keep Collection, times yoinked, lifetime and session scores, skins, Airdrop deadline, market and crash clocks. Increment R and use exact multiplier 3ᴿ / 2ᴿ. Nana Margin Call yells **“NEXT CYCLE!”**. Light the nearest Green listing. No second welcome Airdrop. At R10 show **All ten cleared. Touch grass?** and pin the next missing species. The town remains playable.

### Thirty minutes on paper

**Scenario, not a forecast.** One new player, flat mood, no SOL event or Dev hour, eligible live windows for the one Send It use. No price series is generated. Assume the listed, legal ID draws, a stocked target on each successful trip, normal shelter stops, and no missed input. Each row collects the pile before spending. Production is prior rate × elapsed active seconds. Net other includes sales, rewards and spending, with the entire remaining balance removed on Next Cycle. Rates and amounts are Wen/s and Wen. Keep full arithmetic, display ledger values to two decimals. ID numbers are in the price table.

| Time | Decision or outcome | Production | Net other | Bank after | Next rate |
|---|---|---:|---:|---:|---:|
| 0:00 | Welcome 01 | 0 | — | 0 | 5 |
| 0:15 | Place 02 | 75 | — | 75 | 11 |
| 0:45 | Place 06, Speed 1 | 330 | -400 | 5 | 41 |
| 1:30 | Place 05, Speed 2 | 1,845 | -640 | 1,210 | 66 |
| 2:25 | 09 replaces 01 | 3,630 | — | 4,840 | 181 |
| 3:20 | Buy pad 5, add 10 | 9,955 | -5,000 | 9,795 | 321 |
| 4:15 | Carry 2, 11 replaces 02 | 17,655 | -8,000 | 19,450 | 475 |
| 5:00 | Airdrop 03 to Bench | 21,375 | — | 40,825 | 475 |
| 5:25 | 12 replaces 05 | 11,875 | — | 52,700 | 1,050 |
| 6:35 | 13 replaces 10 | 73,500 | — | 126,200 | 1,610 |
| 7:45 | 14 replaces 11 | 112,700 | — | 238,900 | 2,250 |
| 8:55 | Buy pad 6, add 12 | 157,500 | -8,000 | 388,400 | 2,850 |
| 9:55 | Next Cycle 1, consume 06 and 09 | 171,000 | −559,400 | 0 | 0 |
| 10:00 | Airdrop 01 | 0 | — | 0 | 7.5 |
| 10:25 | Add 02 | 187.5 | — | 187.5 | 16.5 |
| 11:05 | 07, Speed 1 | 660 | -400 | 447.5 | 69 |
| 12:00 | 10, Speed 2 | 3,795 | -640 | 3,602.5 | 279 |
| 13:00 | Buy pad 5, add 12 | 16,740 | -5,000 | 15,342.5 | 1,179 |
| 13:55 | Pad 6, add 13, insure it | 64,845 | -13,600 | 66,587.5 | 2,229 |
| 14:30 | Short Sally lifts 13 after grace | 78,015 | — | 144,602.5 | 1,179 |
| 14:40 | She delivers, policy pays | 11,790 | +28,000 | 184,392.5 | 1,179 |
| 15:00 | Airdrop 04 fills vacated pad | 23,580 | — | 207,972.5 | 1,191 |
| 15:15 | Return with her 12, revenge + bounty, buy pad 7 | 17,865 | +41,200 | 267,037.5 | 2,091 |
| 16:15 | Buy pad 8, add 14 | 125,460 | -20,480 | 372,017.5 | 3,291 |
| 17:00 | Store 14 in Cold Wallet, Diamond Lock | 148,095 | -500 | 519,612.5 | 2,691 |
| 18:00 | Buy Carry 2, add 13 | 161,460 | -8,000 | 673,072.5 | 3,741 |
| 19:00 | 12 replaces 04 | 224,460 | — | 897,532.5 | 4,629 |
| 20:00 | Airdrop 05 to Bench | 277,740 | — | 1,175,272.5 | 4,629 |
| 21:00 | 14 replaces 02 | 277,740 | — | 1,453,012.5 | 5,820 |
| 22:00 | 12 replaces 01, pin 01 on Bench | 349,200 | — | 1,802,212.5 | 6,712.5 |
| 23:00 | Pad 9, withdraw 14, Diamond Lock | 402,750 | -33,268 | 2,171,694.5 | 7,312.5 |
| 24:00 | Collect, hold the lineup | 438,750 | — | 2,610,444.5 | 7,312.5 |
| 24:55 | Next Cycle 2 with 01, 07, 10, 12 | 402,187.5 | −3,012,632 | 0 | 0 |
| 25:00 | Airdrop 03 | 0 | — | 0 | 15.75 |
| 25:45 | 05, Speed 1 | 708.75 | -400 | 308.75 | 72 |
| 26:30 | 08, Speed 2 | 3,240 | -640 | 2,908.75 | 162 |
| 27:20 | Add 09, Send It 2x | 8,100 | — | 11,008.75 | 702 |
| 28:10 | 06 overflows to Bench | 35,100 | — | 46,108.75 | 702 |
| 28:20 | Moonswap 05 + 08 + 06 → 11 | 7,020 | -316.67 | 52,812.08 | 915.75 |
| 29:20 | 09 expires safely, place 12 | 54,945 | — | 107,757.08 | 1,995.75 |
| 30:00 | Airdrop 04, collect | 79,830 | — | 187,587.08 | 2,013.75 |

- **9:55.** The opening roster grows from 5 to 2,850 Wen/s. Airdrop 03 sits out. Total paid upgrades are 22,040 Wen. Of 559,400 before reset, 550,000 is required and 9,400 is surplus burned. At 10:00 the original shield expires even though the base just restarted.
- **14:30–15:15.** Placement at 13:55 unlocks at 14:25. During the Crash that launched at 14:21, Short Sally has time to hold and escape. Her 14:40 delivery pays insurance. The automatic lock runs to 15:00 and revenge to 16:10. Assume her eligible Laser Eyes Meatballs is outside its grace period, her gate is open and her base leads at hold start. The reply nets 48,000 + 6,000 − 12,800 = 41,200. It is a different creature. The original Lasagna Lambo now belongs to her.
- **17:00–24:55.** Parking Still Early Whale cuts production by 600 Wen/s at R1. Another copy arrives at 21:00. At 23:00 withdraw the first to pad 9. The second reset burns 3,012,632 including 12,632 surplus. At both resets, collect at least one second before the indicated time to start the confirmation hold. The final second's pile burns too.
- **30:00.** The Moonswap fee is 10 × (25 + 40 + 30)/3 = 316⅔. The contract lasts exactly 120 eligible seconds. Finish with **187,587.08 Wen banked, 2,013.75 Wen/s, R2, four pads, 14/16 core discoveries**. Both Rug Vault faces remain. This route is deliberately achievable without a Mythic or lucky pump.
- **Stress cases.** Without insurance, save 5,600 but lose the 28,000 claim. Net −22,400. Without either raid bonus but with the same recovered rate, subtract a further 54,000. At 7,312.5 Wen/s the combined shortfall against the second goal takes about 8.72 s beyond 24:55 plus the hold. A 60 s late final Laser Eyes Meatballs on the first run costs 36,000 Wen and delays the balance crossing by 12.63 s. If Send It is unavailable at 27:20, ordinary Foundation Sold Noodles pays 32,400 less through 29:20.
- **Liquidation branch.** Instead choose 10x on Foundation Sold Noodles, still at R2, and condition on the first qualifying adverse observation exactly 30 s in. At flat mood Foundation Sold Noodles alone has printed 120 × 2.25 × 10 × 30 = 81,000 Wen. It now runs off. If nobody returns it, its 120 s total is 81,000 versus 64,800 for the safe completion of 2x in the table. The extra 16,200 buys just 60 s of lost ordinary production at 270 Wen/s. By 30:00 the branch is ahead only 5,400 in cash and down a 4,800 sale asset plus 270 Wen/s. A breach after only 5 s earns 13,500 and is already 51,300 behind 2x at contract end. Do not assign a made-up probability to either case.

### Score, cosmetics and sessions

| Successful event | Score and guard |
|---|---|
| Street pickup / delivery | +5 per unique listing then +20 / 45 / 95 / 190 / 400 by ascending tier on first secure street delivery, even to Bench |
| Discovery / complete Collection | +100 once per species and +1,000 once for all 16 |
| Open Rug Vault / survive Crash | +20 for triggering the door once per listing cycle. +35 on surviving contact plus 15 per rider protected at first contact, once on clear |
| Collect / Sell / Moonswap / Airdrop | +1 per cumulative 5,000 Wen of banked pile income with remainder retained, +10 per sale, +60 per Moonswap, +15 per delivered Airdrop |
| Yoink / tag / lock | +50 / 90 / 150 / 250 / 450 per stolen copy delivered by tier, +80 per tag returning cargo, +25 for stopping a hold, +20 on manual Diamond Lock activation. No double tag bonus on one contact. Limit each type of raid or defence award per attacker–victim pair to once per 60 s, awarding the highest delivered tier in a batch |
| Speed / Carry / pad / Diamond Lock time / Magnet | +30 / 75 / 50 / 40 / 25 per purchased step |
| Next Cycle | +1,000 × new R once per card |
| Send It / runaway / weather | +40 on completed contract, +25 for securing a runaway once per liquidation ID, +1 per rain pickup, +50 for surviving Mega contact in addition to normal survival |
| Bounty / revenge / cover | +40 per bounty and +60 per consumed revenge ticket. +10 first insurance purchase and +10 first Cold Wallet deposit per Cycle. No score for claims, passive timers, free automatic locks, shares or link clicks |
| Movement, menus, failed holds, lifts alone, empty collection, cosmetic changes, automatic returns, wipes | 0. Never subtract points |

**Base skins.** Default painted concrete at 0 lifetime points, graffiti at 500, gold at 1,500, neon at 4,000, candy at 7,500 and vault steel at 12,000. Preview and equip at home. No statistical changes. Keep the laser and stripe readable on every finish.

**Leaderboards.** Session points start at zero per new match. Lifetime points sum all awards including the current match. In-match ranks all eight by session points, then total street deliveries, then lower seat ID. Local top 50 keeps completed human sessions on this browser, scoring ties by more deliveries then earlier completion sequence. Show alias You, points, duration, deliveries, Yoinks, tags, highest R, date and Auto badge if used. Show the current projected place separately. Return to title banks each nonempty session once. Next Play resets match scores and session stats for everyone, preserving positions, economy, chases, custody and clocks. A reload resumes the unfinished match. Never submit remote scores.

## 6 · The seven neighbours

### Shared movement, raids and defence

Bots share the player's commands, physics, reaction cues, public gate clocks, cash, ownership and contest rules. No secret speed, teleport, reroll forecast or free money. Stagger initial departures by 0.35 s × seat. Think every 12 ticks, staggered by seat modulo 12. Human input and enemy intentions pass through the same validators.

- **Navigate.** Use a shortest-path graph of doors, home stripes, pad centres, plaza corners, street entrance, listings, stair feet, deck centres, plates, threshold and Pawn Shop. Connect walkable sight lines plus explicit routes for ramps and doors. Include gate wait, 0.25 s per pickup stop and current speed after each load change. Replan on stock, lock, theft or warning changes. Ties use lower seat then socket ID.
- **Risk.** Compare the next planned detour plus time to dry ground against first front intersection along that path. Require each rival's margin below. Plan for speed 21 m/s and height 4.20 m until announced. When below margin seek the nearest full-height deck or dry plaza, wait through the local tail plus 0.25 s, then replan. A negative margin accepts a genuinely late arrival. When swept, lose and return the correct riders, respawn after 1.20 s and react to the empty stack. No scripted losses.
- **Street.** Within a bot's allowed blocks prefer missing ingredients, then its signature choice. Add another rider on a ≤4 s detour that passes the risk check. If depleted, work toward home through allowed blocks. Deposit, collect, keep highest actual rates on pads, retain card copies and fill empty sockets. Buy one affordable step on each home visit in repeating priority order Speed, pad, Carry, Diamond Lock time, Magnet. Skip capped or unaffordable steps, stop spending when 70% funded and Next Cycle when eligible. At R10 resume upgrades. Visit the Pawn Shop at most once per 60 s according to the table. “Surplus” excludes card copies and anything reserved.
- **Scout.** A raid check needs a free slot, empty stolen stack and presence in the plaza. Checks missed away from home wait until the next return. Exclude shielded bases, active claims, protected or stored copies and unavoidable gate closures. Respect the 20 s auto-lock. Consider open pads in bases either open or unlocking within 4 s of arrival. Prefer a reachable revenge target, then missing ingredients. Otherwise weight bounty targets ×1.25 and maximise base rate divided by estimated approach + wait + 1.50 s hold + loaded trip home. Apply the personality filters below. If no candidate, continue regular work. A new lock, someone else’s reservation, an owner within 2.5 m of the target, a failed hold or a changed target cancels the attempt. Never wait inside a wall.
- **Escape.** After lift, take the quickest legal route to the home stripe. Each decision predict the owner's location 0.6 s ahead. If the owner would intersect the route within 1 s, try a 3 m sideways waypoint on either side of the direct path. Take the safer legal one if it adds ≤1.2 s, else sprint straight. Never dodge via teleport or immunity.
- **Defend.** After the reaction delay below, cancel shopping and low-priority outings. If still in the hold window and ready with 500 banked Wen, activate Diamond Lock. Otherwise target contact at the pad or cut off the glowing carrier at the earliest reachable point along their predicted path to their own gate, sampled every 0.20 s. If unreachable, run toward the finish until the result. Respect walls and crash shelter. For concurrent threats pursue the most valuable copy first. Stop on resolution and resume the previous goal. Never lock during a chase expecting a recall. A bot already escaping with cargo finishes its short run first unless a funded Diamond Lock can cancel a new hold.
- **Street life.** Names and points within 24 m, readable outfits and stack through 40 m, gate clocks visible across the plaza. Play a 0.8 s signature gesture on return. Up to one nearby 2 s chat bubble every 8 s. Silence banter during threats. Wet rivals shake droplets off their sleeves, winners show the creature to the crowd, owners who tag point back at the empty gate.

| Rival | Route, margin and loss pattern | Raid, lock and defence | Home life and shop |
|---|---|---|---|
| **100x Larry** | Deepest Rug Vault pad, else far Red. −1.5 s. Finishes one last plate hold on a shout and frequently gets swept | Checks every 75 s for Legendary or higher. Locks before a Rug Vault departure. Reacts in 0.8 s | Orange racing jacket. Checks an empty sleeve for collateral. Swaps highest eligible surplus triple |
| **Stable Sid** | Nearest Green only, +5 s. Turns home by T−8 and stays until the entrance clears. Never needs to risk a Crash | Never initiates theft. Locks whenever a visitor is within 6 m of his gate. Guards from the stripe, 0.2 s response | Oversized mint hood. Whispers “I'm just watching”. Sells cheapest surplus |
| **Forever Bag Benny** | Unowned faces through Orange, then fills every slot. +0.2 s. Heavy stacks leave little margin | Checks every 120 s only for a missing face. Locks before leaving with four occupied pads or more. Reacts in 0.4 s | Hugs his smoking stack in padded gloves. Never sells or swaps |
| **Copy Cat Carl** | Follows the highest-scoring other runner's route 1 s late. Picks nearest available face in their block, fallback Yellow after 4 s idle. +0.5 s using delayed trail. Copies some leaps too late | Checks every 60 s only if leader attempted a raid in the last 60 s, selects that tier. Copies leader's lock after 1 s if ready. Responds in 0.6 s | Offset mirrored visor. “I was doing that”. Copies the leader's last valid shop action with own surplus |
| **Diamond Dan** | Red, preferring Laser Eyes Meatballs. Orange fallback. +2 s. Rarely loses except when a shared gate closes | Locks on the first ready decision every cycle, prioritises Diamond Lock time over the default upgrade order. Checks every 100 s for higher-value pads than his weakest. Reacts in 0.2 s | Taps crystal wristwatch. Never sells. Swaps surplus Epic triples |
| **Airdrop Andy** | Nearest missing face, anywhere. +1.25 s, −0.5 s on a final missing face. Turns home 12 s before an Airdrop | Checks 5 s after each Airdrop for a missing face. Locks 2 s before delivery if ready. Reacts in 0.6 s | Gift-box backpack. Counts down on fingers. Sells lowest surplus duplicate after an Airdrop |
| **Short Sally** | Closest dumping coin through Red, else Epic. +0.75 s. Follows the Crash tail and sometimes cuts back into it | Returns toward plaza 12 s before warning. Checks once per Crash at the shout or first plaza arrival before global clear. Prefers absent owners, waits at expiring gates. Locks as she leaves to raid. Reacts in 0.4 s | Red high-tops. Cheers for the Crash and mimes surfing. Sells highest-value surplus |

**Autopilot.** Off by default. Show destination and **Auto · touch to steer**. Use the same graph with +2 s margin. Finish any existing Yoink delivery, then prioritise nearest missing card copy and otherwise highest base rate per return second. Add stops within 4 s, shelter, deposit, collect and wait 0.5 s. Wait at home if listings are empty. Defend with contact if reachable, never initiate a Yoink, activate a lock, use Send It, move reserves, sell, spend, trade or start Next Cycle. Any deliberate key, pointer-down, touch, controller button or stick past dead zone cancels before applying that same input. Exempt the enabling press. Cancel on focus loss. Score normally.

**Market personalities.** Check on arrival at home and after a contract ends. Every purchase uses banked Wen and the public validators. Check Diamond Lock before a raid departure, reserve its 500 Wen if the personality calls for it, then buy cover, upgrades and Moonswap in that order. Skip any unaffordable step. No bot changes its mind from a future price. At a liquidation within 12 m, a bot with a free slot diverts to the runner if the route passes its margin. During Green Candle Rain take coins within 3 m of the current route. During a Mega Crash route onto the raised full deck.

| Rival | Signature decision | Exact contextual lines |
|---|---|---|
| 100x Larry | Always tries 10x on the highest-rate eligible pad. Always follows his own runaway if safe | At entry “My stop loss is a pair of shoes.” On breach “Still holding. Just further away.” |
| Stable Sid | No Send It. Park the highest exposed earner when Diamond Lock is cooling | At gate “I'm just watching”. On rain “Is that yield touching the floor?” |
| Forever Bag Benny | Insure the highest exposed copy before a departure if premium fits. Never sells or uses Send It | On a dump “Unrealised means imaginary.” On return “Added to the family office.” |
| Copy Cat Carl | Copy the leader's latest public multiple on own lowest eligible pad, otherwise abstain | On matching a route “I was doing that”. After a shared wipe “Independent research.” |
| Diamond Dan | Always reserve 500 for Diamond Lock before other spending. Store best two during cooldown if possible and return them when locked | At lock “Keys? I swallowed them.” At expiry “My security audit just expired.” |
| Airdrop Andy | Cover the newest eligible Epic or better won via Airdrop. Never borrows | At 0:03 “I was early to the countdown.” On Common “Generational dust.” |
| Short Sally | Prioritise an unguarded bounty at warning. Try 5x on cheapest eligible pumping copy | At siren “Great weather for withdrawals.” Chased “Your exit liquidity has left the chat.” |

## 7 · Screens, controls and legibility

The interface looks like a streetwear price sticker with a punched corner. Warm paper #FFF2D7, espresso ink #291B26, ocean blue #155782 for action, vermilion #B52625 for danger. Heavy rounded system sans for headers, tabular system digits for clocks and prices, hand-cut lettering only for the wordmark. Aim for ≥4.5:1 text contrast. Pair every colour with words, shape or motion. English instructions and the exact chants in §8. Externalise strings, number formatting and input glyphs. No hover-only detail.

**Desktop reference 1440 × 900 CSS px**, 24 px gutters, 16 px body, 24 px panel headings, 32 px numbers. **Portrait reference 390 × 844**, all distances measured inside safe-area insets, 12 px gutters, 15 px body, 13 px minimum auxiliary text, 22 px headings, 26 px numbers. Minimum target 44 × 44 px with 8 px gaps on touch. Down to 320 px or under 700 px tall, keep controls and hazard text, collapse goal to a pin and minimise the ticker to one tappable quote. At 768 px and up use desktop panels. Short landscape uses a compact top strip, controls at bottom corners and a scrolling side sheet. No forced rotation.

### Controls

| Intent | Desktop | Phone | Standard gamepad |
|---|---|---|---|
| Move / look | Physical WASD or arrows / drag empty world with primary button | Floating stick anchored at first touch in lower-left region, radius 52 px / drag unoccupied right half | Left / right stick |
| Jump / interact | Space / E | 60 px Jump / 74 px contextual hand | South / west |
| Yoink / defend | Hold E 1.5 s / run into thief | Hold hand marked Yoink / steer into thief | Hold west / intercept with stick |
| Diamond Lock / Collect | L / F | Dedicated lock / pile buttons | Left / right shoulder during play |
| Recenter / Auto | Q / T or HUD | Compass / Auto chip | Right stick click / left stick click |
| Home and upgrades / card | U / R | Home / stamped card | D-pad up / right |
| Collection / scores | C / Tab | Collection / rank | D-pad left / down |
| Market / menu | M / Escape | Ticker / ≡ | View / Menu |
| Navigate, change tab, confirm, back | Arrows or Tab, brackets, Enter, Escape | Tap, swipe list, tap labelled buttons, close chevron | D-pad, shoulders, south, east |

Remap gameplay keys and controller buttons with conflict swap in Settings. In menus Tab moves focus. Suppress browser shortcuts only for bound gameplay inputs with game focus. Context priority is **Yoink hold → Place all → Grab → Pawn Shop → home terminal → standings → inspect own pad**. The home terminal, standings and pad inspection trigger within 1.8 m. Plates operate with feet. While a sheet is open, consume movement and isolate focus. Close restores focus, with a fresh press required for held actions. Capture each pointer separately until release or cancellation. A thumb sliding across another control never fires it. Support running, looking and jumping or grabbing together. On the first Yoink frame capture the target ID and the specific initiating pointer or button. A second touch can steer or look without restarting the hold. Release or pointer cancellation always clears it.

### Screen inventory

| Surface | Desktop | 390 px phone |
|---|---|---|
| Title / return | Nana Margin Call peers over the single-line CRASHO wordmark. One primary **Play** or **Resume**, pinned asset, How to play, Settings, practice label and sound state | Wordmark up top, runner and glowing stack centred, 366 × 60 Play, links and practice line. Never wait for quotes |
| How to play | Four in-engine poses. **Grab and climb**, **Place and collect**, **Hold to Yoink**, **Diamond Lock or tag the thief**. Show controls and the Next Cycle card | Swipe four pages with current step, Next and Skip to play. Keep controls accessible from Settings |
| Main HUD | Upper left bank, pile with Collect, total Wen/s, R and multiplier. Centre Crash and listing clocks and five-block ruler with player and front. Right rank/8, points, Airdrop, settings. Pinned ingredient and distance at left. Diamond Lock, Auto, cargo, contextual verb, ticker and practice label below | Measured layout below. One pinned goal, combined rank and score, one rotating quote. Expand by tapping |
| Base clocks / asset inspection | Project eight state clocks above garage lintels. A focused asset expands its price ticket. Offset overlapping price labels into ordered rows with leader lines. Occluded clocks use the plaza compass | Show clock above each visible base and edge indicators for selected targets. Tap any float to pin price, current rate and owner. Standings lists all eight even offscreen |
| Yoink hold | Face-centred 90-tick ring with quarter marks, escape path, free slots and Cancel on release. Owner sees “Pad 6 has an activist investor” plus attacker, asset and L prompt when ready | Large thumb ring echoes the pad ring. Owner gets a high-contrast strip directly above controls, lock button stays reachable. Losing focus or touch cancels |
| Pursuit / defence | **YOU GOT RUGGED!** for 1.2 s, then pinned thief, asset, rate lost, distance, destination, offscreen chevron and contact cue through resolution. Carrier sees home distance, −25%, pursuer direction and glowing cargo borders. Resolve to Recovered, Got away or Yoink banked | Two-line alert replaces the goal. Name and asset wrap, route arrow stays in the world. Stack by owner, nearest first. Tap to cycle threats. Keep timer and direction visible through simultaneous Crash. No modal |
| Cash and Diamond Lock | Pile amount and Collect next to bank. Gate button shows Ready, Locked or Cooldown and exact remaining duration. Locked owner sees exterior service stripe lit | Tap pile or lock directly with one thumb, including while moving. Collapse secondary details before these controls |
| Market | Bottom strip shows four quote cells, advance one every 3 s. Open panel lists 12 rows with face group, symbol, USD, 60 s %, state, multiplier and freshness. SOL row shows RV, 300 s change, history n/300 and next hazard estimate | One 366 px swipeable cell, automatic 3 s advance. Tap for scrolling list, 56 px rows. Cycle grouped faces on shared coins every 1 s. Never hide a negative sign by truncation |
| Offline / warming | Amber strip directly under clocks with exact unavailable message in §4, affected symbols when partial, automatic retry indicator. Cold start shows history progress n/60 in ticker | Two-line 366 px strip beneath timers, full wording, moves goal down. During siren move it below the hazard cue. Tapping shows affected feeds and age. No blocking dialog |
| Pawn Shop | 760 px counter, Sell and Moonswap tabs, sorted inventory with source socket, reserved state, current production and price tag. Three input sockets, exact fee, rate delta, cash quote or all outputs with odds, confirm, Back and reveal receipt | Sticky tabs, three 64 px sockets, two-column inventory and pinned confirmation footer. Tap again to remove. Explain “Need 2 more Rare” and “Run the Rug Vault for Mythics” |
| Home, Bench, upgrades and skins | 780 px garage console, three rows of four, Bench list, reserved ghosts and pile. Select source then destination. Five upgrade tracks with next effect, cost and balance. Preview default plus five skin rewards | Full sheet, four columns, three rows. Scroll upgrades under sticky cash and Collect. Tap to equip skin. Away from base show distance and disable changes |
| Protection and retaliation | At the garage, show crown and +25% amount, pad safety, policy countdown, shield age, lock clocks and a pin aimed at each open revenge ticket. Separate “Tag now” while chasing from “Revenge” after delivery | Tap gate clock for stacked deadlines. Keep the earliest revenge target and timer in the goal strip. One tap pins the thief’s door. A covered loss itemises gross, payout and net |
| Send It | Click a placed copy in Home. Show entry USD, current USD, line, distance to breach, 2x / 5x / 10x, full Wen/s, time and Confirm. Keep the active copy on HUD. LIQUIDATED becomes a running face with direction and metres | Bottom sheet, three equal buttons and sticky condition plus Confirm. A single tap inspects only. Compact contract strip replaces ticker during danger. Runaway arrow yields to shelter |
| Rug Insurance / Cold Wallet | Adjacent buttons in owned pad details. Show premium, coverage, exclusions, 2 bays and exact rate change. Bench, pad and Cold Wallet have distinct icons | Select face, then Buy cover, Park, Withdraw or Exchange. Show resulting production and storage state before commit |
| Market event / Dev hour | Market panel shows five-minute eligibility and event state. The HUD has a rain timer, stacked Mega chevrons or a scheduled flag with countdown and event odds | Collapse at most two noncritical flags into the Market cell. Tap for odds and dates. Never hide safety arrow, timer or lock |
| Share / weekly standings | Loss receipt and Home each open an export preview. Leaderboard adds a Coin Wars tab, week, 12 rows and per-coin split | Fit preview to 366 px with native share and download below it. Coin Wars pins your chosen coin and scrolls the rest. Never share on open |
| Next Cycle | 600 px Next Cycle card with banked goal, unbanked shortfall, named faces, owned/needed counts, zone pin, missing and contested labels, exact next multiplier, reset summary and 1 s hold | Two faces per row. Sticky cost and hold footer. Show losses and keeps before hold. Completed cards get a flame stamp |
| Collection | 4 × 4 silhouettes, tier filters and rotating model. Until owned show silhouette, tier, block and pin. Revealed entries show full name, coin, tier, base and current Wen/s, sell tag, chant replay, poses, owned count and lifetime **times yoinked** | Three columns of 104 px tiles, swipe details with previous/next buttons, restore selection on close. Nana Margin Call has no tile |
| Leaderboard | Eight rows with score, deliveries, Yoinks, tags, Cycles, gate clock, location and chase/shelter state. Local top 50 and personal projection | Pin own row. Tap a name for details and clock. Empty state invites finishing one session |
| Settings / session | Master, music, effects, voice 0–100 sliders, captions, reduce motion, shake, flashes, contrast, text scale 100/125/150%, invert Y, look sensitivity 0.5–2×, bindings, graphics Auto/High/Low, How to play, Resume, Return to title with score preview | Full sheet in sections, mirrored stick toggle and touch button size 100/115%. Restore defaults per section. Keep status and Resume visible. No destructive profile reset in this build |
| Airdrop / discovery / unlock | Airdrop countdown, full odds on open and a 2.4 s receipt with face, tier, Wen/s, sale value, destination and New flag | Toast below goal, tap to inspect. Queue behind raids and Crashes. No claim button |
| Warning / gate | 5 s cut-in above centre, caption, H, local ETA, refuge arrow and safe crest. Gate plate ring and open clock in world. On a deck show **Stay until clear** | Replace goal with big numeral and direction/distance, shield and local ETA. Small Nana Margin Call inset. Gate countdown projects above the opening away from Jump. Never take the camera |
| Crash result / recovery | Loss strip with street riders crossed out, stolen ones arrowed back and recovery timer. Report **Safe!**, **Stayed home** or **Washed!**, kept, lost and returned faces, points, survivors and next warning | Three-second receipt. Tap for last report. Never block steering after 1.20 s recovery |
| Pause, load and error | On blur, hidden tab, lost controller in use or lost WebGL context freeze the city, clear input and mute. Show Resume or Restoring. Failed save shows persistent “Progress not saved on this device” and Retry. Graphics failure offers Retry low quality | Same sheet with large Resume, gesture reopens audio. On interrupted load keep last valid save. During world preparation show wordmark and progress, no fake market ticker |

**Phone placement.** Inside the safe area at 390 px, use x = 12…378. Top y = 0–44 holds bank/rate (146 px), R (72), rank (80) and menu (44), with three 8 px gaps. At y = 52–96 place Collect and pile (146), Diamond Lock and clock (132), Auto (72), gaps 8. At y = 104–156 place both clocks and the street ruler. At y = 164–208 use one quote and the Airdrop badge. The next 48 px is goal or chase. During a crash put safety direction in the ruler and move the quote to the Market sheet if a banner needs space. While defending, replace incidental goals with theft details. Keep the lock action visible and keep the centre clear.

Stick defaults to (88, height−144), hand to (338, height−152), Jump to (256, height−111). Cargo runs above the controls at height−232. Bottom 64 px holds Home, Next Cycle, Collection and compass with practice text below. Mirror controls for left-handed mode. At short heights collapse the ruler to two timer numbers, move market and goals into sheets, and keep raid, warning, lock and Collect visible. At 150% text hide secondary stats behind their parent buttons and use scrolling sheets. Never reduce touch area.

**Simultaneous events.** Crash numeral and escape direction always win the centre. Raid alerts occupy a separate strip, never cover the route or require dismissal. At hold start on the human's pad, close any transactional sheet immediately, preserving selection but cancelling uncommitted actions. Restore movement and expose Diamond Lock without firing a held button. At the shout collapse street menus. Until the local tail clears, keep time-to-contact readable. In the plaza keep unrelated menus open with a compact warning. Queue rewards behind threats. Committed receipts remain accessible in Home.

**Time.** The town runs under ordinary menus. Title, suspension and restore freeze income, chases, locks, Crash, stock and Airdrop timers. Clear held inputs and cancel uncompleted holds. Never release a stolen instance on blur or end session. Resume with fresh quote history.

### The two receipts people will want to post

Make **cards** available in this build. Full clips, push notifications, referral claims and cross-device links that require another player's identity stay out. Do not request social credentials. A tap on **Share** opens a local preview. A second explicit share action opens the native share sheet with the image file and suggested caption, or downloads the image and offers Copy text where unsupported. An optional X composer opens with text only and instructs the player to attach the saved card. Cancellation has no penalty. No automatic posting, tracking IDs, score, Wen or hidden uploads.

- **YOU GOT RUGGED!** Save the last ten confirmed losses as immutable receipts. At lift show the live alert only. On delivery unlock **Post the evidence**. Preview is 1080 × 1350 with 72 px safe gutters, CRASHO masthead, thief's name and avatar, creature portrait, coin, tier, **gross loss** at fixed sale value, rate at lift, payout and **net loss = sale − coverage**. Footer reads “Practice mode: no real money · Local bot match”. Example **“Short Sally took my Lasagna Lambo. 28,000 Wen gone. The cheese is still warm.”** Covered variant **“28,000 lost. 28,000 covered. Pride uninsured.”** Never imply a cash loss or name a human attacker. A local **Get revenge** button re-enters the same town and pins the thief's gate with the actual remaining timer. Expired tickets read **“The statute of limitations was 90 seconds.”** Shared text makes no promise that another device can reopen this saved town.
- **Base value.** From Home or standings, snapshot value per §5, Wen/s, Cycle, highest tier owned, rarest face, Collection progress and lifetime times rugged. Break rarest ties by higher printed rate then lower ID. Render a 1200 × 630 landscape card with 48 px margins, garage finish, highlighted earner, name and practice footer. Example **“My net worth is mostly a rug. 143,200 Wen.”** If empty, **“Pre-revenue. Post-confidence.”** Freeze numbers on preview so shares and downloads agree. Use local portraits or text fallbacks. No real coin USD value in headline totals.

### “Dev is doing something” hour and limited creatures

- Every **Saturday 18:00–19:00 UTC**, show the exact gold **“Dev is doing something”** flag. Show the next start from 15 minutes before it, time remaining during it, and a one-time end receipt. Use UTC schedule events from the host, independent of active play. No fabricated online player counts, admin presence or live feed. A late join gets remaining time. No retrospective claims or bonus refresh by changing tabs.
- Apply §3 Dev odds on scheduled refreshes within the half-open hour, including initial stock for a new town. No extra reroll on joining an existing save. Preserve the partially used normal bag. Within each five Dev draws two minutes contain a real Mythic listing, available only behind the door. Announce actual stock on the billboard, never promise an unclaimed drop. Airdrops, fees and the 16 core rates are unchanged.
- **Two launch exclusives.** Set one shared release UTC timestamp in the build manifest. Event 01 is the first Saturday slot starting at least 24 h after that timestamp. Event 02 is exactly seven days later. Dates are global build data, never computed from a player’s first visit. Future Saturdays still run the hour and odds without recycling either creature.
- At minutes 0, 15, 30 and 45 of the named hour, the first eligible listing refresh in the following 60 s turns **one existing Yellow slot** into the event creature. Persist each consumed window ID. If that species is absent from the row, replace one Rare. Keep tier counts identical. 01 is **Brain Freeze Huddle** with a three-seat ice bath that the scoops paddle together, one scoop handing out tiny thermal blankets. 02 is **Waiting For A Tweet Cheese** stretched into a jumping, four-legged suspension bridge with bouncing ticket holders. Build unique silhouettes, rigs and idle actions. These are separately collectible, serial-labelled event editions of their canonical species. Keep their multi-word names, coin, line, rate, sale and tier. They are never required for 16/16 or Next Cycle.
- At the hour boundary remove unclaimed exclusive listing copies, leaving those sockets empty. Keep carried and owned copies playable. Event supply never returns from normal listings, Airdrops, Moonswap, calendar repeats or a save reload. Existing copies can change hands or run away. Securing one unlocks its permanent numbered Collection page, even if the active copy is sold, merged, lost or reset. Show **“Last seen [UTC date]. You were either there or on mute.”** No invented availability or paid recovery.

### Coin Wars

Leaderboard → **Coin Wars** is explicitly **“This town · you + 7 bots”**. Twelve rows, Monday 00:00 UTC through the following Monday exclusive. Each earning tick adds its exact pre-collection Wen to the attached coin, across all owners, including mood, Cycle, Send It and half-rate Cold Wallet. Group all linked species under one coin. Never add sales, Yoinks, bonuses, insurance or rain, and never count collection twice. A lift stops production and a transfer changes future attribution only. No real holdings check or affiliation claim.

Rank by total production, then more distinct contributing seats, then symbol alphabetically. Show face group, Wen, share of town total, your contribution and movement since the last minute. With zero total show dashes in the share column. Tap to expand the species breakdown or pin a rivalry such as BONK vs WIF. Record the previous week locally, start the next at zero, retain totals through Next Cycle and session changes. No payouts. **“BONK leads WIF by 320 Wen. The hat has requested a recount.”** Use actual leaders and differences, with a generic fallback **“{leader} leads by {gap} Wen. {runnerUp} is zooming out.”**

### Copy deck · short buttons, sharp consequences

Use the literal system name as the accessible label. The text below is the visible button plus its one-line aside or the resulting toast. On narrow controls put the payoff in the adjacent status line, never shrink reading targets. Give each surface one joke at a time. Exact safety, price, countdown and offline text stay intact. Rotate identical incidental messages no more than once per 8 s. No jokes at the expense of a real person.

| Surface or moment | Button or heading | Toast, subline or refusal |
|---|---|---|
| Title / resume | **Play · I’m early** / **Resume · still early** | “Your bags missed you. The market didn’t notice.” |
| Help | **How to play · read the whitepaper** | “Four pictures. Already more documentation than most launches.” |
| Next / Back / Skip | **Next block** / **Roll back** / **Skip · did my own research** | “You scrolled past the risks in record time.” |
| Main HUD / home / pin | **Home · check bags** / **Pin my thesis** | “{face} is {m} m away. This is technically a roadmap.” |
| Pick up / jump / recenter | **Grab · ape in** / **Jump · higher low** / **Find my exit** | “Stack full. Diversify vertically.” / “Roof secured. Floor still falling.” |
| Place / Bench | **Place all · put them to work** / **Bench · sidelined** | “{face} has a job. Don’t tell the group chat.” |
| Collect / no pile | **Collect · realise gains** | “{amount} Wen banked. Screenshot before expenses.” / “Nothing to claim. Very exclusive.” |
| Auto | **Auto · hire a quant** | “Quant hired.” On manual input “Quant fired. Back to vibes.” |
| Listing / gate | **New listings in {m:ss}** / **Rug Vault · check the lock** | “Fresh faces. Same exit.” / “Eight seconds of permissionless access.” |
| Yoink / cancel | **Hold to Yoink · hostile takeover** | “Deal fell through. You let go.” / “Protected for {s}s. Read the vesting schedule.” |
| Alert / tag / getaway | **YOU GOT RUGGED!** / **Get revenge** | “Tag {thief}. Undo the deal.” / “Recovered. Settlement was optimistic.” / “Yoink banked. New management.” |
| Diamond Lock / cooldown | **Diamond Lock · 500 Wen** | “Locked. Decentralisation can wait.” / “Open for {s}s. Security is on lunch.” |
| Shield / automatic lock | **Check protection** | “Training wheels expire in {s}s.” / “Gate shut for 20s. One rug per customer.” |
| Crown / retaliation | **Bounty · follow the money** / **Revenge · quote this** | “Highest Wen/s. Lowest chance of peace.” / “+{amount} Wen. Ratio settled.” |
| Rug Insurance | **Buy cover · insure the bag** | “Covered for 5m. Feelings excluded.” / “Claim paid. Still unfollowed.” / “Expired. Back to trust.” |
| Cold Wallet | **Park · chill** / **Withdraw · thaw** / **Exchange · rotate bags** | “Half the income. All the sleep.” / “Back online. Try not to announce it.” |
| Send It | **2x · spicy** / **5x · sweating** / **10x · cardio** | “{move}% down and {face} walks.” / “Survived 120s. Now a macro expert.” |
| Liquidation | **LIQUIDATED · catch {face}** | “Your position is moving against you. On foot.” |
| Pawn Shop | **Sell · paper hands** / **Keep · strong thesis** | “Sold for {amount} Wen. This will age perfectly.” |
| Moonswap | **Moonswap · merge bags** / **Skip reveal · show fill** | “Three in. One out. Fees thriving.” / “Need {n} more {tier}. The math is on-chain in spirit.” |
| Upgrades | **Speed · front-run** / **Carry · bigger bags** / **Pads · expand** / **Diamond Lock · vest longer** / **Magnet · farm** | “Rank {n}. Finally some utility.” / “Short {amount} Wen. Raise a friends-and-family round.” / “Max rank. Roadmap delivered.” |
| Skins | **Preview · flex** / **Equip · go public** | “Cosmetic only. Still calling it infrastructure.” |
| Next Cycle | **Hold for Next Cycle · reset my bags** | “Wen, upgrades and copies go. The multiplier stays.” / “NEXT CYCLE! This time is different.” |
| Airdrop | **Airdrop · check eligibility** | “You qualified by existing.” / “{face} arrived. No spreadsheet required.” |
| Collection / replay / filter | **Collection · proof of bags** / **Replay the pitch** / **Filter the noise** | “{n}/16. The rest are in stealth.” / “16/16. No more room in the bio.” |
| Price board / warm-up | **Market · stare harder** | “Building 60 s history. The chart is still a dot.” |
| Offline | **Market closed: live prices unavailable, retrying** | “No oracle, no fan fiction.” On return “Receipts are back.” |
| Crash / Mega Crash / rain | **MARGIN CALL!** / **Mega Crash · climb now** / **Green Candle Rain · 20s** | “Red candles. Higher ground.” / “Rare odds doubled. So did the waterline.” / “Yield is falling from the sky.” |
| Results | **Safe!** / **Stayed home** / **Washed!** | “Still holding.” / “Cash was a position.” / “Stopped out by geography.” |
| Leaderboard / Coin Wars | **Match · local whales** / **Top 50 · past performance** / **Coin Wars · pick a side** | “Eight traders. Seven openly admit they’re bots.” / “No score yet. Close a session, not a position.” |
| Dev hour / limited | **Dev is doing something** / **Show the drop** | “The roadmap just moved for an hour.” / “Miss this one and you’ll need a very specific thief.” |
| Cards | **Post the evidence** / **Flex my base** / **Share · publish the thesis** | “Preview only. Your followers are still safe.” |
| Export | **Save card · keep receipts** / **Copy text · steal my line** / **Cancel · go private** | “Saved locally. No gas.” / “Copied. Check the spelling before going viral.” / “Draft hands.” |
| Settings / audio / controls | **Settings · adjust fundamentals** / **Mute the timeline** / **Remap my exits** | “Lowering volume does not lower volatility.” |
| Confirm / close / defaults | **Confirm · ship it** / **Close · exit quietly** / **Restore defaults · hard fork** | “Changes saved. Governance was unanimous.” |
| Pause / error / exit | **Resume · unpause the market** / **Retry · run it back** / **Title · touch grass** | “Local market halted. Someone changed tabs.” / “Progress not saved on this device. Keep this tab open.” / “Session banked. See you next candle.” |

## 8 · Motion, cast and sound

### Action score

Times are real visual seconds. Shake notation is peak CSS pixels / milliseconds at 900 px height, scaled by viewport height up to 1×. Apply damped, zero-mean camera offsets after collision. A dash means intentional silence, no particles or no shake. Text in quotation marks without a speaker is a caption. Quoted state words in this table are sound timing cues. Use the matching §7 copy for the complete surface or toast. Feedback begins on the first rendered frame of a successful action. The rules clock never waits for animation.

| Event | Pose and duration | Particles | Shake | Sound and voice |
|---|---|---|---|---|
| Play / respawn | Street push-in 0.45, runner tugs hoodie | 6 dust puffs | — | Two synth notes, “Early. Again.” caption |
| Run / stop / turn | 2.0 m stride cycle, lean 9°, 0.12 heel skid on reversal | 2 dust flecks per foot at speed | — | Alternating sneaker taps, cloth flap. No voice |
| Jump / land | 0.08 squash layered over launch, boot tuck, 0.13 rebound | 4 dust up, 7 on land | 1/70 on hard land | Slide whistle up, cork thud down |
| Aim / denied / menu | Outline in 0.08, blocked control nudges 4 px twice, paper unfolds 0.16 | — | — | Wood tick / muted plonk / paper flick. Caption gives reason and remedy |
| Grab / ride | Arc 0.24 to head, 1.12× overshoot. Stack trails turns by 80 ms per layer, ±12° wobble | 8 tier stars | 1/65 | Suction pop, ascending tier note, exact line below |
| Enter zone / refresh | Enamel sign rocks 0.35. Empty discs flip and new faces spring up 0.32 | 4 punched tickets per visible disc | — | Landmark cue / register roll, “New listings!” |
| Plate / open / close | Ring fills 0.60, cogs counter-rotate on slab travel | 6 brass filings on latch | 2/100 | Ratchet, bolt and bass clunk. “Open!” |
| Warning / launch | Megaphone snaps up, tracksuit sleeves billow. Wicks ignite over 0.35 | 12 sparks at source, crest sprays locally | 2/140 at launch | Five siren beats, **Nana Margin Call “MARGIN CALL!”**, rolling wax roar |
| Climb / safe / clear | Feet track stairs, shield locks 0.12, tail unrolls a green check 0.2 | 4 cream glints | — | Two rising glass pings, then relieved breath. “Clear!” |
| Swept / recover | Slip 0.18, street riders tumble, stolen ones streak home, iris to home by 0.85, wring sleeves until 1.20 | 18 red droplets, 4 smoke rings | 6/220 | Bass splash, falling trombone, “Wiped!” caption |
| Place / Bench exchange | Riders hop to pads 0.32 each with 0.08 stagger, Bench slides out | 10 coins per placed copy, 3 dust stars on exchange | 1/80 batch | Porcelain clack and cash trill, “Placed!” |
| Income / mood | Coin arcs into pile over 0.65 each second. Change pose over 0.3, repeat reaction every 3 s | 1 coin per near pad, 5 green glints or 3 raindrops | — | Single pooled soft coin every 2 s near home, up/down synth interval on change |
| Collect / Magnet | Pile compresses 0.10 then streams to bank 0.32, wrist magnet tugs | 8 gold coins, one ripple | 1/60 on manual only | Zip and two-note till. “+X Wen banked” |
| Lock / deny / unlock | Bars snap up in 0.14, blocked shoes skid, lights count down last 3 s, bars fold in 0.18 | 8 cyan squares, 3 on denied hit | 2/90 on activation | Electric chord, blocked buzz, three low ticks and release hiss. “Locked 1:00” or “Open” |
| Yoink hold / cancel | Crouch and reach. Face stretches toward hand over 1.50, snaps back in 0.14 on cancel | 4 notches light at quarter beats, 3 dust ticks on cancel | — | Tension pitch rises 220→440 Hz. Owner hears double knock. Cancel with spring twang and reason |
| Lift / alert | Rider whips up in 0.20, broken chain splits, alert stamps in 0.10 | 12 magenta shards and 2 trail ribbons | 3/120 local | Tape rip, bass stab, **Nana Margin Call “YOU GOT RUGGED!”** |
| Chase / near tag | Carrier leans 13°, white outline breathes at 2 Hz, shoe trails tighten within 4 m | 2 directional streaks each stride | — | Gated chase bass. Heartbeat at 90 BPM inside 8 m, 150 inside 4 m. No repeat shout |
| Tag / Crash return | Owner palm swings 0.12 on contact. Returned rider follows a high 0.45 arc to its ghost socket | 10 cyan rings, 5 return motes | 2/90 on tag | Rubber slap then reverse zip. “Recovered” or “Sent back” and asset name |
| Yoink delivered | Stripe flashes solid white for 0.15, chain opens, creature flips to pad or Bench in 0.32 | 12 seat-colour chips | 2/100 | Stepped victory chord, stolen face chants. Owner hears a short falling pair, “Got away” |
| Sell / Moonswap | Receipt stamps 0.2. Three reels brake at 0.7, 1.0, 1.3 and reveal at 1.5 | 6 paper slips / 16 stars | 2/90 reveal | Drawer snap / ratchet accelerando, winner's line |
| Upgrade / skin | Speed shoe streak, Carry cap extends, socket flips, laser stretches or magnet rings expand 0.4. Fabric sweeps base 0.55 | 10 brass nuts or 8 cloth strips | 1/90 | Triple wrench tick / synth sweep, “Upgraded!” |
| Airdrop / discovery | Bow unties 0.45, portrait prints 0.3, new stamp tilts 8° | 14 paper petals | 1/80 | Ribbon rip, four-note fanfare, recipient creature's line |
| Next Cycle | 1 s seal fill, megaphone kicks back, plates fold like dominoes over 0.8, stripe relights 0.5 | 36 paint chips and 10 gold stars | 4/180 | Bell chord, **Nana Margin Call “NEXT CYCLE!”**, new multiplier sings up |
| Auto / rank / unlock | Compass needle settles 0.16, score rolls 0.25, banner opens 0.4 | 6 paper diamonds only on unlock | — | Compass click / tiny snare / bright chord. Label new state |
| Shield / grace / auto-lock | Shrinking blue arc on eligible pad or gate, shatter into check marks at expiry | 6 translucent tiles | — | Glass tick at 3 s and expiry. “The tutorial bull market is over.” |
| Insurance / claim | Receipt folds into umbrella over face for 0.35, stamp on payout | 5 paper scraps | 1/60 claim | Paper snap, till. “Pride uninsured.” |
| Cold Wallet / withdraw | Frosted drawer slides in or out for 0.30, breath fog without hiding face | 4 ice chips | — | Freezer seal, muffled coin half-tempo |
| Bounty / revenge | Crown drops and rebounds for 0.25, reversal arrow draws from victim to gate | 7 gold diamonds | 1/80 payout | Snare flam up, reverse on loss. “Ratio settled.” |
| Send It / close | Feet tense for 0.20, price line wraps pad, creature wipes brow on safe expiry | 2, 5 or 10 trailing ticks | 1/70 on confirm | Pitch ladder, ticking at risk, exhale on survival |
| LIQUIDATED | Eyes lead the head by 0.08, stretch into a 0.60 s ballistic exit, panicked tiny sprint and glance back every 1.5 s | 12 red receipt strips, shoe dust | 3/140 | Needle scratch, species screech, accelerating footsteps. “Your position is moving against you. On foot.” |
| Mega Crash | Scaffold unfolds in 0.75, twin stripes rise with the true crest | 10 bolts and dense crest foam | 3/180 | Low octave under Nana Margin Call, hydraulic hiss, then second sub hit |
| Green Candle Rain | 0.35 s fall, 0.12 pickup squash, travel to score | 3 mint ticks per nearby catch | — | Five tuned glass tones, coalesce within 100 ms. “Yield is falling from the sky.” |
| Dev hour / edition | Flag unfurls in 0.40, serial stamp taps the reveal | 8 foil flecks | 1/70 on discovery | Modem chirp into brass stab. “The roadmap moved.” |
| Coin Wars / share | Rows trade places over 0.25, receipt feeds out over 0.40 | 4 ticket corners | — | Sports whistle, camera shutter on export only. “Proof of bags.” |
| Oracle lost / restored | Ticker crossfade 0.2, return to idle poses or resume on eligible sample | — | — | Quiet down/up tick once per transition, exact status text |

Cap at 240 pooled particles on desktop and 96 on phone, culling distant repeats before critical cues. One simultaneous shake envelope, strongest wins. Reduced motion disables shake, zooms, reel spin, streaks, wobble and parallax. Substitute still poses and 0.12 s dissolves. Flashes off replaces spark blooms with solid stars. No full-screen strobe. Follow system reduced-motion preference initially.

### Sixteen voices and silhouettes

The printed lines are literal in both speech bubbles and Collection. Pitch offsets are semitones on original syllables. The two reactions replace the ordinary idle, with the shared mood cues layered over them.

| ID · name · coin | Silhouette and prop | Pump / dump | Exact line | Delivery |
|---|---|---|---|---|
| 01 · Priority Fee Plum · SOL | A tomato in rocket boots blasting juice trails, way too fast | Boots blast / freezes mid-air, buffering | "Outage? Still faster." | +5, breathless boast, pause like a buffering call |
| 02 · Sir Bonkalot · BONK | A breadstick club with googly eyes and a tiny knight helmet | Bonks the air / bonks itself | "Bonk to everyone." | −3, cheerful roll call with a hollow helmet tap |
| 03 · Hat Wif No Dog · WIF | A pink knitted beanie walking on two stubby legs, the dog has left | Spins / pulls itself over its eyes | "Hat stays on. Dog left." | +4, solemn first sentence, tiny disappointed second |
| 04 · Tooty Liquidation · FARTCOIN | A green whoopee cushion with a curly moustache and tiny sunglasses | Toots a victory lap / deflates with a squeak | "This is the gas." | −2, smug whisper followed by a lip trill |
| 05 · Brain Freeze Huddle · PENGU | A penguin made of three stacked ice-cream scoops, always hugging something | Sprinkle burst + group hug / melts a scoop | "Huddle for warmth. Melting anyway." | +5, shivering onset, warm sustained ending |
| 06 · Waiting For A Tweet Cheese · DOGE | A stretchy cheese puppy that stretches longer the more excited it gets | Stretches sky-high / flattens to a puddle | "Much wow, such moon." | +6, stretch both vowels and land softly |
| 07 · Ultra Rare Pepper · PEPE | A red bell pepper in sunglasses with a smug grin, bouncing (NOT a frog) | Hops higher, steams / shades slide off | "Probably nothing. Feels good." | +2, lazy upward glide behind a grin |
| 08 · Sir Uselessalot · USELESS | A proud silver spoon full of holes, wearing a monocle | Bows / soup leaks straight through | "Most honest coin." | −4, polished announcer with a monocle ping |
| 09 · Foundation Sold Noodles · ETH | A ghost of glowing noodles rising from a gas can, holding a tiny invoice | Swirls brighter / tangles itself | "Ultrasound? Ultrafee." | +3, airy question, clipped invoice thump on fee |
| 10 · Octo Leverage · HYPE | An octopus barista pouring eight drinks at once, yelling orders | Pours faster / spills everything | "Fifty x or nothing." | −1, eight-beat patter ending in a bark |
| 11 · Jupuary Jellyroll · JUP | A planet made of pastry with cream rings and a tiny astronaut who just aped in | Rings spin / astronaut falls off | "JUP and to the right." | +1, pitch climbs in three steps, orbit echo |
| 12 · Laser Eyes Meatballs · BTC | A knight made of meatball in gold-and-diamond armour with a fork lance | Armour sparkles / shield up, unmoved | "Digital gold, meat edition." | −6, armour resonance then deadpan punchline |
| 13 · Lasagna Lambo · SOL | A supercar made of lasagna layers, cheese dripping from the wheels | Revs and drifts / stalls in smoke | "Wen lambo? Lasagna." | −2, rev on the question, wet layered landing |
| 14 · Still Early Whale · BTC | An old whale in a pinstripe suit sipping espresso during the crash | Tips hat / smirks and buys | "Buying dips since forever." | −5, relaxed drawl broken by a tiny sip |
| 15 · Rugzilla · SOL | A giant flying rug with a sly grin that tries to fly off with other creatures | Loops / rolls itself up and hides | "Bye bye, liquidity." | +3, breezy farewell with a sliding tail |
| 16 · Candle King of Crash · ETH | A king of dripping molten red candlesticks with a flame crown, boss of the street | Grows, drips gold / cools to black wax | "Red candles. Bow." | −7, two deep pulses, absolute silence after Bow |

**The long trade.** Whenever Priority Fee Plum and Lasagna Lambo occupy the same base, Priority Fee Plum stares at the nearest Lasagna Lambo, even across rows. Eyes turn first, boots slowly copy the wheel angle. Every 12 s it tries a 0.4 s engine rev, produces a single drop of tomato juice, then checks if anybody saw. If the car is taken, track its exit and stare at the empty socket for 2 s. Use no extra spoken line. Keep head tracking layered under mood acting. Rugzilla's attempts to scoop up neighbours are pantomime with no custody changes.

**Nana Margin Call** is a tiny furious grandma in a high-contrast tracksuit on a rooftop. Give her an oversized megaphone, a braced heel and a great lungful of air. She is the host, never an inventory item. Record original calls at +1 semitone with a parallel band-pass megaphone layer. Split “MARGIN CALL!” across two beats with the first at warning onset. Use a single sharp “YOU GOT RUGGED!” at lift, and hold the second syllable of “NEXT CYCLE!” as the new multiplier appears. No real-person impression.

### Original WebAudio score

- **“Exit Velocity”** is an original 120 BPM, 4/4, 16-bar, 32 s loop of springy arcade synths and half-time trap. Two-bar eighth-note lead in F minor, **F4 F4 C5 rest A♭4 B♭4 C5 E♭5 / C5 rest F5 E♭5 A♭4 rest G4 F4**. Four-bar progression Fm9, D♭maj7, A♭, E♭sus4. Repeat four times with call, answer, clipped octave response and percussion break. Last eighth is a breath before the loop. No licensed samples, existing tunes or browser speech.
- Use a triangle carrier with a short 2:1 sine FM transient and 90 ms decay for the rubber lead. Add low-passed saw chord stabs on offbeats. Trap kick sweeps 145→48 Hz over 75 ms on beats 1, 2-and and 4-and. Snare noise plus a 185 Hz body on 3. Eighth hats at 56% swing, sixteenth rolls every fourth bar. Sine 808 follows roots. Bring in a muted pulse on a Yoink and answer it with a descending square-wave bass in pursuit. Crossfade the chase stem over 0.18 s, preserve beat phase on return.
- Unlock audio on Play. Schedule 100 ms ahead, refill every 25 ms. Add a hats stem with depth. Cut bass and duck music 9 dB for a warning, restore over 0.45 s at launch. The action table is the SFX list. Add local fountain spray, clock chimes, scaffold clanks, bridge rumble, gate relays, crowd and Airdrop clock. Use synthesized noise, oscillators, envelopes and short delays. Pan world sounds within 24 m. Warnings, victim alerts and personal confirmations stay centred.
- Default master/music/effects/voice 80/55/75/85%. Peak ceiling −1 dB. Limit effects to 16 voices desktop, 10 phone. Coalesce coins and footfalls. Speech priority is warning, local Yoink, Next Cycle, other theft, own creature, rival. Fade lower priority in 40 ms. If crash and theft coincide, show both captions immediately, follow the crash call with the theft call within 1.2 s. Group simultaneous thefts behind one shout but list every victim, thief and asset. Warnings never queue.
- Assemble short original syllable clips with WebAudio buffer playback rate **2^(semitones/12)** and 12 ms crossfades. With no take available, use exact caption and a two-note species chirp. Show the full bubble for 2.4 s at pickup, replay on portrait tap and rotate one rider chant every 18 s. Keep 6 s between incidental lines. Captions default on. All critical HUD information remains visible with sound off.

## 9 · Art direction and production plan

**Style formula.** Sunny saturated cartoon city, chunky glossy toys, oversized expressive eyes, soft bevels, warm directional light, cool blue fill, big street graphics and one absurd silhouette detail readable at 48 px.

Use the clock tower to break the left skyline. Frame the Rug Vault keyhole under the bridge. Give asphalt a soft painted grain, rooftops a white safe stripe and food trucks colourful side panels. Keep static Red pavement less luminous than molten candles. Reserve cyan bars for gates, a broken chain and magenta outline for stolen cargo, gold coin arcs for earnings. Check all signals in grayscale. No borrowed map, UI, real logos, people or meme likenesses. Brain Freeze Huddle must read as three scoops with hugging arms and an original face. The PEPE asset is a pepper. The lasagna car has no marque.

### Making the toys in Three.js

1. **Block out the contour.** Model in local metres with bottom pivot at zero, face toward local +Z. Fit a typical pad creature into a 1.20 m cube, up to 1.55 m across for whale, rug and car. Compose one large readable shape, one secondary gag and two dominant eyes. Eyes 18–24% of head width each, ivory shells, inset pupils and a fixed highlight. Test black silhouettes and the actual lit face at 48 × 48 before any surface detailing.
2. **Build reusable shapes.** Squashed spheres, capsules, cones, rounded boxes and low-segment tori make the bulk. Revolve 8–12 point profiles with 16–24 segments for boots, cups, scoops, round pastry body and crown wax. Extrude closed 2D outlines 0.04–0.14 m with two bevel steps for boot fins, cheese layers, glasses, fork lance, invoice, monocle, tracksuit cuffs and armour. Use real contour holes for the spoon. Use short tapered tube splines for moustaches, tentacles and noodles. A segmented curved strip with five bone pivots rolls the rug. No flat character cards in the playable space.
3. **Finish and pose.** Vertex colours plus shared physically based material families. Food roughness 0.32, enamel 0.23, cloth 0.65, metal 0.20 with metalness 0.8. Fake diamond refractions with flat facets and rim tint. One hemisphere fill and one warm sun, small generated reflection environment, instanced contact blobs. No expensive transmission. Merge rigid parts per material and pivot. Animate root, eyes, accessory and appendage pivots with local curves. Flat idle breath ±3% over 1.8 s, blink 0.11 s every 2.8–5 s with cosmetic phase. Pump adds 0.20 m bounce, dump lowers root 0.12 m, then apply the species-specific pose in §8. No pose affects simulation bounds.
4. **Match the next art pass.** For every cast ID compare front, three-quarter and silhouette views with the future approved art. Lock proportions, colour swatches, signature prop and eye spacing before refining small detail. Use the same model for pad, ride, book and ticker portrait. Bake tiny portrait thumbnails from the model at load or on demand. The design needs no generated image to run its rules.
5. **Stage the flood.** Instance a two-row irregular wall of extruded wax candles across the entire width with bright wicks, darker trailing wax and a clean continuous leading skirt. Keep the solid crest exactly at H (2H for Mega). Offset flame tips only. The tail's last visible edge must coincide with the damage boundary. Use an opaque warm gradient and sparse additive sparks. Preserve the player's outline and shield above spray.

### Asset manifest index

[design/assets.csv](design/assets.csv) is the detailed inventory for future production. IDs C01–C16 and V01–V16 pair toys and performances. H, P and B identify host, player and rivals. SET, LOT, PROP and FX cover the street, skins, interactables and pooled effects. UI, MUS, SFX and VO cover interface, original score, sound and Nana Margin Call. EVT and CARD cover limited editions and the two export layouts. Modular sets are reused across instances. All listed files are planned work. Only the design and its inventory are authored in this step.

## 10 · Technical contract

### Boundaries and data flow

Use **Vite + strict TypeScript + Three.js**, a single WebGL2 canvas with an accessible HTML/CSS overlay and WebAudio. One authoritative local simulation is driven by commands. It emits immutable render snapshots and ordered one-shot events. The first build ships only solo practice.

| Boundary | Owns | Excludes |
|---|---|---|
| `src/game/` | Versioned config, map geometry, cast IDs, pure state initialisation, action validation, movement, gate, Crashes, economy, custody, RNG, bot and Auto intent, rankings and fixed tick | DOM, browser timers, wall clock, storage, network, audio, Three.js, camera or UI references |
| `src/market/` | Account manifest, RPC batching, byte parsing, freshness, ordered poll slots and validated feed events | Wallets, invented data, direct state writes or income decisions |
| `src/render/` | Three scene, model factories, animation, materials, camera, interpolation, culling, particles, portraits, quality control | Hit testing for rules, random loot and simulation authority |
| `src/ui/` | HTML views, focus, responsive HUD, input mapping, captions, settings, formatted selectors and action requests | Awarding anything, hiding state changes behind animation callbacks |
| `src/audio/` | Gesture unlock, synthesis, clips, scheduling and mix from events | Game clocks or blocking waits |
| `src/app/` | Vite entry, local session driver, fixed-step accumulator, input and oracle queues, save adapter, pause lifecycle, replay recorder, subscriptions | Independent copies of rules |

**State.** Persist schema and balance versions, seed and stream states, town tick, cycle and stock instance IDs, next unique ID, gate phase/plate holds, Crash snapshot and per-seat outcomes. Each seat has quantised position, velocity, grounded status, jump buffers, facing, recovery and cooldowns, ordered riders, twelve socket references, Bench and Cold Wallet IDs, pile and bank in fixed units, collection-score remainder, Speed, Carry, pad count, Diamond Lock time, Magnet, gate active/cooldown deadlines, R, discovery bits, per-species times yoinked and losses, protection deadlines, insurance policies, active Send It entry and remaining eligible ticks, pins, lifetime and match counters, Airdrop deadlines, skin and AI plan. Also track current session ID, Auto usage, last receipt and top 50. Feed windows and availability are runtime state with a cold-start event on restore. Persist the three listing bags and row cursors, mode, pending Rare bonus, event windows consumed, canonical edition IDs, next warning, risk cooldowns, trigger latch, paused rain and coin IDs, runaway routes, exact weekly production, current crown, revenge pairs and ten immutable loss receipts. Keep raw quote history out of the profile. Settings and visual state are local preferences.

**Custody invariant.** Give every asset a permanent instance ID and a single authoritative location, listing, street rider, placed pad, Bench, stolen rider, Cold Wallet, fleeing on the street or consumed. A hold is a claim on a placed ID. A stolen rider stores original owner, socket, lift tick and carrier. A reserved pad references the claim, never a second copy. Track input hold ticks, recently tagged pairs, per-pair reward windows, raid targets, lock deadlines, last incident and return reason. Derive chase arrows and clocks from snapshots. Tag and stripe crossings are simulated contacts, never client-reported successes. Emit one event ID per hold start, cancel, lift, intercept, settlement, lock or cash transfer. A page restore clears incomplete holds and reconstructs every live pursuit, including its reserved sockets. A returned or delivered ID must be absent from all previous stacks and claims before the next earning interval.

**Actions.** A command contains target tick, seat, monotonically increasing sequence, kind, payload and referenced entity IDs/revisions. Movement supplies a world-space quantised vector and a jump edge. Other requests cover interact, place, Bench exchange, collect, lock, start/continue/cancel Yoink, sell, Moonswap, buy policy, park/withdraw, start Send It, upgrade, hold/cancel Next Cycle, Auto, equip, pin and end session. Oracle observations, unavailability, trusted build schedule, UTC slot/week transitions and lifecycle changes are separate system inputs. Return typed refusal reasons for stale targets, missing copies, insufficient funds, locked slots, duplicate commands, out-of-range or busy actors. Never spend on a rejected request. No client command supplies its own reward.

### Deterministic tick and saves

- **60 Hz** simulation, integer ticks, one 1/60 s step regardless of display refresh. Quantise position and velocity to signed millionths of a metre and m/s after each step, round half away from zero. Use integer tick deadlines, normalised fixed input axes and deterministic geometry tests. Express money in **3,686,400 units per Wen** so one tick at any mood through R10 is exactly representable, since 3,686,400 = 60 × 10 × 2¹⁰ × 2 × 3, including half-rate storage and exact thirds for fees. Use arbitrary-precision integers for totals, serialise as decimal strings. Classify mood by integer cross-products. For reproducible RV use a single specified numeric implementation in the pure rules, record the quantised v at each Crash warning and verify it on replay. For log ratios reduce the positive ratio by powers of two to [1,2), use z = (ratio − 1)/(ratio + 1), sum 2 × (z + z³/3 + … + z³¹/31) in ascending powers, then restore the exponent times 0.6931471805599453. Use binary64, ordered sums and correctly rounded square root.
- **Randomness.** One recorded nonzero 32-bit town seed. Use xorshift32 with unsigned shifts 13 left, 17 right, 5 left and unsigned reduction after each operation. Derive independent nonzero stream seeds with FNV-1a 32-bit over UTF-8 decimal seed, slash and stream label. Replace zero with 1. Separate labels by listing mode bag, zone positions, zone species, Airdrop seat, Moonswap seat and rain. Use rejection sampling on the generator's 1…2³²−1 range for unbiased bounded integers and Fisher–Yates for bags. Visual timing has a separate seed and cannot consume a rules draw.
- **Boundary order.** At t = 0 initialise lots, stock and Airdrops once. At each next tick first credit the elapsed interval using prior pad and mood state. Credit weekly coin totals from the same interval. Ingest UTC and ordered quote events, detect SOL crossings, evaluate live Send It barriers before expiry and spawn runaways. Expire protection, tickets and policies. Apply listing mode, reroll if due, pay due Airdrops, and lock or launch scheduled Crashes. Compute crown before holds. Apply manual override and AI intentions. Resolve valid lock activations and ejections before movement. Advance movement, runaway paths, rain and plate holds. Sort swept crash, tag and stripe crossings by time along the segment, with the §3 tie rules. Cancel invalid holds, arbitrate new reservations and advance surviving holds through lift. Settle insurance, bounty, revenge and the auto-lock as part of a successful delivery before later commands. Then process pickups, placement, automatic and manual collection, purchases and other economy commands, then finalise results, score, unlocks and emitted events. A grab on a refresh tick must target the new instance. A runner hit on a grab tick cannot take the disc. Revalidate every selected ID and revision at commit. New reservations beat same-tick sales, swaps, relocation and Next Cycle. At Rug Vault closure resolve the doorway before further movement.
- **Contention.** Rotate first seat each tick by `tick mod 8`, then wrap in ascending seat order, then by sequence per seat. First valid claim consumes the unique instance. Score opening to the first qualifying plate holder. Deduplicate by seat and sequence. Count one copy in exactly one location. UI subscribes to event IDs and never pays twice. Hash canonical state in stable ID order every 60 ticks for replay checks.
- **Frame and lifecycle.** Interpolate between the last two completed snapshots, never extrapolate rewards. Allow up to six catch-up steps per render and retain backlog. Above 250 ms of accumulated delay pause and resynchronise on Resume without skipping simulation ticks. On focus loss clear held inputs, save and suspend. Resume with cold feed history. Movement commands use resolved world vectors so camera differences cannot alter a replay.
- **Storage.** Versioned IndexedDB snapshot every 5 active seconds, on page hide, and immediately on custody changes, lock, insurance, contract, calendar transition, Airdrop, manual collection, sale, purchase, Moonswap, Next Cycle or session commit. Coalesce automatic pile transfers into the regular snapshot, preserving pile and bank in the same transaction. Write changed state and receipt together in a transaction before presenting a permanent success. Keep the last valid generation, verify schema and checksum, migrate known versions, never overwrite an unreadable save with a blank one. When writes fail keep the town playable in memory with the unsaved banner and Retry. Single active writer per profile via a browser lock, second tab shows “Town open in another tab” with Retry. Save a pending committed result independently of its presentation. Reload restores its receipt without another roll.
- **Calendar.** Active simulation time controls earning, grace, contracts, insurance, revenge, score, Diamond Lock and Airdrops. The adapter injects wall-clock UTC calendar transitions for Dev hours, limited windows and Coin Wars at the next tick. Reconcile skipped boundaries on resume without missed spawns, earnings or rewards. Keep the most recent processed week and event window IDs. Ignore clock rollback that would repeat an award. Offline calendar data cannot qualify a price event.
- **Receipts.** One immutable snapshot per confirmed loss and per requested base preview. A separate local presentation adapter lays out card text, uses cached model portraits, and hands a file to the device only on explicit action. No network write, analytics identifier or share callback enters the economy. Logging an opened share sheet never proves a post.

### Business boundaries and later integration

| Stage | Design seam | Explicit boundary |
|---|---|---|
| Phase 0 · this build | Versioned creature catalogue links stable IDs to model, voice, rarity, rate, price-source ID and a normal or event distribution rule. Local gameplay consumes read-only validated observation records and local Wen transactions | Ship the 16 canonical faces and event editions. No token, real wallet, chain writes, trades, buy buttons, advertising, paid listings, pass, monetary prizes, paid protection or cash incentives. No feed simulation |
| Phase 1 · later token creature | A future approved catalogue entry can bind a new original multi-word mascot to a verified feed and its own stable ID. Use identical freshness, mood, leverage, suspension and receipt contracts. Store optional entries separately so 16/16 and existing IDs never move | No token selected or launched here. Any external fee accounting is a separate service outside rules and saves. No speculative fee assumptions, profit claims, payouts or buybacks |
| Phase 2 · later launchpad | A future moderated listing service can deliver a versioned manifest containing a reviewed name, provenance, art references, tier, controlled rate, availability window, coin identity and validated price source. A read-only pool-price adapter may later supply the same observation shape with source, decimals, publish time and health. Reject unknown, stale or mismatched feeds and quarantine content that fails review | No prompt-to-coin workflow, secret keys, partner fees, minting or transactions in this client. Listing payments cannot change odds, lock duration or protection. No fake chart while a source is being verified |
| Future rooms | Replace the local driver with authoritative tick inputs and confirmed outcomes. Reserve interfaces for MagicBlock Ephemeral Rollups, VRF for free draws, Private ER for the Rug Vault, session keys, cranks and settlement | A Yoink only changes an in-game copy, never paid or externally owned property. No simulated global participants. Referral verification, shared worlds, social notifications, six-second clips and remote wars require separate services |

**Local tuning evidence.** Record gameplay counters only in the local save with no transmission or personal IDs. Include first and second Cycle timestamps, active session duration, voluntary share previews, export attempts, locally confirmed saves, theft attempts, completions, recoveries, immediate exits within 30 s of a confirmed loss, contracts started and liquidated, time under stale feeds and days played. Local day-one and day-seven return flags use UTC dates relative to first Play. A single browser cannot measure population retention, actual posts, referral counts or community listing requests. Leave external analytics disconnected.

### Performance contract

Measure a production build after 30 s warm-up, including a full listing refresh, all eight runners, 96 earning pads and eight visible gate timers. In successive passes exercise live billboards, a three-rider chase with three reserved sockets, a maximal Mega Crash, Green Candle Rain, eight simultaneous runaways and an open Collection. Test the densest plaza and Rug Vault views separately. Targets are sustained, not peak.

| Budget | 2021 MacBook Air class, 1440 × 900 CSS | Mid-range phone, 390 × 844 CSS target |
|---|---|---|
| Frame pacing over 5 min | 60 fps target, median ≤16.7 ms, p95 ≤20 ms | ≥30 fps, median ≤33.3 ms, p95 ≤38 ms |
| CPU main thread / GPU p95 | ≤7 / 13 ms | ≤12 / 27 ms |
| Visible triangles / draw calls incl. effects | ≤420k / 155 | ≤180k / 90 |
| Active pixel ratio, min–max | 0.8–1.5 | 0.70–1.25 |
| Texture allocation / JS heap after warm-up | ≤128 / 160 MiB | ≤64 / 96 MiB |
| Initial compressed payload / first input | ≤4 MiB / ≤4 s on 10 Mbps, 100 ms RTT, cached fonts local | Same payload, ≤5 s on same link |

- Target ≤4,500 triangles per close toy, 1,100 at 12–30 m, 240 beyond 30 m. Far figures retain silhouette, props and eyes. Use shared geometries, material atlases, instanced rigid parts and merged street chunks per 20 m. Batch by visible chunk and material. Update only visible animated pivots. Culling and LOD never change availability or timing. Batch price digits, labels, billboard candles, trails and laser bars into shared atlases or instances. Keep the eight clocks and thief arrows in a separate uncullable HUD layer. Use contact blobs, optional single 1024² near shadow map on High desktop, no real-time shadows on mobile, no full-screen bloom.
- Pool scratch vectors, particles, event buffers and character rigs. Avoid allocations in the hot loop. Update HUD digits on value change, countdown tenths at 10 Hz only in the last 5 s, oracle rows at 1 Hz. Lazy-load optional vocal takes and wardrobe detail after input works. One audio graph, one animation loop, clean up listeners on hot reload and restore.
- Auto quality lowers pixel ratio in 0.1 increments after two consecutive 2 s windows above budget, then removes shadows, halves cosmetic particles and moves far LOD inward 25%. Restore one step after 10 s below 80% of budget. Never reduce simulation frequency, reaction time, hazard readability or touch area. A development overlay records frame percentiles, CPU/GPU, draw calls, triangles, heap, tick, seed, current feed age and state hash. Save replay traces for failures.

## 11 · Acceptance checklist

Open until observed in the final game. Verify design arithmetic separately from playtest results.

### World and runner

- [ ] Fresh Play, one human and seven named bots, four pads, one welcome Airdrop per seat, zero starting Wen before income, no data-dependent loading gate, exact practice label. Complete a run on keyboard, controller and phone independently.
- [ ] Survey all 264 m, 26 shelters and eight entrances. Time the 5.25 m/s loaded escape from the worst edges. Flat jump fails. Every full deck survives both maximum heights. No clipping under the bridge or at the Rug Vault. Verify plate release, both ways, 480 open ticks, closing tie and inside reopening.
- [ ] Verify 40 new listings at 0 and each 60 s. Count 110/56/24/9/1 over a complete ordinary bag, 54/112/24/9/1 over five bonus draws, 20/112/48/18/2 over five Dev draws. Each row sums to 40. No Mythic outside the Rug Vault, no per-disc refill, one winner per instance. Test mixed modes, empty Rug Vault sign, end of a limited appearance and simultaneous refresh and Grab.
- [ ] In a quiet market verify first warning at 40 s, launches at 45 and 93 s, all three RV rows, 2.50 s tail, intercepted cargo, 1.20 s recovery and no duplicate loss. Check both signs of the same log return and keep a warned front immutable.

### Real markets and risk

- [ ] Inspect all 12 account addresses and one batched request per second. Verify primary, fallback, byte offsets for both verification tags, the two source examples, exact small prices, timestamp rejection, missing accounts, cooldown, reload and genuine price charts. No fake feed, candle, simulated opponent price or stale quote presented as live.
- [ ] Exercise ±0.20% exactly and on both sides with an isolated arithmetic test. Check the 61-sample mood window, 301-sample SOL window, exact ±1% non-trigger, both strict crossings, first valid window, one-shot latch, cooldown, opposite sign, reconnect and simultaneous listing boundary. No production test feed.
- [ ] Verify Mega height 4.20–8.40 m, rising deck 9.2 m, delayed overlap, ordinary cadence restart and exactly one Rare boost. Confirm 20 bursts of five rain coins, 31,000 Wen total ceiling, shared first touch, expiry, closed Rug Vault, no Magnet and no multiplier.
- [ ] Activate each Send It multiple with a fresh quote. Check fixed entry, thresholds 50/20/10 bp, equality on final sample, positive excursions, no trailing peak rule, blocked transactions, expiry, 120 s cooldown, lift suspension, owner transfer and a crossing concurrent with an attempted Yoink.
- [ ] Require the exact unavailable banner, ×1 for affected holdings and no extra leverage earnings, event progression or stale-data liquidation. Test isolated feed failure, offline boot, re-warm, paused contract and resumed rain without replaying missed drops. Ordinary runs stay playable.
- [ ] Follow a LIQUIDATED copy over a locked gate. Test no claim before the street, capture by owner, capture by another player, full stack, near-simultaneous grabs, flood destruction, timeout and save during flight. No automatic insurance, duplicate discovery, Yoink receipt or repeated listing reward.

### Yoink, defence and economy

- [ ] At 599.99 s incoming raids fail, at 600 s eligible attacks are possible. Test 30 s grace, Bench and Cold Wallet shuffling, 89 versus 90 hold ticks, movement, release, blur, pointer cancellation, two holds against the same base, last-tick lock and held-copy sale. New profiles keep the whole shield across Next Cycle and reload.
- [ ] Confirm **YOU GOT RUGGED!**, Nana Margin Call, exact lost rate, glowing carrier, contact and home arrows. One to three stolen copies impose exactly 25% total speed reduction. Test a 6 m lead at matching starting ranks, tag in about 2.49 s. Check clear line of sight, owner-only returns, multiple owners, mixed loads, crash/tag/home ties, locked and full garage delivery, score and counters only once.
- [ ] With 499 Wen reject Diamond Lock. With 500 pay once. Verify 60 s active, 120 s cooldown, all four extension ranks and projection over all gates. Check the 20 s free automatic lock against overlapping gate timers, same-tick arrivals, controls on the outside stripe, release on Next Cycle and no remote recall after lift.
- [ ] Confirm the §5 insured loss, crown at hold, 48,000 revenge and 6,000 bounty arithmetic. Test no payout at policy expiry, a tag, runaway, cancelled theft or duplicate receipt. Try a revenge delivery one tick before and exactly at 90 s. Validate tie-breaking for the crown and that base value is distinct from production.
- [ ] Check all 16 rates and 40× sale prices against the cast. Check manual and automatic collection, every Magnet radius, fractional carry, two Cold Wallet bays at half rates, time-varying mood, paid Moonswap with exact thirds, duplicates, absent funds, reveal interruption, exclusions and Airdrop cadence across resets. Audit random species and Airdrop tiers across 100,000 seeded draws within five binomial standard deviations, zero forbidden outcomes.
- [ ] Reconcile every ledger interval, including 559,400 and 3,012,632 before resets and 187,587.08 banked at minute 30. Confirm both loss branches independently. Observe ≥12 fresh uncoached 30-minute sessions split equally across phone and desktop. Target first median 8–12 min, second 23–27 min, median Collection below 16 at 30 min. Count non-finishers separately. If fewer than half finish, report the median as unreached. Segment by Send It use, bad connection, raid loss and Rug Vault success. Follow returning players through completion over several sessions.
- [ ] Finish ten cards including duplicates. Confirm 1.5ᴿ exact rates, all upgrade curves and reset boundaries, permanent event and Collection entries, first Airdrop only once, no paid progression. Test ties, a 51st session, all five skins, every award, cancel Auto on the first manual control and all seven personalities under the same rules.

### Hooks, accessibility and reliability

- [ ] Confirm both share layouts, readable thief and face, gross loss, coverage, net loss, correct valuation, rarest face, empty base and local bot disclosure. No card from a tag or runaway. Preview, native cancel, download, copy and blocked share must not post, pay or change state. Reopen revenge before and after expiry.
- [ ] Test UTC Dev boundaries, an in-progress visit, muted audio, lost focus, calendar rollback and refresh at an event cutoff. Test both unique event rigs, no repeats after the named weeks, no accidental 17th requirement and no duplicate issuance. Verify 12 Coin Wars rows, correct contribution across transfers, no double counting pile, Monday rollover and a clear local scope.
- [ ] Inspect every screen at 1440 × 900 and 390 × 844, both orientations, 150% text and safe insets. Overlay a Mega warning, ongoing chase, liquidation and offline banner. Steering, escape height, owner action and countdown stay visible. Check touch chords, grayscale, captions, audio off, motion and flash reductions. No old branding in a caption, toast, save label or asset.
- [ ] Read each face at 48 px, compare all chants, both mood reactions, Nana Margin Call’s three exact calls, Priority Fee Plum's stare and both limited editions. Hear an uninterrupted 32 s loop, proper threat priority and no synthetic browser speech or borrowed music.
- [ ] Match replay hashes and custody histories at 30/60/120 Hz with identical seed, inputs, accepted quotes and UTC events. Stress save failures, two tabs, context loss, simultaneous transactions and reload during pursuit. Meet §10 budgets over five minutes on both device classes and a 30-minute soak. Confirm no wallet integration, real transfers, paid advantages, invented leaderboard population or automatic sharing.
