// Plain Node server for any host: serves the app files and POST /api/parse. No dependencies. Node 18+.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { parseEntry, limited, overCap } from "./parse-core.js";

const KEY = process.env.ANTHROPIC_API_KEY;
const PORT = process.env.PORT || 3000;
if (!KEY) console.warn("ANTHROPIC_API_KEY not set: the app will use its offline parser only.");

// The same headers as vercel.json, so the app is locked down the same way on every host.
const SAFE = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "x-frame-options": "DENY",
  "permissions-policy": "camera=(), geolocation=(), microphone=(self)",
  "content-security-policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};
const NO_CACHE = "no-cache"; // always check for a new version, then reuse the copy if nothing changed
const STATIC = { // whitelist: nothing else on disk is ever served
  "index.html": ["text/html; charset=utf-8", NO_CACHE],
  "app.js": ["text/javascript; charset=utf-8", NO_CACHE],
  "app.css": ["text/css; charset=utf-8", NO_CACHE],
  "sw.js": ["text/javascript", NO_CACHE],
  "manifest.webmanifest": ["application/manifest+json", NO_CACHE],
  "icon-192.png": ["image/png", "public, max-age=86400"],
  "icon-512.png": ["image/png", "public, max-age=86400"],
  "icon-maskable-512.png": ["image/png", "public, max-age=86400"],
};

// Behind a proxy (Render, Railway, Fly, nginx...) every request arrives from the proxy's own address,
// which would make the rate limiter treat all visitors as one person. The proxy appends the real
// visitor as the last X-Forwarded-For entry, so use that when it is there.
const clientIp = (req) =>
  String(req.headers["x-forwarded-for"] || "").split(",").map((s) => s.trim()).filter(Boolean).pop() ||
  req.socket.remoteAddress;

createServer(async (req, res) => {
  const send = (code, body) => {
    res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store", ...SAFE });
    res.end(JSON.stringify(body));
  };
  try {
    const path = req.url.split("?")[0];

    if (path === "/api/parse") {
      if (req.method !== "POST") return send(405, { error: "post_only" });
      if (!KEY) return send(503, { error: "no_api_key" });
      if (limited(clientIp(req))) return send(429, { error: "slow_down" });
      if (overCap()) return send(429, { error: "daily_cap" });
      let raw = "";
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 2000) return send(413, { error: "too_long" });
      }
      let text;
      try {
        text = JSON.parse(raw).text;
      } catch {
        return send(400, { error: "bad_json" });
      }
      return send(200, await parseEntry(typeof text === "string" ? text : "", KEY, process.env.CLAUDE_MODEL || undefined));
    }

    if (req.method === "GET" || req.method === "HEAD") {
      const file = path === "/" ? "index.html" : path.slice(1);
      const entry = Object.hasOwn(STATIC, file) && STATIC[file];
      if (entry) {
        let body = await readFile(new URL("./" + file, import.meta.url));
        const headers = { "content-type": entry[0], "cache-control": entry[1], vary: "accept-encoding", ...SAFE };
        if (/text|javascript|json/.test(entry[0]) && /\bgzip\b/.test(req.headers["accept-encoding"] || "")) {
          body = gzipSync(body);
          headers["content-encoding"] = "gzip";
        }
        res.writeHead(200, headers);
        return res.end(req.method === "HEAD" ? undefined : body);
      }
    }
    send(404, { error: "not_found" });
  } catch {
    send(500, { error: "server_error" });
  }
}).listen(PORT, () => console.log(`KiranaKhata running on http://localhost:${PORT}`));
