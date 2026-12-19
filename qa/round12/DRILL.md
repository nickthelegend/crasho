# Devnet outage drill

Use a dedicated local host with no unrelated players. This intentionally interrupts one room. Leave `CRASHO_QA_CUT_ROOM` **unset** in normal operation. There is no web switch.

1. Use the next ID from the devnet config and confirm that TCP port 4198 on loopback is closed. Start the approved host with `CRASHO_QA_CUT_ROOM=<number>` in its environment and the standard devnet base RPC. The check only activates on `https://rpc.magicblock.app/devnet` for the exact decimal room ID.
2. From game/ run `node --import tsx ../qa/round12/wallet.mjs` with the production preview on port 4183. Give every run a fresh SERIES directory. The driver registers two Wallet Standard test wallets and signs only the sponsored session instruction for the generated owner on devnet. No key material is exported. It polls the real API and reads both Home bindings through a separate SDK client.
3. Beginning with the first StartRoom readiness read, for 45 seconds the host sends the required start and abort room reads through the SDK to http://127.0.0.1:4198. The OS refuses the connections. This leaves the normal base client, status API, recovery lookup and other rooms online. No transactions or credentials are routed to loopback. No injected RPC response or simulated program failure is used.
4. Expect six start reads and six abort reads to fail. Observe recovery, escalation, and a final delayed recovery for transport failures after 12 seconds. The real abort and release must land, both player bindings must clear and both guests must reach the next room. If a final failure persists, the room remains escalated and visible for an operator. Keep the host alive until the new match settles and both Homes are released. Remove the variable before subsequent launches.

The timing depends on RPC latency. A faster recovery can succeed without escalation if the cut expires while the host is waiting. Never treat an aborted room as a played match.
