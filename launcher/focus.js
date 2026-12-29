// One timer per installation. A desk export carries only the widget.
window.visorFocus = (() => {
  const key = "visor.focus.1";
  const l = (en, ru) => language === "ru" ? ru : en;
  const options = [5, 15, 25, 45, 60];
  const unit = l(" min", " мин");
  const ready = minutes => ({minutes, left:minutes * 60000, end:0});
  const labels = {
    ready:l("Ready","Готов"), running:l("Running","Идёт"),
    paused:l("Paused","Пауза"), done:l("Complete","Готово")
  };
  let timer = ready(25), raw = null, available = true, wake, serial = 0;
  let notified = 0;
  function load() {
    try {
      raw = localStorage.getItem(key);
      const t = raw === null ? ready(25) : JSON.parse(raw);
      if (!options.includes(t.minutes) || !Number.isSafeInteger(t.end) || t.end < 0 ||
          !Number.isSafeInteger(t.left) || t.left < 1 || t.left > t.minutes * 60000 ||
          t.end > 8640000000000000) throw Error();
      timer = t;
      available = true;
    } catch { available = false; }
  }
  const remaining = () => timer.end ? Math.max(0, Math.min(timer.left, timer.end - Date.now())) : timer.left;
  const mode = ms => timer.end ? ms ? "running" : "done" : ms < timer.minutes * 60000 ? "paused" : "ready";
  function change(next) {
    try {
      if (raw !== localStorage.getItem(key)) {
        load();
        refresh();
        return say(l("Timer changed. Check the time before continuing.","Таймер изменён. Проверьте время."));
      }
      const value = JSON.stringify(next);
      localStorage.setItem(key,value);
      raw = value;
      timer = next;
      available = true;
      notified = 0;
      refresh();
    } catch { say(tr("Could not save")); }
  }
  function toggle() {
    const ms = remaining();
    if (mode(ms) === "running") return change({...timer, left:Math.min(ms,timer.minutes * 60000 - 1), end:0});
    const left = ms || timer.minutes * 60000;
    change({...timer, left, end:Date.now() + left});
  }
  function dial() {
    const root = el("div",null,"focus-meter");
    root.id = "focusReadout" + ++serial;
    const ring = el("div",null,"focus-face");
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 100 100");
    svg.setAttribute("aria-hidden","true");
    function circle(r, width, color, dash) {
      const n = document.createElementNS(svg.namespaceURI,"circle");
      for (const [k,v] of Object.entries({cx:50,cy:50,r,fill:"none",stroke:color,"stroke-width":width,"stroke-dasharray":dash}))
        n.setAttribute(k,v);
      svg.append(n);
      return n;
    }
    circle(46,4,"var(--muted)",".7 4.1171");
    circle(39,5,"var(--line)","none");
    const arc = circle(39,5,"currentColor","none");
    arc.classList.add("focus-arc");
    const time = el("span",null,"focus-time");
    time.setAttribute("role","timer");
    ring.append(svg,time);
    const info = el("div",null,"focus-data");
    const status = el("span",null,"focus-state");
    status.setAttribute("role","status");
    info.append(status,el("span",null,"focus-length"));
    root.append(ring,info);
    return root;
  }
  function refresh() {
    clearTimeout(wake);
    if (document.hidden) return;
    const ms = remaining(), phase = mode(ms);
    const sec = Math.ceil(ms / 1000);
    const text = [Math.floor(sec / 60), sec % 60].map(n=>String(n).padStart(2,"0")).join(":");
    const visible = !$("overlay").hidden;
    const nodes = document.querySelectorAll(visible ? "#body .focus-meter" : "#grid .focus-meter");
    for (const n of nodes) {
      const time = n.querySelector(".focus-time");
      const next = available ? text : "··:··";
      if (time.textContent !== next) time.textContent = next;
      const state = available ? phase : "error";
      if (n.dataset.phase !== state) {
        n.dataset.phase = state;
        n.querySelector(".focus-state").textContent = available ? labels[phase] : l("Unavailable","Недоступен");
      }
      const duration = available ? timer.minutes + unit : "";
      const length = n.querySelector(".focus-length");
      if (duration !== length.textContent) length.textContent = duration;
      const arc = n.querySelector(".focus-arc");
      const span = 78 * Math.PI;
      arc.setAttribute("stroke-dasharray", (available ? span * ms / (timer.minutes * 60000) : 0) + " " + span);
    }
    if (visible && $("focusToggle")) {
      const label = {ready:l("Start","Старт"),running:l("Pause","Пауза"),paused:l("Resume","Продолжить"),done:l("Start again","Начать снова")}[phase];
      const main = $("focusToggle");
      if (main.textContent !== label) {
        main.firstChild.textContent = label;
        main.setAttribute("aria-label",label);
      }
      main.disabled = !available;
      $("focusReset").disabled = available && phase === "ready";
      for (const b of $("focusPresets").children) {
        b.disabled = !available || ["running","paused"].includes(phase);
        b.setAttribute("aria-pressed",String(available && Number(b.value) === timer.minutes));
      }
    }
    if (!available) return;
    if (phase === "done" && timer.end !== notified) {
      notified = timer.end;
      window.visorBeacon?.emit("ok","Timer");
      say(l("Focus session complete","Сеанс фокуса завершён"));
    }
    // Hidden views use no ticker. If another desk is open, wake only at completion.
    if (phase === "running") wake = setTimeout(refresh,nodes.length ? (ms - 1) % 1000 + 1 : ms);
  }
  function card(body) {
    const meter = dial();
    body.append(meter);
    body.setAttribute("aria-describedby",meter.id);
    queueMicrotask(refresh);
  }
  function open() {
    const presets = el("div",null,"focus-presets");
    presets.id = "focusPresets";
    presets.setAttribute("role","group");
    presets.setAttribute("aria-label",l("Duration in minutes","Длительность в минутах"));
    for (const minutes of options) {
      const b = btn(String(minutes),()=>change(ready(minutes)),null,"focus-choice");
      b.value = minutes;
      b.setAttribute("aria-label",minutes + unit);
      presets.append(b);
    }
    const main = btn("",toggle,null,"go");
    main.id = "focusToggle";
    const reset = btn(l("Reset","Сбросить"),()=>change(ready(timer.minutes)));
    reset.id = "focusReset";
    sheet(l("Focus timer","Таймер фокуса"),dial(),el("small",l("Minutes","Минуты")),presets,main,reset,
      el("p",l("One timer for all desks. Reset to change the duration. Check back here for the result.",
               "Один таймер для всех столов. Для смены времени сбросьте таймер. Результат появится здесь.")));
    refresh();
  }
  load();
  window.addEventListener("storage",e=>{ if (!e.key || e.key === key) { load(); refresh(); } });
  document.addEventListener("visibilitychange",refresh);
  const observer = new MutationObserver(refresh);
  observer.observe($("overlay"),{attributes:true,attributeFilter:["hidden"]});
  observer.observe($("grid"),{childList:true});
  observer.observe($("body"),{childList:true});
  refresh();
  return {open,card,refresh};
})();
