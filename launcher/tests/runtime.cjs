const assert = require("node:assert/strict");
const { webkit } = require("playwright");
const { pathToFileURL } = require("node:url");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {});
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 620 }, locale: "ru-RU" });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const click = (label) => p.getByRole("button", { name: label, exact: true }).last().click();
    await p.addInitScript(() => {
      window.calls = [];
      window.visibleApps = [{ name: "Client", id: "demo.client/Entry" }];
      window.Visor = {
        apps: () => JSON.stringify(window.visibleApps),
        launch: (...args) => window.calls.push(args),
      };
    });
    await p.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    assert.equal(await p.evaluate(() => runtimeLabel()), "Visor");
    await p.evaluate(() => runtimeLaunch());
    await p.locator("#agentRequest").waitFor();
    await p.evaluate(() => runtimeOpen());
    await p.selectOption("#rtKind", "hermes");
    assert(await p.evaluate(() => $("sheet").scrollWidth <= $("sheet").clientWidth));
    assert.deepEqual(await p.locator("#rtKind option").evaluateAll((nodes) => nodes.map((n) => n.value)), [
      "local",
      "hermes",
      "openclaw",
      "pi",
      "project",
      "custom",
    ]);
    await p.selectOption("#rtProvider", "ollama");
    await p.fill("#rtModel", "qwen3:8b");
    await p.selectOption("#rtApp", "demo.client/Entry");
    await click("Проверить настройки");
    assert.equal(await p.evaluate(() => runtimeLabel()), "Visor");
    await click("Сохранить");
    assert.deepEqual(await p.evaluate(() => window.calls), []);
    await p.reload();
    assert.equal(await p.evaluate(() => runtimeLabel()), "Hermes");
    await p.evaluate(() => runtimeLaunch());
    assert.deepEqual(await p.evaluate(() => window.calls), [["demo.client/Entry"]]);
    await p.evaluate(() => runtimeOpen());
    assert.equal(await p.inputValue("#rtModel"), "qwen3:8b");
    await p.selectOption("#rtKind", "openclaw");
    assert.equal(await p.inputValue("#rtModel"), "");
    assert.equal(await p.inputValue("#rtApp"), "");
    await p.selectOption("#rtKind", "hermes");
    await p.fill("#rtModel", "https://invalid.invalid");
    await click("Проверить настройки");
    assert.equal(await p.locator("#rtModel").count(), 1);
    await p.evaluate(() => {
      window.visibleApps = [];
      runtimeLaunch();
    });
    await p.locator("#rtKind").waitFor();
    assert.deepEqual(await p.evaluate(() => window.calls), [["demo.client/Entry"]]);
    await click("Локальные команды");
    await p.locator("#agentRequest").waitFor();
    await p.evaluate(() => localStorage.setItem("visorRuntime1", '{ "active": "constructor" }'));
    assert.equal(await p.evaluate(() => runtimeLabel()), "Visor");
    await p.evaluate(() => runtimeOpen());
    await p.selectOption("#rtKind", "custom");
    await p.fill("#rtName", "Atlas");
    await click("Проверить настройки");
    await click("Сохранить");
    assert.equal(await p.evaluate(() => runtimeLabel()), "Atlas");
    await p.evaluate(() => runtimeLaunch());
    assert.equal(await p.inputValue("#rtKind"), "custom");
    assert.deepEqual(await p.evaluate(() => window.calls), [["demo.client/Entry"]]);
    await p.selectOption("#rtKind", "local");
    await click("Проверить настройки");
    await click("Сохранить");
    assert.equal(await p.evaluate(() => runtimeLabel()), "Visor");
    assert.deepEqual(errors, []);
    console.log(
      "PASS: runtime choice, confirmation, independent preferences, uninstalled client, local fallback",
    );
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
