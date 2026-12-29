// Device-only launcher preferences. No protocol, credentials or inferred connectivity.
const visorRuntimes = (() => {
  const storage = "visorRuntime1";
  const choices = [
    ["local", "Visor", tr("Commands run locally and work offline without a language model.")],
    [
      "hermes",
      "Hermes",
      tr("Install Hermes on Linux or in Termux on Android ARM64. Start the agent in a terminal or connect a separate client."),
    ],
    [
      "openclaw",
      "OpenClaw",
      tr("Run the Gateway on a separate computer such as a Linux host. Pair it in the client."),
    ],
    [
      "pi",
      "Pi",
      tr("Use a terminal on a host with Pi and Node.js installed. Open the session in your terminal client."),
    ],
    ["project", tr("Project agent"), tr("Select your project client. Sign in and choose a project there.")],
    [
      "custom",
      tr("Custom agent"),
      tr("Enter a name and choose an app. Check the connection and permissions in the client."),
    ],
  ];
  const providers = [
    ["auto", tr("Client default")],
    ["local", tr("On device")],
    ["ollama", "Ollama"],
    ["openai", "OpenAI"],
    ["anthropic", "Anthropic"],
    ["google", "Google"],
    ["openrouter", "OpenRouter"],
    ["other", tr("Other provider")],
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
  const offline = () => btn(tr("Local commands"), () => agentOpen());
  const note = (text) => el("p", text);
  function configure(reason = "") {
    const prefs = load(),
      apps = available();
    let kind = prefs.active;
    const draft = { ...prefs.profiles };
    function edit() {
      const selected = select(tr("Agent"), "rtKind", choices, kind);
      const fields = el("div");
      fields.style.cssText = "display:grid;grid-template-columns:minmax(0,1fr);gap:8px";
      const save = btn(tr("Review settings"), review, null, "go");
      const items = [selected, fields, save, offline(),visorModels.button()];
      if (typeof reason === "string" && reason) items.unshift(note(reason));
      sheet(tr("Choose agent"), ...items);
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
            ? tr("Client selected. Agent connection unverified.")
            : p.app
              ? tr("Selected client unavailable.")
              : tr("No client selected.");
          if (kind === "custom") nodes.push(field(tr("Agent name"), "rtName", p.name, "input", 24));
          const app = select(
            tr("Android app"),
            "rtApp",
            [["", tr("Unlinked")], ...apps.map((a) => [a.id, a.name + " · " + a.id.split("/")[0]])],
            bound ? p.app : "",
          );
          if (!apps.length) app.querySelector("select").disabled = true;
          nodes.push(
            app,
            note(bridge ? stateText : tr("Link an app on Android.")),
            select(tr("Provider"), "rtProvider", providers, p.provider),
            field(tr("Model (optional)"), "rtModel", p.model, "input", 80),
            note(tr("These preferences stay here. Select the same model in the client. Keep keys and addresses out of this field.")),
          );
        }
        fields.replaceChildren(...nodes);
        if ($("rtModel")) {
          $("rtModel").placeholder = tr("Try qwen3:8b");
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
      if (kind === "custom" && (!p.name || p.name !== raw.name)) return say(tr("Use letters and numbers in the name"));
      if (kind !== "local" && raw.model !== p.model) return say(tr("Enter the model name only"));
      const app = p.app && apps.find((a) => a.id === p.app);
      draft[kind] = p;
      const lines = [title(kind, p)];
      if (kind !== "local") {
        lines.push(providers.find((row) => row[0] === p.provider)[1], p.model || tr("Client chooses the model"));
        if (app)
          lines.push(
            tr("Open app «") + app.name + "»",
            app.id,
            tr("Only the app ID is used to launch it."),
          );
        else lines.push(tr("No client linked. The agent button will open setup."));
      } else lines.push(tr("Open local commands."));
      sheet(
        tr("Review selection"),
        note(lines.join("\n")),
        btn(
          tr("Save"),
          () => {
            if (p.app && !available().some((a) => a.id === p.app && a.name === app.name))
              return configure(tr("App changed. Choose it again."));
            const profiles = { ...prefs.profiles };
            if (kind !== "local") profiles[kind] = p;
            try {
              localStorage.setItem(storage, JSON.stringify({ active: kind, profiles }));
            } catch {
              return say(tr("Settings not saved. Check free space"));
            }
            hide();
            draw();
            say(tr("Selected agent · ") + currentLabel());
          },
          null,
          "go",
        ),
        btn(tr("Edit"), edit),
        offline(),
      );
    }
    edit();
  }
  function launch() {
    const { active, profiles } = load();
    if (active === "local") return agentOpen();
    const id = profiles[active].app;
    if (!id) return configure(tr("Choose an app to launch or open local commands."));
    const app = available().find((a) => a.id === id);
    if (!app) return configure(tr("Client unavailable. Choose another."));
    try {
      bridge.launch(app.id);
      hide();
      say(tr("Launch requested · ") + app.name);
    } catch {
      configure(tr("Could not open the app."));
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
