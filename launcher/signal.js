// Render six-byte point records (column, row, red, green, blue, role).
// No artwork is bundled here. Timing is independent of panel refresh rate.
const visorSignal = (() => {
  const buffers = new WeakMap(),
    running = new WeakMap();
  const duration = 1500;
  const warning = [255, 32, 149], success = [232, 255, 171];
  function noise(initial) {
    let n = initial >>> 0 || 0x56495352;
    return (limit) => {
      n ^= n << 13;
      n ^= n >>> 17;
      n ^= n << 5;
      return (n >>> 0) % limit;
    };
  }
  function prepare(canvas, source, seed) {
    let state = buffers.get(canvas);
    if (canvas.width !== 128) canvas.width = 128;
    if (canvas.height !== 128) canvas.height = 128;
    if (state && source === state.source && seed === state.seed) return state;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    let points = "";
    try {
      if (typeof source === "string" && source.length <= 128 * 128 * 8) points = atob(source);
      if (points.length % 6) points = "";
    } catch (e) {}
    const random = noise(seed);
    const start = random(7),
      direction = random(2) ? 1 : -1;
    const tear = Array.from(
      { length: 128 },
      (_, row) => 8 * (((start + direction * Math.floor(row / 3) + 49) % 7) - 3),
    );
    const slabs = Array.from({ length: 12 }, () => 32 * random(4));
    state = {
      ctx,
      source,
      seed,
      points: Uint8Array.from(points, (c) => c.charCodeAt(0)),
      tear,
      slabs,
      image: ctx.createImageData(128, 128),
    };
    buffers.set(canvas, state);
    return state;
  }
  // Merge three independent schedules, delaying simultaneous events until the display is free.
  function rest(state, time) {
    if (!state.events || time < state.last) {
      state.until = 0;
      state.events = [
        [5000, 4001, 120],
        [18000, 12001, 550],
        [60000, 60001, 120],
      ].map(([min, range, length], id) => {
        const random = noise(state.seed ^ ((id + 1) * 7919));
        const gap = () => min + random(range);
        return { id, gap, length, at: gap() };
      });
    }
    state.last = time;
    while (time >= state.until) {
      const next = state.events.reduce((a, b) => (a.at <= b.at ? a : b));
      const at = Math.max(state.until, next.at);
      if (time < at) return { wait: at - time };
      state.at = at;
      state.until = at + next.length;
      state.effect = next.id;
      next.at = at + next.gap();
    }
    return { effect: state.effect, age: time - state.at, wait: state.until - time };
  }
  function render(canvas, elapsed, boot, still = false, change = Infinity, cue = Infinity) {
    const pack = typeof ownerPack === "undefined" ? null : ownerPack;
    const state = prepare(canvas, pack?.points, pack?.seed >>> 0);
    if (!state) return Infinity;
    const { ctx, image, points, tear, slabs } = state;
    const pixels = image.data;
    const milliseconds = Number.isFinite(elapsed) ? Math.max(0, Math.floor(elapsed)) : 0;
    // Keep an arbitrary seek bounded. Restart the idle schedule once per day.
    const t = boot ? Math.min(duration, milliseconds) : milliseconds % 86400000;
    let eyes = true,
      band = null,
      loss = null,
      reveal = false,
      light = 1,
      wait = Infinity;
    if (!still && boot) {
      eyes = t >= 840 || (t >= 720 && t < 780);
      if (t < 50) {
        pixels.fill(0);
        ctx.putImageData(image, 0, 0);
        return 50 - t;
      }
      if (t < 600) {
        band = t - 50;
        reveal = true;
      } else if (t < 720) loss = t - 600;
      else if (t < 840) wait = (t < 780 ? 780 : 840) - t;
    } else if (!still) {
      const e = rest(state, t);
      light = 1 - Math.round(48.5 * (1 - Math.cos(((Math.floor(t / 300) % 20) * Math.PI) / 10))) / 256;
      wait = Math.min(e.wait, 300 - (t % 300));
      if (e.effect === 0) eyes = false;
      if (e.effect === 1) band = e.age;
      if (e.effect === 2) loss = e.age;
    }
    // A desk change uses the short full-width sweep from the device firmware.
    if (!boot && !still && change >= 0 && change < 180) {
      band = change * 550 / 180;
      loss = null;
      wait = Math.min(wait, 24, 180 - change);
    }
    const mode = !boot && typeof document !== "undefined" ? document.getElementById("home")?.dataset.beacon : null;
    const pulse = mode === "busy" && !still;
    // Keep motion on existing points. A result sends one trace along the blade.
    const age = Number.isFinite(cue) ? cue : t;
    const scan = 58 + (age % 850) * 50 / 850;
    const result = !still && (mode === "ok" || mode === "warn") && cue >= 0 && cue < 480;
    const trace = mode === "ok" ? 108 - 50 * cue / 480 : 58 + 50 * cue / 480;
    const color = mode === "warn" ? warning : success;
    if (pulse || result) {
      eyes = true;
      loss = null;
      if (change >= 180) band = null;
      wait = Math.min(wait, pulse ? 68 : Math.min(42, 480 - cue));
    }
    const top = band === null ? 128 : Math.floor((146 * band) / 550) - 18;
    if (band !== null) wait = Math.min(wait, 40 - (band % 40), 550 - band);
    if (loss !== null) wait = Math.min(wait, 40 - (loss % 40));
    pixels.fill(0);
    for (let i = 0; i < points.length; i += 6) {
      const y = points[i + 1];
      let x = points[i];
      if (x >= 128 || y >= 128 || (!eyes && points[i + 5] === 4) || (reveal && y >= top + 18)) continue;
      if (y >= top && y < top + 18) x = (x + tear[y]) & 127;
      if (loss !== null) x += slabs[(y >> 5) * 3 + Math.floor(loss / 40)];
      if (x > 127) continue;
      const offset = 4 * (y * 128 + x);
      pixels[offset] = light * points[i + 2];
      pixels[offset + 1] = light * points[i + 3];
      pixels[offset + 2] = light * points[i + 4];
      pixels[offset + 3] = 255;
      const role = points[i + 5];
      if (role === 3 && result) {
        const gain = Math.max(0, 1 - Math.abs(y - trace) / 9);
        for (let c = 0; c < 3; c++) pixels[offset + c] += (color[c] - pixels[offset + c]) * gain;
      } else if (mode === "warn" && role === 5) {
        pixels[offset] = 255;
        pixels[offset + 1] = 32;
        pixels[offset + 2] = 149;
      } else if ((role === 4 && mode === "ok") ||
                 (role === 3 && pulse && Math.abs(y - scan) < 4)) {
        pixels[offset] = 182;
        pixels[offset + 1] = 255;
        pixels[offset + 2] = 46;
      } else if (role === 3 && pulse) {
        for (let c = 0; c < 3; c++) pixels[offset + c] *= .55;
      }
    }
    if (points.length && top >= 0 && top < 128) {
      for (let y = top; y < Math.min(top + 18, 128); y += 6) {
        const row = y * 512;
        pixels.fill(Math.round(255 * light), row, row + 512);
        if (light !== 1) for (let a = row + 3; a < row + 512; a += 4) pixels[a] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return wait;
  }
  function start(canvas, { boot = true, done = () => {} } = {}) {
    running.get(canvas)?.();
    let timer,
      stopped = false;
    const media = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    const begin = performance.now();
    const events = typeof document === "undefined" ? null : document;
    let lastChange = -Infinity, lastCue = -Infinity;
    function status() {
      lastCue = performance.now();
      step();
    }
    function sweep() {
      lastChange = performance.now();
      step();
    }
    const observer = typeof MutationObserver === "function" ? new MutationObserver(step) : null;
    function cancel() {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      observer?.disconnect();
      media?.removeEventListener?.("change", step);
      events?.removeEventListener("visor:beacon", status);
      events?.removeEventListener("visor:desk", sweep);
      events?.removeEventListener("visibilitychange", step);
      running.delete(canvas);
    }
    function step() {
      if (stopped) return;
      clearTimeout(timer);
      if (events?.hidden && !boot) return;
      const elapsed = Math.max(0, performance.now() - begin);
      const calm = media?.matches || !!canvas.closest?.(".calm, [data-reserve]");
      const next = render(canvas, elapsed, boot, calm, performance.now() - lastChange, performance.now() - lastCue);
      if (boot && elapsed >= duration) {
        cancel();
        done();
        return;
      }
      const delay = boot ? Math.min(next, duration - elapsed) : next;
      if (Number.isFinite(delay)) timer = setTimeout(step, Math.max(1, Math.ceil(delay)));
    }
    if (!boot) {
      events?.addEventListener("visor:beacon", status);
      events?.addEventListener("visor:desk", sweep);
      events?.addEventListener("visibilitychange", step);
    }
    running.set(canvas, cancel);
    media?.addEventListener?.("change", step);
    for (let node = canvas; node; node = node.parentElement)
      observer?.observe(node, { attributes: true, attributeFilter: ["class", "data-reserve"] });
    step();
    return cancel;
  }
  return { render, start };
})();
function signalFrame(canvas, elapsedMs, boot = true) {
  visorSignal.render(canvas, elapsedMs, boot);
}
function signalStart(canvas, options = {}) {
  return visorSignal.start(canvas, options);
}
