// Browser-level checks of index.html using jsdom. Run with: npm run test:ui
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
// the page loads app.js from a file; the tests inline it so jsdom runs it during parsing
const html = read("index.html").replace('<script src="app.js"></script>', () => `<script>${read("app.js")}</script>`);
const tick = () => new Promise((r) => setTimeout(r, 40));
const windows = [];
after(() => windows.forEach((w) => w.close()));

async function boot({ url = "http://localhost/", storage = {}, fetch, setup } = {}) {
  const dom = new JSDOM(html, {
    runScripts: "dangerously",
    url,
    beforeParse(w) {
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.confirm = () => true;
      if (fetch) w.fetch = fetch;
      if (setup) setup(w);
      for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
    },
  });
  const w = dom.window, d = w.document;
  windows.push(w);
  await tick();
  const a = {
    w, d,
    fire: (el, T = "MouseEvent", type = "click", o = {}) => el.dispatchEvent(new w[T](type, { bubbles: true, ...o })),
    click: (id) => a.fire(d.getElementById(id)),
    tab: async (t) => { a.fire(d.querySelector(`[data-t="${t}"]`)); await tick(); },
    names: () => [...d.querySelectorAll("[data-open] b")].map((b) => b.textContent),
    row: (n) => [...d.querySelectorAll("[data-open]")].find((r) => r.querySelector("b").textContent === n),
    link: (t) => [...d.querySelectorAll("a.btn")].find((x) => x.textContent === t),
    msg: () => d.getElementById("qm").textContent,
    say: async (s) => { d.getElementById("qt").value = s; a.click("qgo"); await tick(); await tick(); return a.msg(); },
    open: async (n) => { a.fire(a.row(n)); await tick(); },
    demo: async () => { a.click("demo0"); await tick(); },
    change: async (id, v) => { const el = d.getElementById(id); el.value = v; a.fire(el, "Event", "change"); await tick(); },
    stat: (label) => [...d.querySelectorAll(".stat")].find((s) => s.textContent.includes(label)).textContent.replace(/\s+/g, " ").trim(),
  };
  return a;
}

test("demo data loads and the Hindi toggle also translates confirmations", async () => {
  const a = await boot(); await a.demo();
  assert.deepEqual(a.names().sort(), ["Priya PG", "Ramesh Bhaiya", "Sharma Aunty"]);
  a.click("lang"); await tick();
  assert.match(a.d.querySelector("#tabs").textContent, /उधार.*स्टॉक.*सारांश/s);
  assert.match(await a.say("Ramesh ne 100 diye"), /मिले ₹100/);
});

test("quick entry creates a customer and Undo removes it again", async () => {
  const a = await boot(); await a.demo();
  assert.match(await a.say("Gupta ji ko 300 udhaar diya, aata"), /Credit ₹300 · Gupta ji owes ₹300/);
  a.click("undo"); await tick();
  assert.ok(!a.names().includes("Gupta ji"));
});

test("name matching: no false merges, Hindi spellings match, ambiguity asks", async () => {
  const a = await boot(); await a.demo();
  await a.say("Ram ko 30 udhaar");
  assert.ok(a.names().includes("Ram")); assert.equal(a.names().length, 4);
  assert.match(await a.say("Ramesh ne 100 diye"), /Ramesh Bhaiya/);
  assert.match(await a.say("रमेश ने 200 दिए"), /Ramesh Bhaiya/);
  assert.match(await a.say("शर्मा जी को 50 उधार दिया"), /Sharma Aunty/);
  assert.equal(a.names().length, 4);
  await a.say("Sharma Uncle ko 10 udhaar");
  assert.ok(a.names().includes("Sharma Uncle"));
  assert.match(await a.say("Sharma ji ko 20 udhaar"), /Which one/);
  assert.equal(a.d.getElementById("qt").value, "Sharma ji ko 20 udhaar");
});

test("overdue flag appears, clears after a payment and returns on undo", async () => {
  const a = await boot(); await a.demo();
  const r = () => a.row("Ramesh Bhaiya").textContent;
  assert.match(r(), /no payment yet/); assert.match(r(), /Overdue/);
  await a.say("Ramesh ne 100 diye");
  assert.match(r(), /last paid today/); assert.doesNotMatch(r(), /Overdue/);
  a.click("undo"); await tick();
  assert.match(r(), /Overdue/);
});

test("full payment settles a customer in one tap", async () => {
  const a = await boot(); await a.demo(); await a.open("Ramesh Bhaiya");
  a.fire(a.d.querySelector("[data-settle]")); await tick();
  assert.match(a.row("Ramesh Bhaiya").textContent, /settled/);
});

test("reminder works without a phone and uses a phone added later", async () => {
  const a = await boot(); await a.demo(); await a.say("Ram ko 30 udhaar"); await a.open("Ram");
  assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/?text="));
  await a.change("ep", "98765 43210");
  assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/919876543210?text="));
  await a.change("en", "Ram Kumar");
  assert.ok(a.names().includes("Ram Kumar"));
});

test("an individual entry can be deleted", async () => {
  const a = await boot(); await a.demo(); await a.open("Sharma Aunty");
  assert.equal(a.d.querySelectorAll("[data-dt]").length, 2);
  a.fire(a.d.querySelector("[data-dt]")); await tick();
  assert.match(a.row("Sharma Aunty").textContent, /owes ₹850/);
});

test("statement link round-trips, escapes hostile names and bad links fall back", async () => {
  const a = await boot(); await a.demo();
  await a.say("<img src=x onerror=alert> ko 100 udhaar"); await a.open("<img src=x onerror=alert>");
  const url = decodeURIComponent(a.link("Send statement").href.split("text=")[1]).match(/http\S+/)[0];
  const s = await boot({ url }); const main = s.d.querySelector("main");
  assert.match(main.textContent, /₹100/);
  assert.equal(main.querySelectorAll("img").length, 0); assert.ok(main.innerHTML.includes("&lt;img"));
  assert.ok(!s.d.getElementById("tabs"));
  const bad = await boot({ url: "http://localhost/#s=not-valid" });
  assert.ok(bad.d.getElementById("tabs"));
});

test("restoring a tampered backup is sanitised", async () => {
  const a = await boot(); await a.tab("sum");
  const bad = JSON.stringify({ customers: [{ id: 'x" onmouseover="alert(1)', name: "<img src=x>", txns: [{ k: "pay", amt: "50" }] }], items: [] });
  const rf = a.d.getElementById("rf");
  Object.defineProperty(rf, "files", { value: [new a.w.File([bad], "b.json")] });
  a.fire(rf, "Event", "change"); await tick(); await tick();
  await a.tab("ledger");
  assert.deepEqual(a.names(), ["<img src=x>"]);
  assert.equal(a.d.querySelectorAll("img").length, 0);
  assert.ok(!/onmouseover/.test(a.d.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, "")));
});

test("search filters once there are more than five customers", async () => {
  const a = await boot(); await a.demo();
  for (const s of ["Gupta ji ko 100 udhaar", "Meena ko 50 udhaar", "Rahul ko 70 udhaar", "Ramu ko 30 udhaar"]) await a.say(s);
  const qs = a.d.getElementById("qs"); assert.ok(qs);
  qs.value = "ram"; a.fire(qs, "Event", "input");
  const visible = [...a.d.querySelectorAll("[data-n]")].filter((e) => e.style.display !== "none").map((e) => e.querySelector("b").textContent);
  assert.deepEqual(visible.sort(), ["Ramesh Bhaiya", "Ramu"]);
});

test("stock items can be added with Enter and removed; today's totals update", async () => {
  const a = await boot(); await a.demo(); await a.say("Ram ko 30 udhaar"); await a.tab("stock");
  a.d.getElementById("in").value = "Atta 5kg"; a.d.getElementById("iq").value = "2"; a.d.getElementById("im").value = "3";
  a.fire(a.d.getElementById("im"), "KeyboardEvent", "keydown", { key: "Enter" }); await tick();
  assert.match(a.d.body.textContent, /Atta 5kg/);
  const card = [...a.d.querySelectorAll(".card.row")].find((c) => /Atta 5kg/.test(c.textContent));
  assert.match(card.textContent, /Restock/);
  a.fire(card.querySelector("[data-deli]")); await tick();
  assert.doesNotMatch(a.d.body.textContent, /Atta 5kg/);
  await a.tab("sum");
  assert.match(a.stat("Credit given today"), /₹30/); assert.match(a.stat("Received today"), /₹0/);
});

test("Enter submits the quick box", async () => {
  const a = await boot(); const qt = a.d.getElementById("qt"); qt.value = "Ram ko 30 udhaar";
  a.fire(qt, "KeyboardEvent", "keydown", { key: "Enter" }); await tick(); await tick();
  assert.ok(a.names().includes("Ram"));
});

test("damaged or old-format saved data never breaks the page", async () => {
  let a = await boot({ storage: { "kiranakhata:v1": "{not json" } });
  assert.ok(a.d.getElementById("qt")); assert.equal(a.names().length, 0);
  assert.equal(a.w.localStorage.getItem("kiranakhata:v1:corrupt"), "{not json");
  a = await boot({ storage: { "kiranakhata:v1": JSON.stringify({ customers: [{ name: "Old Format" }], items: [] }) } });
  assert.deepEqual(a.names(), ["Old Format"]);
});

test("data survives a reload", async () => {
  const a = await boot(); await a.say("Ram ko 30 udhaar");
  const saved = a.w.localStorage.getItem("kiranakhata:v1");
  const b = await boot({ storage: { "kiranakhata:v1": saved } });
  assert.ok(b.names().includes("Ram"));
});

test("statement shows a UPI pay button only for a valid UPI id", async () => {
  const statementUrl = async (upi) => {
    const a = await boot(); await a.demo(); await a.tab("sum");
    await a.change("su", upi); await a.change("sn", "Gupta Store");
    await a.tab("ledger"); await a.open("Ramesh Bhaiya");
    return decodeURIComponent(a.link("Send statement").href.split("text=")[1]).match(/http\S+/)[0];
  };
  const s = await boot({ url: await statementUrl("gupta@okbank") });
  const pay = [...s.d.querySelectorAll("a.btn")].find((x) => /by UPI/.test(x.textContent));
  assert.ok(pay);
  assert.match(pay.getAttribute("href"), /^upi:\/\/pay\?pa=gupta@okbank&pn=Gupta%20Store&am=1240.00&cu=INR/);
  const bad = await boot({ url: await statementUrl('bad id" onclick="x') });
  assert.equal(bad.d.querySelectorAll("a.btn").length, 0);
});

test("number words in Hindi and Hinglish work offline and never guess", async () => {
  const a = await boot(); await a.demo();
  assert.match(await a.say("Ramesh ko do sau udhaar"), /Credit ₹200/);
  assert.match(await a.say("Sharma ji ne paanch sau diye"), /Received ₹500/);
  assert.match(await a.say("Meena ko dedh hazaar udhaar de do"), /Credit ₹1,500/);
  assert.match(await a.say("रमेश ने दो सौ दिए"), /Received ₹200/);
  assert.match(await a.say("Ramesh ko teen sau pachas udhaar"), /Credit ₹350/);
  assert.match(await a.say("Ramesh ko do udhaar"), /Couldn’t understand/);
  assert.match(await a.say("Ramesh do sau udhaar"), /Couldn’t understand/);
});

test("backup tracking, the reminder banner and the Home Screen tip", async () => {
  const txns = Array.from({ length: 16 }, () => ({ k: "credit", amt: 10, n: "", d: "1 Nov" }));
  const seed = JSON.stringify({ customers: [{ name: "Big Customer", txns }], items: [] });
  const a = await boot({ storage: { "kiranakhata:v1": seed } });
  a.w.URL.createObjectURL = () => "blob:test";
  assert.ok(a.d.getElementById("bk2"));
  a.click("snz"); await tick();
  assert.ok(!a.d.getElementById("bk2"));
  await a.tab("sum");
  assert.match(a.d.body.textContent, /No backup yet/);
  assert.match(a.d.body.textContent, /add KiranaKhata to your Home Screen/);
  a.click("bk"); await tick();
  assert.match(a.d.body.textContent, /Last backup: today/);
  const b = await boot({ storage: { "kiranakhata:v1": a.w.localStorage.getItem("kiranakhata:v1") } });
  await b.tab("sum");
  assert.match(b.d.body.textContent, /Last backup: today/);
});

test("self-check page reports what works on this device", async () => {
  const answer = (status, body) => async () => ({ ok: status === 200, status, json: async () => body });
  const good = await boot({ url: "http://localhost/#check", fetch: answer(200, { kind: "pay", name: "Ramesh", amount: 100, note: "" }) });
  assert.ok(good.d.getElementById("ckgo"));
  good.click("ckgo"); await tick(); await tick();
  assert.equal(good.d.getElementById("ck-store").textContent, "✓");
  assert.equal(good.d.getElementById("ck-ai").textContent, "✓");
  assert.equal(good.d.getElementById("ck-sw").textContent, "✗");
  const nokey = await boot({ url: "http://localhost/#check", fetch: answer(503, { error: "no_api_key" }) });
  nokey.click("ckgo"); await tick(); await tick();
  assert.equal(nokey.d.getElementById("ck-ai").textContent, "✗");
  assert.match(nokey.d.getElementById("cd-ai").textContent, /no API key/);
  const normal = await boot();
  assert.ok(normal.d.getElementById("qt") && !normal.d.getElementById("ckgo"));
});

test("microphone: shows a listening state, fills the box and explains errors", async () => {
  const a = await boot({ setup(w) { w.webkitSpeechRecognition = class { start() { w.__sr = this; this.onstart(); } }; } });
  a.click("qmic"); await tick();
  const sr = a.w.__sr;
  assert.equal(sr.lang, "hi-IN");
  assert.ok(a.d.getElementById("qmic").classList.contains("listening"));
  assert.match(a.msg(), /Listening/);
  sr.onresult({ results: [Object.assign([{ transcript: "Ramesh ko do sau udhaar" }], { isFinal: true })] });
  assert.equal(a.d.getElementById("qt").value, "Ramesh ko do sau udhaar");
  assert.match(a.msg(), /tap Add/);
  sr.onend();
  assert.ok(!a.d.getElementById("qmic").classList.contains("listening"));
  sr.onerror({ error: "not-allowed" }); assert.match(a.msg(), /Microphone is blocked/);
  sr.onerror({ error: "no-speech" }); assert.match(a.msg(), /Didn’t hear anything/);
});

test("example chips run an entry, and disappear once you have history", async () => {
  const a = await boot();
  const chips = [...a.d.querySelectorAll("[data-say]")];
  assert.equal(chips.length, 4);
  a.fire(chips[0]); await tick(); await tick();
  assert.ok(a.names().includes("Sharma ji"));
  assert.match(a.msg(), /Credit ₹200/);
  const txns = Array.from({ length: 12 }, () => ({ k: "credit", amt: 10, n: "", d: "1 Nov" }));
  const b = await boot({ storage: { "kiranakhata:v1": JSON.stringify({ customers: [{ name: "X", txns }], items: [] }) } });
  assert.equal(b.d.querySelectorAll("[data-say]").length, 0);
});

test("paise are kept exactly: no silent rounding and no floating-point drift", async () => {
  const a = await boot(); await a.demo();
  assert.match(await a.say("Ramesh ko 49.50 udhaar"), /Credit ₹49\.50 · Ramesh Bhaiya owes ₹1,289\.50/);
  assert.match(await a.say("Ramesh ne 49.50 diye"), /Received ₹49\.50 · Ramesh Bhaiya owes ₹1,240$/);
  await a.say("Meena ko 0.10 udhaar"); await a.say("Meena ko 0.20 udhaar");
  assert.match(a.row("Meena").textContent, /owes ₹0\.30/);
  assert.match(await a.say("Meena ko 49.505 udhaar"), /Couldn’t understand/);
  await a.open("Meena");
  a.d.getElementById("amt").value = "12.5"; a.fire(a.d.querySelector("[data-cr]")); await tick();
  assert.match(a.row("Meena").textContent, /owes ₹12\.80/);
});

test("changes made in another tab show up here instead of being overwritten", async () => {
  const KEY = "kiranakhata:v1";
  const a = await boot(); await a.demo();
  const other = JSON.parse(a.w.localStorage.getItem(KEY));
  other.customers.push({ id: "z", name: "Added Elsewhere", phone: "", txns: [{ k: "credit", amt: 75, n: "", d: "1 Nov", ts: Date.now() }] });
  a.w.localStorage.setItem(KEY, JSON.stringify(other));
  a.fire(a.w, "StorageEvent", "storage", { key: KEY }); await tick();
  assert.ok(a.names().includes("Added Elsewhere"));
  await a.say("Ram ko 10 udhaar");
  const names = JSON.parse(a.w.localStorage.getItem(KEY)).customers.map((c) => c.name);
  assert.ok(names.includes("Added Elsewhere") && names.includes("Ram"));
});

test("a failed save is shown instead of hidden", async () => {
  const a = await boot(); await a.demo();
  assert.ok(!a.d.querySelector('[role="alert"]'));
  a.w.Storage.prototype.setItem = () => { throw new Error("quota"); };
  await a.say("Ram ko 10 udhaar");
  assert.ok(a.d.querySelector('[role="alert"]'));
  assert.ok(a.d.getElementById("bk3"));
});

test("random sequences of actions never throw and always persist consistently", async () => {
  let seed = 20261119;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = (xs) => xs[Math.floor(rnd() * xs.length)];
  const a = await boot(); const errors = [];
  a.w.addEventListener("error", (e) => errors.push(e.message));
  await a.demo();
  const people = ["Ramesh", "Sharma ji", "Meena", "रमेश", "Priya", "Ram", "Gupta ji", "Sita"];
  const sums = ["50", "200", "49.50", "do sau", "1,000", "7", "0.30"];
  for (let i = 0; i < 80; i++) {
    await a.tab("ledger");
    const op = pick(["credit", "credit", "pay", "undo", "settle", "delete", "search", "lang", "tab"]);
    if (op === "credit" || op === "pay") await a.say(`${pick(people)} ${op === "credit" ? "ko" : "ne"} ${pick(sums)} ${op === "credit" ? "udhaar" : "diye"}`);
    else if (op === "undo") { if (a.d.getElementById("undo")) { a.click("undo"); await tick(); } }
    else if (op === "settle" || op === "delete") {
      const rows = [...a.d.querySelectorAll("[data-open]")];
      if (rows.length) {
        a.fire(pick(rows)); await tick();
        const b = a.d.querySelector(op === "settle" ? "[data-settle]" : "[data-dt]");
        if (b) { a.fire(b); await tick(); }
      }
    } else if (op === "search") {
      const qs = a.d.getElementById("qs");
      if (qs) { qs.value = pick(["ram", "sh", "zzz", ""]); a.fire(qs, "Event", "input"); }
    } else if (op === "lang") { a.click("lang"); await tick(); }
    else await a.tab(pick(["stock", "sum", "ledger"]));
  }
  if (a.d.getElementById("lang").textContent === "English") { a.click("lang"); await tick(); }
  const qs = a.d.getElementById("qs");
  if (qs) { qs.value = ""; a.fire(qs, "Event", "input"); }
  await a.tab("ledger");
  assert.deepEqual(errors, []);
  const raw = a.w.localStorage.getItem("kiranakhata:v1");
  for (const c of JSON.parse(raw).customers) {
    assert.ok(c.name && typeof c.name === "string");
    for (const t of c.txns) assert.ok(Number.isFinite(t.amt) && t.amt > 0, JSON.stringify(t));
  }
  const b = await boot({ storage: { "kiranakhata:v1": raw } });
  const snap = (x) => [...x.d.querySelectorAll("[data-open]")].map((r) => r.textContent.replace(/\s+/g, " ").trim());
  assert.deepEqual(snap(b), snap(a));
});

test("demo data and restore never silently replace a real ledger", async () => {
  const a = await boot();
  assert.equal(a.d.getElementById("hero").style.display, "");
  await a.say("Ram ko 10 udhaar");
  assert.equal(a.d.getElementById("hero").style.display, "none");
  a.w.confirm = () => false;
  a.click("demo0"); await tick();
  assert.deepEqual(a.names(), ["Ram"]);
  a.w.confirm = () => true;
  a.click("demo0"); await tick();
  assert.ok(a.names().includes("Ramesh Bhaiya"));
  const restore = async (answer) => {
    await a.tab("sum");
    const rf = a.d.getElementById("rf"); // the summary is re-rendered on every visit, so look it up each time
    Object.defineProperty(rf, "files", { value: [new a.w.File([JSON.stringify({ customers: [{ name: "From Backup", txns: [] }], items: [] })], "b.json")], configurable: true });
    a.w.confirm = () => answer;
    a.fire(rf, "Event", "change"); await tick(); await tick();
    await a.tab("ledger");
  };
  await restore(false);
  assert.ok(!a.names().includes("From Backup") && a.names().includes("Ramesh Bhaiya"));
  await restore(true);
  assert.deepEqual(a.names(), ["From Backup"]);
});

test("demo customers have no phone number, so a demo reminder cannot reach a stranger", async () => {
  const a = await boot(); await a.demo(); await a.open("Sharma Aunty");
  assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/?text="));
});

test("expanded customers hint at shop details until they are set", async () => {
  const a = await boot(); await a.demo(); await a.open("Ramesh Bhaiya");
  const go = a.d.querySelector('[data-go="sum"]'); assert.ok(go);
  a.fire(go); await tick();
  assert.ok(a.d.getElementById("sn"));
  await a.change("sn", "Gupta Store"); await a.tab("ledger");
  assert.ok(a.d.getElementById("en"));
  assert.ok(!a.d.querySelector('[data-go="sum"]'));
});

test("sample data never silently replaces a real ledger", async () => {
  const a = await boot();
  assert.notEqual(a.d.getElementById("hero").style.display, "none");
  await a.say("Ram ko 30 udhaar");
  assert.equal(a.d.getElementById("hero").style.display, "none");
  a.w.confirm = () => false; a.click("demo0"); await tick();
  assert.deepEqual(a.names(), ["Ram"]);
  a.w.confirm = () => true; a.click("demo0"); await tick();
  assert.equal(a.names().length, 3);
});

test("sample customers have no phone numbers, so a demo reminder cannot message a stranger", async () => {
  const a = await boot(); await a.demo();
  await a.open("Sharma Aunty"); assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/?text="));
  await a.open("Ramesh Bhaiya"); assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/?text="));
});

test("restoring a backup asks before replacing existing data", async () => {
  const a = await boot(); await a.demo(); await a.tab("sum");
  const backup = JSON.stringify({ customers: [{ name: "Only One", txns: [] }], items: [] });
  const choose = async () => {
    const rf = a.d.getElementById("rf");
    Object.defineProperty(rf, "files", { value: [new a.w.File([backup], "b.json")], configurable: true });
    a.fire(rf, "Event", "change"); await tick(); await tick();
  };
  a.w.confirm = () => false; await choose(); await a.tab("ledger");
  assert.equal(a.names().length, 3);
  await a.tab("sum"); a.w.confirm = () => true; await choose(); await a.tab("ledger");
  assert.deepEqual(a.names(), ["Only One"]);
});

test("a hint about shop details appears in an open customer until they are set", async () => {
  const a = await boot(); await a.demo(); await a.open("Ramesh Bhaiya");
  assert.match(a.d.getElementById("view").textContent, /Add your shop name and UPI ID/);
  a.fire(a.d.querySelector("[data-go]")); await tick();
  assert.ok(a.d.getElementById("sn"));
  await a.change("su", "gupta@okbank"); await a.tab("ledger");
  assert.ok(a.d.getElementById("en"));
  assert.doesNotMatch(a.d.getElementById("view").textContent, /Add your shop name and UPI ID/);
});

test("double-tapping Add records the entry once", async () => {
  let calls = 0;
  const slow = async () => { calls++; await new Promise((r) => setTimeout(r, 150)); return { ok: true, status: 200, json: async () => ({ kind: "credit", name: "Gupta", amount: 100, note: "" }) }; };
  const a = await boot({ fetch: slow });
  a.d.getElementById("qt").value = "Gupta ko 100 udhaar";
  a.click("qgo"); a.click("qgo"); a.click("qgo");
  await new Promise((r) => setTimeout(r, 450));
  assert.equal(calls, 1);
  assert.equal(JSON.parse(a.w.localStorage.getItem("kiranakhata:v1")).customers[0].txns.length, 1);
});

test("a stalled AI request falls back to the offline parser instead of freezing entry", async () => {
  const hang = (_url, opts) => new Promise((_res, rej) => opts.signal.addEventListener("abort", () => rej(new Error("aborted"))));
  const a = await boot({ fetch: hang, setup(w) { w.KK_AI_MS = 40; } });
  a.d.getElementById("qt").value = "Ramesh ko 200 udhaar"; a.click("qgo");
  await new Promise((r) => setTimeout(r, 400));
  assert.match(a.msg(), /Credit ₹200 · Ramesh owes ₹200/);
  assert.match(await a.say("Meena ko 50 udhaar"), /Credit ₹50/);
});

test("typed text survives re-renders and a failed parse, and clears after a success", async () => {
  const a = await boot(); await a.demo();
  const qt = () => a.d.getElementById("qt");
  qt().value = "half typed sentence";
  await a.open("Ramesh Bhaiya");
  assert.equal(qt().value, "half typed sentence");
  await a.say("blah blah no amount here");
  assert.match(a.msg(), /Couldn’t understand/);
  assert.equal(qt().value, "blah blah no amount here");
  await a.say("Meena ko 50 udhaar");
  assert.equal(qt().value, "");
});

test("sample data is labelled, survives a reload, and clears in one tap", async () => {
  const a = await boot(); await a.demo();
  assert.ok(a.d.getElementById("clrs"));
  assert.equal(a.d.querySelectorAll("[data-say]").length, 4);
  const again = await boot({ storage: { "kiranakhata:v1": a.w.localStorage.getItem("kiranakhata:v1") } });
  assert.ok(again.d.getElementById("clrs"));
  a.w.confirm = () => false; a.click("clrs"); await tick();
  assert.equal(a.names().length, 3);
  a.w.confirm = () => true; a.click("clrs"); await tick();
  assert.equal(a.names().length, 0);
  assert.ok(!a.d.getElementById("clrs"));
  assert.notEqual(a.d.getElementById("hero").style.display, "none");
});

test("real data never shows the sample banner or the example chips", async () => {
  const a = await boot(); await a.say("Ram ko 30 udhaar");
  assert.ok(!a.d.getElementById("clrs"));
  assert.equal(a.d.querySelectorAll("[data-say]").length, 0);
});

test("Undo never outlives the data it refers to", async () => {
  const a = await boot();
  await a.say("Gupta ko 10 udhaar");
  assert.ok(a.d.getElementById("undo"));
  a.click("demo0"); await tick();
  assert.ok(!a.d.getElementById("undo"));
  await a.say("Meena ko 5 udhaar");
  assert.ok(a.d.getElementById("undo"));
  await a.tab("sum"); a.click("reset"); await tick(); await a.tab("ledger");
  assert.ok(!a.d.getElementById("undo"));
  assert.equal(a.names().length, 0);
});

test("the sample backup in examples/ restores cleanly", async () => {
  const raw = readFileSync(new URL("../examples/sample-backup.json", import.meta.url), "utf8");
  const expected = JSON.parse(raw).customers.length;
  const a = await boot(); await a.tab("sum");
  const rf = a.d.getElementById("rf");
  Object.defineProperty(rf, "files", { value: [new a.w.File([raw], "sample-backup.json")] });
  a.fire(rf, "Event", "change"); await tick(); await tick();
  await a.tab("ledger");
  assert.equal(a.names().length, expected);
  assert.ok(a.d.getElementById("clrs"));
  assert.match(a.row("Fatima Bi").textContent, /owes ₹135\.75/);
  assert.match(a.row("Mohan Lal").textContent, /Overdue/);
});

test("absurdly large numbers are refused, never stored", async () => {
  const a = await boot();
  assert.match(await a.say("Ramesh ko " + "9".repeat(400) + " udhaar"), /Couldn’t understand/);
  assert.match(await a.say("Ramesh ko 9999999999999 udhaar"), /Couldn’t understand/);
  assert.equal(a.names().length, 0);
  await a.say("Ramesh ko 100 udhaar"); await a.open("Ramesh");
  a.d.getElementById("amt").value = "9999999999999"; a.fire(a.d.querySelector("[data-cr]")); await tick();
  assert.match(a.row("Ramesh").textContent, /owes ₹100$/);
});

test("customer rows work from the keyboard and keep focus", async () => {
  const a = await boot(); await a.demo();
  const row = () => a.row("Ramesh Bhaiya");
  assert.equal(row().getAttribute("role"), "button");
  assert.equal(row().getAttribute("tabindex"), "0");
  assert.equal(row().getAttribute("aria-expanded"), "false");
  row().focus();
  a.fire(row(), "KeyboardEvent", "keydown", { key: "Enter" }); await tick();
  assert.equal(row().getAttribute("aria-expanded"), "true");
  assert.equal(a.d.activeElement.dataset.open, row().dataset.open);
  a.fire(row(), "KeyboardEvent", "keydown", { key: " " }); await tick();
  assert.equal(row().getAttribute("aria-expanded"), "false");
});

test("inputs and stock buttons have names a screen reader can announce", async () => {
  const a = await boot();
  assert.equal(a.d.getElementById("cn").getAttribute("aria-label"), "Customer name");
  assert.equal(a.d.getElementById("qt").getAttribute("aria-label"), "Say or type an entry");
  await a.tab("stock");
  a.d.getElementById("in").value = "Atta 5kg"; a.d.getElementById("iq").value = "9"; a.d.getElementById("im").value = "2";
  a.click("addi"); await tick();
  const labels = [...a.d.querySelectorAll(".qty button")].map((b) => b.getAttribute("aria-label"));
  assert.deepEqual(labels, ["Decrease Atta 5kg", "Increase Atta 5kg", "Remove Atta 5kg"]);
  a.click("lang"); await tick();
  assert.equal(a.d.getElementById("in").getAttribute("aria-label"), "सामान (जैसे तूर दाल 1 किग्रा)");
});

test("old entries that only have a day and month still count as overdue or recent", async () => {
  const dstr = (daysAgo) => new Date(Date.now() - daysAgo * 864e5).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const seed = { customers: [
    { name: "Old", txns: [{ k: "credit", amt: 100, n: "", d: dstr(60) }] },
    { name: "Recent", txns: [{ k: "credit", amt: 100, n: "", d: dstr(5) }] },
  ], items: [] };
  const a = await boot({ storage: { "kiranakhata:v1": JSON.stringify(seed) } });
  assert.match(a.row("Old").textContent, /Overdue/);
  assert.doesNotMatch(a.row("Recent").textContent, /Overdue/);
});

test("the help page explains the app in English and Hindi", async () => {
  const normal = await boot();
  assert.ok(normal.d.querySelector('footer a[href="#help"]'));
  const a = await boot({ url: "http://localhost/#help" });
  const text = () => a.d.querySelector("main").textContent;
  assert.match(text(), /How to use KiranaKhata/);
  assert.match(text(), /Ramesh ne 500 diye/);
  assert.ok(!a.d.getElementById("tabs"));
  a.click("hl"); await tick();
  assert.match(text(), /कैसे इस्तेमाल करें/);
  assert.equal(a.w.localStorage.getItem("kiranakhata:lang"), "hi");
  assert.equal(a.d.documentElement.lang, "hi");
  a.click("hl"); await tick();
  assert.match(text(), /How to use KiranaKhata/);
  assert.equal(a.d.querySelector("main a.btn").getAttribute("href"), "/");
});

test("on Android the contact list can fill a new customer, and nothing is saved until Add", async () => {
  const setup = (select) => (w) => Object.defineProperty(w.navigator, "contacts", { value: { select }, configurable: true });
  const none = await boot();
  assert.ok(!none.d.getElementById("pickc"));
  const a = await boot({ setup: setup(async () => [{ name: ["Gupta Ji"], tel: ["+91 98765 43210"] }]) });
  a.click("pickc"); await tick();
  assert.equal(a.d.getElementById("cn").value, "Gupta Ji");
  assert.equal(a.d.getElementById("cp").value, "+91 98765 43210");
  assert.equal(a.names().length, 0);
  a.click("addc"); await tick();
  await a.say("Gupta Ji ko 100 udhaar"); await a.open("Gupta Ji");
  assert.ok(a.link("WhatsApp reminder").href.startsWith("https://wa.me/919876543210?text="));
  const cancelled = await boot({ setup: setup(async () => { throw new Error("cancelled"); }) });
  cancelled.click("pickc"); await tick();
  assert.equal(cancelled.d.getElementById("cn").value, "");
});
