// Shared by server.js (any Node host) and api/parse.js (Vercel).
const SYSTEM = `You parse messages from an Indian shopkeeper (Hindi, Hinglish or English) about udhaar (credit) in a ledger.
Reply with JSON only: {"kind":"credit"|"pay","name":string,"amount":number,"note":string}.
"credit" = the shopkeeper gave goods or money on credit. "pay" = the customer paid the shopkeeper.
"note" = items mentioned, else "". "amount" is in rupees and may include paise (for example 49.5). Convert Hindi or Hinglish number words to digits (for example "do sau" = 200, "paanch sau" = 500, "dedh hazaar" = 1500, "दो हज़ार" = 2000). Keep names in the spelling used. If the message is not a ledger entry, reply {"error":"not_a_ledger_entry"}.`;

const hits = new Map(); // naive in-memory rate limit: 20 requests/minute per IP
export function limited(ip) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] >= 60000) hits.delete(k); // forget idle addresses
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

let capDay = "", capUsed = 0; // best-effort daily cap on AI calls (per server instance)
export function overCap() {
  const day = new Date().toISOString().slice(0, 10);
  if (day !== capDay) { capDay = day; capUsed = 0; }
  return ++capUsed > Number(process.env.DAILY_CAP || 300);
}

export async function parseEntry(text, key, model = "claude-sonnet-5-5") {
  if (!String(text ?? "").trim()) return { error: "not_a_ledger_entry" }; // never pay for an empty request
  const r = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com") + "/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: 200, system: SYSTEM, messages: [{ role: "user", content: String(text).slice(0, 300) }] }),
  });
  if (!r.ok) throw new Error("upstream " + r.status);
  const raw = (await r.json()).content?.[0]?.text ?? "{}";
  const j = JSON.parse((raw.match(/\{[\s\S]*\}/) || ["{}"])[0]); // tolerate a polite sentence around the JSON
  const amount = Number(j.amount);
  if (j.error || !j.name || !(amount > 0) || !Number.isFinite(amount) || amount > 1e12) return { error: "not_a_ledger_entry" };
  return {
    kind: j.kind === "pay" ? "pay" : "credit",
    name: String(j.name).slice(0, 60),
    amount: Math.round(amount * 100) / 100,
    note: String(j.note || "").slice(0, 80),
  };
}
