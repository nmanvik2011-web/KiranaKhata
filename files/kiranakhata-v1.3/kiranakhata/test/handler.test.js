// The Vercel serverless function, called directly with fake request/response objects.
import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/parse.js";

const makeRes = () => ({ code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const call = async (req) => { const res = makeRes(); await handler(req, res); return res; };
const ipn = (() => { let n = 0; return () => `9.9.9.${++n}`; })();
const req = (o = {}) => ({ method: "POST", headers: { "x-forwarded-for": ipn() }, body: { text: "Sharma ji ko 200 udhaar diya" }, ...o });
const claude = (text, ok = true) => { globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => ({ content: [{ text }] }) }); };
const entry = '{"kind":"credit","name":"Sharma ji","amount":200,"note":""}';

test("only POST is accepted", async () => {
  assert.equal((await call(req({ method: "GET" }))).code, 405);
});

test("503 when the API key is missing", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const r = await call(req());
  assert.equal(r.code, 503);
  assert.deepEqual(r.body, { error: "no_api_key" });
});

test("accepts a parsed JSON body or a JSON string, and treats junk as empty", async () => {
  process.env.ANTHROPIC_API_KEY = "k";
  claude(entry);
  assert.deepEqual((await call(req())).body, { kind: "credit", name: "Sharma ji", amount: 200, note: "" });
  assert.equal((await call(req({ body: JSON.stringify({ text: "Sharma ji ko 200 udhaar" }) }))).code, 200);
  const junk = await call(req({ body: "not json" }));
  assert.equal(junk.code, 200);
  assert.deepEqual(junk.body, { error: "not_a_ledger_entry" });
});

test("an upstream failure becomes a clean 500", async () => {
  process.env.ANTHROPIC_API_KEY = "k";
  claude("{}", false);
  const r = await call(req());
  assert.equal(r.code, 500);
  assert.deepEqual(r.body, { error: "server_error" });
});

test("rate limit applies per IP", async () => {
  process.env.ANTHROPIC_API_KEY = "k";
  claude(entry);
  const same = { "x-forwarded-for": "7.7.7.7" };
  const codes = [];
  for (let i = 0; i < 22; i++) codes.push((await call(req({ headers: same }))).code);
  assert.ok(codes.slice(0, 20).every((c) => c === 200));
  assert.ok(codes.slice(20).every((c) => c === 429));
});
