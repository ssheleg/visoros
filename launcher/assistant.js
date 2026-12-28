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
  const lower = (text) => text.trim().toLocaleLowerCase(displayLocale).replace(/ё/g, "е");
  const line = (text) => el("p", text);
  const primary = (label, action) => btn(label, action, null, "go");
  const back = () => btn(tr("Back to commands"), () => open());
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
      return say(tr("Check desk size and widget names"));
    }
    const changed = JSON.stringify(draft) !== JSON.stringify(layout(state));
    let finished = false;
    sheet(
      tr("Review changes"),
      line(message),
      primary(tr("Apply"), () => {
        if (finished) return;
        if (signature() !== original) {
          hide();
          return say(tr("Data changed. Repeat the command"));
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
        say(savedName ? tr("Done") : tr("Could not save the name. Check free space"));
      }),
      btn(tr("Cancel"), hide),
    );
  }

  function setup() {
    const options = [
      [
        tr("Mobile"),
        () => [
          {
            name: tr("Mobile"),
            widgets: [
              tile("weather", tr("Weather")),
              tile("agent", tr("Assistant")),
              tile("count", tr("Focus"), { value: 0, wide: false, color: "mint" }),
              tile("note", tr("Plans"), { value: tr("What needs doing today?"), wide: false }),
            ],
          },
        ],
      ],
      [
        tr("Project"),
        () => [
          {
            name: tr("Project"),
            widgets: [
              tile("board", tr("Project"), { source: "" }),
              tile("note", tr("Next step"), { value: tr("Open the note to write a plan") }),
              tile("count", tr("Done"), { value: 0, color: "mint" }),
              tile("agent", tr("Assistant")),
            ],
          },
        ],
      ],
      [
        tr("Three Telegram accounts"),
        () =>
          [1, 2, 3]
            .filter((slot) => !allCards().some((w) => w.type === "inbox" && w.slot === slot))
            .map((slot) => ({
              name: "Telegram " + slot,
              widgets: [tile("inbox", "Telegram " + slot, { slot })],
            })),
      ],
      [tr("Name only"), () => []],
    ];
    function plan(label, build) {
      let nextName;
      try {
        nextName = clean($("agentName").value, 22);
      } catch {
        return say(tr("Enter an assistant name"));
      }
      const planned = build();
      // Keep user-owned pages intact even if their names match a preset.
      const pages = planned.filter((p) => !exists(p.name));
      const blocked = planned.filter((p) => exists(p.name));
      if (state.pages.length + pages.length > 12)
        return say(tr("Make room for this template. Maximum 12 desks"));
      const summary = [tr("Assistant name · ") + nextName];
      for (const p of pages) summary.push(p.name + " → " + p.widgets.map((w) => w.title).join(", "));
      if (!pages.length) summary.push(tr("Your desks will stay the same."));
      if (blocked.length)
        summary.push(
          tr("Rename these desks to add them again. ") +
            blocked.map((p) => p.name).join(", "),
        );
      if (pages.length && label === tr("Three Telegram accounts")) summary.push(tr("Connect each account separately."));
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
      tr("Assistant setup"),
      line(tr("Commands run on this device. Requests are never saved.")),
      field(tr("Assistant name"), "agentName", name(), "input", 22),
      line(tr("Choose a template. Review the desks before adding them.")),
      ...options.map(([label, build]) => btn(label, () => plan(label, build))),
    );
  }

  function put(item, detail) {
    if (cards().length >= 24) return say(tr("This desk is full. Choose another"));
    const place = current().name;
    preview(tr("Desk «") + place + "»\n\n" + detail, (draft) => draft.pages[draft.active].widgets.push(item));
  }

  function report(query = "") {
    if (!feeds.length)
      return sheet(
        tr("Projects"),
        line(tr("Choose a project file to view metrics.")),
        primary(tr("Connect project"), sources),
        back(),
      );
    const rows = feeds.flatMap((f) => f.metrics.map((m) => ({ f, m })));
    const words = lower(query)
      .split(/\s+/)
      .filter((w) => !["from","in","by","project","of","из", "в", "по", "проекте", "проекта"].includes(w));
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
        tr("Metrics"),
        line(tr("No results. Try a metric name from your project.")),
        btn(tr("All metrics"), () => report()),
        back(),
      );
    const value = (f, m) => m.label + " · " + metric(m) + "\n" + f.name + " · " + stamp(f);
    function detail({ f, m }) {
      sheet(
        tr("Metric"),
        line(value(f, m)),
        primary(tr("Add to desk"), () => {
          if (!feeds.includes(f)) return report(query);
          if (cards().some((w) => w.type === "chart" && w.source === f.id && w.key === m.id))
            return say(tr("This metric is already on the desk"));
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
    sheet(tr("Project summary"), ...sections, back());
  }

  function run(raw) {
    const addressed = lower(raw).startsWith(lower(name()) + ",");
    const q = (addressed ? raw.trim().slice(name().length + 1) : raw)
      .trim()
      .replace(/^(?:please,?\s+|пожалуйста,\s*|пожалуйста\s+)/i, "");
    if (!q) return say(tr("Enter a command"));
    if (q.length > 600) return say(tr("Limit the command to 600 characters"));
    if (/^(?:next|next action|дальше)$/i.test(q)) return deskTools.next();
    if (visorAgenda.command(q)) return;
    const m = q.match(
      /^(?:(?:add|create|new|make|добавь|запиши|запомни|создай|сделай|новый|новую)\s+)?(note|counter|desk|workspace|page|заметк[ау]|сч[её]тчик|(?:рабочий\s+)?стол|экран)(?:\s+|\s*:\s*)(.+)$/i,
    );
    if (m) {
      const what = lower(m[1]),
        text = m[2].trim();
      if (!text) return say(tr("Enter text or a name"));
      if (what === "note" || what.startsWith("заметк")) return put(tile("note", tr("Note"), { value: text }), tr("Note\n") + text);
      if (what === "counter" || what === "счетчик") {
        if (text.length > 48) return say(tr("Limit the name to 48 characters"));
        return put(
          tile("count", text, { value: 0, color: "mint", wide: false }),
          tr("Counter «") + text + "» · 0",
        );
      }
      if (text.length > 22) return say(tr("Limit the name to 22 characters"));
      if (exists(text)) return say(tr("This desk already exists"));
      if (state.pages.length >= 12) return say(tr("You already have 12 workspaces"));
      return preview(tr("Create empty desk «") + text + "»?", (draft) => {
        draft.active = draft.pages.length;
        draft.pages.push({ name: text, widgets: [] });
      });
    }
    const command = q.replace(/^(show|open|get|покажи|открой|дай)\s+/i, "").replace(/[.?!]+$/, "");
    const query = command.match(/^(?:metric|value|показатель|метрика|метрику|сколько)(?:\s+(.+))?$/i);
    if (query) return report(query[1] || "");
    if (/^(?:projects|summary|project summary|metrics|проекты|сводк[ау](?: по проектам| проектов)?|показатели)$/i.test(command)) return report();
    if (/^(?:weather|forecast|map|погод[ау]|прогноз(?: погоды)?|карта|карту)$/i.test(command)) return forecastOpen();
    if (/^(?:apps|applications|приложения)$/i.test(command)) return apps(false);
    if (/^(?:settings|setup|templates|настройки|настройка|шаблоны)$/i.test(command)) return setup();
    const inbox = command.match(/^(?:telegram|messages|inbox|телеграм|сообщения|почта)(?:\s+([123]))?$/i);
    if (inbox) {
      if (inbox[1]) return inboxOpen(Number(inbox[1]));
      return sheet("Telegram", ...[1, 2, 3].map((n) => btn(tr("Account ") + n, () => inboxOpen(n))), back());
    }
    open();
    $("agentRequest").value = raw;
    say(tr("Unknown command. Choose an example below"));
  }

  function open(initial = "") {
    if (typeof initial === "string" && initial.trim()) return run(initial);
    const input = field(tr("Command"), "agentRequest", "", "input", 600);
    const box = input.querySelector("input");
    box.placeholder = tr("Add note Buy coffee");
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
    for (const action of [tr("Summary"), tr("Weather"), "Telegram", tr("Apps")])
      shortcuts.append(btn(action, () => run(action)));
    sheet(
      name(),
      line(tr("Local commands · No language model")),
      input,
      primary(tr("Run"), () => run(box.value)),
      btn(tr("Next action"), deskTools.next, "agent"),
      ...visorAgenda.controls(),
      shortcuts,
      ...[tr("Add note "), tr("Create desk "), tr("Add counter "), tr("Metric ")].map((prefix) =>
        btn(prefix.trim(), () => {
          box.value = prefix;
          box.focus();
        }),
      ),
      btn(tr("Name and templates"), setup, "settings"),
    );
  }

  function card(element) {
    const command = el("div", "> " + name() + " _");
    command.style.cssText = "font:600 19px monospace;letter-spacing:-.4px;overflow-wrap:anywhere";
    element.append(command);
    visorAgenda.card(element);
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
