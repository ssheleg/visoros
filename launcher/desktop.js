// Device-local preferences stay outside portable layouts and project data.
const visorDesktop = (() => {
  const defaults = ["projects", "prompt", "add", "assistant", "apps"];
  const key = "visorDesktop1";
  const actions = new Map([
    ["projects", [tr("Projects"), "board", () => sources()]],
    ["prompt", ["visor>", null, () => (typeof runtimeLaunch === "function" ? runtimeLaunch() : agentOpen())]],
    ["add", [tr("Add widget"), "plus", () => add()]],
    ["assistant", [tr("Templates and assistant"), "agent", () => agentSetup()]],
    ["apps", [tr("Apps"), "apps", () => drawer("launch")]],
    ["hub", [(ownerPack.hub||tr("Projects"))+" CEO", "hub", () => hubOpen()]],
    ["gadgets", [tr("Gadgets"), "instrument", () => gadgetOpen()]],
    ["runtime", [tr("Agent setup"), "agent", () => runtimeOpen()]],
    ["console", [tr("Console"), "note", () => consoleOpen()]],
    ["weather", [tr("Weather"), "weather", () => forecastOpen()]],
    ["settings", [tr("Settings"), "settings", () => settings()]],
  ]);
  const css = el(
    "style",
    `
    #dock[data-custom] button{min-width:44px;width:44px;padding:4px;justify-content:center;flex:1}
    #dock[data-custom] .main{flex:2.1;min-width:80px}
    #dock[data-custom="6"] .main{min-width:44px;letter-spacing:-.7px;font-size:12px;padding:1px}
    #dock[data-custom="6"] .main:after{display:none}
    #dock:not([data-custom]) button:not(.main){width:44px}
    .drawer-line{display:flex;align-items:center;gap:4px;border-bottom:1px solid var(--line);min-width:0}
    .drawer-line>span,.drawer-item span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    .drawer-line>span{font:13px var(--mono,monospace);color:var(--ice)}
    .drawer-icon,.drawer-tab{min-width:44px;min-height:44px;padding:4px;font:12px var(--mono,monospace);color:var(--mint);border:1px solid var(--line)}
    .drawer-tab{flex:1}
    .drawer-tab[aria-pressed=true]{background:var(--mint);color:var(--bg)}
    .drawer-rule{display:flex;gap:5px}
    .drawer-list{display:grid;grid-template-columns:minmax(0,1fr);gap:5px}
    .drawer-list.matrix{grid-template-columns:repeat(auto-fit,minmax(86px,1fr))}
    .drawer-entry{display:flex;align-items:center;background:var(--panel);border:1px solid var(--line);padding:3px;min-width:0}
    .drawer-item{display:flex;flex:1;min-width:0;font:13px var(--mono,monospace);color:var(--ice);padding:4px;justify-content:flex-start;text-align:left}
    .drawer-monogram{position:relative;display:grid;place-items:center;flex-shrink:0;height:32px;width:32px;background:var(--bg);color:var(--mint);font:600 14px var(--mono,monospace);border:1px solid var(--line)}
    .drawer-monogram:before{content:"";position:absolute;inset:0 auto auto 0;height:5px;width:5px;border-top:1px solid currentColor;border-left:1px solid currentColor}
    .drawer-entry[data-fav] .drawer-monogram:after{content:"";position:absolute;right:2px;bottom:2px;background:var(--mint);width:5px;height:5px}
    .drawer-list.matrix .drawer-entry{position:relative;flex-direction:column;justify-content:space-between}
    .drawer-list.matrix .drawer-item{width:100%;flex-direction:column;align-items:flex-start;gap:7px;padding:6px 3px 7px;font-size:12px}
    .drawer-list.matrix .drawer-item span{text-align:left;width:100%;flex:none}
    .drawer-list.matrix .drawer-icon{position:absolute;top:3px;right:2px;width:44px;height:44px;padding:0;border:0;color:var(--mint);font-size:11px}
  `,
  );
  document.head.append(css);
  const isId = (s) => typeof s === "string" && s.length <= 300 && s.indexOf("/") > 0;
  const pinId = (slot) => (typeof slot === "string" ? slot : slot.id);
  const good = (slot) =>
    actions.has(slot) ||
    (slot && isId(slot.id) && typeof slot.name === "string" && slot.name.trim() && slot.name.length <= 48);
  function loadPrefs() {
    const base = { dock: defaults.slice(), favorites: [], grid: true };
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data) return base;
      if (
        Array.isArray(data.dock) &&
        data.dock.length >= 3 &&
        data.dock.length <= 6 &&
        data.dock.every(good) &&
        new Set(data.dock.map(pinId)).size === data.dock.length
      )
        base.dock = data.dock;
      if (Array.isArray(data.favorites))
        base.favorites = [...new Set(data.favorites.filter(isId))].slice(0, 100);
      base.grid = data.grid !== false;
    } catch {
      /* Restore defaults if the local store is unreadable. */
    }
    return base;
  }
  let prefs = loadPrefs();
  function storePrefs(changes) {
    const next = { ...prefs, ...changes };
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      say(tr("Could not save the dock. Check free space"));
      return false;
    }
    prefs = next;
    if (changes.dock) render();
    return true;
  }
  const monogram = (name) => {
    const words = name.trim().split(/\s+/);
    const letters =
      words.length > 1
        ? Array.from(words[0])[0] + Array.from(words[1])[0]
        : Array.from(words[0]).slice(0, 2).join("");
    const glyph = el("b", letters.toLocaleUpperCase(displayLocale), "drawer-monogram");
    glyph.setAttribute("aria-hidden", "true");
    return glyph;
  };
  function launch(app) {
    if (!bridge) return say(tr("Launch apps on Android"));
    try {
      hide();
      bridge.launch(app.id);
    } catch {
      say(tr("App unavailable"));
    }
  }
  const label = (slot) => (actions.has(slot) ? actions.get(slot)[0] : slot.name);
  function render() {
    const dock = $("dock");
    if (defaults.length === prefs.dock.length && defaults.every((id, i) => prefs.dock[i] === id))
      dock.removeAttribute("data-custom");
    else dock.dataset.custom = String(prefs.dock.length);
    dock.replaceChildren(
      ...prefs.dock.map((slot) => {
        if (actions.has(slot)) {
          const [title, glyph, action] = actions.get(slot);
          return btn(title, action, glyph, slot === "prompt" ? "main" : "", slot !== "prompt");
        }
        const b = btn(slot.name, () => launch(slot), null, "", true);
        b.append(monogram(slot.name));
        return b;
      }),
    );
  }
  const hasSlot = (slot) => prefs.dock.some((x) => pinId(x) === pinId(slot));
  function appendSlot(slot, after) {
    if (hasSlot(slot)) return say(tr("Already on the dock"));
    if (prefs.dock.length >= 6) return say(tr("The dock holds six buttons. Remove one first"));
    if (storePrefs({ dock: [...prefs.dock, slot] })) after();
  }
  function choose() {
    const items = [];
    for (const [id, [title, glyph]] of actions)
      if (!hasSlot(id)) items.push(btn(title, () => appendSlot(id, configure), glyph));
    items.push(btn(tr("Choose app"), () => drawer("dock"), "apps"));
    sheet(tr("Add action"), ...items, btn(tr("Back"), configure, "prev"));
  }
  function configure() {
    const rows = prefs.dock.map((slot, i) => {
      const item = el("div", null, "drawer-line");
      const title = label(slot);
      item.append(
        actions.has(slot) ? icon(actions.get(slot)[1] || "agent", 18) : monogram(title),
        el("span", title),
      );
      for (const [step, name, glyph] of [
        [-1, tr("Earlier"), "prev"],
        [1, tr("Later"), "next"],
        [0, tr("Remove"), "close"],
      ]) {
        const b = btn(
          name + ": " + title,
          () => {
            const next = prefs.dock.slice();
            next.splice(i, 1);
            if (step) next.splice(i + step, 0, slot);
            if (storePrefs({ dock: next })) configure();
          },
          glyph,
          "drawer-icon",
          true,
        );
        b.disabled = step ? !prefs.dock[i + step] : prefs.dock.length <= 3;
        item.append(b);
      }
      return item;
    });
    const plus = btn(tr("Add action"), choose, "plus", "go");
    plus.disabled = rows.length >= 6;
    sheet(
      tr("Quick launch"),
      el("p", tr("Use the arrows to arrange 3 to 6 buttons. Your dock and favorites stay on this device.")),
      ...rows,
      plus,
      btn(tr("Apps"), () => drawer("launch"), "apps"),
      btn(
        tr("Reset dock"),
        () =>
          confirmDo(
            tr("Reset dock?"),
            tr("Restore the five original buttons and keep favorites."),
            tr("Reset"),
            () => {
              if (storePrefs({ dock: defaults.slice() })) configure();
            },
          ),
        "refresh",
      ),
    );
  }
  function pin(app) {
    if (cards().length >= 24) return say(tr("This desk already has 24 widgets"));
    edit(-1, { type: "pin", app: app.id, title: app.name, color: "dark", wide: false });
  }
  function drawer(mode, query = "", onlyFavorites = false) {
    if (!bridge)
      return sheet(
        tr("Apps"),
        el("p", tr("Apps and shortcuts require Android. You can customize the dock in the browser.")),
        btn(tr("Quick launch"), configure, "settings"),
        btn(tr("Return to desk"), hide, "board"),
      );
    let all;
    try {
      const seen = new Set();
      all = JSON.parse(bridge.apps())
        .filter((a) => {
          if (!a || !isId(a.id) || seen.has(a.id) || typeof a.name !== "string" || !a.name.trim())
            return false;
          seen.add(a.id);
          return true;
        })
        .map((a) => ({
          id: a.id,
          name: a.name
            .trim()
            .slice(0, 48)
            .replace(/[\uD800-\uDBFF]$/, ""),
        }));
    } catch {
      return say(tr("App list unavailable"));
    }
    const list = el("div"),
      buttons = el("div", null, "drawer-rule"),
      input = field(tr("Search"), "search", query);
    const search = input.querySelector("input");
    const favorite = (app) => prefs.favorites.includes(app.id);
    const restore = () => drawer(mode, search.value, onlyFavorites);
    const addToDock = (app) =>
      appendSlot(
        app,
        mode === "dock"
          ? configure
          : () => {
              hide();
              say(tr("Shortcut added to dock"));
            },
      );
    function menu(app) {
      const on = favorite(app);
      const items = [
        btn(
          on ? tr("Remove from favorites") : tr("Add to favorites"),
          () => {
            if (!on && prefs.favorites.length >= 100) return say(tr("You already have 100 favorites"));
            const favorites = on
              ? prefs.favorites.filter((id) => id !== app.id)
              : [...prefs.favorites, app.id];
            if (storePrefs({ favorites })) restore();
          },
          "pin",
        ),
        btn(tr("Pin to desk"), () => pin(app), "plus"),
        hasSlot(app) || prefs.dock.length >= 6
          ? btn(tr("Customize dock"), configure, "settings")
          : btn(tr("Pin to dock"), () => addToDock(app), "board"),
        btn(tr("Open"), () => launch(app), "arrow"),
        btn(tr("Back"), restore, "prev"),
      ];
      sheet(app.name, ...items);
    }
    function update() {
      const term = search.value.toLocaleLowerCase(displayLocale).trim();
      const shown = all.filter(
        (a) => (!onlyFavorites || favorite(a)) && a.name.toLocaleLowerCase(displayLocale).includes(term),
      );
      shown.sort((a, b) => Number(favorite(b)) - Number(favorite(a)));
      list.className = prefs.grid ? "drawer-list matrix" : "drawer-list";
      const fav = btn(
        tr("Favorites"),
        () => {
          onlyFavorites = !onlyFavorites;
          update();
        },
        null,
        "drawer-tab",
      );
      fav.setAttribute("aria-pressed", String(onlyFavorites));
      buttons.replaceChildren(
        fav,
        btn(
          prefs.grid ? tr("List") : tr("Grid"),
          () => {
            if (storePrefs({ grid: !prefs.grid })) update();
          },
          prefs.grid ? "note" : "apps",
          "drawer-tab",
        ),
        btn(tr("Customize dock"), configure, "settings", "drawer-icon", true),
      );
      list.replaceChildren(
        ...shown.map((app) => {
          const item = el("div", null, "drawer-entry");
          if (favorite(app)) item.dataset.fav = "1";
          const b = btn(
            app.name,
            () => (mode === "dock" ? addToDock(app) : mode === "pin" ? pin(app) : launch(app)),
            null,
            "drawer-item",
          );
          b.prepend(monogram(app.name));
          const more = btn(tr("Actions for ") + app.name, () => menu(app), null, "drawer-icon", true);
          more.textContent = "•••";
          item.append(b, more);
          return item;
        }),
      );
      if (!shown.length)
        list.append(
          el(
            "p",
            onlyFavorites && !term
              ? tr("Use the ••• menu to add a favorite")
              : tr("No apps found"),
          ),
        );
    }
    sheet(
      mode === "pin" ? tr("Add shortcut") : mode === "dock" ? tr("Pin to dock") : tr("Apps"),
      input,
      buttons,
      list,
    );
    search.oninput = update;
    update();
  }
  return { render, configure, drawer };
})();
function desktopDock() {
  visorDesktop.render();
}
function desktopSettings() {
  visorDesktop.configure();
}
function desktopApps(pin) {
  visorDesktop.drawer(pin ? "pin" : "launch");
}
