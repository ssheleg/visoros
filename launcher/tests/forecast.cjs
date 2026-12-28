const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const code = fs.readFileSync(path.resolve(__dirname, "../forecast.js"), "utf8");
const fixture = {
  current: { time: "2026-03-08T09:00", temperature_2m: 12.1, weather_code: 61 },
  daily: {
    time: ["2026-03-08", "2026-03-09", "2026-03-10", "2026-03-11"],
    temperature_2m_min: [4, 3, 7, 9],
    temperature_2m_max: [13, 14, 16, 19],
    weather_code: [61, 1, 1, 3],
  },
};
const markup = `<!doctype html><meta charset="utf-8"><style>
body{background:#081212;color:#dafefa;--accent:#6defe2}
button{color:inherit;background:#101b1d;border:1px solid #337572;display:block;padding:12px;width:100%;margin-bottom:8px}
</style><button class="tile wide" onclick="forecastOpen()" id="widget"></button><div id="sheet"></div>
<script>
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const bridge=window.Visor;
const btn=(t,fn)=>{const b=el('button',t);b.onclick=fn;return b};
const field=(label,id,q)=>{const l=el('label',label),n=el('input');n.id=id;n.value=q;l.append(n);return l};
function draw(){const card=document.getElementById("widget");card.replaceChildren();forecastCard(card)}
const sheet=(t,...nodes)=>document.getElementById('sheet').replaceChildren(...nodes);
const hide=()=>sheet('');
const say=(t)=>{window.notice=t};

    ${require("node:fs").readFileSync(path.resolve(__dirname, "../ru.js"), "utf8")}
    const language = "ru", displayLocale = "ru-RU", tr = label => russian[label] || label;
    ${code}
draw();
</script>`;
(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    for (const native of [true, false]) {
      const page = await browser.newPage({ viewport: { width: 320, height: 680 } });
      const errors = [],
        calls = [];
      page.setDefaultTimeout(7500);
      page.on("pageerror", (e) => errors.push(e.message));
      if (native)
        await page.addInitScript(() => {
          window.calls = [];
          window.Visor = {
            forecast(city) {
              window.calls.push(city);
            },
          };
        });
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.host === "preview.invalid") return route.fulfill({ contentType: "text/html", body: markup });
        calls.push(url);
        if (url.host === "geocoding-api.open-meteo.com")
          return route.fulfill({
            json: {
              results: [{ name: "Варшава", country_code: "PL", latitude: 52.22977, longitude: 21.01178 }],
            },
          });
        if (url.host === "api.open-meteo.com") return route.fulfill({ json: fixture });
        return route.abort();
      });
      await page.goto("https://preview.invalid/");
      const open = () => page.click("#widget");
      const click = (name) => page.getByRole("button", { name, exact: true }).click();
      const deliver = (body, error = "") =>
        page.evaluate(([body, error]) => forecastReceive(JSON.stringify(body), error), [body, error]);
      assert.equal(calls.length, 0);
      await open();
      if (native) {
        await click("Использовать моё место");
        assert.deepEqual(await page.evaluate(() => window.calls), [""]);
        await deliver(null, "denied");
        assert.match(await page.innerText("#widget"), /Доступ/);
        await open();
      }
      await page.fill("#wx-city", "Warsaw");
      await click("Показать прогноз");
      if (native) {
        assert.deepEqual(await page.evaluate(() => window.calls), ["", "Warsaw"]);
        await deliver({ ...fixture, name: "Варшава PL", lat: 52.2, lon: 21 });
      }
      await page.locator(".wx-days").waitFor();
      assert.equal(await page.locator(".wx-days div").count(), 4);
      assert.equal(await page.locator(".wx-grid span").innerText(), "@");
      assert.match(await page.innerText("#widget"), /12°C/);
      if (!native) {
        assert.equal(calls.length, 2);
        assert.equal(calls[1].searchParams.get("latitude"), "52.2");
        assert.equal(calls[1].searchParams.get("longitude"), "21");
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      if (process.env.WEATHER_SHOT && native) await page.screenshot({ path: process.env.WEATHER_SHOT });
      const stored = () => page.evaluate(() => localStorage.getItem("visor.weather.1"));
      const prior = await stored();
      assert(!/lat|lon|52\.2/.test(prior));
      if (native) {
        await open();
        await click("Показать прогноз");
        await deliver({ ...fixture, daily: {}, name: "Invalid", lat: 0, lon: 0 });
        assert.equal(await stored(), prior);
        assert.match(await page.innerText("#widget"), /Нет ответа/);
      }
      await page.reload();
      assert.equal(await page.locator(".wx-grid span").count(), 0);
      assert.match(await page.innerText("#widget"), /Снимок/);
      await open();
      await click("Удалить прогноз");
      assert.equal(await stored(), null);
      assert.deepEqual(errors, []);
      await page.close();
    }
    console.log(
      "PASS: city search, rounding, map, permission denial, invalid input, offline retention, clear",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
