const assert = require("node:assert/strict");
const {webkit} = require("playwright");
const {pathToFileURL} = require("node:url");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN} : {});
  try {
    const p = await b.newPage({viewport:{width:360,height:720}});
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(7500);
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await p.waitForSelector("#startup[hidden]", {state:"attached"});
    const travel = n => p.evaluate(n => {
      switchPage(n);
      return state.active;
    },n);
    assert.equal(await travel(1),1);
    assert.equal(await p.getAttribute("#home","data-travel"),"forward");
    assert.equal(await travel(0),0);
    assert.equal(await p.getAttribute("#home","data-travel"),"back");
    assert.equal(await p.locator("#pages .sel[aria-current=page]").count(),1);
    const traces = await p.evaluate(() => {
      const canvas = document.createElement("canvas");
      const frame = age => {
        visorSignal.render(canvas, 1000, false, false, Infinity, age);
        const data = canvas.getContext("2d").getImageData(0,0,128,128).data;
        return Array.from(data).reduce((a,v,i) => a + v * (1 + (i >> 9)),0);
      };
      return ["warn","ok","busy"].map(mode => {
        visorBeacon.emit(mode,"Weather");
        return [frame(90),frame(360),frame(550),frame(800)];
      });
    });
    for (const [early,late] of traces) assert.notEqual(early,late);
    for (const values of traces.slice(0,2)) assert.equal(values[2],values[3]);
    await p.evaluate(()=>agentOpen());
    await p.locator("#agentRequest").focus();
    const animation = () => p.locator("#agentRequest").evaluate(n=>getComputedStyle(n).animationName);
    assert.equal(await animation(),"prompt-in");
    await p.emulateMedia({reducedMotion:"reduce"});
    assert.equal(await animation(),"none");
    await p.emulateMedia({reducedMotion:"no-preference"});
    await p.evaluate(()=>{
      telemetryRead = () => ({battery:15,charging:false});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await p.locator("#home[data-reserve]").count(),1);
    assert.equal(await animation(),"none");
    await p.evaluate(()=>{
      telemetryRead = () => ({battery:15,charging:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await p.locator("#home[data-reserve]").count(),0);
    assert.deepEqual(errors,[]);
    console.log("PASS directional desk motion, result and activity traces, input focus, reserve and reduced motion");
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1});
