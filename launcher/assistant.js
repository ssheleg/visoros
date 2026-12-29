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
    let q = (addressed ? raw.trim().slice(name().length + 1) : raw)
      .trim()
      .replace(/^(?:please,?\s+|пожалуйста,\s*|пожалуйста\s+)/i, "");
    if (!q) return say(tr("Enter a command"));
    if (q.length > 600) return say(tr("Limit the command to 600 characters"));
    const question = lower(q).replace(/[.?!]+$/, "");
    if (["models","model","ollama","модели"].includes(question))return visorModels.open();
    if (["colors","themes","цвета"].includes(question))return visorPrism.open();
    if (["hub","ceo",lower(hubName)+" ceo"].includes(question))return hubOpen();
    const template=question.match(/^(?:build|make|собери) (.+)$/);
    if(template){
      const p=visorCatalog.desks.find(d=>d.id===template[1]||lower(d.title)===template[1]);
      if(p)return visorStart.configure(p);
    }
    const color=question.match(/^(?:set colou?r|theme|цвет) (.+)$/);
    if(color){
      const pick=visorPrism.tones.find(([id,label])=>id===color[1]||lower(label)===color[1]);
      if(!pick)return visorPrism.open();
      return preview(tr("Terminal color")+" · "+pick[1],d=>d.tone=pick[0]);
    }
    const add=question.match(/^(?:add|добавь) (.+)$/);
    if(add){
      const k=Object.keys(types).find(k=>k===add[1]||lower(types[k])===add[1]);
      if(k){
        if(["chart","board","instrument","pin","inbox","note","count"].includes(k))return addBlock(k,types[k]);
        return put(tile(k,types[k]),types[k]);
      }
    }
    if (["what's next", "what’s next", "what should i do next", "что дальше"].includes(question))
      return conversation({question:q, reply:"next"});
    if (["help", "what can you do", "помощь", "что ты можешь"].includes(question))
      return conversation({question:q, reply:"help"});
    if (["what's on this desk", "what’s on this desk", "что на столе"].includes(question))
      return conversation({question:q, reply:"desk"});
    if (/^(?:personalize|personalise|персонализация)$/.test(question) && window.visorStart)
      return window.visorStart.open();
    if (/^(?:add blocks?|blocks?|блоки|добавить блок)$/.test(question) && window.visorBlocks)
      return window.visorBlocks.open();
    q = q.replace(/^(?:i need to|мне нужно) +/i,"Add task ")
      .replace(/^remind me to +/i,"Remind ");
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
    conversation({retry:raw});
    say(tr("Unknown command. Choose an example below"));
  }

  const l = (en, ru) => language === "ru" ? ru : en;
  function readout(c) {
    const panel = el("div", null, "local-readout");
    const head = el("div", null, "local-meta");
    head.append(icon("board", 17), el("span", current().name),
      el("small", l("Widgets ", "Виджеты ") + cards().length + "/24"));
    panel.append(head);
    if (!c) {
      panel.append(el("small", l("Agenda unavailable. Try a desk command.", "Задачи недоступны. Попробуйте команду для стола.")));
      return panel;
    }
    const next = c.tasks.find(t => !t.done);
    if (c.goal) panel.append(el("small", l("Goal · ", "Цель · ") + c.goal));
    if (!c.tasks.length) {
      panel.append(el("strong", c.goal ? l("What’s the first step?", "С чего начнём?")
        : l("What would you like to do?", "Что хотите сделать?")));
    } else {
      const ticks = el("div", null, "local-ticks");
      ticks.setAttribute("aria-hidden", "true");
      for (const task of c.tasks) {
        const tick = el("i");
        if (task.done) tick.dataset.done = "";
        if (task === next) tick.dataset.next = "";
        ticks.append(tick);
      }
      const done = c.tasks.filter(t => t.done).length;
      panel.append(el("strong", next ? l("Next · ", "Дальше · ") + next.text : l("All tasks complete", "Все задачи выполнены")),
        ticks, el("small", l("Tasks complete · ", "Задачи выполнены · ") + done + "/" + c.tasks.length));
    }
    return panel;
  }

  function conversation({question, reply, retry} = {}) {
    const c = deskTools.call("desk.context");
    const nodes = [el("div",tr("Local commands · No language model"),"local-mode")];
    if (reply || retry) {
      const response = el("div",null,"local-turn");
      response.setAttribute("role","status");
      if (retry) {
        response.dataset.retry = "";
        response.append(el("span",l("I don’t recognize that command. Edit it or try an example.",
          "Такой команды нет. Исправьте текст или выберите пример.")));
      } else {
        response.append(el("small", "> " + question));
        const message = reply === "help"
          ? l("I can organize desks, track tasks and set reminders. Choose an example to edit before running it.",
            "Я могу настроить столы, вести задачи и напоминать о них. Выберите пример и измените его перед запуском.")
          : reply === "desk"
            ? cards().map(w=>w.title).join(" · ") || l("This desk is empty. Add a block to get started.", "Стол пуст. Добавьте первый блок.")
            : !c ? l("I can’t read the agenda.", "Не удалось прочитать задачи.")
              : c.tasks.some(t=>!t.done) ? l("Start with the first open task below.", "Начните с первой открытой задачи ниже.")
                : l("You have no open tasks. Add one to plan your next step.", "Нет открытых задач. Добавьте задачу для следующего шага.");
        response.append(el("span",message));
      }
      nodes.push(response);
    }
    if (reply !== "help" && !retry) nodes.push(readout(c));
    const input = field(tr("Command"), "agentRequest", retry || "", "input", 600);
    const box = input.querySelector("input");
    box.placeholder = l("Add task Buy coffee", "Добавь задачу Купить кофе");
    box.autocomplete = "off";
    box.setAttribute("enterkeyhint", "go");
    box.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        run(box.value);
      }
    };
    const composer = el("div",null,"local-command");
    composer.append(input,primary(tr("Run"),()=>run(box.value)));
    nodes.push(composer,grid(visorModels.button(),btn(hubName+" CEO",hubOpen,"hub")));
    function grid(...buttons) {
      const g = el("div",null,"local-grid");
      g.append(...buttons);
      return g;
    }
    function fill(value) {
      box.value=value;
      box.focus();
      box.setSelectionRange(value.length,value.length);
      box.scrollIntoView({block:"nearest"});
    }
    const example = (value) => btn(value,()=>fill(value));
    const examples = grid(example(l("What's next?", "Что дальше?")),example(l("What's on this desk?", "Что на столе?")),
      example(l("Build my rhythm","Собери rhythm")),example(l("Models","Модели")),
      example(l("Add world clocks","Добавь мировое время")),example(l("Set color amber","Цвет Янтарь")),
      example(l("Create desk Studio", "Создай стол Студия")),example(l("Remind me to stretch", "Напомни размяться")));
    const hint = el("small",l("Tap an example to edit it", "Нажмите на пример, чтобы изменить его"),"local-help");
    if (retry || reply==="help") nodes.push(hint,examples);
    const start = [];
    if (!c?.goal) start.push(btn(l("Set a goal", "Указать цель"),()=>fill(l("Goal ", "Цель ")),"pin"));
    if (c?.tasks.length) start.push(btn(tr("Preview progress panel"), deskTools.progress,"chart"));
    start.push(btn(l("Add task", "Добавить задачу"),()=>fill(l("Add task ", "Добавь задачу ")),"plus"));
    if (window.visorBlocks) start.push(btn(l("Add blocks","Добавить блоки"),()=>window.visorBlocks.open(),"apps"));
    if (window.visorStart) start.push(btn(l("Personalize","Персонализация"),()=>window.visorStart.open(),"settings"));
    nodes.push(grid(...start),grid(btn(tr("Next action"),deskTools.next,"agent"),...visorAgenda.controls()));
    if (!retry && reply!=="help") nodes.push(hint,examples);
    nodes.push(grid(...[tr("Summary"),tr("Weather"),"Telegram",tr("Apps")].map(action=>btn(action,()=>run(action)))),
      grid(...[tr("Add note "),tr("Create desk "),tr("Add counter "),tr("Metric ")].map(prefix=>btn(prefix.trim(),()=>fill(prefix)))),
      btn(tr("Name and templates"),setup,"settings"),
      el("p",l("For a language model, choose an Android app. It opens separately and gets no command text.",
        "Для работы с языковой моделью выберите приложение Android. Оно откроется отдельно без текста команд."),"local-help"),
      btn(tr("Agent runtime · ")+runtimeLabel(),runtimeOpen,"agent"));
    sheet(name(),...nodes);
  }
  function open(initial = "") {
    if (typeof initial === "string" && initial.trim()) return run(initial);
    conversation();
  }
  function card(element) {
    const tile = el("div",null,"local-tile");
    const title = el("div",null,"local-name");
    title.append(icon("agent",18),el("span",name()));
    tile.append(title);
    visorAgenda.card(tile);
    tile.append(el("small",l("Tap to open the selected assistant","Нажмите, чтобы открыть помощника")));
    element.append(tile);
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
