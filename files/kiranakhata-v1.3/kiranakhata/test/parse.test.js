import test from "node:test";
import assert from "node:assert/strict";
import { parseEntry, limited, overCap } from "../parse-core.js";

const mock = (text, ok = true) => {
  globalThis.fetch = async () => ({ ok, status: ok ? 200 : 500, json: async () => ({ content: [{ text }] }) });
};

test("parses a payment even when wrapped in code fences", async () => {
  mock('```json\n{"kind":"pay","name":"Ramesh","amount":500,"note":""}\n```');
  assert.deepEqual(await parseEntry("Ramesh ne 500 diye", "k"), { kind: "pay", name: "Ramesh", amount: 500, note: "" });
});

test("rejects text that is not a ledger entry", async () => {
  mock('{"error":"not_a_ledger_entry"}');
  assert.deepEqual(await parseEntry("hello", "k"), { error: "not_a_ledger_entry" });
});

test("rejects a zero or missing amount", async () => {
  mock('{"kind":"credit","name":"Sita","amount":0,"note":""}');
  assert.deepEqual(await parseEntry("Sita ko udhaar", "k"), { error: "not_a_ledger_entry" });
});

test("keeps paise, trims long fields and defaults unknown kinds to credit", async () => {
  mock(JSON.stringify({ kind: "weird", name: "N".repeat(200), amount: 99.6, note: "x".repeat(200) }));
  const r = await parseEntry("x", "k");
  assert.equal(r.kind, "credit");
  assert.equal(r.amount, 99.6);
  assert.equal(r.name.length, 60);
  assert.equal(r.note.length, 80);
});

test("throws when the upstream API fails", async () => {
  mock("{}", false);
  await assert.rejects(parseEntry("x", "k"));
});

test("rate limiter allows 20 requests a minute, then blocks", () => {
  const ip = "test-" + Date.now();
  for (let i = 0; i < 20; i++) assert.equal(limited(ip), false);
  assert.equal(limited(ip), true);
});

test("daily cap blocks once DAILY_CAP is exceeded", () => {
  process.env.DAILY_CAP = "2";
  assert.equal(overCap(), false);
  assert.equal(overCap(), false);
  assert.equal(overCap(), true);
});

test("the prompt explains Hindi number words so amounts come back as digits", async () => {
  let body;
  globalThis.fetch = async (_url, opts) => {
    body = JSON.parse(opts.body);
    return { ok: true, json: async () => ({ content: [{ text: '{"kind":"credit","name":"A","amount":200,"note":""}' }] }) };
  };
  await parseEntry("A ko do sau udhaar", "k");
  assert.match(body.system, /do sau/);
  assert.equal(body.messages[0].content, "A ko do sau udhaar");
});

test("amounts are rounded to two decimals, never to whole rupees", async () => {
  mock('{"kind":"credit","name":"A","amount":49.999,"note":""}');
  assert.equal((await parseEntry("x", "k")).amount, 50);
  mock('{"kind":"credit","name":"A","amount":49.504,"note":""}');
  assert.equal((await parseEntry("x", "k")).amount, 49.5);
});

test("JSON is found even when the model wraps it in a polite sentence", async () => {
  mock('Sure! Here you go: {"kind":"pay","name":"Meena","amount":150,"note":"dal"} Hope that helps.');
  assert.deepEqual(await parseEntry("Meena ne 150 diye", "k"), { kind: "pay", name: "Meena", amount: 150, note: "dal" });
});

test("absurd or broken amounts are refused instead of reaching the ledger", async () => {
  for (const amount of ["1e999", "1e13", "-5", "0", '"abc"', "null"]) {
    mock(`{"kind":"credit","name":"A","amount":${amount},"note":""}`);
    assert.deepEqual(await parseEntry("x", "k"), { error: "not_a_ledger_entry" }, amount);
  }
});

test("the rate limiter forgets idle addresses instead of growing forever", () => {
  for (let i = 0; i < 5100; i++) limited("flood-" + i);
  assert.equal(limited("flood-0"), false);
});
