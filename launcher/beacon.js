// Device-only, bounded presentation state. No message bodies, desk names or event history.
const visorBeacon = (() => {
  const home = $("home"), tabs = $("pages"), tools = $("tools");
  const box = document.createElement("div");
  box.id = "beacon";
  box.setAttribute("role", "img");
  const icon = document.createElement("i");
  const caption = document.createElement("span");
  const rail = document.createElement("div");
  box.append(icon, caption, rail);
  tools.before(box);

  const ru = document.documentElement.lang === "ru";
  const captions = new Map([
    ["Saved", "Запись"], ["Save", "Запись"], ["Weather", "Погода"],
    ["Panel", "Панель"], ["Kit", "Набор"], ["Built", "Сборка"],
    ["Goal", "Цель"], ["Task", "Задача"], ["Tasks", "Задачи"],
    ["Timer", "Таймер"], ["Alert", "Сигнал"], ["Rule", "Правило"],
    ["Rules", "Правила"], ["Agent", "Агент"], ["Done", "Готово"],
  ]);
  const names = ru
    ? { busy: "Занят", ok: "Готово", warn: "Проверка" }
    : { busy: "Busy", ok: "Done", warn: "Check" };
  const labels = ru ? ["Стол", "из", "Правка"] : ["Desk", "of", "Edit"];
  const durations = new Map([["idle", 0], ["busy", 12000], ["ok", 1900], ["warn", 3600]]);
  const pad = n => String(n).padStart(2, "0");
  let mode = "idle", label = "", timeout;
  let index = 0, count = 0;

  function paint() {
    const current = [labels[0], index + 1, labels[1], count].join(" ");
    const position = pad(index + 1) + "/" + pad(count);
    const rest = editing ? labels[2] : position;
    const topic = ru ? captions.get(label) : label;
    const text = mode === "idle" ? rest : topic || names[mode];
    caption.textContent = text.toUpperCase();
    box.setAttribute("aria-label", mode === "idle"
      ? (editing ? labels[2] + " · " : "") + current
      : [names[mode], topic, current].filter(Boolean).join(" · "));
    home.dataset.beacon = mode;
  }

  function emit(next, hint) {
    if (!durations.has(next)) return false;
    clearTimeout(timeout);
    mode = next;
    label = captions.has(hint) ? hint : "";
    paint();
    if (mode !== "idle") timeout = setTimeout(() => emit("idle"), durations.get(mode));
    document.dispatchEvent(new CustomEvent("visor:beacon", {detail: {state: mode}}));
    return true;
  }

  function followDesk() {
    const previous = index;
    box.parentElement.toggleAttribute("data-editing", editing);
    index = state.active;
    if (previous !== index && count) {
      home.dataset.travel = index < previous ? "back" : "forward";
    }
    const selected = tabs.querySelector(".sel");
    if (selected) selected.setAttribute("aria-current", "page");
    if (count !== state.pages.length) {
      count = state.pages.length;
      rail.replaceChildren(...state.pages.map(() => document.createElement("i")));
    }
    Array.from(rail.children).forEach((tick, i) => tick.classList.toggle("here", i === index));
    // Navigation also persists its index. Suppress that incidental save notice only.
    if (previous !== index && mode === "ok" && label === "Saved") emit("idle");
    else paint();
  }

  // Sample only on entry or return. A web preview has no phone battery.
  function power() {
    home.toggleAttribute("data-away", document.hidden);
    if (document.hidden) return;
    const {battery, charging} = telemetryRead();
    home.toggleAttribute("data-reserve", battery !== null && battery <= 15 && !charging);
  }
  power();
  document.addEventListener("visibilitychange", power);
  followDesk();
  new MutationObserver(followDesk).observe(tabs, {childList: true});
  // The existing status region announces its own content. Only use its visibility.
  new MutationObserver(() => {
    home.classList.toggle("has-notice", !$("status").hidden);
  }).observe($("status"), {attributes: true, attributeFilter: ["hidden"]});
  return Object.freeze({emit, state: () => mode});
})();
window.visorBeacon = visorBeacon;
