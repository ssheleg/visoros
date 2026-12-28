const {webkit}=require("playwright"), assert=require("node:assert/strict");
(async()=>{
 const b=await webkit.launch(process.env.WEBKIT_BIN?{executablePath:process.env.WEBKIT_BIN}:{});
 try{
 const p=await b.newPage({viewport:{width:392,height:806}});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(7500);
 await p.addInitScript(()=>{window.calls=[];window.Visor={ceoDraft:(name,text)=>calls.push(text),ceoAvailable:()=>false}});
 await p.addInitScript(() => localStorage.setItem("visor.language.1", "ru"));
 await p.goto(require("node:url").pathToFileURL(process.env.VISOR_HTML).href);
 const press=name=>p.getByRole("button",{name,exact:true}).last().click();
 assert(await p.evaluate(()=>!!ownerPack.points));
 {
  await p.waitForSelector("#startup[hidden]",{state:"attached"});
  assert(await p.evaluate(()=>document.querySelector("#dial .signal-mark").getContext("2d").getImageData(0,0,128,128).data.some(x=>x>0)));
 }
 if(await p.evaluate(()=>!!ownerPack.handle)){
  await p.evaluate(()=>hubOpen());await press("Запросить статус");
  assert.equal(await p.evaluate(()=>calls.length),0);await press("Открыть черновик");
  assert.equal(await p.evaluate(()=>calls.length),1);await press("Закрыть");
 }
 await p.evaluate(()=>visorIdentity.settingsView());await p.selectOption("#badgeStyle","off");
 await p.selectOption("#logLines","2");await p.selectOption("#introStyle","0");await press("Сохранить");
 await p.reload();assert.equal(await p.locator("#dial").isVisible(),false);
 await p.evaluate(()=>consoleOpen());assert(await p.locator("#body .event-stream .log-row").count()>0);
 await press("Очистить журнал");assert.equal(await p.locator("#grid .event-stream .log-row").count(),0);await p.evaluate(()=>consoleOpen());assert.equal(await p.locator("#body .event-stream .log-row").count(),0);
 assert.deepEqual(errors,[]);console.log("PASS: visual identity, preferences, console, opt-in drafts where provisioned");
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exit(1)});
