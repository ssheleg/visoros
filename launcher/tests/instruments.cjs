const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");

(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 590 }, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent('<body style="background:#040b09"><div id="charts"></div></body>');
    await page.addScriptTag({ path: path.resolve(__dirname, "../ru.js") });
    await page.evaluate(() => { window.tr = label => russian[label] || label; });
    await page.addScriptTag({ path: path.resolve(__dirname, "../instruments.js") });
    const result = await page.evaluate(() => {
      const sample = (kind, values, extra = {}) =>
        instrumentChart({ kind, title: "Температура", values, ...extra });
      const examples = [
        sample("trend", [-3, 1, 7, 5], { low: [-7, -3, -1, 1], unit: "°" }),
        sample("trend", [0, 0, 0, 0]),
        sample("trend", [-5]),
        sample("ring", [8, 3, 7]),
        sample("ring", [0, 0]),
        sample("gauge", [34], { unit: "%" }),
        sample("bars", [18, -3, 0], { labels: ["В плане", "Изменение", "Завершено"] }),
      ];
      document.getElementById("charts").append(...examples);
      const invalid = [
        instrumentChart(),
        sample("unknown", [1]),
        sample("trend", []),
        sample("ring", [-1]),
        sample("gauge", [0], { max: 0 }),
        sample("trend", [NaN]),
        sample("trend", [Infinity]),
        sample("bars", [false]),
        sample("trend", [2], { low: [3] }),
        sample("trend", [2], { low: [] }),
        sample("trend", Array(500).fill(1)),
        sample("trend", new Array(3)),
      ];
      const attack = '<image onload="bad()">';
      const hostile = sample("bars", [23], { title: attack, labels: [attack], unit: attack });
      const all = [...examples, ...invalid, hostile];
      return {
        allNamed: all.every((n) => n.getAttribute("role") === "img" && n.getAttribute("aria-label")),
        unavailable: invalid.every((n) => n.getAttribute("aria-label").includes("Нет данных")),
        noInvalid: all.every((n) => !/Infinity|NaN|undefined/.test(n.outerHTML)),
        markers: examples[0].querySelectorAll("circle").length,
        total: examples[3].querySelector("text").textContent,
        zero: examples[4].querySelector("text").textContent,
        gauge: examples[5].querySelector("text").textContent,
        signed: examples[6].textContent.includes("-3"),
        privateIds: new Set(Array.from(document.querySelectorAll("linearGradient"), (n) => n.id)).size,
        noInjection: hostile.querySelector("image,script,foreignObject,[onload]") === null,
        animations: document.getAnimations().length,
        widths: examples.map((n) => n.getBoundingClientRect().width),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert.equal(result.allNamed, true);
    assert.equal(result.unavailable, true);
    assert.equal(result.noInvalid, true);
    assert.ok(result.markers >= 8);
    assert.equal(result.total, "18");
    assert.equal(result.zero, "0");
    assert.equal(result.gauge, "34%");
    assert.equal(result.signed, true);
    assert.ok(result.privateIds >= 2);
    assert.equal(result.noInjection, true);
    assert.equal(result.animations, 0);
    assert.deepEqual(result.widths, [304, 304, 304, 78, 78, 124, 304]);
    assert.equal(result.overflow, false);
    if (process.env.INSTRUMENT_SHOT) await page.screenshot({ path: process.env.INSTRUMENT_SHOT });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      document.body.append(instrumentChart({ kind: "trend", title: "A", values: [1, 3, 1] }));
    });
    await page.waitForFunction(() => document.getAnimations().length === 0, null, {timeout:3000});
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: SVG trend, range, flat and single points, ring, gauge, signed bars, missing data, bounds, escaping and motion",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
