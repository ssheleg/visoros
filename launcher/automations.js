// Device-local agenda. A rule is a bounded action, never an executable command.
const visorAgenda = (() => {
  const key = "visor.agenda.1";
  const l = (en, ru) => language === "ru" ? ru : en;
  const minute = () => Math.floor(Date.now() / 60000);
  const label = (v, max = 144) => {
    const text = clean(v, max);
    if (/[\u0000-\u001f\u007f-\u009f]/.test(text)) throw Error("control");
    return text;
  };
  const goals = l("Goals and tasks", "Цели и задачи");
  const rules = l("Schedules", "Расписание");
  const library = l("Build dashboard", "Собрать панель");
  const actions = [
    ["message", l("Show message", "Показать сообщение")],
    ["task", l("Create task", "Создать задачу")],
    ["summary", l("Summarize tasks", "Сводка задач")],
  ];
  const presets = [
    ["0 9 * * 1-5", l("Weekdays at 09:00", "Будни в 09:00")],
    ["0 18 * * *", l("Daily at 18:00", "Ежедневно в 18:00")],
    ["0 * * * *", l("Hourly", "Каждый час")],
    ["*/15 * * * *", l("Every 15 minutes", "Каждые 15 минут")],
  ];
  const msg = (t) => el("p", t);
  const action = (t, fn) => btn(t, fn, null, "go");
  const warn = (t) => { window.visorBeacon?.emit("warn", "Alert"); say(t); };
  const missing = () => warn(l("Use 1 to 144 characters on one line", "От 1 до 144 знаков в одной строке"));
  const stale = () => warn(l("Agenda changed. Reopen this item", "Данные изменились. Откройте запись заново"));
  const empty = () => ({ goal: "", tasks: [], rules: [], log: [] });
  const bool = x => oneOf(x, [true, false]);
  function schedule(expr) {
    const fields = label(expr, 40).split(/ +/);
    const [m, h, dom, mon, day] = fields;
    if (fields.length !== 5 || dom !== "*" || mon !== "*" || !/^(?:\*|[0-6]|1-5)$/.test(day))
      throw Error("calendar");
    function match(part, limit) {
      if (part === "*") return () => true;
      if (/^[0-9]{1,2}$/.test(part) && +part < limit) return value => value === +part;
      const step = /^\*\/([1-9][0-9]?)$/.exec(part);
      if (step && +step[1] < limit) return value => value % +step[1] === 0;
      throw Error("time");
    }
    const minOK = match(m, 60), hourOK = match(h, 24);
    return tick => {
      const d = new Date(tick * 60000), w = d.getDay();
      return minOK(d.getMinutes()) && hourOK(d.getHours()) &&
        (day === "*" || (day === "1-5" ? w >= 1 && w <= 5 : w === +day));
    };
  }
  function validate(x) {
    if (!Array.isArray(x.tasks) || x.tasks.length > 32 || !Array.isArray(x.rules) ||
        x.rules.length > 12 || !Array.isArray(x.log) || x.log.length > 24) throw Error("capacity");
    const timestamp = n => {
      if (!Number.isSafeInteger(n) || n < 0 || n > 1e10) throw Error("time");
      return n;
    };
    return {
      goal: x.goal === "" ? "" : label(x.goal),
      tasks: x.tasks.map(t => ({ text: label(t.text), done: bool(t.done) })),
      rules: x.rules.map(r => {
        schedule(r.cron);
        return { cron: label(r.cron, 40), kind: oneOf(r.kind, actions.map(([k]) => k)),
          text: label(r.text), on: bool(r.on), after: timestamp(r.after) };
      }),
      log: x.log.map(r => ({ when: timestamp(r.when), due: timestamp(r.due),
        text: label(r.text, 260), ok: bool(r.ok) })),
    };
  }
  let raw = null, data = empty(), readable = true;
  function load() {
    try {
      raw = localStorage.getItem(key);
      data = raw === null ? empty() : validate(JSON.parse(raw));
      readable = true;
    } catch { readable = false; data = empty(); }
  }
  load();
  const alertsKey = "visor.messageAlerts.1";
  let alerts = false, alertStatus = "ready";
  try { alerts = localStorage.getItem(alertsKey) === "on"; } catch {}
  function syncAlerts() {
    if (!bridge?.reminderSync) return;
    const messages = readable && alerts
      ? data.rules.filter(r => r.on && r.kind === "message").map(r => ({ text: r.text, cron: r.cron }))
      : [];
    try { alertStatus = bridge.reminderSync(JSON.stringify(messages)); }
    catch { alertStatus = "error"; }
  }
  function toggle(enabled) {
    try { localStorage.setItem(alertsKey, enabled ? "on" : "off"); }
    catch { return warn(l("Check storage access", "Проверьте доступ к памяти")); }
    alerts = enabled;
    syncAlerts();
    schedules();
  }
  let pending = false;
  window.visorAgendaPermission = granted => {
    if (!pending) return;
    pending = false;
    if (granted === true) toggle(true);
    else { alertStatus = "blocked"; schedules(); }
  };
  function alertControls() {
    if (!bridge?.reminderPermission || !bridge?.reminderSync) return [];
    const items = [btn(alerts ? l("Disable Android alerts", "Выключить уведомления Android") :
      l("Enable Android alerts", "Включить уведомления Android"), () => {
        if (alerts) return toggle(false);
        sheet(l("Android alerts", "Уведомления Android"),
          msg(l("Post message text in Android notifications while Visor is in the background. Times are approximate. Reopen after reboot or force stop.",
            "Показывать текст сообщений в уведомлениях Android в фоне. Время примерное. После перезагрузки или принудительной остановки откройте Visor.")),
          action(l("Allow messages", "Разрешить сообщения"), () => {
            if (pending) return;
            pending = true;
            try { bridge.reminderPermission(); }
            catch { pending = false; alertStatus = "error"; schedules(); }
          }), btn(tr("Cancel"), schedules));
      })];
    if (alertStatus === "blocked") items.push(msg(l("Android alerts blocked. Check notification settings.", "Уведомления заблокированы. Проверьте настройки Android.")));
    else if (alertStatus !== "ready") items.push(msg(l("Android could not schedule alerts. Reopen Visor to retry.", "Не удалось настроить уведомления. Откройте Visor снова.")));
    else if (alerts) items.push(msg(l("Android alerts enabled for message rules only. Delivery may be delayed.", "Уведомления включены только для сообщений. Возможны задержки.")));
    return items;
  }
  syncAlerts();
  const summary = (x = data) => {
    const done = x.tasks.filter(t => t.done).length;
    return done + "/" + x.tasks.length + l(" complete", " выполнено");
  };
  function unavailable() {
    return sheet(goals, msg(l("Cannot read the local agenda. Check storage access and reopen Visor. Existing data stays untouched.",
      "Не удалось открыть задачи. Проверьте доступ к памяти и снова запустите Visor. Данные не изменены.")));
  }
  function renderStatus(node) {
    if (!readable) return node.replaceChildren(el("small", l("Agenda unavailable", "Задачи недоступны")));
    const next = data.tasks.find(t => !t.done);
    const active = data.rules.filter(r => r.on).length;
    node.replaceChildren(el("small", summary() + " · " + active + l(" active rules", " правил включено")));
    if (data.goal || next) {
      const detail = el("div", data.goal || next.text);
      detail.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis";
      node.append(detail);
    }
  }
  function refresh() {
    document.querySelectorAll("[data-agenda-summary]").forEach(renderStatus);
    window.visorBlocks?.refresh();
  }
  function commit(value, expected, status) {
    try {
      if (!readable) throw Error("storage");
      if (expected !== data || localStorage.getItem(key) !== raw) {
        load(); refresh(); stale(); return false;
      }
      const next = validate(value);
      const encoded = JSON.stringify(next);
      localStorage.setItem(key, encoded);
      raw = encoded;
      data = next;
    } catch {
      warn(l("Agenda not saved. Check device storage", "Данные не сохранены. Проверьте память"));
      return false;
    }
    refresh();
    syncAlerts();
    if (status) window.visorBeacon?.emit("ok", status);
    return true;
  }
  function edit(title, initial, apply, allowEmpty = false) {
    const input = field(l("Text", "Текст"), "agendaText", initial, "input", 144);
    sheet(title, input, action(tr("Save"), () => {
      const v = $("agendaText").value.trim();
      let text;
      try { text = allowEmpty && !v ? "" : label(v); } catch { return missing(); }
      apply(text);
    }), btn(tr("Cancel"), open));
  }
  function goal(initial = data.goal) {
    const before = data;
    edit(l("Set goal", "Указать цель"), initial, text => {
      if (commit({ ...data, goal: text }, before, "Goal")) open();
    }, true);
  }
  function task(index = -1, initial = "") {
    if (index < 0 && data.tasks.length >= 32) return warn(l("Delete a task first. Limit 32", "Удалите задачу. Максимум 32"));
    const before = data, item = data.tasks[index];
    edit(item ? l("Edit task", "Изменить задачу") : l("Add task", "Добавить задачу"), item?.text || initial, text => {
      const tasks = data.tasks.slice();
      tasks[item ? index : tasks.length] = { text, done: item?.done || false };
      if (commit({ ...data, tasks }, before, "Task")) open();
    });
  }
  function detail(index) {
    const before = data, item = data.tasks[index];
    sheet(l("Task", "Задача"), msg(item.text),
      action(item.done ? l("Reopen", "Вернуть в работу") : l("Mark complete", "Завершить"), () => {
        const tasks = data.tasks.map((t, i) => i === index ? { ...t, done: !t.done } : t);
        if (commit({ ...data, tasks }, before, item.done ? "Task" : "Done")) open();
      }),
      btn(tr("Edit"), () => before === data ? task(index) : stale()),
      btn(tr("Delete"), () => confirmDo(l("Delete task?", "Удалить задачу?"), item.text, tr("Delete"), () => {
        if (commit({ ...data, tasks: data.tasks.filter((_, i) => i !== index) }, before, "Tasks")) open();
      }), null, "danger"), btn(tr("Back"), open));
  }
  function context() {
    if (!readable) throw Error("Agenda unavailable");
    return { schema: "visor.context/1", desk: label(current().name, 22), widgets: cards().map(w => w.type),
      goal: data.goal, tasks: data.tasks.map(t => ({ ...t })), updated: new Date().toISOString() };
  }
  function exportReview() {
    let source;
    try { source = context(); } catch { return warn(l("Rename the desk to one line first", "Название стола должно быть в одну строку")); }
    const raw = JSON.stringify(source, null, 2);
    const preview = el("pre", raw);
    preview.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;max-height:34vh;overflow:auto";
    sheet(l("Review context", "Проверка контекста"),
      msg(l("Review the goal, tasks and desk details. Keep private text out of shared files.",
        "Проверьте цель, задачи и сведения о столе. Не передавайте личные данные.")),
      preview, action(l("Save context file", "Сохранить контекст"), () => {
        if (bridge) {
          if (!bridge.exportContext) return warn(l("Update the Android app to save context", "Обновите приложение для сохранения контекста"));
          return bridge.exportContext(raw);
        }
        const file = el("a");
        file.href = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
        file.download = "visor-context.json"; file.click();
        setTimeout(() => URL.revokeObjectURL(file.href), 30000);
      }), btn(tr("Back"), open));
  }
  function open() {
    if (!readable) return unavailable();
    const before = data;
    const track = el("progress");
    track.max = Math.max(1, data.tasks.length);
    track.value = data.tasks.filter(t => t.done).length;
    track.style.cssText = "width:100%;height:8px;accent-color:var(--mint)";
    track.setAttribute("aria-label", summary());
    sheet(goals, msg(tr("Desk ") + current().name + " · " + summary()), track,
      btn(data.goal || l("Set goal", "Указать цель"), () => goal(), "edit"),
      action(l("Add task", "Добавить задачу"), () => task()), btn(rules, schedules),
      btn(l("Export context", "Экспорт контекста"), exportReview),
      ...data.tasks.map((t, i) => btn((t.done ? "✓ " : "○ ") + t.text, () => before === data ? detail(i) : stale())),
      btn(tr("Back"), () => agentOpen()));
  }

  function rule(index = -1, initial = "") {
    if (index < 0 && data.rules.length >= 12) return warn(l("Delete a rule first. Limit 12", "Удалите правило. Максимум 12"));
    const before = data, item = data.rules[index];
    const expression = field("Cron", "ruleCron", item?.cron || presets[0][0], "input", 40);
    const text = field(l("Message or task", "Сообщение или задача"), "ruleText", item?.text || initial, "input", 144);
    const type = select(l("Action", "Действие"), "ruleKind", actions, item?.kind || "message");
    const show = () => { text.hidden = type.querySelector("select").value === "summary"; };
    type.querySelector("select").onchange = show;
    show();
    const update = (replacement, status = "Rule") => {
      const rules = data.rules.slice();
      if (replacement) rules[item ? index : rules.length] = replacement;
      else rules.splice(index, 1);
      if (commit({ ...data, rules }, before, status)) schedules();
    };
    const shortcuts = el("div");
    shortcuts.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px";
    for (const [pattern, name] of presets) shortcuts.append(btn(name, () => { $("ruleCron").value = pattern; }));
    const more = item ? [
      btn(item.on ? l("Pause", "Приостановить") : l("Resume", "Возобновить"),
        () => update({ ...item, on: !item.on, after: minute() })),
      btn(tr("Delete"), () => confirmDo(l("Delete rule?", "Удалить правило?"),
        item.cron + " · " + item.text, tr("Delete"), () => update(null)), null, "danger"),
    ] : [];
    sheet(l("Local rule", "Локальное правило"), type, text, shortcuts, expression,
      msg(l("Local time. Minute and hour accept numbers, * or */N. Keep both date fields at *. Weekday accepts *, 0 to 6 (Sunday first), or 1-5.",
        "Местное время. Минуты и часы принимают числа, * или */N. Затем две звёздочки. День недели: *, 0–6 с воскресенья или 1-5.")),
      action(tr("Save"), () => {
        const cron = $("ruleCron").value.trim().replace(/ +/g, " ");
        try { schedule(cron); } catch { return warn(l("Check cron. Try 0 9 * * 1-5", "Проверьте cron. Пример 0 9 * * 1-5")); }
        const kind = $("ruleKind").value;
        let text;
        try { text = kind === "summary" ? "Summary" : label($("ruleText").value); } catch { return missing(); }
        update({ kind, text, cron, on: item?.on ?? true, after: minute() });
      }), ...more, btn(tr("Back"), schedules));
  }
  function history() {
    const clock = n => new Date(n * 60000).toLocaleString(displayLocale, { dateStyle: "short", timeStyle: "short" });
    sheet(l("Activity", "История"),
      msg(l("Latest 24 runs on this device. Due time → actual time.", "Последние 24 запуска. План → запуск.")),
      ...data.log.map(r => msg((r.ok ? "✓ " : "! ") + r.text + "\n" + clock(r.due) + " → " + clock(r.when))),
      btn(l("Clear activity", "Очистить историю"), () => {
        const before = data;
        confirmDo(l("Clear activity?", "Очистить историю?"), l("Your rules stay active.", "Правила останутся."), tr("Delete"), () => {
          if (commit({ ...data, log: [] }, before, "Rules")) schedules();
        });
      }), btn(tr("Back"), schedules));
  }
  function schedules() {
    if (!readable) return unavailable();
    const before = data;
    sheet(rules,
      msg(l("Runs while Visor Home is visible. On return each rule runs once for its latest missed time in the last 24 hours.",
        "Работает, пока виден Visor Home. При возврате каждое правило выполнит последний пропущенный запуск за сутки.")),
      action(l("Add rule", "Добавить правило"), () => rule()),
      ...alertControls(),
      btn(l("Activity", "История") + " · " + data.log.length, history),
      ...data.rules.map((r, i) => btn((r.on ? "● " : "Ⅱ ") + r.cron + " · " + actions.find(a => a[0] === r.kind)[1] +
        (r.kind === "summary" ? "" : " · " + r.text), () => before === data ? rule(i) : stale())),
      btn(tr("Back"), open));
  }
  let lastCheck = -1;
  function tick() {
    if (document.hidden || !readable || !data.rules.length) return;
    const now = minute();
    if (lastCheck === now) return;
    lastCheck = now;
    const draft = { ...data, log: data.log.slice(), tasks: data.tasks.slice(), rules: data.rules.slice() };
    let fired = 0, failed = false;
    data.rules.forEach((r, i) => {
      if (!r.on || now <= r.after) return;
      const matches = schedule(r.cron);
      for (let due = now; due > Math.max(r.after, now - 1440); --due) {
        if (!matches(due)) continue;
        draft.rules[i] = { ...r, after: now };
        let text = r.text, ok = true;
        if (r.kind === "summary") text = summary(draft);
        if (r.kind === "task") {
          if (draft.tasks.length === 32) {
            ok = false; failed = true;
            text = l("Task list full · ", "Список задач заполнен · ") + r.text;
          } else {
            draft.tasks.push({ text: r.text, done: false });
            text = l("Created task · ", "Создана задача · ") + r.text;
          }
        }
        draft.log.unshift({ due, when: now, text, ok });
        ++fired;
        break;
      }
    });
    if (!fired) return;
    draft.log.length = Math.min(draft.log.length, 24);
    if (!commit(draft, data)) return;
    window.visorBeacon?.emit(failed ? "warn" : "ok", failed ? "Alert" : "Timer");
    say(fired === 1 ? data.log[0].text : rules + " · " + fired + " · " + l("See activity", "Откройте историю"));
  }
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) { load(); refresh(); }
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { syncAlerts(); tick(); }
  });
  setTimeout(tick, 0);
  setInterval(tick, 15000);
  function dashboard(id) {
    if (typeof visorKit === "undefined") return warn(l("Dashboard library unavailable", "Библиотека недоступна"));
    if (!id) return visorKit.open();
    if (id.toLowerCase() === "progress") return deskTools.progress();
    const draft = deskTools.call("dashboard.template", id.toLowerCase());
    if (draft) visorKit.review(draft, true);
    else visorKit.open();
  }
  function command(input) {
    if (/^(?:tasks|goals|agenda|задачи|цели)$/i.test(input)) { open(); return true; }
    if (/^(?:schedules?|rules|automations?|cron|расписание|правила)$/i.test(input)) { schedules(); return true; }
    const make = input.match(/^(?:(?:build|create|make|создай) +)?(?:dashboard|панель)(?: +([a-z]+))?$/i);
    if (make) { dashboard(make[1]); return true; }
    const m = input.match(/^(?:(?:add|set|create|добавь|укажи) +)?(task|goal|remind|задач[ау]|цель|напомни) +(.+)$/i);
    if (!m) return false;
    if (!readable) { unavailable(); return true; }
    if (m[2].length > 144) missing();
    else if (/^(?:task|задач[ау])$/i.test(m[1])) task(-1, m[2]);
    else if (/^(?:goal|цель)$/i.test(m[1])) goal(m[2]);
    else rule(-1, m[2]);
    return true;
  }
  function controls() {
    return [btn(goals, open, "agent"), btn(rules, schedules, "journal"),
      btn(library, () => dashboard(), "chart")];
  }
  function card(node) {
    const status = el("div");
    status.dataset.agendaSummary = "";
    renderStatus(status);
    node.append(status);
  }
  function activity() {
    return readable ? {running:data.rules.filter(r => r.on).length, total:data.rules.length,
      log:data.log.map(r => ({ok:r.ok, when:r.when}))} : null;
  }
  return { open, schedules, card, controls, command, context, activity };
})();
