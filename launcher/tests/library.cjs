const {webkit} = require("playwright");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN} : {});
  try {
    const p = await b.newPage({viewport:{width:320,height:680},reducedMotion:"reduce"});
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await p.waitForSelector("#startup[hidden]", {state:"attached"});
    const press = name => p.getByRole("button",{name,exact:true}).last().click();
    const snapshot = () => p.evaluate(()=>JSON.stringify(state));
    const fits = () => p.evaluate(()=>$("sheet").scrollWidth <= $("sheet").clientWidth);
    const before = await snapshot();
    await press("Settings");await press("Dashboard library");
    assert.equal(await p.locator(".kit-scope > svg").count(),4);
    assert(await fits());
    for (const id of ["server","focus","sensors","release"]) {
      assert(await p.evaluate(id=>visorKit.build(id),id));
      assert(await fits());
      assert.equal(await snapshot(),before);
    }
    await press("Review dashboard");await press("Cancel");
    assert.equal(await snapshot(),before);
    await press("Review dashboard");await press("Apply");
    assert.equal(await p.evaluate(()=>cards().length),4);
    await p.evaluate(()=>visorKit.build("release"));
    await press("Review dashboard");await press("Apply");
    assert.equal(await p.evaluate(()=>cards().length),4);
    await p.evaluate(()=>visorKit.open());
    await press("New dashboard");
    await p.fill("#kitName","Lab");
    await press("Add instrument");await press("Bars");
    await p.getByLabel("Name",{exact:true}).fill("Reads");
    const values = p.getByLabel("Values, comma separated");
    await values.fill("0,,7");await press("Save");
    assert(await p.locator(".kit-problem").innerText());
    await values.fill("0, 7");await p.locator(".kit-stack textarea").fill("A\nB");
    assert(await fits());
    await press("Save");await press("Review dashboard");await press("Apply");
    assert.deepEqual(await p.evaluate(()=>cards()[0].spec),{kind:"bars",title:"Reads",values:[0,7],labels:["A","B"]});
    await p.setViewportSize({width:960,height:720});
    await p.reload();await p.waitForSelector("#startup[hidden]", {state:"attached"});
    assert.equal(await p.evaluate(()=>current().name),"Lab");
    await p.evaluate(()=>visorKit.open());assert(await fits());
    assert.deepEqual(errors,[]);
    console.log("PASS dashboard library, templates, validation, apply, update, reload and widths");
  } finally {await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
