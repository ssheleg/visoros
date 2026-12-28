const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const code = fs.readFileSync(path.resolve(__dirname, "../signal.js"), "utf8");
const fixture = [
  [12, 4, 12, 34, 56, 1],
  [28, 4, 14, 36, 58, 1],
  [60, 33, 5, 6, 7, 4],
  [30, 45, 70, 71, 72, 1],
  [10, 78, 80, 81, 82, 1],
  [124, 101, 90, 91, 92, 1],
];
const pack = { points: Buffer.from(fixture.flat()).toString("base64"), seed: 42 };
let pixels,
  clock = 0,
  calm = false,
  reduced = false;
const queue = new Map();
let serial = 0;
function advance(ms) {
  const limit = clock + ms;
  while (queue.size) {
    const [id, job] = [...queue].sort((a, b) => a[1].time - b[1].time)[0];
    if (job.time > limit) break;
    queue.delete(id);
    clock = job.time;
    job.fn();
  }
  clock = limit;
}
const env = vm.createContext({
  ownerPack: pack,
  atob,
  performance: { now: () => clock },
  setTimeout: (fn, delay) => {
    queue.set(++serial, { fn, time: clock + delay });
    return serial;
  },
  clearTimeout: (id) => queue.delete(id),
  matchMedia: () => ({ matches: reduced }),
});
vm.runInContext(code, env);
const canvas = {
  style: { width: "72px" },
  closest: () => calm,
  getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: (im) => {
      pixels = im.data;
    },
  }),
};
const frame = (time, boot = true) => env.signalFrame(canvas, time, boot);
const xy = (x, y) => (y * 128 + x) * 4;
const alive = (x, y) => pixels[xy(x, y) + 3] === 255;
const positions = (y) => Array.from({ length: 128 }, (_, x) => x).filter((x) => alive(x, y));
const snap = () => Buffer.from(pixels);
frame(49);
assert.equal(canvas.width, 128);
assert.equal(canvas.height, 128);
assert.equal(canvas.style.width, "72px");
assert(!pixels.some(Boolean));
frame(50);
assert(!pixels.some(Boolean));
frame(75);
const shifted = positions(4);
assert.equal(shifted.length, 2);
assert([16, 112].includes(shifted[1] - shifted[0]));
assert(!alive(10, 78));
frame(325);
for (const row of [55, 61, 67]) assert.equal(positions(row).length, 128);
assert(alive(12, 4));
assert(!alive(60, 33));
assert(!alive(10, 78));
const slabs = new Set();
for (const t of [600, 640, 680]) {
  frame(t);
  const bytes = snap();
  for (const x of positions(4)) assert([12, 28].includes(x % 32));
  assert.equal(positions(33).length, 0);
  assert(positions(101).every((x) => x === 124));
  slabs.add(positions(4).join() + "/" + positions(45).join() + "/" + positions(78).join());
  frame(t + 39);
  assert(bytes.equals(snap()));
}
assert.equal(slabs.size, 3);
for (const [time, lit] of [
  [720, true],
  [779, true],
  [780, false],
  [839, false],
  [840, true],
  [1500, true],
]) {
  frame(time);
  assert.equal(alive(60, 33), lit);
}
const still = snap();
for (const [x, y, r, g, b] of fixture)
  assert.deepEqual([...pixels.slice(xy(x, y), xy(x, y) + 4)], [r, g, b, 255]);
frame(3000, false);
assert(pixels[xy(12, 4)] < 12);
let blink, band, loss;
for (let t = 0; t <= 121000; t += 20) {
  frame(t, false);
  if (!blink && !alive(60, 33)) blink = t;
  if (!band) for (let y = 0; y < 128; y++) if (alive(0, y)) band = t;
  if (!loss && t >= 60000 && !alive(12, 4) && positions(4).length === 2 && positions(4)[0] >= 44) loss = t;
}
assert(blink >= 5000 && blink <= 9000);
assert(band >= 18000 && band <= 31000);
assert(loss >= 60000 && loss <= 121000);
frame(blink, false);
assert(!alive(60, 33));
frame(blink + 120, false);
assert(alive(60, 33));
frame(325);
const mid = snap();
frame(0);
frame(325);
assert(mid.equals(snap()));
let completed = 0;
const start = () => env.signalStart(canvas, { done: () => completed++ });
start();
advance(1499);
assert.equal(completed, 0);
advance(1);
assert.equal(completed, 1);
assert(still.equals(snap()));
const cancel = start();
cancel();
cancel();
advance(2000);
assert.equal(completed, 1);
calm = true;
start();
assert(still.equals(snap()));
advance(1500);
assert.equal(completed, 2);
calm = false;
reduced = true;
const stop = env.signalStart(canvas, { boot: false });
assert(still.equals(snap()));
assert.equal(queue.size, 0);
stop();
reduced = false;
const stopRest = env.signalStart(canvas, { boot: false });
advance(7200);
assert(queue.size > 0);
stopRest();
assert.equal(queue.size, 0);
const home = {dataset:{}};
env.document = {getElementById: () => home};
pack.points = Buffer.from([[20, 58, 12, 14, 16, 3], [24, 50, 11, 12, 13, 4],
  [26, 106, 19, 20, 21, 5]].flat()).toString("base64");
const rgb = (x,y) => Array.from(pixels.slice(xy(x,y),xy(x,y)+3));
for (const [mode,x,y,color] of [["busy",20,58,[182,255,46]],["ok",24,50,[182,255,46]],
  ["warn",26,106,[255,32,149]],["idle",26,106,[19,20,21]]]) {
  home.dataset.beacon = mode;
  frame(0, false);
  assert.deepEqual(rgb(x,y), color);
}
vm.runInContext("visorSignal.render",env)(canvas, 0, false, false, 90);
assert.equal(positions(55).length,128);
vm.runInContext("visorSignal.render",env)(canvas, 0, false, false, 180);
assert.equal(positions(55).length,0);
pack.points = "invalid?";
frame(325);
assert(!pixels.some(Boolean));
console.log(
  "PASS: synthetic signal timing, whole rows, clipped slabs, flash, seeded idle, reduced motion and cancellation",
);
