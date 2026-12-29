const assert = require("node:assert/strict");
const {webkit} = require("playwright");
const {pathToFileURL} = require("node:url");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? {executablePath:process.env.WEBKIT_BIN} : {});
  try {
    const p = await b.newPage({viewport:{width:320,height:620},reducedMotion:"reduce"});
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", e=>errors.push(e.message));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    await p.waitForSelector("#startup[hidden]",{state:"attached"});
    const ask = q=>p.evaluate(q=>agentOpen(q),q);
    const press = name=>p.locator("#body").getByRole("button",{name,exact:true}).last().click();
    const fits = ()=>p.evaluate(()=>$("sheet").scrollWidth <= $("sheet").clientWidth);
    await ask("");
    assert(await fits());
    await press("What's on this desk?");
    assert.equal(await p.inputValue("#agentRequest"),"What's on this desk?");
    await press("Run");
    const title = await p.evaluate(()=>cards()[0]?.title);
    if (title) assert((await p.locator(".local-turn").innerText()).includes(title));
    await ask("I need to Test the clock");
    await press("Save");
    await ask("What's next?");
    assert.match(await p.locator(".local-readout").innerText(),/Test the clock/);
    assert.equal(await p.locator(".local-ticks [data-next]").count(),1);
    await ask("Remind me to Take a break");
    assert.equal(await p.inputValue("#ruleText"),"Take a break");
    await ask("<img src=x>");
    assert.equal(await p.inputValue("#agentRequest"),"<img src=x>");
    assert.equal(await p.locator("#body img").count(),0);
    await press("Create desk Studio");
    assert.equal(await p.inputValue("#agentRequest"),"Create desk Studio");
    assert(await fits());
    await ask("help");
    assert.match(await p.locator(".local-turn").innerText(),/organize desks/);
    assert.deepEqual(errors,[]);
    console.log("PASS local assistant readout, editable examples, task and reminder drafts, narrow screen");
  } finally {await b.close()}
})().catch(err=>{console.error(err.message);process.exit(1)});
