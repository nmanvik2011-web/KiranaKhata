// Vercel serverless function: POST /api/parse  { "text": "Sharma ji ko 200 udhaar diya" }
import { parseEntry, limited, overCap } from "../parse-core.js";

// Vercel parses JSON bodies, but accept a JSON string too and ignore anything else.
const bodyText = (b) => { if (typeof b === "string") { try { b = JSON.parse(b); } catch { return ""; } } return String(b?.text ?? ""); };

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "post_only" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: "no_api_key" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "slow_down" });
  if (overCap()) return res.status(429).json({ error: "daily_cap" });
  try {
    return res.status(200).json(await parseEntry(bodyText(req.body), key, process.env.CLAUDE_MODEL || undefined));
  } catch {
    return res.status(500).json({ error: "server_error" });
  }
}
