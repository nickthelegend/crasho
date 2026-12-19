// Run from game/ via node --import tsx ../qa/round12/wallet.mjs.
// A real in-memory test wallet. Keys stay in the Playwright process.
import { createRequire } from "node:module";
import { launch } from "../../game/tests/browser.mjs";
import {
  CrashoClient,
  P,
  SESSION_PROGRAM,
  PROGRAM_ID,
} from "../../backend/sdk/src/index.ts";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const require = createRequire(
  new URL("../../game/package.json", import.meta.url),
);
const { Keypair, Transaction, PublicKey } = require("@solana/web3.js");
const bs58 = require("bs58").default;
const dir = "../qa/round12/" + (process.env.SERIES || "wallet") + "/";
mkdirSync(dir, { recursive: true });
const log = (type, data = {}) => {
  const row = { at: new Date().toISOString(), type, ...data };
  appendFileSync(dir + "events.jsonl", JSON.stringify(row) + "\n");
  console.log(JSON.stringify(row).slice(0, 180));
};
const read = async (path) => {
  const r = await fetch("http://127.0.0.1:8787" + path);
  if (!r.ok) throw Error(path + " " + r.status);
  return r.json();
};
const health = await read("/health");
assert.equal(String(PROGRAM_ID), health.program);
const c = await CrashoClient.connect({ ...health, wallet: Keypair.generate() });
const url = "http://127.0.0.1:4183/";
const players = [];
const both = (fn) => Promise.all(players.map(fn));
async function open(width) {
  const wallet = Keypair.generate();
  const owner = wallet.publicKey.toBase58();
  const browser = await launch();
  const p = await browser.newPage({
    viewport: { width, height: width === 390 ? 844 : 900 },
    reducedMotion: "reduce",
  });
  const user = { width, browser, p, owner, requests: 0, signs: 0, frames: [] };
  players.push(user);
  p.setDefaultTimeout(22000);
  p.on("pageerror", (e) =>
    log("page-error", { width, error: e.message.slice(0, 200) }),
  );
  p.on("console", (e) => {
    if (e.type() === "error")
      log("console-error", {
        width,
        message: e
          .text()
          .replace(/token=\S+/gi, "token=[redacted]")
          .slice(0, 180),
      });
  });
  p.on("response", (r) => {
    if (r.url().endsWith("/session")) {
      user.requests++;
      log("sponsor-response", { width, status: r.status() });
    }
  });
  p.on("websocket", (w) => {
    if (!w.url().endsWith("/mm")) return;
    w.on("framereceived", ({ payload }) => {
      const m = JSON.parse(payload);
      delete m.erUrl;
      delete m.baseUrl;
      if (m.type === "match") user.match = m;
      if (m.type === "over") user.over = m;
      user.frames.push(m);
      log("mm", { width, m });
    });
  });
  await p.exposeFunction("walletLog", (event, chain) =>
    log("wallet", { width, event, chain, owner }),
  );
  await p.exposeFunction("approveDevnetSession", (arr) => {
    const tx = Transaction.from(Buffer.from(arr));
    assert.equal(tx.instructions.length, 1);
    const ix = tx.instructions[0];
    assert.equal(String(ix.programId), String(SESSION_PROGRAM));
    assert.equal(String(tx.feePayer), health.host);
    assert.equal(String(ix.keys[3].pubkey), owner);
    assert(tx.verifySignatures(false));
    tx.partialSign(wallet);
    assert(tx.verifySignatures());
    user.signature = bs58.encode(tx.signature);
    user.signs++;
    user.signer = String(ix.keys[1].pubkey);
    log("signed", {
      width,
      owner,
      signer: user.signer,
      signature: user.signature,
    });
    return Array.from(tx.serialize());
  });
  await p.addInitScript(
    ({ owner, key }) => {
      const name = "Wallet Standard Test";
      const listeners = new Set();
      let connected = false,
        network = sessionStorage.network || "solana:mainnet";
      const account = () => ({
        publicKey: new Uint8Array(key),
        address: owner,
        chains: [network],
        features: ["solana:signTransaction"],
      });
      const update = () =>
        listeners.forEach((fn) =>
          fn({ accounts: wallet.accounts, chains: wallet.chains }),
        );
      const wallet = {
        version: "1.0.0",
        name,
        icon: "data:image/svg+xml;base64,PHN2Zy8+",
        get chains() {
          return [network];
        },
        get accounts() {
          return connected ? [account()] : [];
        },
        features: {
          "standard:events": {
            version: "1.0.0",
            on: (type, fn) => {
              listeners.add(fn);
              return () => listeners.delete(fn);
            },
          },
          "standard:connect": {
            version: "1.0.0",
            connect: async () => {
              connected = true;
              update();
              await window.walletLog("connect", network);
              return { accounts: wallet.accounts };
            },
          },
          "standard:disconnect": {
            version: "1.0.0",
            disconnect: async () => {
              connected = false;
              update();
              await window.walletLog("disconnect", network);
            },
          },
          "solana:signTransaction": {
            version: "1.0.0",
            supportedTransactionVersions: ["legacy"],
            async signTransaction({ account, chain, transaction }) {
              if (
                chain !== network ||
                chain !== "solana:devnet" ||
                account.address !== owner ||
                !connected
              )
                throw Error("Wrong account or chain");
              if (!sessionStorage.declined) {
                sessionStorage.declined = "yes";
                await window.walletLog("declined", chain);
                throw Object.assign(new Error("User rejected the request"), {
                  code: 4001,
                });
              }
              return [
                {
                  signedTransaction: new Uint8Array(
                    await window.approveDevnetSession(Array.from(transaction)),
                  ),
                },
              ];
            },
          },
        },
      };
      window.changeWalletNetwork = () => {
        sessionStorage.network = network = "solana:devnet";
        update();
      };
      window.walletDrop = () =>
        wallet.features["standard:disconnect"].disconnect();
      window.addEventListener("wallet-standard:app-ready", ({ detail }) =>
        detail.register(wallet),
      );
      window.dispatchEvent(
        new CustomEvent("wallet-standard:register-wallet", {
          detail: (api) => api.register(wallet),
        }),
      );
    },
    { owner, key: [...wallet.publicKey.toBytes()] },
  );
  user.click = (k) =>
    p
      .locator('[data-go="' + k + '"]')
      .first()
      .click();
  user.shot = async (name) => {
    await wait(220);
    const ui = await p.evaluate(() => ({
      text: document.body.innerText.slice(0, 440),
      width: innerWidth,
      scroll: document.body.scrollWidth,
    }));
    log("screen", { width, name, ui });
    await p.screenshot({ path: dir + name + "-" + width + ".png" });
  };
  return user;
}
async function states({ p, click, shot, width }) {
  await p.goto(url);
  await click("wallet");
  await shot("connect");
  await click("connect:0");
  await p.getByText(/Switch your wallet to Solana devnet/).waitFor();
  await shot("wrong-network");
  await p.evaluate(() => window.changeWalletNetwork());
  await p.locator("#dialog [data-go=wallet]").click();
  await click("connect:0");
  await p.locator("#identity").filter({ hasNotText: "Guest" }).waitFor();
  await click("wallet");
  await shot("connected");
  await click("disconnect");
  await p.getByText("Wallet disconnected").waitFor();
  await shot("disconnect");
  await p.locator("#dialog [data-go=wallet]").click();
  await click("connect:0");
  await p.locator("#identity").filter({ hasNotText: "Guest" }).waitFor();
  await shot("reconnect");
  await p.evaluate(() => window.walletDrop());
  await p.getByText("Wallet disconnected").waitFor();
  await shot("external-disconnect");
  await p.locator("#dialog [data-go=wallet]").click();
  await click("connect:0");
  await click("pvp");
  await p.waitForSelector('[data-go="wallet:0"]');
  await shot("continue");
}
async function timeline() {
  let last = "",
    live,
    closed;
  for (let i = 0; i < 720; i++) {
    const data = await read("/rooms");
    const info = [...data.live, ...data.recent].filter((x) =>
      x.players.some((a) => players.some((u) => u.owner === a)),
    );
    const state = info.map((x) => [
      x.id,
      x.status,
      x.release,
      x.retries.length,
    ]);
    if (JSON.stringify(state) !== last) {
      last = JSON.stringify(state);
      const homes = await both(async (u) => {
        const key = P.home(new PublicKey(u.owner));
        const h = await c.home(key, "base");
        return { owner: u.owner, key: String(key), binding: String(h?.inRoom) };
      });
      log("timeline", { state, homes, data });
    }
    const current = data.live.find(
      (x) =>
        x.status === "live" &&
        players.every((u) => x.players.includes(u.owner)),
    );
    if (current && !live) {
      live = current;
      log("live", { live });
      await both(async (u) => {
        await u.p.waitForSelector('#coords:has-text(",")', {
          state: "attached",
          timeout: 35000,
        });
        await u.shot("pvp");
        await u.p.keyboard.down("w");
        await wait(950);
        await u.p.keyboard.up("w");
        await u.p.keyboard.press("u");
        const btn = u.p.locator("[data-go=airdrop]:enabled");
        if (await btn.count()) await btn.click({ timeout: 6000 });
        await wait(2000);
        await u.p.keyboard.press("Escape");
        await u.shot("playing");
      });
      const avatars = await c.avatars(P.room(live.id));
      log("avatars", {
        room: live.id,
        players: avatars
          .slice(0, 2)
          .map((a) => ({
            seat: a.seat,
            steps: a.steps,
            authority: String(a.authority),
          })),
      });
    }
    if (
      live &&
      data.recent.find((r) => r.id === live.id && r.status === "closed")
    ) {
      closed = data;
      break;
    }
    if (data.recovering.length || !live) await wait(500);
    else await wait(1800);
  }
  assert(closed);
  await wait(2000);
  await both(async (u) => {
    await u.shot("settled");
    assert.equal(u.signs, 1);
    assert.equal(u.requests, 1);
    assert.equal(u.over.roomId, live.id);
    assert.equal(u.over.settledBy, "magic action");
    const tx = await c.base.getTransaction(u.signature, {
      maxSupportedTransactionVersion: 0,
      commitment: "confirmed",
    });
    assert(tx && !tx.meta.err);
    log("session-receipt", {
      owner: u.owner,
      sig: u.signature,
      slot: tx.slot,
      keys: tx.transaction.message.staticAccountKeys.map(String),
      fee: tx.meta.fee,
      logs: tx.meta.logMessages,
    });
  });
  writeFileSync(dir + "history.json", JSON.stringify(closed, null, 2));
  log("done");
}
try {
  if (process.env.PICKER_ONLY) {
    await open(390);
    await both(states);
    log("picker-pass");
  } else {
    await open(1440);
    await open(390);
    await both(states);
    await both(async (u) => {
      await u.click("wallet:0");
      await u.p.getByText(/Wallet signature cancelled/).waitFor();
      await u.shot("rejected-signature");
    });
    await both((u) => u.click("retry"));
    await timeline();
  }
} catch (e) {
  log("failure", { error: e.stack?.slice(0, 800) });
  await both((u) => u.shot("failure").catch(() => {}));
  process.exitCode = 1;
} finally {
  await both((u) => u.browser.close());
}
