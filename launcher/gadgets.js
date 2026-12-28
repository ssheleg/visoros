// Module preferences only. Never persist inventories or device identifiers.
const gadgetPanel = (() => {
  const key = "visor.gadgets.visibility.1";
  const groups = [
    ["usb", "USB", tr("USB peripherals")],
    ["bt", "BT", tr("Bluetooth audio")],
    ["audio", "AUX", tr("Wired and other outputs")],
    ["local", "INT", tr("Built-in speakers")],
  ];
  const hidden = new Set();
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) for (const [id] of groups) if (saved.includes(id)) hidden.add(id);
  } catch (e) {}
  const usbClass = {
    0: tr("Composite device"),
    1: tr("Audio"),
    2: tr("Communications"),
    3: tr("Input device"),
    6: tr("Camera"),
    7: tr("Printer"),
    8: tr("Storage"),
    9: tr("USB hub"),
    10: tr("Data transfer"),
    11: tr("Card reader"),
    14: tr("Video"),
    16: tr("Audio and video"),
    224: tr("Wireless adapter"),
    239: tr("Composite device"),
    255: tr("Vendor class"),
  };
  // AudioDeviceInfo.TYPE_* stable platform constants.
  const routes = {
    1: tr("Earpiece"),
    2: tr("Speaker"),
    3: tr("Headset"),
    4: tr("Headphones"),
    5: tr("Line out"),
    6: tr("Digital output"),
    7: "Bluetooth SCO",
    8: "Bluetooth A2DP",
    9: "HDMI",
    10: "HDMI ARC",
    11: tr("USB audio"),
    12: tr("USB accessory"),
    13: tr("Dock"),
    14: "FM",
    18: tr("Phone line"),
    19: "AUX",
    20: tr("IP audio"),
    21: tr("Audio bus"),
    22: tr("USB headset"),
    23: tr("Hearing aid"),
    24: tr("Protected speaker"),
    25: tr("Remote mixer"),
    26: tr("BLE headset"),
    27: tr("BLE speaker"),
    29: "HDMI eARC",
    30: tr("BLE broadcast"),
    31: tr("Analog dock"),
    32: tr("Multichannel group"),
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
          usbClass[d.type] || tr("USB device"),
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
          items[id].push([routes[type] || tr("Other audio output"), ""]);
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
    if (id === "usb" && items.unsupported) return tr("USB host unavailable");
    const list = items[id];
    if (!list) return tr("No data");
    if (!list.length) return tr("No connections");
    return list[0][0] + (list.length > 1 ? " +" + (list.length - 1) : "");
  }
  function card(element) {
    styles();
    const view = el("div", null, "vg-feed");
    if (!bridge) {
      view.append(el("div", tr("USB and audio outputs")), el("div", tr("Available on Android"), "vg-tag"));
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
      if (!view.childElementCount) view.append(el("div", tr("Choose devices")));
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
          ? tr("One device can have several audio outputs. The widget lists each separately. A phone connected to a computer does not appear here.")
          : tr("Android lists available devices. Choose which groups to show here."),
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
            say(tr("Changes last until you close the app"));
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
        list.push(btn(tr("Bluetooth settings"), () => bridge.bluetoothSettings()));
      list.push(
        btn(
          tr("Refresh list"),
          () => {
            draw();
            open();
          },
          null,
          "go",
        ),
      );
    }
    sheet(tr("Devices"), ...list);
  }
  return { card, open };
})();
function gadgetOpen() {
  gadgetPanel.open();
}
function gadgetCard(element) {
  gadgetPanel.card(element);
}
