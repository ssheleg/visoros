const assert = require("node:assert/strict");
const {webkit} = require("playwright");
const {pathToFileURL} = require("node:url");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN} : {});
  try {
    const p = await b.newPage({viewport:{width:320,height:640}, reducedMotion:"reduce"});
    const errors = [];
    p.on("pageerror",err=>errors.push(err.message));
    p.setDefaultTimeout(4500);
    const start = Date.UTC(2026,1,1,10);
    const ready = () => p.waitForSelector("#startup[hidden]",{state:"attached"});
    const time = async s => {
      await p.clock.setFixedTime(new Date(start + s * 1000));
      await p.evaluate(()=>visorFocus.refresh());
    };
    const open = () => p.evaluate(()=>visorFocus.open());
    const press = name => p.locator("#body").getByRole("button",{name,exact:true}).click();
    const label = () => p.locator("#body .focus-time").innerText();
    await p.clock.setFixedTime(new Date(start));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await ready();
    await open();
    assert.equal(await label(),"25:00");
    await press("5 min"); await press("Start");
    assert.ok(await p.locator("#focusPresets button").first().isDisabled());
    await time(10);
    assert.equal(await label(),"04:50");
    await press("Pause");
    await time(200);
    assert.equal(await label(),"04:50");
    await press("Resume");
    await p.reload(); await ready(); await time(210); await open();
    assert.equal(await label(),"04:40");
    assert.ok(await p.evaluate(()=>$("sheet").scrollWidth <= $("sheet").clientWidth));
    await p.evaluate(()=>{
      hide();
      const tiles = ["tile dark","tile mint wide"].map(cls=>{
        const tile = btn("Focus",visorFocus.open,null,cls,true);
        visorFocus.card(tile);
        return tile;
      });
      $("grid").replaceChildren(...tiles);
      visorFocus.refresh();
    });
    assert.deepEqual(await p.locator("#grid .focus-time").allTextContents(),["04:40","04:40"]);
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll("#grid .focus-meter")].every(t=>t.scrollWidth<=t.clientWidth)));
    await time(490);
    await open();
    assert.equal(await label(),"00:00");
    await press("Start again"); await time(495); await press("Reset");
    assert.equal(await label(),"05:00");
    await p.evaluate(()=>localStorage.setItem("visor.language.1","ru"));
    await p.reload(); await ready(); await open();
    await press("15 мин"); await press("Старт");
    assert.equal(await label(),"15:00");
    await p.evaluate(()=>localStorage.setItem("visor.focus.1","{}"));
    await p.reload(); await ready(); await open();
    assert.ok(await p.locator("#focusToggle").isDisabled());
    await press("Сбросить");
    assert.equal(await label(),"25:00");
    assert.deepEqual(errors,[]);
    console.log("PASS focus preset, pause, recovery, shared views, expiry, reset, RU and malformed storage");
  } finally {await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
