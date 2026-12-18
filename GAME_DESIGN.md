# CANDLE CRASH DASH

**Game design and build specification · Solo practice · v2**

[BRIEF.md](BRIEF.md) defines the world, rules and oracle. [CHARACTERS.md](CHARACTERS.md) defines every name, chant, pose and base rate. This specification supplies the remaining build decisions. [Asset manifest](design/assets.csv) lists planned production work. Timing examples are design calculations awaiting playtests.

## 1 · The fantasy

You own four empty pedestals, a laser gate and a business plan that involves sprinting through traffic with a cheese puppy on your head. Sunlight bounces off the billboards of Degen Street. Your cash pile grows. Across the plaza, a pair of sneakers stops just outside your gate with two seconds left on the lock. Then Crash Nana leans over a rooftop, grabs her megaphone and screams **“CANDLE CRASH!”** Now a wall of burning candles is chasing you home, Short Sally is leaving with your best earner and the puppy is still yelling “Stretch stretch moon!” The funniest sight in the game should be the player who thought they had time for one more.

### First lap and long game

- **Play once to start.** A first 5 Min Freebie lands on pad 1. Follow the nearest Green listing, bring it to your home stripe, press Place and watch the rate jump. Collect the pile to bank spendable Yap Bucks. Pin Cheesepup, the first Reboom ingredient. Teach one verb per successful step.
- **At 40 s** the first siren teaches high ground. If still in the plaza, see the crash burst against the street seam. After the tail passes, point out the lock button and an exposed rival pad. Bots leave a new human alone for 90 active seconds or until that human starts a Yoink, whichever comes first. This is a targeting rule, with no hidden damage immunity.
- **Every departure** presents a choice. Protect a valuable pad for the next minute, time a rival’s gate, or chase a deeper listing. A 48 s wave cycle and a 60 s listing cycle realign every four minutes. People who reach a roof can turn around and follow the receding tail. A crash costs the load and seconds of earning opportunity, never a life.
- **Long game.** Fill all 16 Collection entries, build a 12-pad base, complete ten Rebooms and outrank seven rivals. Continue after the last card. Local solo practice only. Display **“Practice mode: no real money”** on the title, HUD and all menus. No wallet, payments, ownership transfers outside this town or remote rankings.

## 2 · Plaza and Degen Street

### Survey and collision

Use horizontal metres (x,d), with +x right when facing down the street, +d toward the Rug Vault and y up. Map to Three.js (x,y,−d). Ground is y = 0. Intervals include the near boundary and exclude the far one, except at the end wall. Inset solid perimeters by the 0.35 m runner radius. Pads, signs, cash, effects, actors and decorative props never block movement. Block the outer perimeter, base walls and closed gates, street shoulders, raised shelter sides and vault wall. Keep trucks and building art outside playable space or under decks.

The **plaza** spans x = −32…32 and d = −48…0. The wave stops at the 28 m opening at d = 0, x = −14…14. A checker stripe marks dry ground at d < 0. The Dump Shack counter is at (0,−18), the standings pole at (0,−32) and an overhead ticker at (0,−46). Leave the central court clear for diagonal chases. A blue pavement arrow points to your gate. All eight bases are colourful open-front garages with a single central entrance.

| Row d | West, centre x = −23 | East, centre x = +23 |
|---|---|---|
| −6 | 0 · You, blue hoodie | 1 · Leverage Lou |
| −18 | 2 · Stable Sid | 3 · Bag Benny |
| −30 | 4 · Copy Cat | 5 · Diamond Dan |
| −42 | 6 · Airdrop Andy | 7 · Short Sally |

- Each base occupies absolute x = 15…31 and row d ±5. Side, back and front walls cannot be jumped. The only door is at absolute x = 15, row d ±2. Recessed floor arrows lead from each pad to the door. Open or locked, the **home stripe** is the owner's 4 m wide exterior apron from absolute x = 14…15, aligned to the door. Crossing onto it counts as reaching home. Spawn, recover and collect the pile at its centre, facing the street. Home actions work inside the owner's lot and on that stripe even when the gate is shut.
- Twelve 2 m sockets, row-major, at absolute x = 20, 23, 26, 29 for each of row d −3, row d, row d +3. Start with the first four open. Cover others with numbered steel caps. The home panel is available from the stripe or a terminal at absolute x = 17, row centre. Paint a **gate clock** over every door, plus name, score and seat icon. All finishes share these bounds.
- An attacker's shortest straight run between adjacent same-side door centres is 12 m. Opposite doors are 30 m apart. No shortcut through another lot. The outside stripe can receive cargo but cannot be used to steal through a wall.

### Five blocks, 264 m end to end

Degen Street is 28 m wide, x = −14…14. The centre 8 m is a straight sprint lane to the Rug Vault door. Each boundary has a bright floor inlay, painted icon, overhead name and distance. Zones use floor colours. Creature rarity uses separate badges and one to five stars.

| Block and depth | Floor and sign | Landmark, sound and paired refuge centres d | Listings by ID |
|---|---|---|---|
| Green · 0–60 · 60 m | Turf #79CB66, sneaker | Fountain top at 30, spray and plinks. Fruit stalls at 10, 50 | Common 01–04 |
| Yellow · 60–120 · 60 m | Yellow #F3CC51, clock | Clock tower stairs at 90, double chime. Food truck roofs at 70, 110 | Rare 05–08 |
| Orange · 120–180 · 60 m | Orange #F39048, hard hat | Construction scaffolding at 150, wrench clinks. Rooftop stands at 130, 170 | Epic 09–11 |
| Red · 180–240 · 60 m | Red #C95345, arch | Both bridge arches at 210, tyre rumble overhead. Billboard maintenance decks at 190, 230 | Legendary 12–14 |
| Rug Vault · 240–264 · 24 m | Ink #31243C, keyhole | Two steel service roofs at 252, a deep latch thump. The end wall at 264 splits to emit the crash | Mythic 15–16 |

**Billboards.** Six pairs face both directions at d = 20, 60, 100, 140, 180 and 220, west then east in the oracle order in §4. Each shows the coin, all linked faces, USD quote, signed 60 s change and a 12-candle chart. Group the last 60 genuine one-second samples into five-second open/high/low/close buckets. Leave incomplete buckets blank. No fabricated candles, including on the title. Reuse one quote source for billboards, inspection, ticker and mood.

**Refuges.** At each of the 13 listed centres, mirror one on each side, giving 26 shelters. Each spans centre d ±3. Across that strip, walk from absolute x = 4 to 10 up a linear ramp from y = 0 to 4.6, then stand on the level deck out to x = 14. Model steps, simulate a smooth slope at full horizontal speed. Enter via the inner foot, walk or jump off any edge. No invisible railing. Top faces have white chevrons and a shield. Stripe the ramp at the current safe height. A foot marker changes from a warning triangle to a solid shield when safe. The yellow route always targets the full-height deck. Crash Nana stands on an inaccessible rooftop above the west bridge at y = 8. Her warning cut-in is visible everywhere.

**Escape audit.** Between normal decks the largest longitudinal gap to a ramp edge is 7 m. Inside the end room it is 9 m. Even from an outer wall beside the gap, going diagonally to the inner foot then straight up costs at most `√(10² + 9²) + 6 = 19.46 m`. At 5.25 m/s plus 0.15 s acceleration allowance that is under 3.86 s. Use the near edge of the ramp as a waypoint, with 0.4 m steering inset for AI. For ledges use centre-point support, permit a grounded approach only at the foot, and allow a drop from above. Do not inflate the ramp footprint by the capsule radius. At the gate always choose a refuge on the current side. From the plaza spawn the closest Green pickup is about 17 m away. A full return trip to d = 258 at starting speed with one rider takes roughly 80 s before stops, so the safest vault route includes a roof.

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

- **44 shared discs**, 1.6 m diameter at x = ±2.5. In each of the four open street blocks add d = 6, 18, 30, 42, 54 to its start, paired left and right. In the vault use d = 248 and 258. No stock on plates or stairs. A creature belongs to its listed zone only.
- **New listings** fill every disc at t = 0 and replace all remaining street stock and empties at each positive multiple of 60 active seconds, even during floods. Shuffle full copies of each zone's ID list independently, concatenate and trim to slot count. Deal near to far, west first. Every species appears at least twice per cycle. Each slot's marginal chances are 25%, 25%, ⅓, ⅓ and 50% per eligible species respectively by zone. No rarity mixing. Show “New listings in 0:42” with minutes and two-digit seconds, rounded up. Pulse the rim at 5 s. A picked disc stays empty until refresh. A flood passes over stock harmlessly.
- **Grab** on a fresh interact press within 1.80 m horizontally and 0.65 m vertically of a stocked disc. Require grounded feet, available capacity and no intervening wall. Nearest wins, then smallest disc ID. Show the exact target's outline, face, tier, coin, projected $/s and fixed sell tag. Acquisition is immediate. Apply 0.25 s interaction cooldown. Concurrent claims resolve by rotating priority in §10. Losing the race costs nothing and shows the next free disc. No pickup by walking over one.
- **Home delivery.** Show Place all on the stripe and inside the owner's garage. Interact once to place street riders in pickup order on the lowest free sockets, starting with a selected empty socket within 1.8 m if present. Reaching the stripe secures Yoinked riders automatically first. Street riders still require Place. Full base overflow goes directly to the owner's non-earning Bench. Preview the split. Reserved sockets are never free.
- **Bench.** Group unlimited overflow by species and preserve unique IDs. At home, exchange a benched copy with a pad or place one on a free pad. No command to hide a placed earner on demand. The Bench earns nothing and cannot be raided. Mark required copies with a pin, taking Bench copies first, then lowest socket. A pin warns before a sale or Swap Swap, never prevents a Yoink. No editing held or contested copies. A new Freebie fills the lowest free pad or goes to the Bench automatically.
- **Collection.** First secure street placement, Freebie, Swap Swap output or delivered Yoink reveals the face forever. Mere sightings, lifts and lost riders leave silhouettes. Distinguish owned, placed, on Bench and in transit. Only settled assets count for card requirements or transactions. Every incoming copy has one origin and one location.

### Yoink · from pad to pursuit

**Read the room.** A visitor sees the gate clock before crossing. Near any rival pad, highlight the nearest eligible face, breaking ties by lower socket. Inspect the effective rate, fixed sell price and route home. A dotted line traces the exit and the shortest legal way back. No menu or purchase is required. A visible crossed hand explains Full stack, Locked, Reserved or Move closer.

1. **Commit.** Inside an open rival garage, grounded, within 1.60 m horizontally and 0.50 m vertically of an occupied pad, with line of sight and an empty carry slot, hold physical E, the contextual Yoink button or gamepad west continuously for **1.50 s = 90 ticks**. First valid hold reserves that instance exclusively. The owner sees the intruder's name, face and a draining 1.5 s bar immediately. A striped ring fills for both sides. The creature keeps earning on its pad until lift. Walk within range to line up an exit. Release, jump, lose focus, leave range, get tagged, open a modal, or have the gate close to cancel. Clear progress and reservation without penalty. Never retarget a held press.
2. **Lift.** On tick 90 atomically move the same instance into a tagged carry slot. Keep the source pad empty with a glowing return outline. Stop its production immediately. The victim receives **“YOINKED!”**, thief name, stolen face and name, lost $/s, direction, distance and the instruction **“Touch the thief to get it back”**. Crash Nana yells **“YOINKED!”**. The thief sees **“Get home · 25% slower”**, distance and a home arrow. A white broken-chain icon, magenta glow and double trail identify each stolen rider for everyone. No score, sell rights, discovery or counter increment at lift.
3. **Run.** Each lifted creature consumes one ordinary slot. Additional lifts require a fresh hold and a free slot. Different owners may pursue the same carrier. One or more stolen copies set running speed to exactly 75% of the current unloaded speed, **5.25 m/s at Speed 0**. No other load penalty stacks. Keep movement, jumps, plates, cash collection and lock controls. The thief cannot hand off, discard, trade, sell or Reboom the load. The victim retains already produced cash. No production for either side in transit.
4. **Tag.** Automatic owner contact, no attack button. Check swept horizontal centre distance ≤1.65 m, vertical separation ≤1.30 m and clear line of sight across the entire movement segment. Only the original owner can tag a thief for that pad. Contact interrupts the hold and reclaims every copy the same thief took from that owner. A runner already touching the owner cannot start a hold. Tagging requires no free slot. Other owners’ riders and street cargo stay put. A stolen copy flies back to its reserved socket, starts earning next interval and leaves the thief's stack. The thief cannot start another hold in that same garage for 8 s. No movement stun or cash loss. A thief must leave contact before trying again.
5. **Finish.** First contact with the thief's home stripe transfers all remaining stolen instances to the thief, fills free pads then Bench and releases old sockets. Recalculate production with the new owner's multiplier. Show **“Yoink banked”** to the winner and **“Got away”** with the face and new owner to the victim. Increment each winner's per-species **times yoinked** once per delivered copy. Track times lost separately. Never count an interrupted theft. No immunity on a newly placed asset.
6. **Crash or tie.** When caught, destroy ordinary street riders and return each stolen rider to its own source, even behind a lock. Resolve events in order of contact along the tick's movement. If simultaneous, crash before tag before stripe. At the hold boundary a valid lock or tag beats lift. A tag after crossing never undoes a completed transfer. During pursuit both sides can still raid others. Block Reboom for participants in a hold or outstanding theft until every reservation involving them clears. Suspending or saving never settles a chase.

**Chase tuning.** From the centre of the closest middle-row pad, a straight 5 m exit and 12 m adjacent-door sprint take about 3.24 s at 5.25 m/s before cornering, plus the 1.50 s hold. Across the plaza, it takes 5.52 s from one door to the near edge of the opposite home stripe, 29 m away. On a straight pursuit an empty Speed 0 owner gains 1.75 m/s. From 6 m behind, contact takes (6 − 1.65) / 1.75 = 2.49 s. Cutting diagonally toward a thief’s gate beats following their footprints. A defender deep in Red should rely on the gate. Show the attacker’s destination even when pursuit is hopeless.

### Locky Lock · buy time with the button

Press **L**, tap **Locky Lock** or press gamepad left shoulder in play, anywhere in town. Free, personal, no hold. When ready, immediately raise solid laser bars for **60 s** at rank 0, followed by **120 s** cooldown after the bars drop. At t = 0 activation means locked on [0,60), cooling on [60,180), ready at 180. Never refresh early. Upgrades extend only future active intervals. A rejected press displays the remaining time.

- A shut gate admits nobody, including its owner. The owner can exit and still use the exterior home stripe, terminal actions and cash pile. On activation, interrupt unfinished hostile holds and move visiting runners already inside to the nearest point on the outside apron, preserving cargo. No remote recall of completed lifts. Check contact at the landing point, never across the ejection path. Nobody can jump over, slip around or tag through laser bars.
- Over every base show a closed padlock and remaining seconds, then an open padlock with **Open · cooldown 1:59**, then **Open · ready**. Round up to whole seconds and pulse the final three. All eight states also appear in the standings. Never hide the target timer behind an alert. An intruder waiting at zero still needs to enter and start a new hold.
- Activation wins a same-tick entry race. Reboom drops active bars and preserves any remaining cooldown, starting a full 120 s cooldown if it ended a live lock. This prevents a reset from buying two back-to-back locks.

## 4 · Candle Crash and the real market

### Wave clock

Wave n starts at `T = 45 + 48 × (n − 1)` seconds, n starting at 1. At T − 5 freeze the latest **eligible** SOL volatility for this wave, show height and speed, and have Crash Nana raise her megaphone and yell **“CANDLE CRASH!”**. Five one-second siren beats, numerals 5 to 1, a red horizon and a refuge arrow precede launch. A market change or outage after the shout cannot move the goalposts.

For each second of the last minute use 61 consecutive, fresh SOL closes ending at the warning sample. Define `rᵢ = ln(Pᵢ / Pᵢ₋₁)` and `RV₆₀ = √Σᵢ₌₁…₆₀ rᵢ²`. No annualisation or sign. Normalise `v = clamp(RV₆₀ / 0.006, 0, 1)`. No complete window means v = 0 for hazard sizing, with no displayed invented market value.

| SOL realised move | v | Height H = 2.10 × (1 + v) m | Speed S = 14 × (1 + 0.5v) m/s | Front reaches plaza after launch |
|---|---|---|---|---|
| 0 or baseline hazard | 0 | 2.10 | 14.0 | 18.86 s |
| 0.30% | 0.5 | 3.15 | 17.5 | 15.09 s |
| ≥0.60% | 1 | 4.20 | 21.0 | 12.57 s |

- A continuous wall of red wax with wicks advances from d = 264 toward home. For d ≥ 0 the danger interval is `[T + (264 − d)/S, T + (264 − d)/S + 2.50 s)`. Clip to the street. Check swept movement across the band each tick, including runners heading toward it. Safe if foot y ≥ H at contact or already at d < 0. Jumping from flat ground cannot clear even the smallest wave. Stepping off a roof into the tail still loses. The last 0.5 s of foam remains dangerous until the shield reads **Clear**. Never use decorative spray as a hitbox.
- **Swept** — atomically return stolen copies and erase only street riders, record IDs for the report, cancel holds, disable control for 1.20 s and return to the home mark facing out. Keep both cash balances, uncontested pads, Collection, upgrades and score. No floor loot or second hit from the same wave. Autopilot replans after recovery. **Saved** — record a save only on first surviving contact outside, payable when the wave ends if never swept. Count protected cargo at first contact. **Home** — stayed clear of the band, no survival farming.
- End at trailing edge past d = 0, award once, show results for 3 s without stealing input. In play, show local time to arrival or local clear countdown, then mark the receding band behind anyone already clear. The vault end can be dry while the street entrance still floods.

### Oracle contract

Read the 12 accounts in exactly the order and spelling of the table in `BRIEF.md`, SOL, BTC, ETH, BONK, WIF, PENGU, JUP, DOGE, PEPE, HYPE, FARTCOIN, USELESS. Maintain one immutable account manifest in `src/market/` copied from that table. All SOL characters share one feed, likewise BTC and ETH. Only the browser oracle adapter touches the network.

1. While the town is active, issue one batched JSON-RPC POST per wall-clock second, `getMultipleAccounts`, all addresses and `{"encoding":"base64"}`, to `https://devnet-tee.magicblock.app`. Timeout 900 ms. On failure use `https://mainnet-tee.magicblock.app` on the next beat. Alternate on continued failure. Stay on healthy fallback for 30 s, then probe primary in place of one poll. Ignore late responses by sequence. Never block Play or a tick on I/O.
2. Require the matching result index, base64 data, 144 decoded bytes. Skip discriminator bytes 0–7 and authority 8–39. Tag at 40 is 0 for Partial with an extra signature-count byte, 1 for Full without it. Reject other tags. Feed ID starts at F = 42 or 41 respectively and spans 32 bytes. From F+32 read signed i64 price, unsigned u64 confidence at F+40, signed i32 exponent at F+48 and signed i64 publish time at F+52, little-endian. Ignore trailing padding. Use integer mantissas. **Price = raw × 10^(−exponent)**. SOL 5534500112 / 10⁸ = 55.34500112, BONK 19054 / 10¹⁰ = 0.0000019054. Preserve precision before display rounding.
3. Reject missing accounts, nonpositive price, exponent outside 0–18, older-than-3-s or more-than-2-s-future publish times against receipt UTC, and backwards publish times within a feed. A repeated fresh publication is still a genuine observation. Keep the last accepted observation for each successful one-second poll slot. Never backfill, interpolate, use a random walk or display cached quotes as live. A missed or invalid slot breaks that feed's continuous window. Clear windows on suspend, endpoint change or page restore.
4. **Unavailable** on a failed batch or no successful response for 3 s. Immediately set all moods to ×1, blank stale values to em dashes and show **“Market closed: live prices unavailable, retrying”**. Isolated bad accounts get the same treatment per affected coin plus its symbol on the banner. Keep other valid feeds live. New valid samples restore prices immediately. Show *Building 60 s history* and ×1 for each incomplete window. The first valid minute can affect income and the next unfrozen wave. No price history in the save is authoritative.
5. For each complete window use `Δ = 100 × (Pnow / P60sAgo − 1)` in percent. Compare unrounded integer ratios. **Pumping** above +0.20% pays ×1.5 with a dance and green sparks. **Flat** from −0.20% through +0.20% inclusive pays ×1. **Dumping** below −0.20% pays ×0.7 with a sulk and tiny personal rain cloud. Clamp final mood to [0.5, 2.0]. Re-evaluate once per accepted second. No stacking. Change reaction only on a state transition.
6. Supply game rules with tick-stamped validated decimal observations and availability, never asynchronous callbacks. Quantise v to nearest 0.0001 before locking the wave. Store this integer decision in the replay with the observations. Display a sign, arrow, 2-decimal percent and full precision on inspect. Ticker prices use USD with grouping, 2 decimals for ≥1 and 4 significant digits for smaller amounts. Never round a positive quote to zero. Prefix oracle values with **USD**. Game amounts use **$** and the Yap Bucks icon, never the USD label.

## 5 · Yap Bucks, Reboom and score

### Every face has a price

Start at $0 banked, $0 in the pile, four pads, Carry 1, Speed 0, Lock time 0, Magnet 0 and zero Rebooms. Each placed copy earns **base $/s × mood × 1.5ᴿ**, where R is completed Rebooms. No extra tier factor. The table shows rates at R = 0. Display the live **$X/s** above every placed creature in every base, plus a price-tag glyph. On focus, hover, tap or controller inspection, expand to name, coin, tier, base, mood, owner's multiplier, current rate and **Sell $X**. Show that fixed price beside the rate on listing, cargo, home, raid, shop, Collection, gift and result cards. Label unplaced rates **If placed**. A stolen asset shows **Returning** or **In chase** at its former socket, never an earning float.

| ID · asset | Coin | Tier | Base $/s | Dump / pump $/s | Dump Shack sale |
|---|---|---|---:|---:|---:|
| 01 · Tom Tom Boom | SOL | Common | 5 | 3.5 / 7.5 | $200 |
| 02 · Bonk Bonk Eyes | BONK | Common | 6 | 4.2 / 9.0 | $240 |
| 03 · Beanie Stomp Stomp | WIF | Common | 7 | 4.9 / 10.5 | $280 |
| 04 · Toot Toot Stache | FARTCOIN | Common | 8 | 5.6 / 12.0 | $320 |
| 05 · Scoopenguin | PENGU | Rare | 25 | 17.5 / 37.5 | $1,000 |
| 06 · Cheesepup | DOGE | Rare | 30 | 21.0 / 45.0 | $1,200 |
| 07 · Hop Hop Pepper | PEPE | Rare | 35 | 24.5 / 52.5 | $1,400 |
| 08 · Holey Spoon | USELESS | Rare | 40 | 28.0 / 60.0 | $1,600 |
| 09 · Noodle Noodle Gas | ETH | Epic | 120 | 84.0 / 180.0 | $4,800 |
| 10 · Octo Octo Pour | HYPE | Epic | 140 | 98.0 / 210.0 | $5,600 |
| 11 · Pastry Planet | JUP | Epic | 160 | 112.0 / 240.0 | $6,400 |
| 12 · Meatball Knight | BTC | Legendary | 600 | 420.0 / 900.0 | $24,000 |
| 13 · Lasagna Lasagna Vroom | SOL | Legendary | 700 | 490.0 / 1050.0 | $28,000 |
| 14 · Whale Whale Sip | BTC | Legendary | 800 | 560.0 / 1200.0 | $32,000 |
| 15 · Rug Rug Fly | SOL | Mythic | 3,000 | 2100.0 / 4500.0 | $120,000 |
| 16 · Candle King | ETH | Mythic | 3,500 | 2450.0 / 5250.0 | $140,000 |

Rarity badges are Common lime #9EDB38 ★, Rare sky blue #60BFF5 ★★, Epic violet #A574F5 ★★★, Legendary gold #F4BC36 ★★★★, Mythic rainbow rim with a red #F43745 core ★★★★★. Use dark backplates and numerals for colour-independent reading.

**Pile → bank.** Sum rates without rounding and accrue every active tick, including time standing still and in menus. Each second coins arc into the owner's pile. Its floating amount is unbanked and cannot be stolen or spent. Walk within 0.90 m of your pile, or tap **Collect** from anywhere (physical F or right shoulder), to move the entire balance including fractions into the bank once. Magnet extends only automatic pickup. Continuous standing in range sweeps new income every tick, coalescing feedback to once per second. Show bank and pile separately, whole spendable dollars rounded down and float rates to two decimals with trailing zeros removed. Keep fractions until Reboom. No cap, interest or offline catch-up. Sales go directly to bank. When the pile would cover a shortfall, show **Collect $X** in place of the disabled purchase, then require a fresh buy action.

### Dump Shack and 5 Min Freebie

- **Sell.** Stand within 2.2 m of the Dump Shack. Select one settled pad or Bench copy. Show its exact fixed **40 × base $/s** cash value, rate lost and post-sale balance. Confirm to remove the copy and pay once. No price premium from mood or Reboom. For example, Cheesepup at R1 while pumping produces $67.50/s and still sells for $1,200. The sale buys 40 seconds of flat R0 production or just 17.78 seconds at that boosted rate. No direct creature purchases or bulk sales.
- **Swap Swap.** At the same counter, insert three distinct settled instances of one tier. Duplicate species are fine. No fee. Guaranteed one output of the next allowed tier. Common → Rare 05–08 at 25% each. Rare → Epic 09–11 at ⅓ each. Epic → Legendary 12–14 at ⅓ each. Legendary and Mythic have no output and cannot be inserted. Show **“Run the Rug Vault for Mythics”**. Only a vault listing creates a Mythic. A Yoink can relocate an existing one. No roll, code path or gift can mint one elsewhere.
- **Trade value.** For uniform source species, three Commons average $19.50/s versus $32.50/s out, three Rares $97.50/s versus $140/s and three Epics $420/s versus $700/s. Three Holey Spoons into Noodle Noodle Gas break even at $120/s and free two sockets. High mood or a card pin can make a trade unattractive. Preview current lost rate, range of possible new rates, every face, sell values and probabilities. Require extra confirmation for pinned copies. A pinned sale or swap lists the missing ingredient by name. Revalidate ownership and reservation before consuming anything. Commit input removal and output placement atomically. Fill lowest free pad then Bench. Play a skippable 1.50 s slot reveal after commit, no second draw on reload.
- **5 Min Freebie.** Auto-deliver once on first join per profile and at each multiple of 300 active seconds across sessions and Rebooms. First gift in tier order **80 / 20 / 0 / 0 / 0%**, later **52 / 28 / 15 / 5 / 0%**. Roll 100 equal tickets then uniform species within tier. No pity modifier. Bots get independent rolls on this same schedule. Show countdown, odds and latest receipt. Opening the receipt never claims twice.

### Upgrade curves

At home spend banked Yap Bucks one step at a time. Show current value, next effect, exact cost and remaining bank. No refunds, credit or stacking timers. Successive costs in the table are dollars.

| Track | Costs in order | Result after each purchase |
|---|---|---|
| Speed 0 → 6 | 400, 1,200, 4,000, 12,000, 36,000, 108,000 | Add 0.7 m/s each step, from 7.0 to 11.2 before load |
| Carry 1 → 3 | 8,000, 65,000 | 2 then 3 riders, each stolen copy costs one slot |
| Base pads 4 → 12 | 5,000, 15,000, 35,000, 70,000, 140,000, 280,000, 560,000, 1,120,000 | Open the next numbered socket |
| Lock time 0 → 4 | 3,000, 12,000, 48,000, 192,000 | 75, 90, 105, 120 s active, cooldown always 120 s. Protection rises from ⅓ to ½ of continuous cycles |
| Magnet 0 → 4 | 250, 1,000, 4,000, 16,000 | Auto-collect your pile within 2, 4, 7, 12 m horizontally. Never affects creatures, rival piles or tags |

### Reboom cards

At home, empty-handed and clear of active theft claims, have the banked amount and the listed settled copies simultaneously. Collection history alone never counts. Duplicate requirements need distinct instances. Use the numbered faces below with full names on the live card.

| Reboom | Banked Yap Bucks | Copies needed | New multiplier, displayed |
|---:|---:|---|---:|
| 1 | $550,000 | 06 Cheesepup + 09 Noodle Noodle Gas | ×1.50 |
| 2 | $1,300,000 | 01 Tom Tom Boom + 07 Hop Hop Pepper + 10 Octo Octo Pour + 12 Meatball Knight | ×2.25 |
| 3 | $2,700,000 | 02 Bonk Bonk Eyes + 05 Scoopenguin + 11 Pastry Planet + 13 Lasagna Lasagna Vroom | ×3.38 |
| 4 | $5,200,000 | 03 Beanie Stomp Stomp + 04 Toot Toot Stache + 08 Holey Spoon + 14 Whale Whale Sip | ×5.06 |
| 5 | $10,000,000 | 09 + 10 + 12 + 15 Rug Rug Fly | ×7.59 |
| 6 | $18,000,000 | 05 ×2 + 13 + 14 + 16 Candle King | ×11.39 |
| 7 | $32,000,000 | 09 ×2 + 10 ×2 + 15 + 16 | ×17.09 |
| 8 | $56,000,000 | 12 ×2 + 13 ×2 + 14 + 15 | ×25.63 |
| 9 | $95,000,000 | 11 ×2 + 14 ×2 + 15 + 16 ×2 | ×38.44 |
| 10 | $160,000,000 | 12 + 13 + 14 + 15 ×2 + 16 ×2 | ×57.67 |

Hold **Reboom** for 1 s on the itemised confirmation. Release, move away, receive a raid hold or lose focus to cancel. Revalidate immediately before committing. Reset **both cash balances, all pad and Bench copies including surplus, all five upgrade tracks and all pad openings above four**. Apply the lock rule in §3. Keep Collection, times yoinked, lifetime and session scores, skins, Freebie deadline, market and crash clocks. Increment R and use exact multiplier 3ᴿ / 2ᴿ. Crash Nana yells **“REBOOM!”**. Light the nearest Green listing. No second welcome gift. At R10 show **All ten cleared** and pin the next missing species. The town remains playable.

### First Reboom pacing check

Reference route at flat mood with Tom Tom Boom as the free starter. Collect on each return and before Reboom. Keep 06 and 09. Replace lower earners by placing overflow on the Bench then exchanging it with the named pad. All purchases occur after collecting. No sales, successful raids, automatic windfalls or Mythics needed. If a recurring Freebie fills a spare socket, exchange it for the intended pickup. The example keeps all open pads full after 90 s.

| Active s | Event | Earning IDs | Total $/s | Gross produced | Cumulative spend |
|---:|---|---|---:|---:|---:|
| 0 | First Freebie | 01 | 5 | 0 | 0 |
| 15 | Place 02 | 01,02 | 11 | 75 | 0 |
| 45 | Place 06, Speed 1 | 01,02,06 | 41 | 405 | 400 |
| 90 | Place 05, Speed 2 | 01,02,06,05 | 66 | 2,250 | 1,600 |
| 145 | Replace 01 with 09 | 09,02,06,05 | 181 | 5,880 | 1,600 |
| 200 | Buy pad 5, add 10 | 09,02,06,05,10 | 321 | 15,835 | 6,600 |
| 255 | Buy Carry 2, replace 02 with 11 | 09,11,06,05,10 | 475 | 33,490 | 14,600 |
| 325 | Replace 05 with 12 | 09,11,06,12,10 | 1,050 | 66,740 | 14,600 |
| 395 | Replace 10 with 13 | 09,11,06,12,13 | 1,610 | 140,240 | 14,600 |
| 465 | Replace 11 with 14 | 09,14,06,12,13 | 2,250 | 252,940 | 14,600 |
| 535 | Buy pad 6, add 12 | 09,14,06,12,13,12 | 2,850 | 410,440 | 29,600 |

At 535 s, $380,840 banked leaves $169,160. Another 59.35 s of production, Collect and a 1 s hold put the reference finish at **9 min 55 s**. Losing the $800/s whale for 60 s before replacing it costs $48,000, about 17 s extra at the final rate. A fast vault run can beat the 8–12 minute target. The model is a balance check, not a measured median. Track first-time runs and separate time lost to theft, missing ingredients, menus and missed cash collections.

### Score, cosmetics and sessions

| Successful event | Score and guard |
|---|---|
| Street pickup / delivery | +5 per unique listing then +20 / 45 / 95 / 190 / 400 by ascending tier on first secure street delivery, even to Bench |
| Discovery / complete Collection | +100 once per species and +1,000 once for all 16 |
| Open vault / survive wave | +20 for triggering the door once per listing cycle. +35 on surviving contact plus 15 per rider protected at first contact, once on clear |
| Collect / Sell / Swap Swap / Freebie | +1 per cumulative $5,000 of banked pile income with remainder retained, +10 per sale, +60 per swap, +15 per delivered gift |
| Yoink / tag / lock | +50 / 90 / 150 / 250 / 450 per stolen copy delivered by tier, +80 per tag returning cargo, +25 for stopping a hold, +20 on lock activation. No double tag bonus on one contact. Limit each type of raid or defence award per attacker–victim pair to once per 60 s, awarding the highest delivered tier in a batch |
| Speed / Carry / pad / Lock time / Magnet | +30 / 75 / 50 / 40 / 25 per purchased step |
| Reboom | +1,000 × new R once per card |
| Movement, menus, failed holds, lifts alone, empty collection, cosmetic changes, automatic returns, wipes | 0. Never subtract points |

**Base skins.** Default painted concrete at 0 lifetime points, graffiti at 500, gold at 1,500, neon at 4,000, candy at 7,500 and vault steel at 12,000. Preview and equip at home. No statistical changes. Keep the laser and stripe readable on every finish.

**Leaderboards.** Session points start at zero per new match. Lifetime points sum all awards including the current match. In-match ranks all eight by session points, then total street deliveries, then lower seat ID. Local top 50 keeps completed human sessions on this browser, scoring ties by more deliveries then earlier completion sequence. Show alias You, points, duration, deliveries, Yoinks, tags, highest R, date and Auto badge if used. Show the current projected place separately. Return to title banks each nonempty session once. Next Play resets match scores and session stats for everyone, preserving positions, economy, chases, custody and clocks. A reload resumes the unfinished match. Never submit remote scores.

## 6 · The seven neighbours

### Shared movement, raids and defence

Bots share the player's commands, physics, reaction cues, public gate clocks, cash, ownership and contest rules. No secret speed, teleport, reroll forecast or free money. Stagger initial departures by 0.35 s × seat. Think every 12 ticks, staggered by seat modulo 12. Human input and enemy intentions pass through the same validators.

- **Navigate.** Use a shortest-path graph of doors, home stripes, pad centres, plaza corners, street entrance, listings, stair feet, deck centres, plates, threshold and Dump Shack. Connect walkable sight lines plus explicit routes for ramps and doors. Include gate wait, 0.25 s per pickup stop and current speed after each load change. Replan on stock, lock, theft or warning changes. Ties use lower seat then socket ID.
- **Risk.** Compare the next planned detour plus time to dry ground against first front intersection along that path. Require each rival's margin below. Plan for speed 21 m/s and height 4.20 m until announced. When below margin seek the nearest full-height deck or dry plaza, wait through the local tail plus 0.25 s, then replan. A negative margin accepts a genuinely late arrival. When swept, lose and return the correct riders, respawn after 1.20 s and react to the empty stack. No scripted losses.
- **Street.** Within a bot's allowed blocks prefer missing ingredients, then its signature choice. Add another rider on a ≤4 s detour that passes the risk check. If depleted, work toward home through allowed blocks. Deposit, collect, keep highest actual rates on pads, retain card copies and fill empty sockets. Buy one affordable step on each home visit in repeating priority order Speed, pad, Carry, Lock time, Magnet. Skip capped or unaffordable steps, stop spending when 70% funded and Reboom when eligible. At R10 resume upgrades. Visit the Dump Shack at most once per 60 s according to the table. “Surplus” excludes card copies and anything reserved.
- **Scout.** A raid check needs a free slot, empty stolen stack and presence in the plaza. Checks missed away from home wait until the next return. Exclude anyone successfully robbed by a bot in the past 90 s, anyone already facing a bot hold or chase, and the opening tutorial grace period. Consider open pads in bases either open or unlocking within 4 s of arrival. Prefer a missing recipe, then the highest base rate divided by estimated approach + wait + 1.50 s hold + loaded trip home. Apply the personality filters below. If no candidate, continue regular work. A new lock, someone else’s reservation, an owner within 2.5 m of the target, a failed hold or a changed target cancels the attempt. Never wait inside a wall.
- **Escape.** After lift, take the quickest legal route to the home stripe. Each decision predict the owner's location 0.6 s ahead. If the owner would intersect the route within 1 s, try a 3 m sideways waypoint on either side of the direct path. Take the safer legal one if it adds ≤1.2 s, else sprint straight. Never dodge via teleport or immunity.
- **Defend.** After the reaction delay below, cancel shopping and low-priority outings. If still in the hold window and ready, activate Locky Lock. Otherwise target contact at the pad or cut off the glowing carrier at the earliest reachable point along their predicted path to their own gate, sampled every 0.20 s. If unreachable, run toward the finish until the result. Respect walls and crash shelter. For concurrent threats pursue the most valuable copy first. Stop on resolution and resume the previous goal. Never lock during a chase expecting a recall. A bot already escaping with cargo finishes its short run first unless a free lock can cancel a new hold.
- **Street life.** Names and points within 24 m, readable outfits and stack through 40 m, gate clocks visible across the plaza. Play a 0.8 s signature gesture on return. Up to one nearby 2 s chat bubble every 8 s. Silence banter during threats. Wet rivals shake droplets off their sleeves, winners show the creature to the crowd, owners who tag point back at the empty gate.

| Rival | Route, margin and loss pattern | Raid, lock and defence | Home life and shop |
|---|---|---|---|
| **Leverage Lou** | Deepest Rug Vault pad, else far Red. −1.5 s. Finishes one last plate hold on a shout and frequently gets swept | Checks every 75 s for Legendary or higher. Locks before a vault departure. Reacts in 0.8 s | Orange racing jacket. Yells “full send” even when empty. Swaps highest eligible surplus triple |
| **Stable Sid** | Nearest Green only, +5 s. Turns home by T−8 and stays until the entrance clears. Never needs to risk a wave | Never initiates theft. Locks whenever a visitor is within 6 m of his gate. Guards from the stripe, 0.2 s response | Oversized mint hood. Whispers “I'm just watching”. Sells cheapest surplus |
| **Bag Benny** | Unowned faces through Orange, then fills every slot. +0.2 s. Heavy stacks leave little margin | Checks every 120 s only for a missing face. Locks before leaving with four occupied pads or more. Reacts in 0.4 s | Hugs his smoking stack in padded gloves. Never sells or swaps |
| **Copy Cat** | Follows the highest-scoring other runner's route 1 s late. Picks nearest available face in their block, fallback Yellow after 4 s idle. +0.5 s using delayed trail. Copies some leaps too late | Checks every 60 s only if leader attempted a raid in the last 60 s, selects that tier. Copies leader's lock after 1 s if ready. Responds in 0.6 s | Offset mirrored visor. “I was doing that”. Copies the leader's last valid shop action with own surplus |
| **Diamond Dan** | Red, preferring Meatball Knight. Orange fallback. +2 s. Rarely loses except when a shared gate closes | Locks on the first ready decision every cycle, prioritises Lock time over the default upgrade order. Checks every 100 s for higher-value pads than his weakest. Reacts in 0.2 s | Taps crystal wristwatch. Never sells. Swaps surplus Epic triples |
| **Airdrop Andy** | Nearest missing face, anywhere. +1.25 s, −0.5 s on a final missing face. Turns home 12 s before a Freebie | Checks 5 s after each Freebie for a missing face. Locks 2 s before delivery if ready. Reacts in 0.6 s | Gift-box backpack. Counts down on fingers. Sells lowest surplus duplicate after a gift |
| **Short Sally** | Closest dumping coin through Red, else Epic. +0.75 s. Follows the wave tail and sometimes cuts back into it | Returns toward plaza 12 s before warning. Checks once per wave at the shout or first plaza arrival before global clear. Prefers absent owners, waits at expiring gates. Locks as she leaves to raid. Reacts in 0.4 s | Red high-tops. Cheers for the wave and mimes surfing. Sells highest-value surplus |

**Autopilot.** Off by default. Show destination and **Auto · touch to steer**. Use the same graph with +2 s margin. Finish any existing Yoink delivery, then prioritise nearest missing card copy and otherwise highest base rate per return second. Add stops within 4 s, shelter, deposit, collect and wait 0.5 s. Wait at home if listings are empty. Defend with contact if reachable, never initiate a Yoink, activate a lock, swap out an earner, sell, spend, trade or Reboom. Any deliberate key, pointer-down, touch, controller button or stick past dead zone cancels before applying that same input. Exempt the enabling press. Cancel on focus loss. Score normally.

## 7 · Screens, controls and legibility

The interface looks like a streetwear price sticker with a punched corner. Warm paper #FFF2D7, espresso ink #291B26, ocean blue #155782 for action, vermilion #B52625 for danger. Heavy rounded system sans for headers, tabular system digits for clocks and prices, hand-cut lettering only for the wordmark. Aim for ≥4.5:1 text contrast. Pair every colour with words, shape or motion. English instructions and the exact chants in §8. Externalise strings, number formatting and input glyphs. No hover-only detail.

**Desktop reference 1440 × 900 CSS px**, 24 px gutters, 16 px body, 24 px panel headings, 32 px numbers. **Portrait reference 390 × 844**, all distances measured inside safe-area insets, 12 px gutters, 15 px body, 13 px minimum auxiliary text, 22 px headings, 26 px numbers. Minimum target 44 × 44 px with 8 px gaps on touch. Down to 320 px or under 700 px tall, keep controls and hazard text, collapse goal to a pin and minimise the ticker to one tappable quote. At 768 px and up use desktop panels. Short landscape uses a compact top strip, controls at bottom corners and a scrolling side sheet. No forced rotation.

### Controls

| Intent | Desktop | Phone | Standard gamepad |
|---|---|---|---|
| Move / look | Physical WASD or arrows / drag empty world with primary button | Floating stick anchored at first touch in lower-left region, radius 52 px / drag unoccupied right half | Left / right stick |
| Jump / interact | Space / E | 60 px Jump / 74 px contextual hand | South / west |
| Yoink / defend | Hold E 1.5 s / run into thief | Hold hand marked Yoink / steer into thief | Hold west / intercept with stick |
| Locky Lock / Collect | L / F | Dedicated lock / pile buttons | Left / right shoulder during play |
| Recenter / Auto | Q / T or HUD | Compass / Auto chip | Right stick click / left stick click |
| Home and upgrades / card | U / R | Home / stamped card | D-pad up / right |
| Book / scores | C / Tab | Book / rank | D-pad left / down |
| Market / menu | M / Escape | Ticker / ≡ | View / Menu |
| Navigate, change tab, confirm, back | Arrows or Tab, brackets, Enter, Escape | Tap, swipe list, tap labelled buttons, close chevron | D-pad, shoulders, south, east |

Remap gameplay keys and controller buttons with conflict swap in Settings. In menus Tab moves focus. Suppress browser shortcuts only for bound gameplay inputs with game focus. Context priority is **Yoink hold → Place all → Grab → Dump Shack → home terminal → standings → inspect own pad**. The home terminal, standings and pad inspection trigger within 1.8 m. Plates operate with feet. While a sheet is open, consume movement and isolate focus. Close restores focus, with a fresh press required for held actions. Capture each pointer separately until release or cancellation. A thumb sliding across another control never fires it. Support running, looking and jumping or grabbing together. On the first Yoink frame capture the target ID and the specific initiating pointer or button. A second touch can steer or look without restarting the hold. Release or pointer cancellation always clears it.

### Screen inventory

| Surface | Desktop | 390 px phone |
|---|---|---|
| Title / return | Crash Nana peers over a chunky three-line wordmark. One primary **Play** or **Resume**, pinned asset, How to play, Settings, practice label and sound state | Wordmark up top, runner and glowing stack centred, 366 × 60 Play, links and practice line. Never wait for quotes |
| How to play | Four in-engine poses. **Grab and climb**, **Place and collect**, **Hold to Yoink**, **Lock or touch the thief**. Show controls and the next Reboom card | Swipe four pages with current step, Next and Skip to play. Keep controls accessible from Settings |
| Main HUD | Upper left bank, pile with Collect, total $/s, R and multiplier. Centre wave and listing clocks and five-block ruler with player and front. Right rank/8, points, Freebie, settings. Pinned ingredient and distance at left. Lock, Auto, cargo, contextual verb, ticker and practice label below | Measured layout below. One pinned goal, combined rank and score, one rotating quote. Expand by tapping |
| Base clocks / asset inspection | Project eight state clocks above garage lintels. A focused asset expands its price ticket. Offset overlapping price labels into ordered rows with leader lines. Occluded clocks use the plaza compass | Show clock above each visible base and edge indicators for selected targets. Tap any float to pin price, current rate and owner. Standings lists all eight even offscreen |
| Yoink hold | Face-centred 90-tick ring with quarter marks, escape path, free slots and Cancel on release. Owner sees “Raid at pad 6” plus attacker, asset and L prompt when ready | Large thumb ring echoes the pad ring. Owner gets a high-contrast strip directly above controls, lock button stays reachable. Losing focus or touch cancels |
| Pursuit / defence | **YOINKED!** for 1.2 s, then pinned thief, asset, rate lost, distance, destination, offscreen chevron and contact cue through resolution. Carrier sees home distance, −25%, pursuer direction and glowing cargo borders. Resolve to Recovered, Got away or Yoink banked | Two-line alert replaces the goal. Name and asset wrap, route arrow stays in the world. Stack by owner, nearest first. Tap to cycle threats. Keep timer and direction visible through simultaneous wave. No modal |
| Cash and Locky Lock | Pile amount and Collect next to bank. Gate button shows Ready, Locked or Cooldown and exact remaining duration. Locked owner sees exterior service stripe lit | Tap pile or lock directly with one thumb, including while moving. Collapse secondary details before these controls |
| Market | Bottom strip shows four quote cells, advance one every 3 s. Open panel lists 12 rows with face group, symbol, USD, 60 s %, state, multiplier and freshness. SOL row also shows RV and next hazard estimate | One 366 px swipeable cell, automatic 3 s advance. Tap for scrolling list, 56 px rows. Cycle grouped faces on shared coins every 1 s. Never hide a negative sign by truncation |
| Offline / warming | Amber strip directly under clocks with exact unavailable message in §4, affected symbols when partial, automatic retry indicator. Cold start shows history progress n/60 in ticker | Two-line 366 px strip beneath timers, full wording, moves goal down. During siren move it below the hazard cue. Tapping shows affected feeds and age. No blocking dialog |
| Dump Shack | 760 px counter, Sell and Swap Swap tabs, sorted inventory with source socket, reserved state, current production and price tag. Three input sockets, rate delta, cash quote or all outputs with odds, confirm, Back and reveal receipt | Sticky tabs, three 64 px sockets, two-column inventory and pinned confirmation footer. Tap again to remove. Explain “Need 2 more Rare” and “Run the Rug Vault for Mythics” |
| Home, Bench, upgrades and skins | 780 px garage console, three rows of four, Bench list, reserved ghosts and pile. Select source then destination. Five upgrade tracks with next effect, cost and balance. Preview default plus five skin rewards | Full sheet, four columns, three rows. Scroll upgrades under sticky cash and Collect. Tap to equip skin. Away from base show distance and disable changes |
| Reboom | 600 px Reboom card with banked goal, unbanked shortfall, named faces, owned/needed counts, zone pin, missing and contested labels, exact next multiplier, reset summary and 1 s hold | Two faces per row. Sticky cost and hold footer. Show losses and keeps before hold. Completed cards get a flame stamp |
| Collection | 4 × 4 silhouettes, tier filters and rotating model. Until owned show silhouette, tier, block and pin. Revealed entries show full name, coin, tier, base and current $/s, sell tag, chant replay, poses, owned count and lifetime **times yoinked** | Three columns of 104 px tiles, swipe details with previous/next buttons, restore selection on close. Crash Nana has no tile |
| Leaderboard | Eight rows with score, deliveries, Yoinks, tags, Rebooms, gate clock, location and chase/shelter state. Local top 50 and personal projection | Pin own row. Tap a name for details and clock. Empty state invites finishing one session |
| Settings / session | Master, music, effects, voice 0–100 sliders, captions, reduce motion, shake, flashes, contrast, text scale 100/125/150%, invert Y, look sensitivity 0.5–2×, bindings, graphics Auto/High/Low, How to play, Resume, Return to title with score preview | Full sheet in sections, mirrored stick toggle and touch button size 100/115%. Restore defaults per section. Keep status and Resume visible. No destructive profile reset in this build |
| 5 Min Freebie / discovery / unlock | Freebie countdown, full odds on open and a 2.4 s receipt with face, tier, $/s, sale value, destination and New flag | Toast below goal, tap to inspect. Queue behind raids and waves. No claim button |
| Warning / gate | 5 s cut-in above centre, caption, H, local ETA, refuge arrow and safe crest. Gate plate ring and open clock in world. On a deck show **Stay until clear** | Replace goal with big numeral and direction/distance, shield and local ETA. Small Crash Nana inset. Gate countdown projects above the opening away from Jump. Never take the camera |
| Wave result / recovery | Loss strip with street riders crossed out, stolen ones arrowed back and recovery timer. Report **Safe!**, **Stayed home** or **Washed!**, kept, lost and returned faces, points, survivors and next warning | Three-second receipt. Tap for last report. Never block steering after 1.20 s recovery |
| Pause, load and error | On blur, hidden tab, lost controller in use or lost WebGL context freeze the city, clear input and mute. Show Resume or Restoring. Failed save shows persistent “Progress not saved on this device” and Retry. Graphics failure offers Retry low quality | Same sheet with large Resume, gesture reopens audio. On interrupted load keep last valid save. During world preparation show wordmark and progress, no fake market ticker |

**Phone placement.** Inside the safe area at 390 px, use x = 12…378. Top y = 0–44 holds bank/rate (146 px), R (72), rank (80) and menu (44), with three 8 px gaps. At y = 52–96 place Collect and pile (146), Locky Lock and clock (132), Auto (72), gaps 8. At y = 104–156 place both clocks and the street ruler. At y = 164–208 use one quote and the Freebie badge. The next 48 px is goal or chase. During a crash put safety direction in the ruler and move the quote to the Market sheet if a banner needs space. While defending, replace incidental goals with theft details. Keep the lock action visible and keep the centre clear.

Stick defaults to (88, height−144), hand to (338, height−152), Jump to (256, height−111). Cargo runs above the controls at height−232. Bottom 64 px holds Home, Card, Book and compass with practice text below. Mirror controls for left-handed mode. At short heights collapse the ruler to two timer numbers, move market and goals into sheets, and keep raid, warning, lock and Collect visible. At 150% text hide secondary stats behind their parent buttons and use scrolling sheets. Never reduce touch area.

**Simultaneous events.** Wave numeral and escape direction always win the centre. Raid alerts occupy a separate strip, never cover the route or require dismissal. At hold start on the human's pad, close any transactional sheet immediately, preserving selection but cancelling uncommitted actions. Restore movement and expose Locky Lock without firing a held button. At the shout collapse street menus. Until the local tail clears, keep time-to-contact readable. In the plaza keep unrelated menus open with a compact warning. Queue rewards behind threats. Committed receipts remain accessible in Home.

**Time.** The town runs under ordinary menus. Title, suspension and restore freeze income, chases, locks, wave, stock and Freebie timers. Clear held inputs and cancel uncompleted holds. Never release a stolen instance on blur or end session. Resume with fresh quote history.

## 8 · Motion, cast and sound

### Action score

Times are real visual seconds. Shake notation is peak CSS pixels / milliseconds at 900 px height, scaled by viewport height up to 1×. Apply damped, zero-mean camera offsets after collision. A dash means intentional silence, no particles or no shake. Text in quotation marks without a speaker is a caption. Feedback begins on the first rendered frame of a successful action. The rules clock never waits for animation.

| Event | Pose and duration | Particles | Shake | Sound and voice |
|---|---|---|---|---|
| Play / respawn | Street push-in 0.45, runner tugs hoodie | 6 dust puffs | — | Two synth notes, “Dash!” caption |
| Run / stop / turn | 2.0 m stride cycle, lean 9°, 0.12 heel skid on reversal | 2 dust flecks per foot at speed | — | Alternating sneaker taps, cloth flap. No voice |
| Jump / land | 0.08 squash layered over launch, boot tuck, 0.13 rebound | 4 dust up, 7 on land | 1/70 on hard land | Slide whistle up, cork thud down |
| Aim / denied / menu | Outline in 0.08, blocked control nudges 4 px twice, paper unfolds 0.16 | — | — | Wood tick / muted plonk / paper flick. Caption gives reason and remedy |
| Grab / ride | Arc 0.24 to head, 1.12× overshoot. Stack trails turns by 80 ms per layer, ±12° wobble | 8 tier stars | 1/65 | Suction pop, ascending tier note, exact line below |
| Enter zone / refresh | Enamel sign rocks 0.35. Empty discs flip and new faces spring up 0.32 | 4 punched tickets per visible disc | — | Landmark cue / register roll, “New listings!” |
| Plate / open / close | Ring fills 0.60, cogs counter-rotate on slab travel | 6 brass filings on latch | 2/100 | Ratchet, bolt and bass clunk. “Open!” |
| Warning / launch | Megaphone snaps up, tracksuit sleeves billow. Wicks ignite over 0.35 | 12 sparks at source, crest sprays locally | 2/140 at launch | Five siren beats, **Crash Nana “CANDLE CRASH!”**, rolling wax roar |
| Climb / safe / clear | Feet track stairs, shield locks 0.12, tail unrolls a green check 0.2 | 4 cream glints | — | Two rising glass pings, then relieved breath. “Clear!” |
| Swept / recover | Slip 0.18, street riders tumble, stolen ones streak home, iris to home by 0.85, wring sleeves until 1.20 | 18 red droplets, 4 smoke rings | 6/220 | Bass splash, falling trombone, “Wiped!” caption |
| Place / Bench exchange | Riders hop to pads 0.32 each with 0.08 stagger, Bench slides out | 10 coins per placed copy, 3 dust stars on exchange | 1/80 batch | Porcelain clack and cash trill, “Placed!” |
| Income / mood | Coin arcs into pile over 0.65 each second. Change pose over 0.3, repeat reaction every 3 s | 1 coin per near pad, 5 green glints or 3 raindrops | — | Single pooled soft coin every 2 s near home, up/down synth interval on change |
| Collect / Magnet | Pile compresses 0.10 then streams to bank 0.32, wrist magnet tugs | 8 gold coins, one ripple | 1/60 on manual only | Zip and two-note till. “+$X banked” |
| Lock / deny / unlock | Bars snap up in 0.14, blocked shoes skid, lights count down last 3 s, bars fold in 0.18 | 8 cyan squares, 3 on denied hit | 2/90 on activation | Electric chord, blocked buzz, three low ticks and release hiss. “Locked 1:00” or “Open” |
| Yoink hold / cancel | Crouch and reach. Face stretches toward hand over 1.50, snaps back in 0.14 on cancel | 4 notches light at quarter beats, 3 dust ticks on cancel | — | Tension pitch rises 220→440 Hz. Owner hears double knock. Cancel with spring twang and reason |
| Lift / alert | Rider whips up in 0.20, broken chain splits, alert stamps in 0.10 | 12 magenta shards and 2 trail ribbons | 3/120 local | Tape rip, bass stab, **Crash Nana “YOINKED!”** |
| Chase / near tag | Carrier leans 13°, white outline breathes at 2 Hz, shoe trails tighten within 4 m | 2 directional streaks each stride | — | Gated chase bass. Heartbeat at 90 BPM inside 8 m, 150 inside 4 m. No repeat shout |
| Tag / wave return | Owner palm swings 0.12 on contact. Returned rider follows a high 0.45 arc to its ghost socket | 10 cyan rings, 5 return motes | 2/90 on tag | Rubber slap then reverse zip. “Recovered” or “Sent back” and asset name |
| Yoink delivered | Stripe flashes solid white for 0.15, chain opens, creature flips to pad or Bench in 0.32 | 12 seat-colour chips | 2/100 | Stepped victory chord, stolen face chants. Owner hears a short falling pair, “Got away” |
| Sell / Swap Swap | Receipt stamps 0.2. Three reels brake at 0.7, 1.0, 1.3 and reveal at 1.5 | 6 paper slips / 16 stars | 2/90 reveal | Drawer snap / ratchet accelerando, winner's line |
| Upgrade / skin | Speed shoe streak, Carry cap extends, socket flips, laser stretches or magnet rings expand 0.4. Fabric sweeps base 0.55 | 10 brass nuts or 8 cloth strips | 1/90 | Triple wrench tick / synth sweep, “Upgraded!” |
| 5 Min Freebie / discovery | Bow unties 0.45, portrait prints 0.3, new stamp tilts 8° | 14 paper petals | 1/80 | Ribbon rip, four-note fanfare, recipient creature's line |
| Reboom | 1 s seal fill, megaphone kicks back, plates fold like dominoes over 0.8, stripe relights 0.5 | 36 paint chips and 10 gold stars | 4/180 | Bell chord, **Crash Nana “REBOOM!”**, new multiplier sings up |
| Auto / rank / unlock | Compass needle settles 0.16, score rolls 0.25, banner opens 0.4 | 6 paper diamonds only on unlock | — | Compass click / tiny snare / bright chord. Label new state |
| Oracle lost / restored | Ticker crossfade 0.2, return to idle poses or resume on eligible sample | — | — | Quiet down/up tick once per transition, exact status text |

Cap at 240 pooled particles on desktop and 96 on phone, culling distant repeats before critical cues. One simultaneous shake envelope, strongest wins. Reduced motion disables shake, zooms, reel spin, streaks, wobble and parallax. Substitute still poses and 0.12 s dissolves. Flashes off replaces spark blooms with solid stars. No full-screen strobe. Follow system reduced-motion preference initially.

### Sixteen voices and silhouettes

IDs link the rates in §5 to every model, portrait, animation, save and recording. The last two poses are the pump and dump reactions respectively. Print each exact chant in its bubble and the Collection. Offsets are semitones relative to an original human syllable take.

| ID · name · coin | Shape at 48 px | Pump / dump | Exact chant | Voice direction |
|---|---|---|---|---|
| 01 · Tom Tom Boom · SOL | Plump red tomato with chrome rocket boots blasting juice trails | Boots fire, hovers / boots sputter, sits | "Boom boom blast!" | +5, two percussive booms then a rising jet |
| 02 · Bonk Bonk Eyes · BONK | Long breadstick club with giant googly eyes that spin when it swings | Bonks the air / droops soft | "Bonk bonk yap!" | −3, hollow taps and a clipped yap |
| 03 · Beanie Stomp Stomp · WIF | Pink knitted beanie marching on stubby legs, empty inside | Spins / pulls itself over its eyes | "Stomp stomp, no dog!" | +6, left-right marching beats, stop on dog |
| 04 · Toot Toot Stache · FARTCOIN | Green whoopee cushion with a big curly moustache | Inflates proudly / deflates with a squeak | "Pfft pfft moon!" | −2, two lip bursts then a rising octave |
| 05 · Scoopenguin · PENGU | Waddling penguin of three stacked ice-cream scoops, cone beak | Sprinkles burst / starts melting | "Waddle waddle melt!" | +4, rocking triplets, melting downward slide |
| 06 · Cheesepup · DOGE | Squishy puppy of stretchy yellow cheese that elongates when it runs | Stretches tall / flattens to a puddle | "Stretch stretch moon!" | +6, stretch the vowels, squeak up on moon |
| 07 · Hop Hop Pepper · PEPE | Red bell pepper in tiny sunglasses, bouncing on tiny legs | Hops higher, steams / shades slide off | "Hop hop pump!" | +4, two bounces, steam pop on pump |
| 08 · Holey Spoon · USELESS | Smug shiny spoon full of holes | Bows / soup leaks through its holes | "Hole hole, still the best!" | −4, smug pause after hole two, punch best |
| 09 · Noodle Noodle Gas · ETH | Ghost of glowing noodles rising from a vintage gas can | Swirls brighter / tangles itself | "Gas gas fees!" | +2, airy double at −16 dB, hiss the final s |
| 10 · Octo Octo Pour · HYPE | Octopus barista pouring eight drinks at once, tiny apron | Pours faster / spills everything | "Pour pour, fifty x!" | −1, rapid first beats, bark “fifty ex” |
| 11 · Pastry Planet · JUP | Round pastry planet with cream rings and a tiny astronaut | Rings spin / rings wobble loose | "Planet planet cream!" | +1, orbiting stereo echo on cream |
| 12 · Meatball Knight · BTC | Meatball in faceted diamond armour with a tiny sword | Armour sparkles / shield up, unmoved | "Knight knight, never sell!" | −6, two helmet knocks, defiant finish |
| 13 · Lasagna Lasagna Vroom · SOL | Supercar made of lasagna layers, cheese dripping from the wheels | Revs and drifts / stalls with smoke | "Vroom vroom layers!" | −2, two accelerating trills then a bright shout |
| 14 · Whale Whale Sip · BTC | Old whale in a pinstripe suit sipping espresso mid-crash | Tips hat / buys the dip with a smirk | "Sip sip, buy the dip!" | −5, tiny sip between beats, relaxed low finish |
| 15 · Rug Rug Fly · SOL | Colourful flying rug with a sly winking face kicking up dust | Loops in the air / rolls itself up and hides | "Fly fly, bye bags!" | +3, two glides, farewell drops a fifth |
| 16 · Candle King · ETH | Towering king of dripping molten red candlesticks, flame crown | Grows taller, drips gold / cools to black wax | "Bow to the crash!" | −7, measured downbeats with a quiet unison double |

**Crash Nana** is a tiny furious grandma in a high-contrast tracksuit on a rooftop. Give her an oversized megaphone, a braced heel and a great lungful of air. She is the host, never an inventory item. Record original calls at +1 semitone with a parallel band-pass megaphone layer. Split “CANDLE CRASH!” across two beats with the first at warning onset. Use a single sharp “YOINKED!” at lift, and hold the second syllable of “REBOOM!” as the new multiplier appears. No real-person impression.

### Original WebAudio score

- **“Exit Velocity”** is an original 120 BPM, 4/4, 16-bar, 32 s loop of springy arcade synths and half-time trap. Two-bar eighth-note lead in F minor, **F4 F4 C5 rest A♭4 B♭4 C5 E♭5 / C5 rest F5 E♭5 A♭4 rest G4 F4**. Four-bar progression Fm9, D♭maj7, A♭, E♭sus4. Repeat four times with call, answer, clipped octave response and percussion break. Last eighth is a breath before the loop. No licensed samples, existing tunes or browser speech.
- Use a triangle carrier with a short 2:1 sine FM transient and 90 ms decay for the rubber lead. Add low-passed saw chord stabs on offbeats. Trap kick sweeps 145→48 Hz over 75 ms on beats 1, 2-and and 4-and. Snare noise plus a 185 Hz body on 3. Eighth hats at 56% swing, sixteenth rolls every fourth bar. Sine 808 follows roots. Bring in a muted pulse on a Yoink and answer it with a descending square-wave bass in pursuit. Crossfade the chase stem over 0.18 s, preserve beat phase on return.
- Unlock audio on Play. Schedule 100 ms ahead, refill every 25 ms. Add a hats stem with depth. Cut bass and duck music 9 dB for a warning, restore over 0.45 s at launch. The action table is the SFX list. Add local fountain spray, clock chimes, scaffold clanks, bridge rumble, gate relays, crowd and Freebie clock. Use synthesized noise, oscillators, envelopes and short delays. Pan world sounds within 24 m. Warnings, victim alerts and personal confirmations stay centred.
- Default master/music/effects/voice 80/55/75/85%. Peak ceiling −1 dB. Limit effects to 16 voices desktop, 10 phone. Coalesce coins and footfalls. Speech priority is warning, local Yoink, Reboom, other theft, own creature, rival. Fade lower priority in 40 ms. If crash and theft coincide, show both captions immediately, follow the crash call with the theft call within 1.2 s. Group simultaneous thefts behind one shout but list every victim, thief and asset. Warnings never queue.
- Assemble short original syllable clips with WebAudio buffer playback rate **2^(semitones/12)** and 12 ms crossfades. With no take available, use exact caption and a two-note species chirp. Show the full bubble for 2.4 s at pickup, replay on portrait tap and rotate one rider chant every 18 s. Keep 6 s between incidental lines. Captions default on. All critical HUD information remains visible with sound off.

## 9 · Art direction and production plan

**Style formula.** Sunny saturated cartoon city, chunky glossy toys, oversized expressive eyes, soft bevels, warm directional light, cool blue fill, big street graphics and one absurd silhouette detail readable at 48 px.

Use the clock tower to break the left skyline. Frame the Rug Vault keyhole under the bridge. Give asphalt a soft painted grain, rooftops a white safe stripe and food trucks colourful side panels. Keep static Red pavement less luminous than molten candles. Reserve cyan bars for gates, a broken chain and magenta outline for stolen cargo, gold coin arcs for earnings. Check all signals in grayscale. No borrowed map, UI, real logos, people or meme likenesses. Scoopenguin must read as three scoops with a cone beak and an original face. The PEPE asset is a pepper. The lasagna car has no marque.

### Making the toys in Three.js

1. **Block out the contour.** Model in local metres with bottom pivot at zero, face toward local +Z. Fit a typical pad creature into a 1.20 m cube, up to 1.55 m across for whale, rug and car. Compose one large readable shape, one secondary gag and two dominant eyes. Eyes 18–24% of head width each, ivory shells, inset pupils and a fixed highlight. Test black silhouettes and the actual lit face at 48 × 48 before any surface detailing.
2. **Build reusable shapes.** Squashed spheres, capsules, cones, rounded boxes and low-segment tori make the bulk. Revolve 8–12 point profiles with 16–24 segments for boots, cups, scoops, round pastry body and crown wax. Extrude closed 2D outlines 0.04–0.14 m with two bevel steps for boot fins, cheese layers, glasses, tiny sword, tracksuit cuffs and armour. Use real contour holes for the spoon. Use short tapered tube splines for moustaches, tentacles and noodles. A segmented curved strip with five bone pivots rolls the rug. No flat character cards in the playable space.
3. **Finish and pose.** Vertex colours plus shared physically based material families. Food roughness 0.32, enamel 0.23, cloth 0.65, metal 0.20 with metalness 0.8. Fake diamond refractions with flat facets and rim tint. One hemisphere fill and one warm sun, small generated reflection environment, instanced contact blobs. No expensive transmission. Merge rigid parts per material and pivot. Animate root, eyes, accessory and appendage pivots with local curves. Flat idle breath ±3% over 1.8 s, blink 0.11 s every 2.8–5 s with cosmetic phase. Pump adds 0.20 m bounce, dump lowers root 0.12 m, then apply the species-specific pose in §8. No pose affects simulation bounds.
4. **Match the next art pass.** For every cast ID compare front, three-quarter and silhouette views with the future approved art. Lock proportions, colour swatches, signature prop and eye spacing before refining small detail. Use the same model for pad, ride, book and ticker portrait. Bake tiny portrait thumbnails from the model at load or on demand. The design needs no generated image to run its rules.
5. **Stage the flood.** Instance a two-row irregular wall of extruded wax candles across the entire width with bright wicks, darker trailing wax and a clean continuous leading skirt. Keep the solid crest exactly at H. Offset flame tips only. The tail's last visible edge must coincide with the damage boundary. Use an opaque warm gradient and sparse additive sparks. Preserve the player's outline and shield above spray.

### Asset manifest index

[design/assets.csv](design/assets.csv) is the detailed inventory for future production. IDs C01–C16 and V01–V16 pair toys and performances. H, P and B identify host, player and rivals. SET, LOT, PROP and FX cover the street, skins, interactables and pooled effects. UI, MUS, SFX and VO cover interface, original score, sound and Crash Nana. Modular sets are reused across instances. All listed files are planned work. Only the design and its inventory are authored in this step.

## 10 · Technical contract

### Boundaries and data flow

Use **Vite + strict TypeScript + Three.js**, a single WebGL2 canvas with an accessible HTML/CSS overlay and WebAudio. One authoritative local simulation is driven by commands. It emits immutable render snapshots and ordered one-shot events. The first build ships only solo practice.

| Boundary | Owns | Excludes |
|---|---|---|
| `src/game/` | Versioned config, map geometry, cast IDs, pure state initialisation, action validation, movement, gate, waves, economy, custody, RNG, bot and Auto intent, rankings and fixed tick | DOM, browser timers, wall clock, storage, network, audio, Three.js, camera or UI references |
| `src/market/` | Account manifest, RPC batching, byte parsing, freshness, ordered poll slots and validated feed events | Wallets, invented data, direct state writes or income decisions |
| `src/render/` | Three scene, model factories, animation, materials, camera, interpolation, culling, particles, portraits, quality control | Hit testing for rules, random loot and simulation authority |
| `src/ui/` | HTML views, focus, responsive HUD, input mapping, captions, settings, formatted selectors and action requests | Awarding anything, hiding state changes behind animation callbacks |
| `src/audio/` | Gesture unlock, synthesis, clips, scheduling and mix from events | Game clocks or blocking waits |
| `src/app/` | Vite entry, local session driver, fixed-step accumulator, input and oracle queues, save adapter, pause lifecycle, replay recorder, subscriptions | Independent copies of rules |

**State.** Persist schema and balance versions, seed and stream states, town tick, cycle and stock instance IDs, next unique ID, gate phase/plate holds, wave snapshot and per-seat outcomes. Each seat has quantised position, velocity, grounded status, jump buffers, facing, recovery and cooldowns, ordered riders, twelve socket references, Bench IDs, pile and bank in fixed units, collection-score remainder, Speed, Carry, pad count, Lock time, Magnet, gate active/cooldown deadlines, R, discovery bits, per-species times yoinked and losses, pins, lifetime and match counters, Freebie deadlines, skin and AI plan. Also track current session ID, Auto usage, last receipt and top 50. Feed windows and availability are runtime state with a cold-start event on restore. Settings and visual state are local preferences.

**Custody invariant.** Give every asset a permanent instance ID and a single authoritative location, listing, street rider, placed pad, Bench, stolen rider or consumed. A hold is a claim on a placed ID. A stolen rider stores original owner, socket, lift tick and carrier. A reserved pad references the claim, never a second copy. Track input hold ticks, recently tagged pairs, per-pair reward windows, raid targets, lock deadlines, last incident and return reason. Derive chase arrows and clocks from snapshots. Tag and stripe crossings are simulated contacts, never client-reported successes. Emit one event ID per hold start, cancel, lift, intercept, settlement, lock or cash transfer. A page restore clears incomplete holds and reconstructs every live pursuit, including its reserved sockets. A returned or delivered ID must be absent from all previous stacks and claims before the next earning interval.

**Actions.** A command contains target tick, seat, monotonically increasing sequence, kind, payload and referenced entity IDs/revisions. Movement supplies a world-space quantised vector and a jump edge. Other requests cover interact, place, Bench exchange, collect, lock, start/continue/cancel Yoink, sell, Swap Swap, upgrade, hold/cancel Reboom, Auto, equip, pin and end session. Oracle observations, unavailability and lifecycle changes are separate system inputs. Return typed refusal reasons for stale targets, missing copies, insufficient funds, locked slots, duplicate commands, out-of-range or busy actors. Never spend on a rejected request. No client command supplies its own reward.

### Deterministic tick and saves

- **60 Hz** simulation, integer ticks, one 1/60 s step regardless of display refresh. Quantise position and velocity to signed millionths of a metre and m/s after each step, round half away from zero. Use integer tick deadlines, normalised fixed input axes and deterministic geometry tests. Express money in **614,400 units per Yap Buck** so one tick at any mood through R10 is exactly representable, since 614,400 = 60 × 10 × 2¹⁰. Use arbitrary-precision integers for totals, serialise as decimal strings. Classify mood by integer cross-products. For reproducible RV use a single specified numeric implementation in the pure rules, record the quantised v at each lock and verify it on replay. For log ratios reduce the positive ratio by powers of two to [1,2), use z = (ratio − 1)/(ratio + 1), sum 2 × (z + z³/3 + … + z³¹/31) in ascending powers, then restore the exponent times 0.6931471805599453. Use binary64, ordered sums and correctly rounded square root.
- **Randomness.** One recorded nonzero 32-bit town seed. Use xorshift32 with unsigned shifts 13 left, 17 right, 5 left and unsigned reduction after each operation. Derive independent nonzero stream seeds with FNV-1a 32-bit over UTF-8 decimal seed, slash and stream label. Replace zero with 1. Labels are listing/zone number, freebie/seat number and swap/seat number. Use rejection sampling on the generator's 1…2³²−1 range for unbiased bounded integers and Fisher–Yates for bags. Visual timing has a separate seed and cannot consume a rules draw.
- **Boundary order.** At t = 0 initialise lots, stock and Freebies once. At each next tick first credit the elapsed interval using prior pad and mood state. Ingest ordered feed events, expire timers, reroll listings, pay due Freebies and lock/launch scheduled waves. Apply manual override and AI intentions. Resolve valid lock activations and ejections before movement. Advance movement and plate holds. Sort swept crash, tag and stripe crossings by time along the segment, with the §3 tie rules. Cancel invalid holds, arbitrate new reservations and advance surviving holds through lift. Then process pickups, placement, automatic and manual collection, purchases and other economy commands, then finalise results, score, unlocks and emitted events. A grab on a refresh tick must target the new instance. A runner hit on a grab tick cannot take the disc. Revalidate every selected ID and revision at commit. New reservations beat same-tick sales, swaps, relocation and Reboom. At vault closure resolve the doorway before further movement.
- **Contention.** Rotate first seat each tick by `tick mod 8`, then wrap in ascending seat order, then by sequence per seat. First valid claim consumes the unique instance. Score opening to the first qualifying plate holder. Deduplicate by seat and sequence. Count one copy in exactly one location. UI subscribes to event IDs and never pays twice. Hash canonical state in stable ID order every 60 ticks for replay checks.
- **Frame and lifecycle.** Interpolate between the last two completed snapshots, never extrapolate rewards. Allow up to six catch-up steps per render and retain backlog. Above 250 ms of accumulated delay pause and resynchronise on Resume without skipping simulation ticks. On focus loss clear held inputs, save and suspend. Resume with cold feed history. Movement commands use resolved world vectors so camera differences cannot alter a replay.
- **Storage.** Versioned IndexedDB snapshot every 5 active seconds, on page hide, and immediately on custody changes, lock, Freebie, manual collection, sale, purchase, Swap Swap, Reboom or session commit. Coalesce automatic pile transfers into the regular snapshot, preserving pile and bank in the same transaction. Write changed state and receipt together in a transaction before presenting a permanent success. Keep the last valid generation, verify schema and checksum, migrate known versions, never overwrite an unreadable save with a blank one. When writes fail keep the town playable in memory with the unsaved banner and Retry. Single active writer per profile via a browser lock, second tab shows “Town open in another tab” with Retry. Save a pending committed result independently of its presentation. Reload restores its receipt without another roll.
- **Future seam.** A session driver can later exchange tick-stamped intents and snapshots with an authoritative room. Abstract custody commits and bounded random draws behind serialisable input contracts. Later work can replace local control with Ephemeral Rollups, VRF draws, Private ER Rug Vault state, session keys, cranks and Magic Actions for sale and Reboom settlement, with an authoritative Yoink transfer only at delivery. No multiplayer, transactions, real ownership or blockchain writes in this release.

### Performance contract

Measure a production build after 30 s warm-up, including a full listing refresh, all eight runners, 96 earning pads and eight visible gate timers. In successive passes exercise live billboards, a three-rider chase with three reserved sockets, a maximal wave and an open Collection. Test the densest plaza and vault views separately. Targets are sustained, not peak.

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

## 11 · Final build acceptance

These are release tests. Leave each box open until tested on a playable build.

### Street and survival

- [ ] One click starts a fresh eight-seat game. Check all seven names, outfits, original gestures, four pads, one starter each, zero bank before collection, pinned help and exact practice label. Complete a loop independently on keyboard, controller and touch.
- [ ] Walk the full 264 m, verify five floor signs, fountain, clock tower, trucks, scaffolding, bridge and 26 accessible refuge decks. Test loaded escape from the worst edges during the five-second warning, including a stolen stack at 5.25 m/s. No flat jump clears the wave. All full decks do.
- [ ] Check 44 shared discs at 0, 60 and 120 s. Confirm correct bags, countdown wording, one winner per contested instance and no early refill. Cross the vault from both sides, test plate release, shared entry, exact 480 open ticks, closure tie, cooldown, inner reopening and flood through a closed door.
- [ ] Verify warning at 40 s, launches at 45 and 93 s, height and speed at all three RV rows, 2.50 s trailing danger, 1.20 s recovery, no duplicate hit or reward. Test a simultaneous refresh, raid notification and wave. Every loss report distinguishes lost street riders from returned assets.

### Yoink, tag and Locky Lock

- [ ] Test human versus bot, bot versus human and bot versus bot with each party as owner. An 89-tick hold never lifts. Tick 90 lifts exactly once. Check release, range, wall, jump, lost contact pointer, blur, new lock, tagged hold, simultaneous holds on one copy, simultaneous sale and instant re-press. A reserved earning copy continues through the hold and stops only at lift.
- [ ] A live lift raises the big **YOINKED!** alert with correct thief, face, name, rate and route, and Crash Nana’s call. Verify visibility from the opposite gate and from the street. Move three riders with one or more stolen copies at exactly 75% of upgraded speed. Verify glow, chain icon, chaser proximity, legal gate route and controller/touch parity.
- [ ] Test owner contact at 1.65 m and just beyond, head-on high-speed crossings, walls, different elevations, unrelated runners and an owner carrying a full stack. Try two source owners, duplicate species and mixed cargo. Return only the tagging owner's copies and preserve all unrelated cargo. A crash restores each stolen copy even to a locked base, and destroys only street cargo.
- [ ] Race a tag against home on the preceding, same and following tick. Resolve by exact crossing order, then tie priority. Confirm delivery into a locked or full home, automatic Bench overflow, original socket release, correct new multiplier, persistent times yoinked and no duplicated production, reward, sale or discovery. Save during a chase, reload and resolve once.
- [ ] Press L or tap Locky Lock at 0, 59.99, 60, 179.99 and 180 s. Confirm no entry through active gates, owner stripe works, visitor ejection cannot duplicate or recall an asset, gate activation wins entry and hold ties. Test 75/90/105/120 s upgraded windows, 120 s cooldown after each, ready/locked/open clocks above all eight doors, same clocks in standings and Reboom during lock.
- [ ] With equal speeds and straight unobstructed routes, reproduce the 6 m trailing-owner tag in about 2.49 s. Observe ten waves and at least two Freebies. Verify Diamond Dan relocks on readiness, Short Sally raids during crash panic, Stable Sid stays near home, both non-sellers keep their rule and Copy Cat retargets. Bots must defend, miss and succeed through the same visible rules. Check opening grace and 90 s bot retarget protection.

### Economy, pacing and persistence

- [ ] Compare every name, coin, rarity, base $/s, sell price, chant and both poses to the 16 source rows. Inspect rates, prices and sale previews on desktop and phone. Mood and R change production only. Confirm $1,200 for Cheesepup even at $67.50/s. Verify upgrades spend only banked income and direct sale proceeds.
- [ ] Reconcile fixed-point income under changing moods, walking pickup, repeated Collect taps, simultaneous Magnet and manual collection, every radius and locked-base collection. Empty pile pays zero. Test every track one dollar short, at exact funds and at cap. Confirm 12 sockets and all five skin thresholds.
- [ ] Check three distinct same-tier Swap Swap inputs, duplicate species, mixed-tier rejection, interruption and saved receipt, guaranteed next tier with displayed odds, rejection of Legendary and Mythic inputs, no Mythic from any gift or swap. Test first and 300 s gifts across Reboom and reload. Audit each random distribution over ≥100,000 seeded trials within five binomial standard deviations, with zero forbidden results.
- [ ] Reproduce $410,440 gross and $380,840 banked at 535 s in §5. Measure at least 12 fresh players, six per platform, without coaching or Auto, neutral rates via unavailable feeds. Aim for a median first confirmed Reboom of 8–12 minutes. Log time lost to raids, cash collection, wipes and ingredients. Separately measure live feeds, deliberate vault routes and repeat raiders.
- [ ] Complete all ten cards in order. Check copies, pins, in-transit exclusion, cancellation, full cash and upgrade reset, four empty pads, no extra Freebie, Collection and theft history retained, exact 1.5ᴿ production and playable R10. Score each action once. Test 51 local finishes, ties, refresh, end-session mid-chase and lifetime skins. Every deliberate control cancels Auto before applying that input.

### Market, presentation and engineering

- [ ] Inspect browser traffic for the 12 source accounts, one batch per second, valid fallback, exact source offsets and both source arithmetic examples. Compare billboards and ticker against genuine decoded samples. Exercise both verification tags, partial failure, offline boot, stale quotes, reconnect, pause and resume. Require **“Market closed: live prices unavailable, retrying”**, ×1 for affected feeds, no invented prices, missing candles left blank and no change to a locked wave.
- [ ] Test ±0.20% exactly and slightly beyond, continuous 61-sample windows, opposite log returns, all volatility caps and market currency labels. Use arithmetic fixtures only in isolated tests. No simulated data path in the production town.
- [ ] Review every §7 surface at 1440 × 900 and 390 × 844, portrait and landscape, safe areas, left-handed controls, maximum text, long names and balances. Simultaneous move/look/hold must work. Read crash escape, chase and lock information together without covering the active thumb or character. Test audio muted, grayscale, reduced motion and flashes disabled.
- [ ] Recognise all 16 silhouettes at 48 px. Compare future approved art, exact bubbles and Collection text. Hear all three host calls, the chase mix and the seamless 32 s original loop. No third-party branding, stock meme likenesses, browser speech, wallet prompt or real-money flow.
- [ ] Replay the same seed, actions, oracle inputs and interruption events under 30, 60 and 120 Hz rendering. Match per-second hashes and ownership histories. Stress concurrent tab writers, unavailable storage, lost context and interrupted commits. Meet §10 performance budgets over five-minute worst-case runs on both device classes and a 30-minute soak with no sustained memory growth or uncaught errors.
