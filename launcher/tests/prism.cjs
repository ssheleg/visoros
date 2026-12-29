const assert = require("node:assert/strict");
const {webkit} = require("playwright");
const {pathToFileURL} = require("node:url");
(async()=>{
  const browser=await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN}:{});
  try {
    const p=await browser.newPage({viewport:{width:320,height:640},reducedMotion:"reduce"});
    p.setDefaultTimeout(4500);
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    const ready=()=>p.waitForSelector("#startup[hidden]",{state:"attached"});
    const open=()=>p.evaluate(()=>visorPrism.open());
    const snapshot=()=>p.evaluate(()=>[state.tone,$("home").dataset.tone,localStorage.getItem("visor1")]);
    const ink=selector=>p.locator(selector).evaluate(el=>getComputedStyle(el).getPropertyValue("--mint").trim());
    const choose=k=>p.locator(".prism-grid [data-tone="+k+"]").click();
    const apply=()=>p.getByRole("button",{name:"Apply to all desks",exact:true}).click();
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);await ready();
    const initial=await snapshot();
    assert.equal(initial[0],"forest");
    await open();
    const palette=new Set();
    for(const k of ["forest","dawn","plum","ice","rose","amber"]){
      await choose(k);
      assert.equal(await p.locator(".prism-grid [aria-pressed=true]").getAttribute("data-tone"),k);
      palette.add(await ink(".prism"));
      assert.deepEqual(await snapshot(),initial);
      assert(await p.evaluate(()=>["sheet","body"].every(id=>$(id).scrollWidth<=$(id).clientWidth+1)));
    }
    assert.equal(palette.size,6);
    assert.equal(await p.locator(".prism").evaluate(el=>getComputedStyle(el).transitionDuration),"0s");
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+"/Colors.png"});
    await p.getByRole("button",{name:"Cancel",exact:true}).click();
    assert.deepEqual(await snapshot(),initial);
    await open();await choose("ice");
    const color=await ink(".prism");
    await apply();await p.reload();await ready();
    assert.deepEqual((await snapshot()).slice(0,2),["ice","ice"]);
    assert.equal(await ink("#home"),color);
    await open();await choose("rose");
    const last=await snapshot();
    await p.evaluate(()=>Storage.prototype.setItem=()=>{throw new Error("full")});
    await apply();
    assert.deepEqual(await snapshot(),last);
    await p.reload();await ready();await open();await choose("plum");
    await p.evaluate(()=>localStorage.setItem("visor1","changed"));
    await apply();
    assert.deepEqual(await snapshot(),["ice","ice","changed"]);
    assert.match(await p.locator("#status").textContent(),/Reload Visor/);
    assert.deepEqual(errors,[]);
    console.log("Prism preview, cancel, storage and recovery passed");
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
