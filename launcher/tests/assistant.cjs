const assert = require("node:assert/strict");
const path = require("node:path");
const { webkit } = require("playwright");

(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 620 }, locale: "ru-RU" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
    await page.goto(require("node:url").pathToFileURL(process.env.VISOR_HTML).href);
    const click = (label) => page.getByRole("button", { name: label, exact: true }).last().click();
    const snapshot = () => page.evaluate(() => JSON.stringify(state));
    const ask = (text) => page.evaluate((q) => agentOpen(q), text);
    const before = await snapshot();
    await ask("");
    await page.fill("#agentRequest", "Новый стол Самолёт");
    await page.press("#agentRequest", "Enter");
    await page
      .locator("#body")
      .getByText(/Самолёт/)
      .waitFor();
    await click("Отмена");
    assert.equal(await snapshot(), before);
    await ask("Добавь заметку Купить молоко");
    assert.equal(await snapshot(), before);
    await click("Отмена");
    assert.equal(await snapshot(), before);
    await ask("Создай стол Отпуск");
    await click("Применить");
    await ask("Добавь заметку <b>текст</b>");
    await click("Применить");
    await ask("Добавь счётчик Шаги");
    await click("Применить");
    assert.equal(await page.locator("#grid b").count(), 0);
    assert.deepEqual(await page.evaluate(() => [current().name, cards()[0].value, cards()[1].title]), [
      "Отпуск",
      "<b>текст</b>",
      "Шаги",
    ]);
    const configured = await snapshot();
    await ask("добавь заметку Временно");
    await page.evaluate(() => {
      window.realSave = save;
      save = () => false;
    });
    await click("Применить");
    assert.equal(await snapshot(), configured);
    await page.evaluate(() => {
      save = window.realSave;
    });
    await click("Отмена");
    await ask("удали все заметки");
    assert.equal(await snapshot(), configured);
    await page.evaluate(() => agentSetup());
    await page.fill("#agentName", "Ирис");
    await click("Три аккаунта Telegram");
    assert.equal(await snapshot(), configured);
    await click("Применить");
    const after = await snapshot();
    await page.reload();
    await page.evaluate(() => agentSetup());
    assert.equal(await page.inputValue("#agentName"), "Ирис");
    await click("Три аккаунта Telegram");
    await click("Применить");
    assert.equal(await snapshot(), after);
    const slots = await page.evaluate(() =>
      state.pages.flatMap((p) => p.widgets.filter((w) => w.type === "inbox").map((w) => w.slot)),
    );
    assert.deepEqual(slots.sort(), [1, 2, 3]);
    await page.evaluate(() =>
      receive(
        "project",
        JSON.stringify({
          schema: "visor.project/1",
          id: "a",
          name: "Orchard",
          updated: "2025-01-01T10:00:00Z",
          metrics: [{ id: "builds", label: "Сборки", value: 73 }],
        }),
      ),
    );
    await ask("Ирис, сколько сборок в Orchard?");
    assert.match(await page.locator("#body").innerText(), /73/);
    await ask("показатель Сборки");
    assert.match(await page.locator("#body").innerText(), /73/);
    await click("На стол");
    await click("Применить");
    assert.equal(await page.evaluate(() => cards().at(-1).key), "builds");
    await ask("добавь заметку Отложено");
    await page.evaluate(() => {
      current().name = "Пляж";
    });
    await click("Применить");
    assert.equal(await page.evaluate(() => cards().some((w) => w.value === "Отложено")), false);
    assert.deepEqual(errors, []);
    console.log("PASS: assistant, confirmation, inert text, stale preview, templates, project data");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
