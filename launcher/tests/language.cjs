const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {});
  try {
    const p = await b.newPage({ viewport: { width: 360, height: 720 }, locale: "ru-RU", reducedMotion: "reduce" });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    const press = name => p.getByRole("button", { name, exact: true }).last().click();
    const ready = async lang => {
      await p.waitForSelector('html[lang="' + lang + '"] #clock svg');
      await p.waitForSelector("#startup[hidden]", { state: "attached" });
    };
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await ready("en");
    const english = async () => {
      assert.doesNotMatch(await p.locator("body").innerText(), /[\u0400-\u04ff]/);
      assert.equal(await p.evaluate(() => document.documentElement.lang), "en");
    };
    await english();
    await press("Server");
    await press("Home server");
    await press("Choose modules");
    await press("Sensors and home");
    await english();
    await press("Save plan");
    await p.evaluate(() => { hide(); agentOpen("Create desk Release"); });
    await press("Apply");
    await p.evaluate(() => agentOpen("Add note Buy coffee"));
    await press("Apply");
    const snapshot = () => p.evaluate(() => JSON.stringify(state.pages.find(d => d.name === "Release")));
    const custom = await snapshot();
    assert.match(custom, /Buy coffee/);
    await press("Settings");
    await press("Language");
    await press("Russian");
    await ready("ru");
    assert.equal(await snapshot(), custom);
    assert.equal(await p.evaluate(() => state.pages[0].name), "Главная");
    await p.reload();
    await ready("ru");
    await press("Настройки");
    await press("Язык");
    await press("English");
    await ready("en");
    assert.equal(await snapshot(), custom);
    await press("Home");
    await english();
    await p.evaluate(() => localStorage.setItem(languageKey, "invalid"));
    await p.reload();
    await ready("en");
    await english();
    assert.deepEqual(errors, []);
    console.log("PASS English default on Russian OS, server plan, commands, language persistence and fallback");
  } finally { await b.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
