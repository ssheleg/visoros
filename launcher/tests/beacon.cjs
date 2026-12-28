const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {});
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 640 }, reducedMotion: "no-preference" });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await p.waitForSelector("#beacon");
    await p.waitForSelector("#startup[hidden]", {state: "attached"});
    const mode = () => p.evaluate(() => window.visorBeacon.state());
    const caption = () => p.locator("#beacon span").innerText();
    const animation = () => p.locator("#beacon>i").evaluate(n => getComputedStyle(n).animationName);
    const status = (kind, hint) => p.evaluate(([k, h]) => visorBeacon.emit(k, h), [kind, hint]);
    const press = name => p.getByRole("button", {name, exact:true}).last().click();

    assert.equal(await mode(), "idle");
    assert.match(await caption(), /^01\/[0-9]{2}$/);
    await press("Server");
    await p.waitForFunction(() => document.querySelectorAll("#beacon>div .here").length === 1);
    assert.deepEqual(await p.evaluate(() => {
      const rail = document.querySelector("#beacon>div");
      return [rail.children.length === state.pages.length, rail.children[state.active].classList.contains("here")];
    }), [true, true]);
    assert.equal(await mode(), "idle");
    await p.evaluate(() => {
      window.events = [];
      document.addEventListener("visor:beacon", e => events.push(e.detail));
    });
    assert.equal(await status("busy", "Weather"), true);
    assert.equal(await caption(), "WEATHER");
    assert.equal(await animation(), "poll-light");
    assert.equal(await status("constructor", "Agent"), false);
    assert.equal(await mode(), "busy");
    await status("warn", "sample user input");
    assert.equal(await caption(), "CHECK");
    assert(!/sample user input/.test(await p.locator("#beacon").evaluate(el => el.outerHTML)));
    assert.deepEqual(await p.evaluate(() => events), [{state:"busy"},{state:"warn"}]);

    await p.emulateMedia({reducedMotion:"reduce"});
    await p.waitForSelector("#home.calm");
    // On a calm display a warning still changes the helmet's mouth color.
    const alarm = () => p.evaluate(() => {
      const data = document.querySelector("#dial .signal-mark").getContext("2d").getImageData(0,0,128,128).data;
      return data.some((v, i) => i % 4 === 0 && v === 255 && data[i+1] === 32 && data[i+2] === 149);
    });
    await status("warn", "Alert");
    assert.equal(await alarm(), true);
    await status("busy", "Weather");
    assert.equal(await alarm(), false);
    assert.equal(await animation(), "none");
    await p.emulateMedia({reducedMotion:"no-preference"});
    await press("Settings");
    await press("Stop animation");
    assert.equal(await animation(), "none");

    for (const width of [320, 360, 412]) {
      await p.setViewportSize({width, height: 680});
      for (const edit of [false, true]) {
        await p.evaluate(on => { editing = on; state.tone = "dawn"; draw(); }, edit);
        const intact = await p.evaluate(() => {
          const brand = document.querySelector(".brand").getBoundingClientRect();
          const badge = $("beacon").getBoundingClientRect();
          const tools = $("tools").getBoundingClientRect();
          const name = $("beacon").querySelector("span");
          return brand.right <= badge.left && badge.right <= tools.left && tools.right <= innerWidth &&
            name.scrollWidth <= name.clientWidth && Array.from($("tools").children).every(n => n.clientWidth >= 44);
        });
        assert(intact, "header width " + width + " editing " + edit);
      }
    }

    await p.evaluate(() => { editing = false; draw(); save(); });
    assert.equal(await mode(), "ok");
    await p.waitForFunction(() => visorBeacon.state() === "idle");
    assert.deepEqual(errors, []);
    console.log("PASS beacon geometry, position, state, expiry, privacy and both motion preferences");
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
