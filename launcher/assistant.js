// Device-only command palette. No command history or arbitrary code execution.
const visorLocal = (() => {
  const nameKey = "visorAgent1";
  function name() {
    try {
      return clean(localStorage.getItem(nameKey), 22);
    } catch {
      return "Visor";
    }
  }
  const lower = (text) => text.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
  const line = (text) => el("p", text);
  const primary = (label, action) => btn(label, action, null, "go");
  const back = () => btn("К командам", () => open());
  const tile = (type, title, extra = {}) => ({ type, title, color: "dark", wide: true, ...extra });
  const allCards = () => state.pages.flatMap((p) => p.widgets);
  const exists = (title) => state.pages.some((p) => lower(p.name) === lower(title));

  // Work on a validated copy. Don't commit over a newer import or edit.
  function preview(message, mutate, newName) {
    const signature = () => JSON.stringify([state, feeds, name()]);
    const original = signature();
    let draft;
    try {
      draft = layout(state);
      mutate(draft);
      draft = layout(draft);
    } catch {
      return say("Проверьте размер стола и названия виджетов");
    }
    const changed = JSON.stringify(draft) !== JSON.stringify(layout(state));
    let finished = false;
    sheet(
      "Проверить изменения",
      line(message),
      primary("Применить", () => {
        if (finished) return;
        if (signature() !== original) {
          hide();
          return say("Данные изменились. Повторите команду");
        }
        const previous = state;
        if (changed) {
          state = draft;
          if (!save()) {
            state = previous;
            return;
          }
        }
        finished = true;
        let savedName = true;
        if (newName) {
          try {
            localStorage.setItem(nameKey, newName);
          } catch {
            savedName = false;
          }
        }
        editing = false;
        hide();
        draw();
        if (changed) {
          const view = $("scroll");
          view.scrollTop = state.active === previous.active ? view.scrollHeight : 0;
        }
        say(savedName ? "Готово" : "Имя не сохранилось. Проверьте память");
      }),
      btn("Отмена", hide),
    );
  }

  function setup() {
    const options = [
      [
        "Мобильный",
        () => [
          {
            name: "Мобильный",
            widgets: [
              tile("weather", "Погода"),
              tile("agent", "Помощник"),
              tile("count", "Фокус", { value: 0, wide: false, color: "mint" }),
              tile("note", "Планы", { value: "Что сделать сегодня?", wide: false }),
            ],
          },
        ],
      ],
      [
        "Проект",
        () => [
          {
            name: "Проект",
            widgets: [
              tile("board", "Проект", { source: "" }),
              tile("note", "Следующий шаг", { value: "Откройте заметку, чтобы записать план" }),
              tile("count", "Готово", { value: 0, color: "mint" }),
              tile("agent", "Помощник"),
            ],
          },
        ],
      ],
      [
        "Три аккаунта Telegram",
        () =>
          [1, 2, 3]
            .filter((slot) => !allCards().some((w) => w.type === "inbox" && w.slot === slot))
            .map((slot) => ({
              name: "Telegram " + slot,
              widgets: [tile("inbox", "Telegram " + slot, { slot })],
            })),
      ],
      ["Только имя", () => []],
    ];
    function plan(label, build) {
      let nextName;
      try {
        nextName = clean($("agentName").value, 22);
      } catch {
        return say("Введите имя помощника");
      }
      const planned = build();
      // Keep user-owned pages intact even if their names match a preset.
      const pages = planned.filter((p) => !exists(p.name));
      const blocked = planned.filter((p) => exists(p.name));
      if (state.pages.length + pages.length > 12)
        return say("Можно создать до 12 столов. Освободите место для шаблона");
      const summary = ["Имя помощника · " + nextName];
      for (const p of pages) summary.push(p.name + " → " + p.widgets.map((w) => w.title).join(", "));
      if (!pages.length) summary.push("Столы останутся без изменений.");
      if (blocked.length)
        summary.push(
          "Эти названия уже заняты. Переименуйте столы для повторного добавления. " +
            blocked.map((p) => p.name).join(", "),
        );
      if (pages.length && label === "Три аккаунта Telegram") summary.push("Аккаунты подключаются отдельно.");
      preview(
        summary.join("\n\n"),
        (draft) => {
          if (pages.length) draft.active = draft.pages.length;
          draft.pages.push(...pages);
        },
        nextName,
      );
    }
    sheet(
      "Настройка помощника",
      line("Команды работают на устройстве. История запросов не сохраняется."),
      field("Имя помощника", "agentName", name(), "input", 22),
      line("Выберите шаблон. Перед добавлением можно проверить состав столов."),
      ...options.map(([label, build]) => btn(label, () => plan(label, build))),
    );
  }

  function put(item, detail) {
    if (cards().length >= 24) return say("Стол заполнен. Выберите другой");
    const place = current().name;
    preview("Стол «" + place + "»\n\n" + detail, (draft) => draft.pages[draft.active].widgets.push(item));
  }

  function report(query = "") {
    if (!feeds.length)
      return sheet(
        "Проекты",
        line("Выберите файл проекта, чтобы увидеть его показатели."),
        primary("Подключить проект", sources),
        back(),
      );
    const rows = feeds.flatMap((f) => f.metrics.map((m) => ({ f, m })));
    const words = lower(query)
      .split(/\s+/)
      .filter((w) => !["из", "в", "по", "проекте", "проекта"].includes(w));
    const find = (parts) =>
      rows.filter(({ f, m }) => {
        const text = lower(f.name + " " + m.label + " " + m.id);
        return parts.every((word) => text.includes(word));
      });
    let matches = find(words);
    // Fallback for inflected labels. Never pin a match without showing it first.
    if (!matches.length)
      matches = find(words.map((word) => (/^[а-я]{6,}$/.test(word) ? word.slice(0, -2) : word)));
    if (!matches.length)
      return sheet(
        "Показатели",
        line("Совпадений нет. Запросите показатель по названию из проекта."),
        btn("Все показатели", () => report()),
        back(),
      );
    const value = (f, m) => m.label + " · " + metric(m) + "\n" + f.name + " · " + stamp(f);
    function detail({ f, m }) {
      sheet(
        "Показатель",
        line(value(f, m)),
        primary("На стол", () => {
          if (!feeds.includes(f)) return report(query);
          if (cards().some((w) => w.type === "chart" && w.source === f.id && w.key === m.id))
            return say("Этот показатель уже есть на столе");
          put(tile("chart", m.label, { source: f.id, key: m.id }), value(f, m));
        }),
        back(),
      );
    }
    if (query && matches.length === 1) return detail(matches[0]);
    const sections = [];
    for (const f of feeds) {
      const rows = matches.filter((r) => r.f === f);
      if (!rows.length) continue;
      sections.push(
        line(f.name + " · " + stamp(f)),
        ...rows.map((r) => btn(r.m.label + " · " + metric(r.m), () => detail(r))),
      );
    }
    sheet("Сводка проектов", ...sections, back());
  }

  function run(raw) {
    const addressed = lower(raw).startsWith(lower(name()) + ",");
    const q = (addressed ? raw.trim().slice(name().length + 1) : raw)
      .trim()
      .replace(/^(?:пожалуйста,\s*|пожалуйста\s+)/i, "");
    if (!q) return say("Введите команду");
    if (q.length > 600) return say("Сократите команду до 600 знаков");
    const m = q.match(
      /^(?:(?:добавь|запиши|запомни|создай|сделай|новый|новую)\s+)?(заметк[ау]|сч[её]тчик|(?:рабочий\s+)?стол|экран)(?:\s+|\s*:\s*)(.+)$/i,
    );
    if (m) {
      const what = lower(m[1]),
        text = m[2].trim();
      if (!text) return say("Укажите текст или название");
      if (what.startsWith("заметк")) return put(tile("note", "Заметка", { value: text }), "Заметка\n" + text);
      if (what === "счетчик") {
        if (text.length > 48) return say("Сократите название до 48 знаков");
        return put(
          tile("count", text, { value: 0, color: "mint", wide: false }),
          "Счётчик «" + text + "» · 0",
        );
      }
      if (text.length > 22) return say("Сократите название до 22 знаков");
      if (exists(text)) return say("Такой стол уже есть");
      if (state.pages.length >= 12) return say("Уже создано 12 столов");
      return preview("Создать пустой стол «" + text + "»?", (draft) => {
        draft.active = draft.pages.length;
        draft.pages.push({ name: text, widgets: [] });
      });
    }
    const command = q.replace(/^(покажи|открой|дай)\s+/i, "").replace(/[.?!]+$/, "");
    const query = command.match(/^(?:показатель|метрика|метрику|сколько)(?:\s+(.+))?$/i);
    if (query) return report(query[1] || "");
    if (/^(?:проекты|сводк[ау](?: по проектам| проектов)?|показатели)$/i.test(command)) return report();
    if (/^(?:погод[ау]|прогноз(?: погоды)?|карта|карту)$/i.test(command)) return forecastOpen();
    if (/^приложения$/i.test(command)) return apps(false);
    if (/^(?:настройки|настройка|шаблоны)$/i.test(command)) return setup();
    const inbox = command.match(/^(?:telegram|телеграм|сообщения|почта)(?:\s+([123]))?$/i);
    if (inbox) {
      if (inbox[1]) return inboxOpen(Number(inbox[1]));
      return sheet("Telegram", ...[1, 2, 3].map((n) => btn("Аккаунт " + n, () => inboxOpen(n))), back());
    }
    open();
    $("agentRequest").value = raw;
    say("Не знаю такую команду. Выберите пример ниже");
  }

  function open(initial = "") {
    if (typeof initial === "string" && initial.trim()) return run(initial);
    const input = field("Команда", "agentRequest", "", "input", 600);
    const box = input.querySelector("input");
    box.placeholder = "Добавь заметку Купить кофе";
    box.autocomplete = "off";
    box.setAttribute("enterkeyhint", "go");
    box.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        run(box.value);
      }
    };
    const shortcuts = el("div");
    shortcuts.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px";
    for (const action of ["Сводка", "Погода", "Telegram", "Приложения"])
      shortcuts.append(btn(action, () => run(action)));
    sheet(
      name(),
      line("Локальные команды · без языковой модели"),
      input,
      primary("Выполнить", () => run(box.value)),
      shortcuts,
      ...["Добавь заметку ", "Создай стол ", "Добавь счётчик ", "Показатель "].map((prefix) =>
        btn(prefix.trim(), () => {
          box.value = prefix;
          box.focus();
        }),
      ),
      btn("Имя и шаблоны", setup, "settings"),
    );
  }

  function card(element) {
    const command = el("div", "> " + name() + " _");
    command.style.cssText = "font:600 19px monospace;letter-spacing:-.4px;overflow-wrap:anywhere";
    element.append(command, el("small", "Локальные команды · шаблоны"));
  }
  return { open, setup, card };
})();
function agentOpen(initialCommand = "") {
  visorLocal.open(initialCommand);
}
function agentSetup() {
  visorLocal.setup();
}
function agentCard(element) {
  visorLocal.card(element);
}
