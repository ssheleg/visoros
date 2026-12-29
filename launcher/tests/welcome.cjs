const assert = require("node:assert/strict");
const {webkit} = require("playwright");
const {pathToFileURL} = require("node:url");
(async()=>{
 const browser=await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN}:{});
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},reducedMotion:"reduce"});
  p.setDefaultTimeout(4500);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  const open=()=>p.waitForSelector("#startup[hidden]",{state:"attached"});
  const press=name=>p.getByRole("button",{name,exact:true}).last().click();
  const shot=async n=>{
    await p.waitForTimeout(140);
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+"/"+n+".png"});
    assert(await p.evaluate(()=>["home","sheet","scroll"].every(k=>$(k).scrollWidth<=$(k).clientWidth+1)),n);
  };
  await p.goto(pathToFileURL(process.env.VISOR_HTML).href);await open();
  const snapshot=()=>p.evaluate(()=>JSON.stringify(state));
  const original=await snapshot();
  assert.deepEqual(await p.evaluate(()=>Object.keys(types).sort()),await p.evaluate(()=>visorCatalog.blocks.map(b=>b.kind).sort()));
  await shot("First");await press("Ask Visor");await shot("Agent");await press("Close");
  await press("Set up my desk");await shot("Choose");
  await press("Day plan");await shot("Customize");await p.fill("#deskName","Home");
  await press("Review desk");assert.ok(await p.locator("#deskName").count());await press("Close");
  assert.equal(await snapshot(),original);
  await p.setViewportSize({width:320,height:680});await press("Set up my desk");await press("Day plan");
  await p.fill("#deskName","My day");await press("Visor");await press("Note");
  await press("Review desk");await shot("Review");await press("Back");
  assert.equal(await p.inputValue("#deskName"),"My day");await press("Note");
  await press("Review desk");await press("Create my desk");
  await p.setViewportSize({width:392,height:832});await p.waitForTimeout(3650);await shot("Day");
  assert.deepEqual(await p.evaluate(()=>cards().map(w=>w.type)),["today","focus","agent","routines"]);
  assert.equal(await p.evaluate(()=>state.tone),"dawn");
  await press("Today");await press("Close");
  await p.evaluate(()=>agentOpen("Add task Run checks"));await press("Save");await press("Close");
  assert.match(await p.locator("[data-live=today]").innerText(),/Run checks/);
  await press("Focus timer");await press("Start");await shot("Timer");await press("Close");
  await press("Routine log");await press("Close");
  await p.reload();await open();
  assert.equal(await p.evaluate(()=>current().name),"My day");
  await press("Add widget");await shot("Blocks");
  await p.fill("#blockSearch","zzzzz");await press("Clear search");
  await p.fill("#blockSearch","habit");await press("Counter");await p.fill("#titleInput","Water");await press("Save");
  await press("Water");await press("+1");
  assert.equal(await p.evaluate(()=>cards().at(-1).value),1);
  await p.evaluate(()=>{hide();switchPage(0)});
  assert.equal(await p.locator("#welcome").isVisible(),false);
  for(const name of ["Field notes","Project desk","Device lab"]){
    await press("Settings");await press("Personalize");await press(name);await press("Review desk");
    await press("Create my desk");
    assert.equal(await p.evaluate(()=>current().name),name);
  }
  await press("Settings");await press("Personalize");await press("Day plan");
  assert.equal(await p.locator("#deskName").count(),0);
  await p.evaluate(()=>{hide();state.pages.pop();state.active=0;save();draw();visorStart.open()});
  await press("Day plan");await press("Review desk");
  const baseline=await snapshot();
  await p.evaluate(()=>localStorage.setItem("visor1", "changed"));
  await press("Create my desk");assert.equal(await snapshot(),baseline);
  assert.deepEqual(errors,[]);
  console.log("PASS first use, setup, four presets, storage conflict, gallery, focus and live tasks");
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exit(1)});
