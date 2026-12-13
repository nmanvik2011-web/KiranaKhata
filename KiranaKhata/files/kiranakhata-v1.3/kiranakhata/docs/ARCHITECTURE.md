# Architecture

KiranaKhata is a small page (`index.html`, `app.css`, `app.js`) plus a tiny server. There is no framework and no build step.

```mermaid
flowchart LR
  U["Shopkeeper<br/>speaks or types"] --> B["Browser app<br/>index.html + app.js"]
  B -->|"sentence"| A["/api/parse<br/>serverless function or server.js"]
  A -->|"rate limit + daily cap"| C["Claude API"]
  C -->|"entry as JSON"| A
  A --> B
  B -.->|"AI slow or unavailable"| O["Offline parser<br/>built into the page"]
  B <--> L[("localStorage<br/>the ledger stays on the device")]
  B --> W["WhatsApp reminder<br/>or statement link"]
  W --> K["Customer opens the statement page<br/>and taps Pay by UPI"]
```

## Why it is built this way
- **Plain files, no build.** It loads instantly, works offline once visited, and can be hosted anywhere, including plain static hosting and sub-folders. `app.js` is organised in labelled sections: state, formatting, language, reading a sentence, matching names, overdue tracking, voice, actions, sharing, screens, self-check, events and start-up.
- **The server only translates sentences.** `parse-core.js` holds the Claude call, the rate limit and the daily cap. `api/parse.js` (Vercel) and `server.js` (any Node host) are thin wrappers around it, so the API key never reaches the browser.
- **The app never depends on the AI.** If the request fails or takes longer than 6 seconds, the offline parser handles the sentence, so a shopkeeper is never blocked.
- **The ledger never leaves the device** unless the shopkeeper shares a statement link.

## Pages inside the app
The address decides which page opens: `#s=...` is a customer's statement, `#check` is the self-check, `#help` is the bilingual help page, and anything else is the ledger. Changing the hash reloads the page, so a pasted link works in a tab that is already open.

## The service worker
`sw.js` asks the network first, so a new version appears straight away, and saves a copy of every answer. If the network does not answer within 3 seconds, or is missing, the saved copy is used. After one slow answer it skips the waiting for 20 seconds, because the page's files load one after another and would otherwise each wait 3 seconds. All paths are relative, so the app works in a sub-folder as well as at the root of a domain. Requests to `/api/` are never cached.

## Security headers
`vercel.json` and `server.js` send the same set: a Content-Security-Policy that allows scripts, styles, images and connections only from the app's own origin (plus inline styles and `data:` images), `frame-ancestors 'none'` and `X-Frame-Options: DENY` against clickjacking, `nosniff`, no referrer, and a Permissions-Policy that allows only the microphone. Because the code lives in `app.js` rather than inline, the policy blocks injected scripts. `server.js` serves only a whitelist of files.

## Saved data
Everything is one JSON object in `localStorage` under `kiranakhata:v1`:

```json
{
  "customers": [
    { "id": "...", "name": "Ramesh Bhaiya", "phone": "",
      "txns": [ { "k": "credit", "amt": 1240, "n": "rice, oil", "d": "2 Oct", "ts": 1760000000000 } ] }
  ],
  "items": [ { "id": "...", "name": "Toor dal 1kg", "qty": 3, "min": 5 } ],
  "shop": "", "upi": "", "bk": 0, "snz": 0, "sample": false
}
```
`k` is `credit` or `pay`. Amounts are rupees with at most two decimals, and balances are rounded to two decimals so sums never drift. On every load the data is passed through `clean()`, which rebuilds ids, trims lengths and drops unknown fields, so damaged or tampered data cannot break the page. Anything unreadable is copied to `kiranakhata:v1:corrupt` before it can be overwritten.

## Parsing a sentence
1. If the page runs inside Claude's artifact viewer, it uses that built-in capability.
2. Otherwise it posts the sentence to `/api/parse` and waits up to 6 seconds.
3. If that fails, `offline()` runs. It understands Devanagari digits, "ko" and "ne", Hindi and Hinglish number words ("do sau", "dedh hazaar", "दो सौ") and paise. It returns nothing rather than guess.

The server returns `{ kind, name, amount, note }` or `{ error: "not_a_ledger_entry" }`. Amounts are rounded to two decimals, and empty input never reaches the API.

## Matching names
`find()` compares words after dropping honorifics such as "ji" and "bhaiya". Different honorifics ("Aunty" and "Uncle") keep people apart. When the spoken name and a stored name use different scripts, it compares consonant skeletons, so रमेश matches Ramesh. If more than one customer fits, the app asks which one instead of guessing.

## Statement links
`#s=` followed by base64url JSON: `{ s: shop, u: upi, n: name, b: balance, g: date, t: [[kind, amount, note, date], ...] }`. The page decodes it, escapes every field and shows a read-only statement. The Pay button appears only for a valid-looking UPI ID and a balance above zero.

## Safety rails
- Destructive actions (remove, reset, replace with sample data, restore a backup) ask first.
- A failed save shows a warning with a backup button instead of failing silently.
- Two open tabs stay in sync through the `storage` event.
- Double taps are ignored while an entry is being processed.
- The server limits input to 300 characters, allows 20 requests a minute per visitor, and stops at `DAILY_CAP` AI calls a day (best-effort on serverless hosts). Behind a proxy, `server.js` identifies a visitor by the last `X-Forwarded-For` address.
- Amounts must be positive, at most ₹1,000,000,000,000 and finite, so a very long run of digits can never reach the ledger.
- Customer rows can be opened from the keyboard, and inputs and buttons have accessible names.

## Tests
`npm test` runs the parser, rate-limit, daily-cap, serverless-handler and real-HTTP server tests, with the server running against a fake Claude API. `npm run test:ui` runs browser-level checks of the whole app in jsdom, including a seeded random-actions test that checks the ledger stays consistent after a reload.
