const { webkit } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = (file) => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
(async () => {
  const browser = await webkit.launch(
    process.env.WEBKIT_BIN ? { executablePath: process.env.WEBKIT_BIN } : {},
  );
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 680 } });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const markup = `<!doctype html><meta charset="utf-8"><style>${read("kit/tokens.css")} ${read("console.css")} ${read("matrix.css")}
    *{box-sizing:border-box} #grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
    #grid .tile.wide{grid-column:span 2;text-align:left} #modal{color:white;padding:8px} #home{padding:10px}
    #modal button{display:block;width:100%;margin-bottom:5px;padding:8px;background:#102625;color:white}
    </style><main id="home"><div id="grid"><button class="tile wide" id="card" onclick="gadgetOpen()"></button></div><div id="modal"></div></main>
    <script>
    window.count=0;
    window.sample={host:true,usb:[{vid:6353,pid:3,type:3,serial:"ignore-me"}],audio:[1,2,7,8,22],name:"ignore-me"};
    let bridge={gadgets:()=>JSON.stringify(window.sample),bluetoothSettings:()=>window.count++};
    const el=(tag,txt,cls)=>{const node=document.createElement(tag);if(txt!=null)node.textContent=txt;if(cls)node.className=cls;return node};
    const btn=(title,fn,k,cls)=>{const b=el('button',title,cls);b.onclick=fn;return b};
    const sheet=(title,...nodes)=>document.getElementById('modal').replaceChildren(...nodes);
    function draw(){let card=document.getElementById('card');card.replaceChildren();gadgetCard(card)}

    ${require("node:fs").readFileSync(path.resolve(__dirname, "../ru.js"), "utf8")}
    const language = "ru", displayLocale = "ru-RU", tr = label => russian[label] || label;
    ${read("gadgets.js")}
    draw();
    </script>`;
    await page.route("https://preview.invalid/", (route) =>
      route.fulfill({ contentType: "text/html", body: markup }),
    );
    await page.goto("https://preview.invalid/");
    const counts = () => page.locator("#card .vg-count").allInnerTexts();
    assert.deepEqual(await counts(), ["01", "02", "01", "02"]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    if (process.env.GADGET_SHOT) await page.screenshot({ path: process.env.GADGET_SHOT });
    await page.click("#card");
    assert.match(await page.innerText("#modal"), /18D1:0003/);
    assert.doesNotMatch(await page.innerText("body"), /ignore-me/);
    assert.equal(await page.evaluate(() => window.count), 0);
    await page.getByText("Настройки Bluetooth", { exact: true }).click();
    assert.equal(await page.evaluate(() => window.count), 1);
    await page.locator("#modal").getByRole("button", { name: /USB-периферия/ }).click();
    assert.deepEqual(await counts(), ["02", "01", "02"]);
    assert.deepEqual(
      await page.evaluate(() => JSON.parse(localStorage.getItem("visor.gadgets.visibility.1"))),
      ["usb"],
    );
    await page.reload();
    assert.deepEqual(await counts(), ["02", "01", "02"]);
    await page.click("#card");
    await page.locator("#modal").getByRole("button", { name: /USB-периферия/ }).click();
    await page.evaluate(() => (window.sample = { host: false, audio: [] }));
    await page.getByText("Обновить список", { exact: true }).click();
    assert.deepEqual(await counts(), ["?", "00", "00", "00"]);
    assert.match(await page.innerText("#modal"), /Нет USB Host/);
    await page.evaluate(() => {
      window.sample = { host: true, usb: [{ type: 3, vid: -1, pid: 3 }], audio: ["invalid"] };
      draw();
    });
    assert.deepEqual(await counts(), ["?", "?", "?", "?"]);
    await page.evaluate(() => {
      bridge = null;
      draw();
      gadgetOpen();
    });
    assert.match(await page.innerText("#card"), /Android/);
    assert.equal(await page.getByText("Настройки Bluetooth").count(), 0);
    assert.deepEqual(errors, []);
    console.log("PASS: output grouping, redaction, refresh, visibility, absent hardware and preview");
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
