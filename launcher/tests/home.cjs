const { webkit } = require("playwright"),
  assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "ru-RU" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(8000);
    page.setDefaultNavigationTimeout(20000);
    await page.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
    await page.goto(require("node:url").pathToFileURL(process.env.VISOR_HTML).href);
    const click = (label) => page.getByRole("button", { name: label, exact: true }).last().click();
    await page.locator("#clock").waitFor();
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    await click("Добавить стол");
    await page.fill("#name", "Студия");
    await click("Создать");
    await click("Добавить виджет");
    await click("Заметка");
    await page.fill("#value", "Проверить сборку");
    await click("Сохранить");
    await page.reload();
    await page.getByText("Проверить сборку").waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.deepEqual(errors, []);
    await click("Заметка");
    await page.selectOption("#wide", "0");
    await click("Сохранить");
    assert.equal(await page.locator("#grid .wide").count(), 0);
    await click("Заметка");
    await click("На другой стол");
    await click("Главная");
    assert.equal(await page.locator("#grid .tile").count(), 7);
    await click("Фокус");
    await click("+1");
    await click("Закрыть");
    assert.equal(await page.locator('#grid [data-type="count"] strong').innerText(), "1");
    const snapshot = {
      schema: "visor.project/1",
      id: "alpha",
      name: "<b>literal</b>",
      updated: "2025-02-02T09:00:00Z",
      metrics: [
        { id: "one", label: "Сборки", value: 42 },
        { id: "two", label: "Проверки", value: 8 },
      ],
    };
    const send = (kind, data, expected = "") =>
      page.evaluate(([k, p, e]) => receive(k, JSON.stringify(p), false, e), [kind, data, expected]);
    await send("project", snapshot);
    assert.equal(await page.locator('#grid [data-type="board"] b').count(), 0);
    await click("Добавить виджет");
    await click("Показатель");
    await page.selectOption("#metric", "two");
    await click("Сохранить");
    assert.equal(await page.locator('[aria-label="Проверки"] strong').innerText(), "8");
    const changed = { ...snapshot, updated: "2025-03-02T10:00:00Z", metrics: [snapshot.metrics[0]] };
    await send("project", changed, "alpha");
    assert.equal(await page.locator('[aria-label="Проверки"] strong').innerText(), "Нет данных");
    const stored = () => page.evaluate(() => localStorage.getItem("visor1"));
    const before = await stored();
    await send("project", snapshot, "alpha");
    await send("project", { ...changed, metrics: [changed.metrics[0], changed.metrics[0]] });
    await send("project", { ...changed, id: "wrong" }, "alpha");
    for (const updated of ["2025-02-31T12:00:00Z", "2025-02-01T24:00:00Z", "2025-01-01T10:00:00"]) {
      await send("project", { ...snapshot, id: "invalid-date", updated });
    }
    await send("layout", { version: 1, pages: [] });
    assert.equal(await stored(), before);
    const layout = await page.evaluate(() => JSON.parse(JSON.stringify(state)));
    assert(!JSON.stringify(layout).includes("<b>literal</b>"));
    await send("layout", layout);
    await click("Заменить");
    assert.equal(await page.evaluate(() => cards().filter((w) => w.source).length), 0);
    await click("Проекты");
    await click("Посмотреть пример");
    await page.reload();
    assert.equal(await page.evaluate(() => feeds.length), 2);
    await click("Проекты");
    await page.locator("#body button").filter({ hasText: "Мастерская" }).click();
    await click("Отключить");
    await click("Отключить");
    assert.equal(await page.evaluate(() => feeds.length), 1);
    await click("Студия");
    await click("Студия");
    await click("Удалить стол");
    await click("Удалить");
    assert.equal(await page.evaluate(() => state.pages.length), 8);
    await page.evaluate(()=>{state.pages=state.pages.slice(0,1);state.active=0;draw()});
    await click("Главная");
    assert.equal(await page.getByText("Удалить стол").count(), 0);
    await click("Закрыть");
    await page.setViewportSize({ width: 320, height: 620 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const picker = async (action, payload) => {
      const [dialog] = await Promise.all([page.waitForEvent("filechooser"), click(action)]);
      await dialog.setFiles({
        name: "data.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(payload)),
      });
    };
    await click("Проекты");
    await picker("Выбрать файл проекта", { ...snapshot, id: "beta", name: "План" });
    await page.locator("#overlay").waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => cards().filter((w) => w.source).length), 0);
    await click("Мой проект");
    await page.selectOption("#source", "beta");
    await page.selectOption("#slot1", "two");
    await page.selectOption("#slot2", "one");
    await click("Сохранить");
    assert.deepEqual(await page.locator("#grid .split strong").allInnerTexts(), ["8", "42"]);
    await click("Настройки");
    const [dl] = await Promise.all([page.waitForEvent("download"), click("Сохранить столы в файл")]);
    const saved = JSON.parse(require("node:fs").readFileSync(await dl.path(), "utf8"));
    assert.equal(saved.pages[0].widgets.find(w=>w.type==="board").source, undefined);
    assert.equal(saved.feeds, undefined);
    await picker("Загрузить столы", saved);
    await click("Заменить");
    assert.equal(await page.evaluate(() => cards().find(w=>w.type==="board").source), "");
    assert.deepEqual(await page.evaluate(() => cards().find(w=>w.type==="board").keys), ["two", "one"]);
    await click("Проекты");
    await picker("Выбрать файл проекта", { ...snapshot, id: "bad", updated: 1 });
    await page.getByText(/Файл не подходит/).waitFor();
    assert.equal(await page.evaluate(() => feeds.length), 2);
    const android = await browser.newPage({ viewport: { width: 360, height: 720 } });
    android.on("pageerror", (e) => errors.push(e.message));
    await android.addInitScript(() => {
      window.calls = [];
      window.Visor = {
        apps: () => JSON.stringify([{ id: "demo.app/Screen", name: "Пример" }]),
        launch: (x) => calls.push(x),
        chooseHome: () => calls.push("home"),
      };
    });
    await android.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
    await android.goto(page.url());
    await android.locator("#dock button").last().click();
    await android.getByText("Пример", { exact: true }).click();
    await android.getByRole("button", { name: "Настройки" }).click();
    await android.getByText("Домашний экран Android").click();
    assert.deepEqual(await android.evaluate(() => window.calls), ["demo.app/Screen", "home"]);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: workspaces, persistence, resize, move, counter, data, stale and invalid files, unbinding, last page, native bridge mock",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
