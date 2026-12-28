// SVG primitives for local dashboards. Only validated numbers produce geometry.
function instrumentChart(config) {
  const options = config && typeof config === "object" ? config : {};
  const { kind, values, labels, low, max } = options;
  const mint = "var(--mint,#76ff9b)",
    ice = "var(--ice,#d5ffe2)",
    bg = "#040b09";
  const inks = [mint, "#68caff", "#ffcd73", "#e5a0ff", "#91f6e1", "#ff947e"];
  const clean = (s, n) =>
    typeof s === "string"
      ? s
          .slice(0, n)
          .replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, "")
          .trim()
      : "";
  const title = clean(options.title, 90) || tr("Metrics");
  const unit = clean(options.unit, 10);
  const label = (i) => clean(Array.isArray(labels) ? labels[i] : null, 48) || String(i + 1);
  const valid = (n) => Number.isFinite(n) && Math.abs(n) <= 1e12;
  const series = (a, limit) =>
    Array.isArray(a) && a.length > 0 && a.length <= limit && Array.from(a).every(valid);
  const node = (type, attrs, parent) => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", type);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (parent) parent.append(n);
    return n;
  };
  const svg = node("svg", {
    role: "img",
    class: "visor-chart",
    focusable: "false",
    "font-family": "ui-monospace, monospace",
  });
  const size = (w, h, box) => {
    svg.setAttribute("width", w);
    svg.setAttribute("height", h);
    if (box) svg.setAttribute("viewBox", "0 0 " + box + " " + h);
    svg.style.cssText = "display:block;max-width:100%;flex-shrink:0;pointer-events:none";
  };
  const name = (s) => {
    svg.setAttribute("aria-label", s);
    node("title", {}, svg).textContent = s;
  };
  const text = (x, y, s, px, fill = ice, anchor = "middle") => {
    const t = node("text", { x, y, "font-size": px, "text-anchor": anchor, fill }, svg);
    t.textContent = s;
    return t;
  };
  const line = (x1, y1, x2, y2, stroke = mint, opacity = 0.16, width = 1) =>
    node("line", { x1, y1, x2, y2, stroke, opacity, "stroke-width": width }, svg);
  const path = (d, stroke, width, alpha = 1) =>
    node(
      "path",
      {
        d,
        stroke,
        "stroke-width": width,
        opacity: alpha,
        fill: "none",
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
        "vector-effect": "non-scaling-stroke",
      },
      svg,
    );
  const animate = (n) => {
    if (!n.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    n.setAttribute("pathLength", "100");
    n.animate(
      [
        { strokeDasharray: "100 100", strokeDashoffset: "100" },
        { strokeDasharray: "100 100", strokeDashoffset: "0" },
      ],
      { duration: 280, easing: "ease-out" },
    );
  };
  const compact = (n) => {
    if (!n) return "0";
    if (Math.abs(n) < 0.01 || Math.abs(n) >= 1e6) return n.toExponential(1).replace("e+", "e");
    if (Math.abs(n) >= 10000) return Number((n / 1000).toFixed(1)) + "k";
    return String(Number(n.toFixed(2)));
  };
  const limits = { trend: 96, ring: 32, bars: 32, gauge: 1 };
  if (
    typeof kind !== "string" ||
    !Object.prototype.hasOwnProperty.call(limits, kind) ||
    !series(values, limits[kind]) ||
    (max != null && (!valid(max) || max <= 0)) ||
    (low != null &&
      (kind !== "trend" ||
        !series(low, 96) ||
        low.length !== values.length ||
        low.some((v, i) => v > values[i]))) ||
    ((kind === "ring" || kind === "gauge") && values.some((v) => v < 0))
  ) {
    size("100%", 36);
    name(title + tr(". No data"));
    text("50%", 22, tr("No data"), 12);
    return svg;
  }
  const total = values.reduce((sum, n) => sum + n, 0);
  const summary = values.map((n, i) => label(i) + ": " + (low ? low[i] + "…" : "") + n + unit).join(", ");
  name(
    title +
      ". " +
      summary +
      (kind === "ring" ? tr(". Total ") + total + unit : kind === "gauge" ? tr(" of ") + (max || 100) + unit : ""),
  );

  if (kind === "trend") {
    size("100%", 60, 320);
    svg.setAttribute("preserveAspectRatio", "none");
    const min = Math.min(...(low || values)),
      top = Math.max(max || -Infinity, ...values);
    const count = values.length;
    const inset = count <= 8 ? 160 / count : 8;
    const X = (i) => (count === 1 ? 160 : inset + (i * (320 - inset * 2)) / (count - 1));
    const Y = (n) => (min === top ? 30 : 53 - ((n - min) / (top - min)) * 46);
    const points = (a) => a.map((n, i) => [X(i), Y(n)]);
    for (let i = 0; i < 5; i++) line(0, 6 + i * 12, 320, 6 + i * 12, mint, 0.12, 0.7);
    if (min < 0 && top > 0) line(0, Y(0), 320, Y(0), ice, 0.36);
    for (let i = 0; i < count; i += Math.ceil(count / 12)) {
      line(X(i), 4, X(i), 56, mint, 0.12, 0.7);
      line(X(i), 56, X(i), 59, mint, 0.62);
    }
    const coords = points(values),
      bottom = low ? points(low) : [];
    const key = "visor-gradient-" + (instrumentChart.serial = (instrumentChart.serial || 0) + 1);
    const gradient = node("linearGradient", { id: key, x1: 0, y1: 0, x2: 0, y2: 1 }, node("defs", {}, svg));
    for (const [offset, alpha] of [
      [0, 0.31],
      [1, 0.025],
    ])
      node("stop", { offset, "stop-color": mint, "stop-opacity": alpha }, gradient);
    if (count > 1) {
      const floor = low
        ? bottom.slice().reverse()
        : [
            [X(count - 1), 54],
            [X(0), 54],
          ];
      const area = node(
        "path",
        { d: "M" + coords.concat(floor).join("L") + "Z", fill: "url(#" + key + ")" },
        svg,
      );
      area.style.pointerEvents = "none";
    }
    function plot(pts, color, primary) {
      if (count > 1) {
        const d = "M" + pts.join("L");
        if (primary) path(d, color, 5, 0.11);
        const stroke = path(d, color, primary ? 1.8 : 1.25, primary ? 1 : 0.8);
        if (primary) animate(stroke);
        else stroke.setAttribute("stroke-dasharray", "4 3");
      }
      pts.forEach(([cx, cy], i) => {
        if (count > 20 && i !== 0 && i !== count - 1) return;
        node(
          "circle",
          {
            cx,
            cy,
            r: primary ? 2.75 : 2,
            fill: primary ? mint : bg,
            stroke: primary ? bg : ice,
            "stroke-width": 1.1,
          },
          svg,
        );
      });
    }
    if (low) plot(bottom, ice, false);
    plot(coords, mint, true);
    return svg;
  }
  if (kind === "bars") {
    size("100%", values.length * 24);
    const start = Math.min(0, ...values),
      end = Math.max(0, max || 0, ...values);
    const X = (n) => ((n - start) / (end - start || 1)) * 100;
    values.forEach((v, i) => {
      const y = 24 * i + 19,
        s = label(i);
      const value = compact(v) + unit.slice(0, 5);
      // A nested viewport reserves the value column even inside a narrow card.
      const reserve = 8 + value.length * 7;
      const labelBox = node(
        "svg",
        { x: -reserve, y: y - 19, width: "100%", height: 16, overflow: "hidden" },
        svg,
      );
      labelBox.append(text(reserve, 13, s.length > 22 ? s.slice(0, 21) + "…" : s, 11, ice, "start"));
      text("100%", y - 6, value, 11, mint, "end");
      line(0, y, "100%", y, mint, 0.15, 4);
      for (let j = 1; j < 10; j++) line(j * 10 + "%", y - 3, j * 10 + "%", y + 3, mint, 0.24);
      if (v) line(X(0) + "%", y, X(v) + "%", y, v < 0 ? "#ff947e" : inks[i % inks.length], 1, 4);
      line(X(0) + "%", y - 3, X(0) + "%", y + 3, ice, 0.7);
    });
    return svg;
  }
  const ring = kind === "ring",
    cx = ring ? 39 : 62,
    cy = ring ? 39 : 60,
    r = ring ? 30 : 48;
  const start = ring ? -90 : 180,
    span = ring ? 360 : 180;
  const point = (angle, distance) => {
    const a = (angle * Math.PI) / 180;
    return [cx + Math.cos(a) * distance, cy + Math.sin(a) * distance];
  };
  const arc = (from, to, color, width, opacity = 1) => {
    const d =
      "M" + point(from, r) + "A" + r + "," + r + " 0 " + (to - from > 180 ? 1 : 0) + " 1 " + point(to, r);
    const p = path(d, color, width, opacity);
    p.setAttribute("stroke-linecap", "butt");
    return p;
  };
  size(2 * cx, 78, 2 * cx);
  const ticks = ring ? 36 : 30;
  for (let i = 0; i < (ring ? ticks : ticks + 1); i++) {
    const a = start + (span * i) / ticks;
    line(...point(a, r + 5), ...point(a, r + (i % 5 ? 6.5 : 8)), mint, i % 5 ? 0.4 : 0.85);
  }
  arc(start, start + span - 0.001, mint, 6, 0.13);
  if (ring) {
    let from = start;
    values.forEach((v, i) => {
      if (!v) return;
      const extent = (v / total) * span,
        gap = Math.min(3, extent * 0.1);
      animate(arc(from + gap / 2, from + extent - gap / 2, inks[i % inks.length], 6));
      from += extent;
    });
    const label = compact(total);
    text(cx, unit ? 40 : 44, label, Math.min(17, 76 / label.length));
    if (unit) text(cx, 52, unit.slice(0, 6), 10, mint);
  } else {
    const value = values[0],
      ratio = Math.min(1, value / (max || 100)),
      a = start + ratio * span;
    const color = value > (max || 100) ? "#ffcd73" : mint;
    if (ratio) animate(arc(start, a, color, 6));
    line(...point(a, r - 7), ...point(a, r + 5), ice, 1, 1.4);
    const label = compact(value) + unit;
    text(cx, 55, label, Math.min(19, 128 / label.length), color);
    text(14, 75, "0", 10, ice);
    text(119, 75, compact(max || 100), 10, ice, "end");
  }
  return svg;
}
