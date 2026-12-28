// Device-only launcher preferences. No protocol, credentials or inferred connectivity.
const visorRuntimes = (() => {
  const storage = "visorRuntime1";
  const choices = [
    ["local", "Visor", "Команды выполняются здесь. Интернет и языковая модель не нужны."],
    [
      "hermes",
      "Hermes",
      "Нужен установленный Hermes. Подойдёт Linux или Termux на Android ARM64. Запустите агент в терминале или подключите клиент отдельно.",
    ],
    [
      "openclaw",
      "OpenClaw",
      "Для клиента нужен работающий Gateway на отдельном компьютере, например с Linux. Сопряжение выполняется в клиенте.",
    ],
    [
      "pi",
      "Pi",
      "Агент для терминала. Нужен хост с Pi и Node.js, например Linux. Откройте сеанс вручную в терминальном клиенте.",
    ],
    ["project", "Агент проектов", "Выберите клиент своего проекта. Вход и выбор проекта остаются в клиенте."],
    [
      "custom",
      "Свой агент",
      "Укажите имя и выберите приложение. Проверьте подключение и разрешения в самом клиенте.",
    ],
  ];
  const providers = [
    ["auto", "По выбору клиента"],
    ["local", "На устройстве"],
    ["ollama", "Ollama"],
    ["openai", "OpenAI"],
    ["anthropic", "Anthropic"],
    ["google", "Google"],
    ["openrouter", "OpenRouter"],
    ["other", "Другой провайдер"],
  ];
  const definition = (id) => choices.find((row) => row[0] === id);
  const title = (kind, p) => (kind === "custom" && p.name ? p.name : definition(kind)[1]);
  const plain = (s, limit) =>
    typeof s === "string" && s.length <= limit && !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
  function checked(kind, p) {
    if (!definition(kind) || kind === "local" || !p || typeof p !== "object") return {};
    const validName = plain(p.name, 24) && /^[a-zа-яё0-9 ._+-]+$/i.test(p.name);
    const validModel =
      plain(p.model, 80) &&
      /^[a-z0-9][a-z0-9_+./:-]*$/i.test(p.model) &&
      !p.model.includes("://") &&
      !/[a-z0-9]{28,}/i.test(p.model);
    return {
      name: kind === "custom" && validName ? p.name : "",
      model: validModel ? p.model : "",
      provider: providers.some(([v]) => v === p.provider) ? p.provider : "auto",
      app: plain(p.app, 300) ? p.app : "",
    };
  }
  function load() {
    const result = { active: "local", profiles: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(storage));
      if (!raw || !definition(raw.active) || !raw.profiles) return result;
      for (const [id] of choices)
        if (id !== "local" && raw.profiles[id]) result.profiles[id] = checked(id, raw.profiles[id]);
      if (result.profiles[raw.active]) result.active = raw.active;
    } catch {
      /* Local commands remain available without storage. */
    }
    return result;
  }
  function available() {
    try {
      const items = JSON.parse(bridge.apps());
      return items.filter((a) => a && plain(a.id, 300) && a.id && plain(a.name, 180) && a.name);
    } catch {
      return [];
    }
  }
  function currentLabel() {
    const { active, profiles } = load();
    return title(active, profiles[active] || {});
  }
  const offline = () => btn("Локальные команды", () => agentOpen());
  const note = (text) => el("p", text);
  function configure(reason = "") {
    const prefs = load(),
      apps = available();
    let kind = prefs.active;
    const draft = { ...prefs.profiles };
    function edit() {
      const selected = select("Агент", "rtKind", choices, kind);
      const fields = el("div");
      fields.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr);gap:8px";
      const save = btn("Проверить настройки", review, null, "go");
      const items = [selected, fields, save, offline()];
      if (typeof reason === "string" && reason) items.unshift(note(reason));
      sheet("Выбор агента", ...items);
      $("rtKind").onchange = () => {
        draft[kind] = form();
        kind = $("rtKind").value;
        formFields();
      };
      function formFields() {
        const p = draft[kind] || checked(kind, {});
        const nodes = [note(definition(kind)[2])];
        if (kind !== "local") {
          const bound = apps.find((a) => a.id === p.app);
          const stateText = bound
            ? "Клиент выбран. Связь с агентом не проверена."
            : p.app
              ? "Выбранный клиент недоступен."
              : "Клиент не выбран.";
          if (kind === "custom") nodes.push(field("Имя агента", "rtName", p.name, "input", 24));
          const app = select(
            "Приложение Android",
            "rtApp",
            [["", "Без привязки"], ...apps.map((a) => [a.id, a.name + " · " + a.id.split("/")[0]])],
            bound ? p.app : "",
          );
          if (!apps.length) app.querySelector("select").disabled = true;
          nodes.push(
            app,
            note(bridge ? stateText : "Привязка приложения доступна на Android."),
            select("Провайдер", "rtProvider", providers, p.provider),
            field("Модель по желанию", "rtModel", p.model, "input", 80),
            note("Это локальные предпочтения. Выберите ту же модель в клиенте. Не вводите ключи или адреса."),
          );
        }
        fields.replaceChildren(...nodes);
        if ($("rtModel")) {
          $("rtModel").placeholder = "Например, qwen3:8b";
          $("rtModel").autocomplete = "off";
          $("rtModel").spellcheck = false;
        }
      }
      formFields();
    }
    function form() {
      if (kind === "local") return {};
      return {
        name: kind === "custom" ? $("rtName").value.trim() : "",
        provider: $("rtProvider").value,
        model: $("rtModel").value.trim(),
        app: $("rtApp").value,
      };
    }
    function review() {
      const raw = form(),
        p = checked(kind, raw);
      if (kind === "custom" && (!p.name || p.name !== raw.name)) return say("Укажите имя из букв и цифр");
      if (kind !== "local" && raw.model !== p.model) return say("Укажите только название модели");
      const app = p.app && apps.find((a) => a.id === p.app);
      draft[kind] = p;
      const lines = [title(kind, p)];
      if (kind !== "local") {
        lines.push(providers.find((row) => row[0] === p.provider)[1], p.model || "Модель по выбору клиента");
        if (app)
          lines.push(
            "Открывать приложение «" + app.name + "»",
            app.id,
            "На запуск передаётся только идентификатор приложения.",
          );
        else lines.push("Без привязки. Кнопка агента откроет настройку.");
      } else lines.push("Открывать локальные команды.");
      sheet(
        "Проверить выбор",
        note(lines.join("\n")),
        btn(
          "Сохранить",
          () => {
            if (p.app && !available().some((a) => a.id === p.app && a.name === app.name))
              return configure("Приложение изменилось. Выберите его заново.");
            const profiles = { ...prefs.profiles };
            if (kind !== "local") profiles[kind] = p;
            try {
              localStorage.setItem(storage, JSON.stringify({ active: kind, profiles }));
            } catch {
              return say("Настройки не сохранены. Проверьте память");
            }
            hide();
            draw();
            say("Выбран агент · " + currentLabel());
          },
          null,
          "go",
        ),
        btn("Изменить", edit),
        offline(),
      );
    }
    edit();
  }
  function launch() {
    const { active, profiles } = load();
    if (active === "local") return agentOpen();
    const id = profiles[active].app;
    if (!id) return configure("Выберите приложение для запуска или откройте локальные команды.");
    const app = available().find((a) => a.id === id);
    if (!app) return configure("Клиент недоступен. Выберите другой.");
    try {
      bridge.launch(app.id);
      hide();
      say("Запуск запрошен · " + app.name);
    } catch {
      configure("Не удалось открыть приложение.");
    }
  }
  return { configure, launch, currentLabel };
})();
function runtimeOpen() {
  visorRuntimes.configure();
}
function runtimeLaunch() {
  visorRuntimes.launch();
}
function runtimeLabel() {
  return visorRuntimes.currentLabel();
}
