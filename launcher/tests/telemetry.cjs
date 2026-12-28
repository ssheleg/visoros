const { webkit } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = (file) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 480 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${read("console.css")}
    *{box-sizing:border-box} #grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
    #grid .tile.wide{grid-column:span 2} #modal{color:white;padding:8px} #home{padding:10px}
    </style><main id="home"><div id="grid"><button class="tile wide" id="card" onclick="telemetryOpen()"></button></div><div id="modal"></div></main>
    <script>
    let bridge=null;
    const el=(tag,txt,cls)=>{const node=document.createElement(tag);if(txt!=null)node.textContent=txt;if(cls)node.className=cls;return node};
    const btn=(title,fn)=>{const b=el('button',title);b.onclick=fn;return b};
    const sheet=(title,...nodes)=>document.getElementById('modal').replaceChildren(...nodes);
    function draw(){let card=document.getElementById('card');card.replaceChildren();telemetryCard(card)}

    ${require("node:fs").readFileSync(path.resolve(__dirname, "../ru.js"), "utf8")}
    const language = "ru", displayLocale = "ru-RU", tr = label => russian[label] || label;
    ${read("telemetry.js")}
    draw();
    </script>`);
    assert.match(await page.innerText("#card"), /320 × 480/);
    assert.deepEqual(await page.evaluate(() => telemetryRead()), { battery: null, charging: false });
    await page.evaluate(() => {
      window.sample = {
        battery: 50,
        charging: true,
        ramUsed: 2500000000,
        ramTotal: 5000000000,
        diskFree: 2000000000,
        diskTotal: 8000000000,
      };
      bridge = { telemetry: () => JSON.stringify(window.sample) };
      draw();
    });
    assert.equal(await page.locator(".vt-battery .vt-full").count(), 8);
    assert.deepEqual(
      await page.locator(".vt-bar i").evaluateAll((nodes) => nodes.map((i) => i.style.width)),
      ["50%", "25%"],
    );
    assert.match(await page.innerText("#card"), /\+ 50%/);
    assert((await page.locator(".vt-device").boundingBox()).height <= 72);
    if (process.env.TELEMETRY_SHOT) await page.screenshot({ path: process.env.TELEMETRY_SHOT });
    await page.click("#card");
    await page.evaluate(() => {
      window.sample = { battery: 0, ramTotal: 0, diskFree: -1, diskTotal: 5 };
    });
    await page.getByText("Обновить", { exact: true }).click();
    assert.deepEqual(await page.evaluate(() => telemetryRead()), { battery: 0, charging: false });
    assert.equal(await page.locator(".vt-full").count(), 0);
    assert.match(await page.innerText("#card"), /Нет данных/);
    await page.evaluate(() => {
      bridge = { telemetry: () => "{bad" };
      draw();
    });
    assert.deepEqual(await page.evaluate(() => telemetryRead()), { battery: null, charging: false });
    assert.deepEqual(errors, []);
    console.log("PASS: browser view, charge, bars, unavailable, zero, refresh and invalid data");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
