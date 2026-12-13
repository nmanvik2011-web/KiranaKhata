// Runs the real server.js over HTTP against a fake Claude API, so the whole request path is exercised.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createServer as netServer } from "node:net";
import { spawn } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const freePort = () => new Promise((res) => { const s = netServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

const seen = [];
let mode = "ok";
const upstream = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    seen.push({ url: req.url, headers: req.headers, body: JSON.parse(body || "{}") });
    if (mode === "fail") { res.writeHead(500); return res.end("{}"); }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ content: [{ type: "text", text: '{"kind":"credit","name":"Sharma ji","amount":200,"note":"chawal"}' }] }));
  });
});
await new Promise((r) => upstream.listen(0, r));
const upstreamUrl = `http://127.0.0.1:${upstream.address().port}`;

const children = [];
async function start(env = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, ["server.js"], { cwd: root, env: { ...process.env, PORT: String(port), ...env }, stdio: ["ignore", "pipe", "pipe"] });
  children.push(child);
  await new Promise((resolve, reject) => {
    child.stdout.on("data", (d) => /running on/.test(String(d)) && resolve());
    child.on("error", reject);
    setTimeout(() => reject(new Error("server did not start")), 5000);
  });
  return `http://127.0.0.1:${port}`;
}
after(() => { children.forEach((c) => c.kill()); upstream.close(); });
const post = (base, text) => fetch(base + "/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
const live = { ANTHROPIC_API_KEY: "test-key", ANTHROPIC_BASE_URL: upstreamUrl };

test("a sentence reaches the Claude API with the right headers and returns parsed", async () => {
  const base = await start(live);
  const r = await post(base, "Sharma ji ko 200 udhaar diya, chawal");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { kind: "credit", name: "Sharma ji", amount: 200, note: "chawal" });
  const call = seen.at(-1);
  assert.equal(call.url, "/v1/messages");
  assert.equal(call.headers["x-api-key"], "test-key");
  assert.equal(call.headers["anthropic-version"], "2023-06-01");
  assert.equal(call.body.model, "claude-sonnet-5-5");
  assert.equal(call.body.max_tokens, 200);
  assert.equal(call.body.messages[0].content, "Sharma ji ko 200 udhaar diya, chawal");
});

test("CLAUDE_MODEL overrides the default model", async () => {
  const base = await start({ ...live, CLAUDE_MODEL: "claude-haiku-5-5" });
  await post(base, "Ramesh ne 100 diye");
  assert.equal(seen.at(-1).body.model, "claude-haiku-5-5");
});

test("input is capped at 300 characters and empty input never reaches the API", async () => {
  const base = await start(live);
  await post(base, "x".repeat(1000));
  assert.equal(seen.at(-1).body.messages[0].content.length, 300);
  const count = seen.length;
  const r = await post(base, "   ");
  assert.deepEqual(await r.json(), { error: "not_a_ledger_entry" });
  assert.equal(seen.length, count);
});

test("only whitelisted files are served, with safe headers", async () => {
  const base = await start(live);
  const home = await fetch(base + "/");
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.equal(home.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await fetch(base + "/sw.js")).status, 200);
  assert.equal((await fetch(base + "/app.js")).status, 200);
  assert.equal((await fetch(base + "/app.css")).status, 200);
  assert.equal((await fetch(base + "/manifest.webmanifest")).status, 200);
  assert.equal((await fetch(base + "/icon-maskable-512.png")).status, 200);
  for (const p of ["/server.js", "/parse-core.js", "/package.json", "/..%2Fserver.js"]) assert.equal((await fetch(base + p)).status, 404, p);
});

test("upstream errors become a clean 500", async () => {
  const base = await start(live);
  mode = "fail";
  const r = await post(base, "Ramesh ne 100 diye");
  mode = "ok";
  assert.equal(r.status, 500);
  assert.deepEqual(await r.json(), { error: "server_error" });
});

test("without an API key the endpoint says so", async () => {
  const base = await start({ ANTHROPIC_API_KEY: "" });
  const r = await post(base, "Ramesh ne 100 diye");
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: "no_api_key" });
});

test("rate limit: 20 requests a minute, then 429", async () => {
  const base = await start(live);
  const codes = [];
  for (let i = 0; i < 25; i++) codes.push((await post(base, "Ramesh ne 100 diye")).status);
  assert.ok(codes.slice(0, 20).every((c) => c === 200));
  assert.ok(codes.slice(20).every((c) => c === 429));
});

test("daily cap: DAILY_CAP=2 allows two calls, then 429", async () => {
  const base = await start({ ...live, DAILY_CAP: "2" });
  const codes = [];
  for (let i = 0; i < 3; i++) codes.push((await post(base, "Ramesh ne 100 diye")).status);
  assert.deepEqual(codes, [200, 200, 429]);
});

test("text files are gzip-compressed when the browser accepts it, images are not", async () => {
  const base = await start(live);
  const gz = await fetch(base + "/", { headers: { "accept-encoding": "gzip" } });
  assert.equal(gz.headers.get("content-encoding"), "gzip");
  assert.match(await gz.text(), /KiranaKhata/);
  const plain = await fetch(base + "/", { headers: { "accept-encoding": "identity" } });
  assert.equal(plain.headers.get("content-encoding"), null);
  const png = await fetch(base + "/icon-192.png", { headers: { "accept-encoding": "gzip" } });
  assert.equal(png.headers.get("content-encoding"), null);
});

test("HEAD works for static files, and /api/parse only accepts POST", async () => {
  const base = await start(live);
  const head = await fetch(base + "/", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  const get = await fetch(base + "/api/parse");
  assert.equal(get.status, 405);
  assert.deepEqual(await get.json(), { error: "post_only" });
});

test("a malformed request body is a 400, not a server error", async () => {
  const base = await start(live);
  const r = await fetch(base + "/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: "bad_json" });
  const noText = await fetch(base + "/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: 42 }) });
  assert.deepEqual(await noText.json(), { error: "not_a_ledger_entry" });
});

test("names that exist on every object never reach the file system", async () => {
  const base = await start(live);
  for (const p of ["/constructor", "/__proto__", "/toString", "/hasOwnProperty"]) assert.equal((await fetch(base + p)).status, 404, p);
});

test("security and cache headers are sent on pages and API answers", async () => {
  const base = await start(live);
  const page = await fetch(base + "/");
  const csp = page.headers.get("content-security-policy");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(page.headers.get("x-frame-options"), "DENY");
  assert.match(page.headers.get("permissions-policy"), /microphone=\(self\)/);
  assert.equal(page.headers.get("cache-control"), "no-cache");
  const icon = await fetch(base + "/icon-192.png");
  assert.match(icon.headers.get("cache-control"), /max-age=86400/);
  const api = await post(base, "Ramesh ne 100 diye");
  assert.equal(api.headers.get("cache-control"), "no-store");
  assert.match(api.headers.get("content-security-policy"), /default-src 'self'/);
});

test("behind a proxy each visitor gets their own rate limit (last X-Forwarded-For entry)", async () => {
  const base = await start(live);
  const as = (ip) => fetch(base + "/api/parse", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.9.9.9, ${ip}` }, body: JSON.stringify({ text: "Ramesh ne 100 diye" }) });
  const codes = [];
  for (let i = 0; i < 22; i++) codes.push((await as("203.0.113.7")).status);
  assert.ok(codes.slice(0, 20).every((c) => c === 200));
  assert.ok(codes.slice(20).every((c) => c === 429));
  assert.equal((await as("203.0.113.8")).status, 200);
});
