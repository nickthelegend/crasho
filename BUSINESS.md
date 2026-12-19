# Host a heist

**Devnet test only. SOL, WEN and game Wen in this pilot have no monetary value.** The pilot tests whether a community organizer can book an event and verify delivery. It has earned no real revenue.

## Who buys the first event

A creator or community manager invites a group that already plays together. They want members to show up, play against each other and return for another night. They buy one scheduled PvP room, a choice of two existing street banners, sponsor credit in the lobby and recap, an invite link and a public receipt. The sponsor gets no advantage in play and cannot assign winners. Players enter free.

The test price is **0.01 devnet SOL** for one eight-seat room. Choose a start five minutes to seven days ahead. The wallet signs a System transfer and a booking-specific memo binding the time and artwork. The server checks the finalized transaction, devnet genesis, exact signer, treasury, amount, memo and payment window. Each signature funds at most one event. Save the public booking link.

Invitees open the link near the scheduled start, approve their session and remain connected. Four to eight distinct enrolled owners are required. Vacant seats are explicitly shown as bots. Fewer than four ready owners, a capacity failure or a confirmed failure to start triggers a refund to the original payer. The host returns the full test price and records the refund signature. The network fee remains with the network. An uncertain refund stays pending for reconciliation. The treasury is host-custodied. The receipt does not guarantee trustless refunds.

## What counts

The public `GET /booking/<id>` receipt connects the payment, scheduled time, art, player roster, bot count, room number, settlement signature, award records and replay. Award delivery can remain pending after a match settles. The server records the following counts per event.

| Stage | Counting rule |
|---|---|
| Invite open | One random browser identifier per invite, hashed with the booking ID. Clearing storage can inflate this count. |
| Join | Distinct registered owners in the scheduled roster. Check the signed seat receipts for actual play. |
| Qualified finish | Enrolled human with a settled street delivery or a permanent steal from another human. No credit for bot victims, pickups, idle time or failed rooms. |
| Return | Qualified finisher who also qualified in an earlier delivered event. Count each owner once per event. |

Track joins per invite open, qualified finishes per join, repeat finishers per qualified finisher, refunded bookings and the share of organizers booking again within 30 days. Report counts alongside rates and omit ratios with empty denominators. Wallets approximate participants. A browser reset, shared wallet or multiple wallets can distort the funnel. Only settled participation belongs in an attendance claim.

## Awards and the game economy

The game program freezes scoring at the scheduled end. It ranks eligible humans by points, then street deliveries, then lower seat number. **A positive score and at least one banked street delivery or permanent steal are required for a podium prize.** The first three eligible owners receive 5, 3 and 1 devnet WEN. A permanent steal from a bot can qualify for the podium. Sponsor attendance uses the stricter human-victim rule above. A pickup by itself never qualifies. Overall eight-seat placement includes bots and can differ from the paid human order.

Game Wen buys upgrades, locks, insurance and swaps. It comes from producers, deliveries and game events. The Cold Wallet is in-game storage. WEN is a separate zero-decimal devnet token. Neither has a cash-out or promised return. Home ownership matures through play and eligible Core exports consume one copy. Players keep earned progression, free entry and the existing cosmetic unlocks.

## What one room costs

[The room-level ledger study](qa/round27/judge-4-money.md) followed the host balance through validator credits, closure and score submission. Figures are in SOL units on test networks. Account rent ties up float and can be recoverable. Fees, locked balances and refundable advances need separate treatment in production.

| Observation | Host cash outflow | Interpretation |
|---|---:|---|
| Devnet Solo 109 and 110 | 0.036219521 each | First session through SOAR, no prize. Peak draw was 0.065629991. |
| Devnet Solo 111 | 0.042314221 | One first payout added 0.006094700. The old rule paid for a pickup. |
| Local four-owner PvP, opening | 0.121710056 | Through delegation and Avatar creation, excluding sessions, SOAR enrollment and later returns. |
| Local four-owner PvP, settled | 0.074163656 | Through closure and four SOAR writes with no human prize. Includes rent left in persistent accounts. |
| Four fresh sessions and SOAR enrollments | 0.026213920 | Additional local debit before room opening. |

The [60-second local night](qa/round28b/REPORT.md) drew **0.100377576 SOL** including enrollment, leaving a test-unit gap of **0.090377576 SOL** against the booking price. Local rent, oracle fees and validator pricing can differ from devnet. The reservation uses the measured local room debit as a floor for multi-owner games, adds payout and retry allowances, and holds peak opening float separately. A hosted event also consumes staff and infrastructure time.

The projected devnet four-owner baseline is 0.053206796, adding three fresh owners at 0.005662425 each to the Solo observation. Three first payouts take it to 0.071490896 before extra rent, achievement writes and retries. At the test price this leaves a **0.061490896 SOL-unit shortfall** before hosting and support. This scenario is an estimate. A devnet PvP invoice remains unmeasured. The pilot price deliberately tests payment and delivery only.

The server reserves the whole roster before opening a room, checks outstanding peak float and keeps a safety balance. It reconciles finalized transactions after settlement and product retries. Independent session approvals also consume budget. Keep one writer per durable data volume. Measure by human count, new versus returning wallets, payouts and retained transcripts. Reconcile every unexplained balance movement before raising limits.

## Commercial gate

Start with a manually sold, fixed-price community night. For each buyer measure collected price less refunds, processing, attributable network and oracle charges, hosting, support time and licensed artwork. Keep recoverable rent in a separate working-capital schedule. Break-even price equals those nonrecoverable costs plus an allowance for cancellations, divided by the expected fraction of bookings delivered.

Before mainnet, require at least three independent pilot communities to book a second event, measured positive contribution at the proposed commercial price, tested refunds and restart recovery, a funded worst-case float, an independent program and custody review, and approval for artwork rights, payments, privacy and contest terms. Recheck the gate after any pricing or reward change. No paid competitive advantage, token sale, trading revenue or prize-funded acquisition is assumed.

Only after repeat bookings support the service should we test an optional cosmetics-only battle pass. A later Core skin marketplace could charge a disclosed fee on completed trades. Neither contributes to pilot revenue.
