// Public domain Natural Earth 1:110m land. One bit per degree sampled at cell centres.
// https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson
// Source SHA256 9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9
const forecastLand = [
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000007ff8000000000000000000000000000000000000000000000000000",
  "0000000000000000000000037ffffc0007fffffc00000000000000000000000000000000000000000000000000",
  "00000000000000000000007fffffc3fffffffff9ff000000000000000000000000000000000000000000000000",
  "000000000000000000000fe07ffc7ffffffffffff000000001b800001e0000000000fc00000000000000000000",
  "0000000000000000000007ffffc03fffffffffff80000001fe7800000000000000007f00000000000000000000",
  "00000000000000001c1f71efff9fffffffffffff00000000fe00000000000000000000f8000000000000000000",
  "00000000000000070800040ffc01ffffffffffff800000003c2000000000000000000018000000000000000000",
  "000000000000003c0301cf9ff803fffffffffffe0000000000000000000007800000007ff00000000000000000",
  "0000000000000001fdc1cdfbe000007fffffffff00000000000000000007e0000003fffffc000007f800000000",
  "00000000000000003000003f4000001fffffffff0000000000000000000e0000003fffffc00000000000000000",
  "00000000000000ff0061ef9cdc00000ffffffffe00000000000000000038000007fffffffbe1e000e000000000",
  "00000000000001fbfee3ec3fe2000007fffffffc000000000000000000f0007807fffffffffff801f800000000",
  "80000000000000f7ffe0ee3fffd00007fffffffc000000000000000000f000f6fffffffffffff89bffe0000000",
  "00001ff8000000003ff80f1ffffe0007ffffffc800000000000fe000000001fbfffffffffffffffffffff00000",
  "00007fffff87fff1fff8f783c1ff80037ffffff00000000003fff8000000f1fbfffffffffffffffffffffff3fc",
  "8007ffffffffffffc0e023f3e07f0000ffffff00000000000fffffc000c7fe7dffffffffffffffffffffffffff",
  "f000fffffffffffffffffff7e19ff003ffffe000000000003ffffff8cffffff9ffffffffffffffffffffffffff",
  "fb813fffffffffffffffffff803ffc01ffff8000000000007ffff9f8fffffff7ffffffffffffffffffffffffff",
  "7f0ffffffffffffffffffffa003f1801fff00007fc000000ffc7fe0fffffffffffffffffffffffffffffffffff",
  "02011ffffffffffffffffff3c3bfc000ffe00003f8000001ff8ffe7ffffffffffffffffffffffffffffffffffc",
  "00c01fffffffffffffffff83200fe0007fe0000000000007ff3ffffffffffffffffffffffffffffffffffffffe",
  "0001ffffffffffffffffff00c20380003f8000000000003ffc7ffffffffffffffffffffffffffffffffffffffa",
  "0003fffffffffffffffffc0003f000001f8000000000007ff87fffffffffffffffffffffffffffffffff9cff80",
  "0001ffff3ffffffffffffc0003fc0000038000000000007ffc3ffffffffffffffffffffffffffffffffe03fe00",
  "00003fcc00fffffffffff80003fe3000000000000000007ffc06ffffffffffffffffffffffffffffff9e0e0000",
  "000001c0003ffffffffffe0003ff78000000000000018039f80fffffffffffffffffffffffffffff80001c0000",
  "000003700003fffffffffe0001fffc00000000000003c002f82fffffffffffffffffffffffffffff00007e0000",
  "00000c000000fffffffffff001fffc00000000000003800ef07ffffffffffffffffffffffffffffc0000fe0000",
  "000060000000fffffffffffc03ffff00000000000003c00dc07ffffffffffffffffffffffffffff00001fc0000",
  "0001000000007fffffffffffcfffffe000000000001ce0040efffffffffffffffffffffffffffff80000f80000",
  "0000000000011fffffffffffc7fffff000000000001c701fffffffffffffffffffffffffffffffffa000f00000",
  "0000000000000fffffffffffc7fffff0000000000018fcffffffffffffffffffffffffffffffffffa000c00000",
  "0000000000000ffffffffffff7ffffe8000000000000f8ffffffffffffffffffffffffffffffffffa000400000",
  "0000000000000bffffffffffffffff3000000000000187ffffffffffffffffffffffffffffffffffb000000000",
  "00000000000006ffffffffffffff8c340000000000003fffffffffffffffffffffffffffffffffff3000000000",
  "000000000000007ffffffffffffee07e000000000001ffffffffffffffffffffffffffffffffffff2000000000",
  "00000000000000bfffffffffffffe00a0000000000007ffffffffffffffffffffffffffffffffffe2000000000",
  "00000000000000ffffffffffffffe9000000000000003fffffffee3ffc7ffffffffffffffffffffc3000000000",
  "00000000000000fffffffffffffffe000000000000001fffbfffc67ff07ffffffffffffffffffff80000000000",
  "00000000000000ffffffffffffff30000000000000001fff1fff803fe3fffffffffffffffffffff02000000000",
  "00000000000000fffffffffffffc000000000000000e3fe3cfff000ff1ffffffffffffffffffffe07800000000",
  "00000000000000fffffffffffff8000000000000001ffe01c3ff0003f07ffffffffffffffffffe00f000000000",
  "00000000000000fffffffffffff8000000000000001ffc00f1ff0f87f83ffffffffffffffffffc000000000000",
  "00000000000000ffffffffffffc0000000000000001ff80c1df27ffffc7ffffffffffffffffbf800c000000000",
  "00000000000000ffffffffffffc0000000000000001ff00c08e3fffff87fffffffffffffffe27000c000000000",
  "000000000000007fffffffffff80000000000000001ff0000071fffff83fffffffffffffffc070008000000000",
  "000000000000007fffffffffff00000000000000001fe0006061fffffc3fffffffffffffffec38038000000000",
  "000000000000003fffffffffff00000000000000000207fe00206cfffffffffffffffffffff8380f8000000000",
  "000000000000001fffffffffff0000000000000000023ffe000000fffffffffffffffffffff0187f8000000000",
  "000000000000000ffffffffffe000000000000000007fffc000000fffffffffffffffffffff021d80000000000",
  "0000000000000003fffffffff800000000000000000ffffe000001fffffffffffffffffffff803c00000000000",
  "0000000000000001fffffffff000000000000000001fffffe06001fffffffffffffffffffff803000000000000",
  "0000000000000001bfffffffe000000000000000003ffffff0fe21fffffffffffffffffffffc02000000000000",
  "00000000000000009fffffffe000000000000000003ffffffefffffffffffffffffffffffff800000000000000",
  "00000000000000004ffff8606000000000000000003ffffffffff7fff3fffffffffffffffffc00000000000000",
  "00000000000000002ffff0006000000000000000007ffffffffffdfff1fffffffffffffffffc00000000000000",
  "000000000000000077ffe000700000000000000001fffffffffff8fff87ffffffffffffffff800000000000000",
  "000000000000000011ffe000340000000000000003fffffffffffcfffc07fffffffffffffff000000000000000",
  "000000000000000009ffe000100000000000000007fffffffffffe7ffd01ffffffffffffffe000000000000000",
  "000000000000000008ffc000000000000000000007fffffffffffe7ffe3801ffffffffffffe400000000000000",
  "0000000000000000007fc00000000000000000000fffffffffffff1ffffe00ffffffffffff8800000000000000",
  "0000000000000000003fc000b8000000000000000fffffffffffff1fffff003ffffefffffe0800000000000000",
  "0000000000000000001fe00006000000000000001fffffffffffff9ffffe003fffe0ffff600000000000000000",
  "0000000000000000003fe03801800000000000000fffffffffffff8ffffe0007ffe07ffe000000000000000000",
  "0000008000000000001ff078001c0000000000000fffffffffffff87fffc0007ff803ffc600000000000000000",
  "0000000000000000000ff9f0003f4000000000000fffffffffffffc7fff80007ff003ffc400000000000000000",
  "00000000000000000001fff000000000000000000fffffffffffffe3ffe00007fe003ffe000c00000000000000",
  "000000000000000000007ff000000000000000001fffffffffffffe1ff800007fc003fff000c00000000000000",
  "0000000000000000000001ff00000000000000001ffffffffffffff1ff000003f00003ff800c00000000000000",
  "0000000000000000000000ff80000000000000001ffffffffffffff9f8000003f00003ff800c00000000000000",
  "00000000000000000000003f00000000000000001ffffffffffffffde0000001f00003ff800300000000000000",
  "00000000000000000000000780000000000000001ffffffffffffffe00000001f000033f800080000000000000",
  "00000000000000000000000300100000000000000ffffffffffffffe06000000f000011f800240000000000000",
  "00000000000000000000000380f7ca000000000007ffffffffffffff7e000000f000020e001000000000000000",
  "000000000000000000000000c8f7fe000000000003fffffffffffffffe000000e8000204002040000000000000",
  "000000000000000000000000f3ffff000000000001fffffffffffffffc00000048000300000140000000000000",
  "00000000000000000000000013ffff800000000001fffffffffffffffc0000000c0001000002e0000000000000",
  "00000000000000000000000001ffffc000000000007ffffffffffffff80000000c0000c000c080000000000000",
  "00000000000000000000000003fffffe00000000003ff07ffffffffff8000000000000e000e000000000000000",
  "00000000000000000000000001ffffff000000000008003ffffffffff000000000000c6003e000000000000000",
  "00000000000000000000000001ffffff8000000000000003ffffffffe000000000000660078000000000000000",
  "00000000000000000000000007ffffff8000000000000003ffffffffc0000000000003301fc000000000000000",
  "00000000000000000000000007ffffffc000000000000007ffffffff80000000000001d07fc008000000000000",
  "0000000000000000000000000fffffffc000000000000007fffffffe00000000000001e07fcf08000000000000",
  "0000000000000000000000000fffffffe000000000000007fffffffc00000000000000f07fc000800000000000",
  "0000000000000000000000001ffffffffe00000000000007fffffffc00000000000000703f9c01c00000000000",
  "0000000000000000000000001ffffffffe80000000000003fffffff8000000000000007c3f9c004f0000000000",
  "0000000000000000000000000ffffffffff8000000000001fffffff0000000000000003c0314227fe000000000",
  "0000000000000000000000001ffffffffffc000000000001ffffffe0000000000000001c0002000ff800000000",
  "0000000000000000000000001fffffffffff800000000000ffffffe0000000000000000c00020023fcb0000000",
  "0000000000000000000000001fffffffffff800000000000ffffffe0000000000000000380000023ff01000000",
  "0000000000000000000000000fffffffffff8000000000007fffffe00000000000000001f8000003fe00200000",
  "00000000000000000000000007ffffffffff8000000000007fffffe00000000000000000026a2000e300000000",
  "00000000000000000000000007ffffffffff0000000000007ffffff000000000000000000010800001800c0000",
  "00000000000000000000000003ffffffffff0000000000007ffffff00000000000000000000000000020000000",
  "00000000000000000000000001fffffffffe0000000000003ffffff00000000000000000000000802000000000",
  "00000000000000000000000001fffffffffc0000000000007ffffff80400000000000000000001f82000000000",
  "00000000000000000000000000fffffffff80000000000007ffffff80400000000000000000003f03000000000",
  "00000000000000000000000000fffffffff8000000000000fffffff80c00000000000000000037f03800000000",
  "000000000000000000000000007ffffffff8000000000000fffffff01c000000000000000000fff03800000000",
  "000000000000000000000000001ffffffff8000000000000fffffff0fc000000000000000000fffc7c00001001",
  "0000000000000000000000000007fffffff8000000000000ffffffc0f8000000000000000003ffff7c00000002",
  "0000000000000000000000000003fffffff0000000000000ffffff00f8000000000000000003fffffc00000000",
  "0000000000000000000000000003fffffff00000000000007ffffe00f8000000000000000007fffffe00000000",
  "0000000000000000000000000003fffffff00000000000007ffffe00f800000000000000003fffffff80008000",
  "0000000000000000000000000003ffffffe00000000000003ffffe01f00000000000000001ffffffff80004000",
  "0000000000000000000000000003ffffffc00000000000003fffff01f00000000000000003ffffffffc0000000",
  "0000000000000000000000000003fffffe000000000000003ffffe00f00000000000000003ffffffffe0000000",
  "0000000000000000000000000007fffff8000000000000001ffffe00e00000000000000007fffffffff0000000",
  "0000000000000000000000000007fffff0000000000000001ffff800400000000000000003fffffffff8000000",
  "0000000000000000000000000007ffffe0000000000000001ffff800000000000000000007fffffffff8000000",
  "0000000000000000000000000007ffffe0000000000000001ffff800000000000000000003fffffffff8000000",
  "0000000000000000000000000007ffffe0000000000000000ffff000000000000000000001fffffffffc000000",
  "0000000000000000000000000007ffffc00000000000000007ffe000000000000000000001fffffffff8000000",
  "000000000000000000000000000fffffc00000000000000007ffe000000000000000000001fffffffff8000000",
  "000000000000000000000000000fffff800000000000000003ffc000000000000000000000fffffffff8000000",
  "0000000000000000000000000007ffff000000000000000003ff8000000000000000000000ffc03ffff0000000",
  "000000000000000000000000000ffffe000000000000000003fe0000000000000000000001ff001bffe0000000",
  "000000000000000000000000000fffdc000000000000000001800000000000000000000000e00017ffe0000000",
  "000000000000000000000000001fffe0000000000000000000000000000000000000000000000003ffc0000040",
  "000000000000000000000000001fffe0000000000000000000000000000000000000000000000000ffc0000020",
  "000000000000000000000000003fffe0000000000000000000000000000000000000000000000000ffc0000010",
  "000000000000000000000000001fff80000000000000000000000000000000000000000000000000160000001c",
  "000000000000000000000000001ffc000000000000000000000000000000000000000000000000000000000038",
  "000000000000000000000000003ffc000000000000000000000000000000000000000000000000000000000018",
  "000000000000000000000000003fe00000000000000000000000000000000000000000000000000007000000d0",
  "000000000000000000000000003ff80000000000000000000000000000000000000000000000000007000001c0",
  "000000000000000000000000001fe0000000000000000000000000000000000000000000000000000200000380",
  "000000000000000000000000003fe0000000000000000000000000000000000000000000000000000000000e00",
  "000000000000000000000000007f80000000000000000000000000000000000000000000000000000000001e00",
  "000000000000000000000000007f80000000000000000000000000000000000000000000000000000000000c00",
  "000000000000000000000000007fc0000000000000000000000000000000000000000000000000000000000000",
  "00000000000000000000000000ff80000000000000000000000000000000000000000000000000000000000000",
  "00000000000000000000000000ff00000000000000000000000000000000004000000000000000000000000000",
  "000000000000000000000000007e00000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000007e01c00000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000003c00000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000003f00000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000fc0000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000000600000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000002000000000000000000000000000000000000000000000000000000000000",
  "000000000000000000000000000008000000000000000000000000000000000000000000000000100000000000",
  "0000000000000000000000000000700000000000000000000000000001f80000000000781e0003f00000000000",
  "0000000000000000000000000000e0000000000000000000000000000fff000003fffffffffffffffc00000000",
  "0000000000000000000000000000e000000000000000000000000001ffffff801fffffffffffffffffc0000000",
  "000000000000000000000000000cf800000000000000000000000fcfffffffc07fffffffffffffffffffc00000",
  "000000000000000000000000000efc00000000000000003cffcfffffffffff07fffffffffffffffffffff80000",
  "000000000000000000000000007f7e00000000000067ffffffffffffffffff0ffffffffffffffffffffffffe00",
  "00000000000000000000000000007e000000000001fffffffffffffffffffffffffffffffffffffffffffffe00",
  "00000000000006600007c7fe1c1ffe00000000000ffffffffffffffffffffffffffffffffffffffffffffff800",
  "00000000000ffdcfe801fffffffff800000000000fffffffffffffffffffffffffffffffffffffffffffffc000",
  "000000003fffffffffffffffffffe000000000007fffffffffffffffffffffffffffffffffffffffffffff0000",
  "000000003ffffffffffffffffffc0000000000ffffffffffffffffffffffffffffffffffffffffffffffff0000",
  "000003ffffffffffffffffffff80000000000fffffffffffffffffffffffffffffffffffffffffffffffff0000",
  "0000e1fffffffffffffffffffc0000001f00ffffffffffffffffffffffffffffffffffffffffffffffffffe000",
  "00003801fffffffffffffffffe0000007f8003fffffffffffffffffffffffffffffffffffffffffffffff80000",
  "000000007fffffffffffffffffe03f03fc0003fffffffffffffffffffffffffffffffffffffffffffffff00000",
  "0000007fffffffffffffffffffffe000001ffffffffffffffffffffffffffffffffffffffffffffffffff80000",
  "0000001fffffffffffffffffffffff87ffffffffffffffffffffffffffffffffffffffffffffffffffffff0000",
  "0000003ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff800",
  "fbf800007ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffc",
  "fffffffeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
  "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
  "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
  "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
  "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
];
const weatherWidget = (() => {
  const storage = "visor.weather.1";
  const css = el(
    "style",
    `
    .wx-panel{display:grid;gap:8px;width:100%;min-width:0;font:12px/1.26 ui-monospace,monospace;text-align:left}
    .wx-panel .wx-main{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    .wx-panel .wx-copy{min-width:0;flex:1 1 88px;overflow-wrap:anywhere;letter-spacing:0}
    .wx-panel .wx-city{max-width:100%;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .wx-panel .wx-now{font:600 26px/1.2 ui-monospace,monospace;letter-spacing:-1px;margin:3px 0}
    .wx-panel .wx-grid{font:9.5px/1 monospace;color:var(--accent,currentColor);margin:0;letter-spacing:0;white-space:pre;overflow:hidden;flex:none;max-width:100%;text-align:left}
    .wx-panel .wx-grid i{font-style:normal;opacity:.32}
    .wx-panel .wx-grid span{background:#ffcf61;color:#091417;font-weight:bold;box-shadow:0 0 0 1px #091417,0 0 0 2px #ffcf61;position:relative;z-index:1}
    .wx-panel .wx-grid{padding:3px 1px}
    .wx-panel .wx-grid b{font-weight:bold;opacity:.96}
    .wx-panel .wx-days{display:grid;grid-template-columns:repeat(auto-fit,minmax(52px,1fr));gap:5px}
    .wx-panel .wx-days div{padding:5px 0 2px;border-top:1px solid currentColor;font-size:12px;font-weight:600}
    .wx-panel .wx-days span,.wx-panel .wx-info{font-size:11px;font-weight:400;opacity:.78;display:block;letter-spacing:0}
    .tile:not(.wide) .wx-panel .wx-grid{font-size:7px}
    .wx-panel .wx-hint{font-weight:600;margin:6px 0}
    .wx-panel .wx-error{font-size:12px;font-weight:600}
    #sheet .wx-panel .wx-grid{font-size:min(3vw,12px);align-self:center}
    #sheet .wx-panel .wx-main{flex-direction:column;align-items:stretch}
    #sheet .wx-panel .wx-copy{flex:auto}
  `,
  );
  document.head.append(css);
  let busy = false,
    fault = "",
    result = null,
    point = null,
    query = "";
  const errors = {
    city: tr("City not found. Check the spelling"),
    location: tr("Location unavailable. Enter a city"),
    denied: tr("Location access denied. Enter a city"),
    offline: tr("Weather service unavailable. Try again later"),
  };
  function land(x, y) {
    const row = forecastLand[y];
    if (!row) return false;
    const column = (x + 360) % 360;
    return !!(parseInt(row[column >> 2], 16) & (8 >> (column % 4)));
  }
  function map(large) {
    const node = el("pre", null, "wx-grid");
    node.setAttribute("aria-hidden", "true");
    const width = large ? 37 : 33,
      height = large ? 13 : 11;
    const dx = point ? (large ? 1 : 3) : 360 / width;
    const dy = point ? (large ? 2 : 5) : 155 / height;
    const top = point
      ? Math.min(179 - (height - 1) * dy, Math.max(0, 90 - point.lat - (height >> 1) * dy))
      : 8;
    const left = point ? point.lon + 180 - (width >> 1) * dx : dx / 2;
    const marker = point ? Math.min(height - 1, Math.max(0, Math.round((90 - point.lat - top) / dy))) : -1;
    let text = "",
      active = "";
    const put = (letter, tag) => {
      if (tag !== active && text) {
        node.append(el(active, text));
        text = "";
      }
      active = tag;
      text += letter;
    };
    for (let i = 0; i < height; i++) {
      if (i) put("\n", "i");
      for (let j = 0; j < width; j++) {
        const x = Math.floor(left + j * dx),
          y = Math.floor(top + i * dy);
        if (i === marker && j === width >> 1) {
          put("@", "span");
        } else if (land(x, y)) {
          put(land(x - 1, y) && land(x + 1, y) && land(x, y - 1) && land(x, y + 1) ? "#" : "+", "b");
        } else put(i % 3 === 1 && j % 4 === 3 ? ":" : ".", "i");
      }
    }
    if (text) node.append(el(active, text));
    return node;
  }
  function validate(data) {
    const { name, current, daily } = data;
    if (
      typeof name !== "string" ||
      name.length > 128 ||
      typeof current.time !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(current.time)
    )
      throw Error("time");
    const temp = (x) => {
      if (!Number.isFinite(x) || Math.abs(x) > 100) throw Error("temperature");
      return Math.round(x);
    };
    const code = (x) => {
      if (!Number.isInteger(x) || x < 0 || x > 99) throw Error("code");
      return x;
    };
    if (
      !Array.isArray(daily.time) ||
      daily.time.length !== 4 ||
      daily.time.some((s) => typeof s !== "string" || s.length !== 10 || !Number.isFinite(Date.parse(s))) ||
      daily.time[0] !== current.time.slice(0, 10)
    )
      throw Error("days");
    const values = (key) => {
      const list = daily[key];
      if (!Array.isArray(list) || list.length !== 4) throw Error("count");
      return list.map(key === "weather_code" ? code : temp);
    };
    return {
      name,
      current: {
        time: current.time,
        weather_code: code(current.weather_code),
        temperature_2m: temp(current.temperature_2m),
      },
      daily: {
        time: daily.time.slice(),
        temperature_2m_min: values("temperature_2m_min"),
        temperature_2m_max: values("temperature_2m_max"),
        weather_code: values("weather_code"),
      },
    };
  }
  try {
    const stored = JSON.parse(localStorage.getItem(storage));
    if (stored) result = validate(stored);
  } catch (e) {}
  function weather(code) {
    if (code === 0) return tr("Clear");
    if (code <= 2) return tr("Partly cloudy");
    if (code === 3) return tr("Cloudy");
    if (code === 45 || code === 48) return tr("Fog");
    if (code >= 51 && code <= 57) return tr("Drizzle");
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return tr("Snow");
    if (code >= 95) return tr("Thunderstorm");
    if (code >= 80 && code <= 82) return tr("Showers");
    if (code >= 61 && code <= 67) return tr("Rain");
    return tr("Weather");
  }
  function render(tile, large = false) {
    const wrap = el("div", null, "wx-panel"),
      head = el("div", null, "wx-main"),
      copy = el("div", null, "wx-copy");
    if (result) {
      const c = result.current;
      copy.append(
        el("div", result.name || tr("My location"), "wx-city"),
        el("div", c.temperature_2m + "°C", "wx-now"),
        el("div", weather(c.weather_code)),
      );
    } else
      copy.append(
        el("div", busy ? tr("Fetching forecast…") : tr("Choose city"), "wx-hint"),
        el("div", tr("4-day forecast"), "wx-info"),
      );
    head.append(copy, map(large));
    wrap.append(head);
    if (result) {
      const d = result.daily,
        days = el("div", null, "wx-days");
      d.time.forEach((s, i) => {
        const date = new Date(s + "T12:00:00Z");
        const day = el("div");
        day.append(
          el(
            "span",
            date.toLocaleDateString(displayLocale, { weekday: "short", timeZone: "UTC" }).toUpperCase() +
              " " +
              s.slice(-2),
          ),
          el("b", d.temperature_2m_max[i] + "°"),
          el("span", d.temperature_2m_min[i] + "°"),
        );
        if (large) day.append(el("span", weather(d.weather_code[i])));
        days.append(day);
      });
      if(typeof instrumentChart==="function")wrap.append(instrumentChart({kind:"trend",title:tr("Four days of highs and lows"),values:d.temperature_2m_max,low:d.temperature_2m_min,unit:"°C"}));
      wrap.append(days);
      const time = result.current.time;
      wrap.append(
        el(
          "div",
          tr("Snapshot ") +
            time.slice(8, 10) +
            "." +
            time.slice(5, 7) +
            "." +
            time.slice(2, 4) +
            " " +
            time.slice(11) +
            " · Open-Meteo",
          "wx-info",
        ),
      );
    }
    if (large)
      wrap.append(
        el(
          "div",
          point ? tr("@ Approximate location · Natural Earth") : tr("World map · Natural Earth"),
          "wx-info",
        ),
      );
    if (fault) wrap.append(el("div", fault, "wx-error"));
    if (busy && result) wrap.append(el("div", tr("Updating…"), "wx-info"));
    tile.append(wrap);
  }
  function validPoint(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw Error("point");
    return { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 };
  }
  function receive(raw, error) {
    if (!busy) return;
    busy = false;
    try {
      if (error) throw Error();
      const data = JSON.parse(raw),
        safe = validate(data);
      point = validPoint(data.lat, data.lon);
      result = safe;
      window.visorBeacon?.emit("ok", "Weather");
      try {
        localStorage.setItem(storage, JSON.stringify(safe));
      } catch (e) {
        say(tr("Forecast available until you close the app"));
      }
    } catch (e) {
      fault = errors[error] || errors.offline;
      window.visorBeacon?.emit("warn", "Weather");
    }
    draw();
    if (fault) say(fault);
  }
  async function get(url) {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const body = await response.text();
      if (body.length > 32768) throw Error();
      return JSON.parse(body);
    } finally {
      clearTimeout(timer);
    }
  }
  async function request(city) {
    if (busy) return;
    query = city;
    busy = true;
    window.visorBeacon?.emit("busy", "Weather");
    fault = "";
    hide();
    draw();
    try {
      if (bridge) {
        bridge.forecast(city);
        return;
      }
      let name = "",
        position;
      if (city) {
        const data = await get(
          "https://geocoding-api.open-meteo.com/v1/search?count=1&language=" + language + "&name=" +
            encodeURIComponent(city),
        );
        const first = data.results?.[0];
        if (!first) return receive(null, "city");
        name = first.name + " " + (first.country_code || "");
        position = validPoint(first.latitude, first.longitude);
      } else {
        if (!navigator.geolocation) return receive(null, "location");
        try {
          const fix = await new Promise((ok, fail) =>
            navigator.geolocation.getCurrentPosition(ok, fail, {
              timeout: 15000,
              enableHighAccuracy: false,
              maximumAge: 0,
            }),
          );
          position = validPoint(fix.coords.latitude, fix.coords.longitude);
        } catch (e) {
          return receive(null, e.code === 1 ? "denied" : "location");
        }
      }
      const data = await get(
        "https://api.open-meteo.com/v1/forecast?latitude=" +
          position.lat +
          "&longitude=" +
          position.lon +
          "&current=temperature_2m,weather_code" +
          "&daily=temperature_2m_min,temperature_2m_max,weather_code&forecast_days=4&timezone=auto",
      );
      receive(JSON.stringify({ ...position, name, current: data.current, daily: data.daily }), "");
    } catch (e) {
      receive(null, "offline");
    }
  }
  function open() {
    if (busy) return say(tr("Getting forecast"));
    const elements = [];
    if (result) {
      const panel = el("div");
      render(panel, true);
      elements.push(panel);
    }
    if (fault && !result) elements.push(el("p", fault));
    const input = field(tr("City"), "wx-city", query || (result?.name || "").replace(/ [A-Z]{2}$/, ""));
    input.querySelector("input").placeholder = tr("Try Warsaw");
    elements.push(
      input,
      el(
        "p",
        tr("Open-Meteo receives the city name and coordinates. For nearby weather we request your location once and send only coordinates rounded to 0.1°."),
      ),
      btn(
        tr("Show forecast"),
        () => {
          const value = document.getElementById("wx-city").value.trim();
          if (value.length < 2) return say(tr("Enter a city name"));
          request(value);
        },
        null,
        "go",
      ),
      btn(tr("Use my location"), () => request("")),
      el(
        "p",
        tr("Tap to refresh. Times are local to the selected place. The map marker lasts until you close the app. Data from Open-Meteo, GeoNames and Natural Earth."),
      ),
    );
    if (result)
      elements.push(
        btn(
          tr("Clear forecast"),
          () => {
            result = null;
            point = null;
            fault = "";
            query = "";
            try {
              localStorage.removeItem(storage);
            } catch (e) {
              say(tr("Could not clear the saved forecast"));
            }
            hide();
            draw();
          },
          null,
          "danger",
        ),
      );
    sheet(tr("Weather"), ...elements);
  }
  return { render, open, receive };
})();
function forecastCard(element) {
  weatherWidget.render(element);
}
function forecastOpen() {
  weatherWidget.open();
}
function forecastReceive(raw, error) {
  weatherWidget.receive(raw, error);
}
