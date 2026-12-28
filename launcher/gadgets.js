// Module preferences only. Never persist inventories or device identifiers.
const gadgetPanel = (() => {
  const key = "visor.gadgets.visibility.1";
  const groups = [
    ["usb", "USB", "USB-периферия"],
    ["bt", "BT", "Bluetooth-аудио"],
    ["audio", "AUX", "Проводные и другие выходы"],
    ["local", "INT", "Встроенные динамики"],
  ];
  const hidden = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) for (const [id] of groups) if (saved.includes(id)) hidden.add(id);
  } catch (e) {}
  const usbClass = {
    0: "Составное устройство",
    1: "Аудио",
    2: "Связь",
    3: "Устройство ввода",
    6: "Камера",
    7: "Принтер",
    8: "Накопитель",
    9: "USB-хаб",
    10: "Передача данных",
    11: "Считыватель карт",
    14: "Видео",
    16: "Аудио и видео",
    224: "Беспроводной адаптер",
    239: "Составное устройство",
    255: "Класс производителя",
  };
  // AudioDeviceInfo.TYPE_* stable platform constants.
  const routes = {
    1: "Разговорный динамик",
    2: "Динамик",
    3: "Гарнитура",
    4: "Наушники",
    5: "Линейный выход",
    6: "Цифровой выход",
    7: "Bluetooth SCO",
    8: "Bluetooth A2DP",
    9: "HDMI",
    10: "HDMI ARC",
    11: "USB-аудио",
    12: "USB-аксессуар",
    13: "Док-станция",
    14: "FM",
    18: "Телефонная линия",
    19: "AUX",
    20: "IP-аудио",
    21: "Аудиошина",
    22: "USB-гарнитура",
    23: "Слуховой аппарат",
    24: "Защищённый динамик",
    25: "Удалённый микшер",
    26: "BLE-гарнитура",
    27: "BLE-колонка",
    29: "HDMI eARC",
    30: "BLE-вещание",
    31: "Аналоговая док-станция",
    32: "Многоканальная группа",
  };
  const code = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 65535;
  const hex = (n) => n.toString(16).padStart(4, "0").toUpperCase();
  function inventory() {
    const items = {};
    if (!bridge || typeof bridge.gadgets !== "function") return items;
    try {
      const data = JSON.parse(bridge.gadgets());
      if (data.host === false) items.unsupported = true;
      else if (
        Array.isArray(data.usb) &&
        data.usb.every((d) => d && code(d.vid) && code(d.pid) && code(d.type))
      ) {
        items.usb = data.usb.map((d) => [
          usbClass[d.type] || "Устройство USB",
          hex(d.vid) + ":" + hex(d.pid),
        ]);
      }
      if (Array.isArray(data.audio) && data.audio.every(code)) {
        items.audio = [];
        items.bt = [];
        items.local = [];
        for (const type of data.audio) {
          const id = [1, 2, 24].includes(type)
            ? "local"
            : [7, 8, 23, 26, 27, 30].includes(type)
              ? "bt"
              : "audio";
          items[id].push([routes[type] || "Другой аудиовыход", ""]);
        }
      }
    } catch (e) {}
    return items;
  }
  function styles() {
    if (document.getElementById("vg-styles")) return;
    const css = el(
      "style",
      `
      .vg-feed{width:100%;display:grid;grid-template-columns:minmax(0,1fr);gap:6px;color:var(--ice);font:12px/1.3 var(--mono,monospace)}
      .vg-feed .vg-row{min-width:0;display:grid;grid-template-columns:32px 23px minmax(0,1fr);align-items:center;gap:6px}
      .vg-feed .vg-tag{color:var(--muted);font-size:11px}
      .vg-feed .vg-count{color:var(--mint);font-weight:bold;font-variant-numeric:tabular-nums}
      .vg-feed .vg-idle{opacity:.64}
      .vg-feed .vg-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
      .vg-feed .vg-detail{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px;padding:4px 0}
      .vg-feed .vg-code{color:var(--mint)}
      .tile:not(.wide) .vg-feed .vg-row{grid-template-columns:1fr auto}
      .tile:not(.wide) .vg-feed .vg-label{display:none}
      .vg-switch[aria-pressed=true]{color:var(--mint)}
    `,
    );
    css.id = "vg-styles";
    document.head.append(css);
  }
  function summary(items, id) {
    if (id === "usb" && items.unsupported) return "Нет USB Host";
    const list = items[id];
    if (!list) return "Нет данных";
    if (!list.length) return "Нет подключений";
    return list[0][0] + (list.length > 1 ? " +" + (list.length - 1) : "");
  }
  function card(element) {
    styles();
    const view = el("div", null, "vg-feed");
    if (!bridge) {
      view.append(el("div", "USB и аудиовыходы"), el("div", "Доступны в Android", "vg-tag"));
    } else {
      const items = inventory();
      for (const [id, tag, label] of groups) {
        if (hidden.has(id)) continue;
        const list = items[id],
          row = el("div", null, "vg-row" + (!list?.length ? " vg-idle" : ""));
        row.setAttribute("aria-label", label + " / " + summary(items, id));
        row.append(
          el("span", tag, "vg-tag"),
          el("span", list ? String(list.length).padStart(2, "0") : "?", "vg-count"),
          el("span", summary(items, id), "vg-label"),
        );
        view.append(row);
      }
      if (!view.childElementCount) view.append(el("div", "Выбрать устройства"));
    }
    element.append(view);
  }
  function open() {
    styles();
    const list = [],
      items = inventory();
    list.push(
      el(
        "p",
        bridge
          ? "Доступные аудиовыходы могут принадлежать одному устройству. Виджет показывает их отдельно. Подключение телефона к компьютеру здесь не учитывается."
          : "Список устройств доступен в Android. Здесь можно настроить видимость групп.",
      ),
    );
    for (const [id, tag, label] of groups) {
      const on = !hidden.has(id);
      const toggle = btn(
        (on ? "[x] " : "[ ] ") + label,
        () => {
          if (on) hidden.add(id);
          else hidden.delete(id);
          try {
            localStorage.setItem(key, JSON.stringify([...hidden]));
          } catch (e) {
            say("Настройка сохранена до закрытия");
          }
          draw();
          open();
        },
        null,
        "option vg-switch",
      );
      toggle.setAttribute("aria-pressed", String(on));
      list.push(toggle);
      if (!on || !bridge) continue;
      const panel = el("div", null, "vg-feed");
      if (!items[id]?.length) panel.append(el("div", summary(items, id), "vg-tag"));
      else
        for (const [name, value] of items[id]) {
          const row = el("div", null, "vg-detail");
          row.append(el("span", name));
          if (value) row.append(el("span", value, "vg-code"));
          panel.append(row);
        }
      list.push(panel);
    }
    if (bridge) {
      if (typeof bridge.bluetoothSettings === "function")
        list.push(btn("Настройки Bluetooth", () => bridge.bluetoothSettings()));
      list.push(
        btn(
          "Обновить список",
          () => {
            draw();
            open();
          },
          null,
          "go",
        ),
      );
    }
    sheet("Устройства", ...list);
  }
  return { card, open };
})();
function gadgetOpen() {
  gadgetPanel.open();
}
function gadgetCard(element) {
  gadgetPanel.card(element);
}
