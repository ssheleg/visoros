// Local foreground snapshot. No polling, network calls or persistent state.
function telemetryRead() {
  const snapshot = { battery: null, charging: false };
  if (!bridge || typeof bridge.telemetry !== "function") return snapshot;
  try {
    const data = JSON.parse(bridge.telemetry());
    if (Number.isInteger(data.battery) && data.battery >= 0 && data.battery <= 100) {
      snapshot.battery = data.battery;
      snapshot.charging = data.charging === true;
    }
    for (const [part, total] of [
      ["ramUsed", "ramTotal"],
      ["diskFree", "diskTotal"],
    ]) {
      if (
        Number.isSafeInteger(data[part]) &&
        Number.isSafeInteger(data[total]) &&
        data[total] > 0 &&
        data[part] >= 0 &&
        data[part] <= data[total]
      ) {
        snapshot[part] = data[part];
        snapshot[total] = data[total];
      }
    }
  } catch (e) {}
  return snapshot;
}

function telemetryCard(element) {
  if (!document.getElementById("vt-styles")) {
    const style = el(
      "style",
      `
      .vt-device{width:100%;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;font:12px/1.25 monospace;font-variant-numeric:tabular-nums}
      .vt-device .vt-row{display:flex;align-items:center;gap:8px;min-height:16px;flex-wrap:wrap}
      .vt-device .vt-label{color:var(--muted);min-width:40px}
      .vt-device .vt-value{color:var(--ice);margin-left:auto;max-width:100%;font-weight:500;overflow-wrap:anywhere}
      .vt-device .vt-bar{min-width:20px;flex:1;background:var(--line);height:5px}
      .vt-device .vt-bar i{display:block;height:100%;background:var(--mint)}
      .vt-device .vt-battery{height:10px;display:grid;grid-template-columns:repeat(16,1fr);gap:2px;flex:1;min-width:49px}
      .vt-device .vt-battery i{background:var(--line)}
      .vt-device .vt-battery i.vt-full{background:var(--mint)}
      .vt-device .vt-low i.vt-full{background:#ffab65}
      .tile:not(.wide) .vt-device .vt-label{min-width:auto}
      .tile:not(.wide) .vt-device .vt-row{gap:4px}
      .tile:not(.wide) .vt-device .vt-bar,.tile:not(.wide) .vt-device .vt-battery{order:3;flex-basis:100%}
    `,
    );
    style.id = "vt-styles";
    document.head.append(style);
  }
  const panel = el("div", null, "vt-device");
  const add = (label, value, fraction = null, segmented = false) => {
    const row = el("div", null, "vt-row");
    row.append(el("span", label, "vt-label"));
    if (fraction !== null) {
      const bar = el("div", null, segmented ? "vt-battery" : "vt-bar");
      bar.setAttribute("aria-hidden", "true");
      if (segmented) {
        if (fraction < 0.2) bar.classList.add("vt-low");
        const lit = Math.round(fraction * 16);
        for (let i = 0; i < 16; i++) bar.append(el("i", null, i < lit ? "vt-full" : ""));
      } else {
        const fill = el("i");
        fill.style.width = fraction * 100 + "%";
        bar.append(fill);
      }
      row.append(bar);
    }
    row.append(el("span", value, "vt-value"));
    panel.append(row);
  };
  if (bridge) {
    const d = telemetryRead();
    const unit = (n) => (n / 1e9).toLocaleString("ru-RU", { maximumFractionDigits: 1 });
    add(
      "Заряд",
      d.battery === null ? "Нет данных" : (d.charging ? "+ " : "") + d.battery + "%",
      d.battery === null ? null : d.battery / 100,
      true,
    );
    add(
      "ОЗУ",
      d.ramTotal ? unit(d.ramUsed) + "/" + unit(d.ramTotal) + " ГБ" : "Нет данных",
      d.ramTotal ? d.ramUsed / d.ramTotal : null,
    );
    add(
      "Своб.",
      d.diskTotal ? unit(d.diskFree) + "/" + unit(d.diskTotal) + " ГБ" : "Нет данных",
      d.diskTotal ? d.diskFree / d.diskTotal : null,
    );
  } else {
    add("Окно", innerWidth + " × " + innerHeight + " px");
    add("Плотность", devicePixelRatio.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + "×");
    add("Сеанс", Math.floor(performance.now() / 1000) + " с");
  }
  element.append(panel);
}

function telemetryOpen() {
  const view = el("div");
  telemetryCard(view);
  sheet(
    bridge ? "Устройство" : "Предпросмотр",
    view,
    el(
      "p",
      bridge
        ? "Показаны заряд, занятая оперативная память и свободное место в разделе данных. Плюс рядом с процентом означает зарядку."
        : "Это размеры окна в CSS-пикселях, масштаб экрана и время с открытия страницы. Показания телефона доступны в Android.",
    ),
    btn(
      "Обновить",
      () => {
        draw();
        telemetryOpen();
      },
      null,
      "go",
    ),
  );
}
