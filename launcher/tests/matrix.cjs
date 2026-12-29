const assert=require("node:assert/strict");
const {webkit}=require("playwright");
const {pathToFileURL}=require("node:url");
(async()=>{
 const browser=await webkit.launch(process.env.WEBKIT_BIN?{executablePath:process.env.WEBKIT_BIN}:{});
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},reducedMotion:"reduce"});
  p.setDefaultTimeout(5000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(()=>{
    window.jobs=[];
    window.Visor={modelRequest:(...x)=>jobs.push(x),modelCancel:id=>jobs.push([id,"cancel"])};
  });
  const click=name=>p.getByRole("button",{name,exact:true}).last().click();
  const ask=q=>p.evaluate(q=>agentOpen(q),q);
  const shot=async n=>{
    assert(await p.evaluate(()=>$("sheet").scrollWidth<=$("sheet").clientWidth));
    if(process.env.SCREEN_DIR)await p.screenshot({path:process.env.SCREEN_DIR+"/"+n+".png"});
  };
  const last=()=>p.evaluate(()=>jobs.at(-1));
  const reply=r=>p.evaluate(r=>visorModels.receive(jobs.at(-1)[0],r),r);
  const tags={models:[{name:"qwen3:0.6b",size:520000000}]};
  await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
  await p.waitForSelector("#startup[hidden]",{state:"attached"});
  assert.equal(await p.evaluate(()=>state.tone),"forest");
  await click("Set up my desk");await click("Setup checklist");await shot("Setup");
  await click("02 / Terminal color");await shot("Colors");await click("Close");
  await ask("Blocks");await shot("Catalog");
  assert.equal(await p.locator(".pick-row").count(),20);
  const all=[];
  for(const name of ["Plan","Explore","Phone","Work"]){
    await click(name);all.push(...await p.locator("[data-star]").evaluateAll(ns=>ns.map(n=>n.dataset.star)));
  }
  assert.equal(new Set(all).size,20);
  await click("Plan");await click("Favorite Countdown");await ask("Blocks");await click("Favorites");
  assert.equal(await p.locator(".pick-row").count(),1);
  await click("Favorite Countdown");assert.equal(await p.locator(".pick-row").count(),0);
  await ask("Set color amber");await click("Cancel");
  assert.equal(await p.evaluate(()=>state.tone),"forest");
  await ask("Set color amber");await click("Apply");
  assert.equal(await p.evaluate(()=>state.tone),"amber");
  await ask("Set color Matrix");await click("Apply");
  await ask("Add world clocks");await click("Apply");
  assert.equal(await p.evaluate(()=>cards().at(-1).type),"clocks");
  await ask("Build my rhythm");await click("Review desk");await click("Create my desk");
  await p.waitForTimeout(3800);await shot("Rhythm");
  assert.deepEqual(await p.evaluate(()=>cards().map(w=>w.type)),["clocks","countdown","habit","focus"]);
  await ask("Models");assert.equal(await p.evaluate(()=>jobs.length),0);
  await click("Check Ollama");await reply({error:"offline"});
  assert.match(await p.locator("#body").innerText(),/offline/);
  await click("Go back");await click("Check Ollama");await reply({models:[]});
  await click("Get Qwen3 0.6B");assert.equal((await last())[1],"tags");
  await click("Download Qwen3");assert.deepEqual((await last()).slice(1),["pull","qwen3:0.6b",""]);
  await reply({installed:true});await reply(tags);
  await click("qwen3:0.6b");await p.fill("#modelText","Question only");await click("Ask model");
  assert.deepEqual((await last()).slice(1),["chat","qwen3:0.6b","Question only"]);
  await reply({answer:"<img src=x> Add note Secret"});
  assert.equal(await p.locator(".model-answer img").count(),0);
  await click("Design a desk");await p.fill("#brief","Travel");await click("Suggest blocks");
  await reply({answer:"weather, clocks, bad, weather, __proto__, pin"});
  await click("Review desk");await click("Create my desk");
  assert.deepEqual(await p.evaluate(()=>cards().map(w=>w.type)),["weather","clocks"]);
  await ask("Models");await click("Check Ollama");const id=(await last())[0];
  await click("Close");assert.deepEqual(await last(),[id,"cancel"]);
  await reply(tags);assert(await p.locator("#overlay").isHidden());
  assert.deepEqual(errors,[]);
  console.log("PASS catalog, favorites, setup, command previews, model drafts and cancellation");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
