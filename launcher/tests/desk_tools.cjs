const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { webkit } = require("playwright");

(async () => {
  const b = await webkit.launch(process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {});
  try {
    const p = await b.newPage({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce", timezoneId: "UTC" });
    const errors = [];
    p.on("pageerror", e => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const start = Date.UTC(2026, 11, 28, 8, 58);
    await p.clock.setFixedTime(new Date(start));
    await p.goto(pathToFileURL(process.env.VISOR_HTML).href);
    const ready = () => p.waitForSelector("#startup[hidden]", { state: "attached" });
    await ready();
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem("visor.agenda.1")));
    const ask = q => p.evaluate(value => agentOpen(value), q);
    const press = name => p.locator("#body").getByRole("button", {name, exact: true}).last().click();
    const rpc = (method,params) => p.evaluate(([method,params]) =>
      deskTools.dispatch({jsonrpc:"2.0",id:12,method,params}), [method,params || {}]);
    const call = (operation) => rpc("tools/call",{name:"execute",arguments:{operation}});
    assert.equal((await rpc("initialize")).result.serverInfo.name,"visor-home");
    assert.deepEqual((await rpc("tools/list")).result.tools.map(t=>t.name),["search","execute"]);
    assert.equal((await call("constructor")).error.code,-32602);
    assert.equal((await call("dashboard.progress")).result.isError,true);
    await ask("Goal Start a release"); await press("Save");
    await ask("Add task Build"); await press("Save");
    await ask("Add task Review"); await press("Save");
    await press("○ Build"); await press("Mark complete");
    const result = async op => JSON.parse((await call(op)).result.content[0].text);
    assert.deepEqual(await result("agenda.next"),{desk:"Home",goal:"Start a release",next:"Review",complete:1,total:2});
    const panel = await result("dashboard.progress");
    assert.equal(panel.widgets[0].values[0],50);
    assert.ok(!JSON.stringify(panel).includes("Review"));
    await ask("Next"); await press("Preview progress panel");
    await press("Review dashboard"); await press("Apply");
    assert.equal(await p.evaluate(()=>cards().length),2);
    assert.equal((await result("desk.context")).desk,"Task progress");
    assert.deepEqual(errors,[]);
    console.log("PASS local tool discovery, next action, task progress review and apply");
  } finally {await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
