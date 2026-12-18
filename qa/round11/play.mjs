// Extra PvP match, after the opening series. Only UI inputs change gameplay.
// Pick visible street listings using the matchmaker's public room read.
export async function play(p, u, shot, log, read, wait) {
  const { seat, roomId } = u.match;
  const home = seat ? [184, 716] : [0, 640];
  const state = () => read("/rooms/" + roomId);
  const position = () =>
    p
      .locator("#coords")
      .evaluate((node) => node.textContent.split(",").map(Number));
  const act = async (pattern) => {
    const button = p
      .locator("#net-action:enabled")
      .filter({ hasText: pattern });
    if (await button.count()) {
      await p.keyboard.press("e");
      await wait(1150);
      return true;
    }
    return false;
  };
  async function walk(x, z, tol = 6) {
    let keys = [];
    const stop = async () => {
      for (const k of keys) await p.keyboard.up(k);
      keys = [];
    };
    const limit = Date.now() + 17500;
    try {
      while (Date.now() < limit) {
        const [cx, cz] = await position();
        const dx = x - cx,
          dz = z - cz,
          d = Math.hypot(dx, dz);
        const next = [];
        if (Math.abs(dx) > tol) next.push(dx > 0 ? "d" : "a");
        if (Math.abs(dz) > tol) next.push(dz > 0 ? "s" : "w");
        if (!next.length) {
          await stop();
          await wait(380);
          const [ax, az] = await position();
          if (Math.hypot(x - ax, z - az) <= tol * 1.45) return true;
          continue;
        }
        for (const k of keys) if (!next.includes(k)) await p.keyboard.up(k);
        for (const k of next) if (!keys.includes(k)) await p.keyboard.down(k);
        keys = next;
        if (d < 29) {
          await wait(Math.max(55, Math.min(210, d * 11)));
          await stop();
          await wait(320);
        } else await wait(Math.max(45, Math.min(300, (d - 20) * 9)));
      }
      return false;
    } finally {
      await stop();
    }
  }
  async function menu(selector) {
    await p.keyboard.press("u");
    await p.waitForSelector("#net-overlay article");
    try {
      const option =
        selector === "leverage"
          ? p
              .locator('#net-overlay [data-go^="send:"]:enabled')
              .filter({ hasText: /^10×/ })
              .first()
          : p.locator('#net-overlay [data-go="' + selector + '"]:enabled');
      if (await option.count()) {
        await option.click({ timeout: 4000 });
        await wait(1600);
      }
    } catch (e) {
      log("menu-miss", {
        who: u.who,
        selector,
        reason: e.message.slice(0, 120),
      });
    } finally {
      await p.keyboard.press("Escape");
      await wait(300);
    }
  }
  const initial = await state(),
    end = initial.info.endsAt * 1000;
  await menu("airdrop");
  let count = 0,
    lastWave = 0,
    checkSend = 0;
  while (Date.now() < end - 35000) {
    const d = await state();
    if (!d.room || d.room.status !== "live") break;
    const a = d.avatars[seat],
      h = d.homes[seat];
    if (!a || !h) {
      await wait(1200);
      continue;
    }
    if (a.carrying) {
      await walk(...home, 24);
      if (await act(/Place|Bench/)) {
        count++;
        if (count <= 2) await shot(u, "placed-" + count);
        log("delivery-attempt", { who: u.who, count });
      }
      await wait(500);
      continue;
    }
    if (h.pile >= 300) {
      await p.keyboard.press("f");
      await wait(1200);
      if (Math.hypot(a.x - home[0], a.z - home[1]) < 78 && h.upgrades[0] < 3)
        await menu("upgrade:0");
    }
    if (
      Date.now() > checkSend &&
      h.sendReady * 1000 <= Date.now() &&
      h.pads.some((q) => q.creature) &&
      !h.pads.some((q) => q.lev)
    ) {
      checkSend = Date.now() + 18000;
      await menu("leverage");
    }
    if (d.room.crashEnd && d.room.crashes !== lastWave) {
      lastWave = d.room.crashes;
      await shot(u, "siren-" + lastWave);
    }
    // The first 24 sockets all share the upper street. The two runners
    // take opposite sides so they can play concurrently.
    const listings = d.room.street
      .filter((o) => o.creature && o.socket < 24 && o.socket % 2 === seat)
      .map((o) => ({
        id: o.creature,
        x: seat ? 14 : -14,
        z:
          540 -
          Math.trunc(((25 + 50 * Math.floor(o.socket / 2)) * 1540) / 2640),
      }))
      .sort((a, b) => b.z - a.z);
    const target = listings[0];
    if (!target) {
      await wait(1300);
      continue;
    }
    if ((await walk(target.x, target.z)) && (await act(/Grab|Catch/))) {
      if (count <= 1) await shot(u, "grab-" + count);
    }
  }
  if (Date.now() < end - 15000) {
    await walk(...home, 24);
    await act(/Place|Bench/);
    await p.keyboard.press("f");
    await wait(1200);
    await shot(u, "last-lap");
  }
}
