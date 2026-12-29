const assert=require("node:assert/strict");
const {webkit}=require("playwright");
const {pathToFileURL}=require("node:url");
(async()=>{
 const b=await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN}:{});
 try{
  const p=await b.newPage({viewport:{width:375,height:720},reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(5000);
  const press=name=>p.getByRole("button",{name,exact:true}).last().click();
  const ready=()=>p.waitForSelector("#startup[hidden]",{state:"attached"});
  await p.goto(pathToFileURL(process.env.VISOR_HTML).href);await ready();
  await press("Dismiss setup");await p.reload();await ready();
  assert.equal(await p.locator("#welcome").isVisible(),false);
  await p.evaluate(()=>{
    for(const id of ["lab","team","hd-snapshot"])receive("project",JSON.stringify({
      schema:"visor.project/1",id,name:id,updated:"2026-01-01T10:00:00Z",metrics:[{id:"done",label:"Built",value:7}]}));
  });
  await press("Settings");await press("Personalize");await press("Project desk");await press("Review desk");
  assert.deepEqual(await p.locator("#myProject option").evaluateAll(opts=>opts.map(o=>o.value)),["","lab","team"]);
  await p.selectOption("#myProject","team");await press("Use as start desk");
  await press("Back");await press("Review desk");
  assert.equal(await p.inputValue("#myProject"),"team");await press("Create my desk");
  assert.equal(await p.evaluate(()=>cards()[0].source),"team");
  await press("Home");await p.reload();await ready();
  assert.equal(await p.evaluate(()=>current().name),"Project desk");
  await press("Project desk");await p.fill("#name","Ops");await press("Save");
  await press("Home");await p.evaluate(()=>returnHome());
  assert.equal(await p.evaluate(()=>current().name),"Ops");
  await press("Ops");await press("Resume last desk");
  await press("Home");await p.reload();await ready();
  assert.equal(await p.evaluate(()=>current().name),"Home");
  await press("Add widget");await press("Note");await p.fill("#value","Keep this");
  const read=()=>p.evaluate(()=>JSON.stringify(state));
  const before=await read();
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error("full")}});
  await press("Save");
  assert.equal(await read(),before);assert.equal(await p.inputValue("#value"),"Keep this");
  assert.deepEqual(errors,[]);
  console.log("PASS dismissal, project selection, start desk rename and unpin, failed widget save");
 } finally {await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
