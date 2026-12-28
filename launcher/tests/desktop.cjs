const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {});
  try {
    const page = await b.newPage({ viewport: { width: 320, height: 640 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(7500);
    await page.addInitScript(() => {
      window.calls = [];
      window.Visor = {
        apps: () =>
          JSON.stringify([
            { name: "Пример", id: "demo/Screen" },
            { name: "Почта", id: "mail/Inbox" },
            { name: "<svg/>", id: "d/Test" },
          ]),
        launch: (id) => window.calls.push(id),
      };
    });
    await page.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
    await page.goto(require("node:url").pathToFileURL(path.resolve(process.env.VISOR_HTML)).href);
    const dock = () =>
      page.locator("#dock button").evaluateAll((nodes) => nodes.map((b) => b.getAttribute("aria-label")));
    const tap = (name) => page.getByRole("button", { name, exact: true }).last().click();
    const defaults = ["Проекты", "visor>", "Добавить виджет", "Шаблоны и помощник", "Приложения"];
    assert.deepEqual(await dock(), defaults);
    await tap("Приложения");
    await tap("Список");
    await page.fill("#search", "поч");
    assert.equal(await page.getByRole("button", { name: "Пример", exact: true }).count(), 0);
    await tap("Действия: Почта");
    await tap("В избранное");
    await tap("Действия: Почта");
    await tap("На панель");
    assert.deepEqual(await dock(), [...defaults, "Почта"]);
    assert.ok(await page.evaluate(() => $("dock").scrollWidth <= $("dock").clientWidth));
    await page.reload();
    await tap("Почта");
    assert.deepEqual(await page.evaluate(() => window.calls), ["mail/Inbox"]);
    await tap("Приложения");
    await tap("Сетка");
    await tap("Избранное");
    assert.equal(await page.getByRole("button", { name: "Пример", exact: true }).count(), 0);
    await tap("Действия: Почта");
    await tap("На рабочий стол");
    await tap("Сохранить");
    assert.equal(await page.locator('#grid [aria-label="Почта"]').count(), 1);
    await page.evaluate(() => desktopSettings());
    await tap("Раньше: Почта");
    assert.equal((await dock())[4], "Почта");
    await tap("Убрать: Почта");
    await tap("Убрать: Проекты");
    await tap("Убрать: Приложения");
    assert.equal((await dock()).length, 3);
    assert.ok(await page.getByRole("button", { name: "Убрать: visor>", exact: true }).isDisabled());
    await tap("Добавить действие");
    await tap("Погода");
    assert.equal((await dock())[3], "Погода");
    await tap("Восстановить панель");
    await tap("Восстановить");
    assert.deepEqual(await dock(), defaults);
    await page.evaluate(() => localStorage.setItem("visorDesktop1", '{"dock":["__proto__","bad","bad"]}'));
    await page.reload();
    assert.deepEqual(await dock(), defaults);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: drawer search, grid/list, favorites, pin, dock limits, reorder, persistence, invalid layout and restore",
    );
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
