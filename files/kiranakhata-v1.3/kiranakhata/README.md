# 🛒 KiranaKhata

**A shopkeeper's udhaar notebook you can talk to, in Hindi, Hinglish or English.**

Live demo: _paste your deployed link here_ · Built solo for Rack It Up 2026 (Local Business & Commerce) by Manvik

[Deploy guide](docs/DEPLOY.md) · [User guide](docs/USER-GUIDE.md) · [हिंदी गाइड](docs/USER-GUIDE.hi.md) · [Architecture](docs/ARCHITECTURE.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [License](LICENSE)

<p align="center">
  <img src="docs/screenshots/01-home.webp" width="190" alt="The first screen, with example sentences to try">
  <img src="docs/screenshots/02-ledger.webp" width="190" alt="A customer with reminder, statement and payment buttons">
  <img src="docs/screenshots/03-statement.webp" width="190" alt="The statement a customer sees, with a Pay by UPI button">
</p>
<p align="center">
  <img src="docs/screenshots/04-summary.webp" width="190" alt="The summary, shop details and backup">
  <img src="docs/screenshots/05-dark.webp" width="190" alt="Dark mode">
  <img src="docs/screenshots/06-hindi.webp" width="190" alt="The Hindi interface">
</p>

## The problem
Small shops in India run on credit (*udhaar*). The record is usually a paper notebook or the shopkeeper's memory. Entries are slow to write while a queue waits, easy to lose, and awkward to chase. Nobody stops to fill in a form, so the debt goes unrecorded.

## Try it
1. Open the app and tap **Try with demo data**.
2. Tap an example sentence under "Just say it", or type or speak your own, for example "Meena ko do sau udhaar".
3. Open a customer to send a WhatsApp reminder or a statement, or to record a full payment.
4. Add your shop name and UPI ID in **Summary** to get a Pay button on statements.

## What it does

**Record without typing**
- Say or type "Sharma ji ko 200 udhaar diya, chawal" and it becomes a ledger entry. New customers are created for you.
- Hindi script ("रमेश ने 500 दिए"), number words ("do sau", "dedh hazaar", "दो सौ") and paise ("49.50") all work, with the AI or without it.
- The offline parser needs "ko" or "ne" after the name when the amount is in words, and it refuses to guess instead of recording a wrong amount. Absurdly large numbers are refused too.
- The mic button shows when it is listening and explains if the browser blocks it. What it hears goes into the box for you to check; nothing is saved until you tap Add.
- Example sentences let a first-time visitor try it without typing.
- On Android Chrome, **Pick from contacts** fills in a new customer's name and phone number. Nothing is saved until you tap Add.

**Names**
- "Ram" is not mistaken for "Ramesh", and "Sharma Aunty" and "Sharma Uncle" stay separate.
- Hindi and English spellings of one name (रमेश / Ramesh) are matched.
- An ambiguous name asks you to be specific instead of guessing.

**Fix mistakes**
- Undo the last entry, delete any of the last 10, rename a customer, add a phone number later, remove stock items.
- The Enter key submits whichever box you are typing in.

**Collect what you are owed**
- A running balance per customer, the date of their last payment, and an **Overdue** flag after 30 days without one. "Collect first" lists overdue customers on top.
- A one-tap WhatsApp reminder in Hinglish that includes your shop name and UPI ID.
- **Send a statement:** a read-only snapshot of one customer's balance and recent entries. If you saved your UPI ID it shows a "Pay ₹X by UPI" button. The data travels inside the link, so nothing is stored on a server.
- Full payment in one tap, search once the list grows, and a "today at a glance" summary.

**Stock**
- Counts with restock alerts that feed an automatic shopping list.

**Keep your data safe**
- Installable and offline. Data stays on the device.
- Backup and restore as a file, last-backup tracking, a reminder once you have 15+ entries, and a Home Screen tip (Safari can delete a site's saved data after about a week without use; Home Screen apps are exempt).
- A warning appears at once if the browser cannot save, and two open tabs stay in sync.
- Loading sample data or restoring a backup asks before it replaces anything. Sample data is labelled and clears in one tap, and the sample customers have no phone numbers, so a demo reminder can never message a stranger.
- Double taps are ignored, a slow AI request falls back to the offline parser after 6 seconds, and the text you are typing survives a screen refresh or a failed parse.
- Damaged or old-format saved data never breaks the page.

**Language and access**
- A Hindi / English toggle covers labels, confirmations and prompts, and a built-in help page (**Help** in the footer) shows example sentences and what each button does.
- Everything works from the keyboard, inputs and buttons are labelled for screen readers, and colour contrast is checked in light and dark mode.

## How it works
A small web app (`index.html`, `app.css`, `app.js`: no framework, no build step). To understand a spoken or typed sentence it asks Claude through a small server (`/api/parse`), so the API key never reaches the browser. If the server or network is unavailable, a built-in rule parser takes over, so the shopkeeper is never blocked. Add `#check` to the app's address to open a self-check page that shows what works on that device, including whether the AI endpoint answers.

```
index.html, app.css, app.js         the app: page, styles and code
sw.js, manifest.webmanifest, icons  offline use and installing
api/parse.js                        Vercel serverless function (POST /api/parse)
server.js                           the same endpoint, plus the app files, for any Node host
parse-core.js                       the Claude call, rate limit and daily cap
test/                               backend tests (npm test)
ui-tests/                           browser-level tests (npm run test:ui)
docs/                               deploy and GitHub guides, user guides (English and Hindi), architecture, screenshots
examples/sample-backup.json         a ready-made ledger to try "Restore backup"
.github/workflows/ci.yml            runs both test suites on every push
vercel.json                         security headers for Vercel
.env.example                        the settings the server understands
PRIVACY.md, SECURITY.md, LICENSE      what data goes where, how it is protected, and the licence (MIT)
CONTRIBUTING.md, CHANGELOG.md       how to help, and what changed in each version
```

## Run locally
```bash
export ANTHROPIC_API_KEY=your_key_here
npm start
# open http://localhost:3000
```
Needs Node 18+. No dependencies. Without a key the app still works using the offline parser. To keep your settings in a file instead, copy `.env.example` to `.env` and run `npm run start:env` (Node 20.6 or newer).

## Test
GitHub Actions runs both suites on every push (see `.github/workflows/ci.yml`). To try restoring a backup quickly, use `examples/sample-backup.json`.

- `npm test` runs the parser, rate-limit, daily-cap, serverless-handler and real-HTTP server tests (the server is run against a fake Claude API) with Node's built-in test runner. No dependencies.
- `npm run test:ui` installs jsdom temporarily (nothing is saved to `package.json`) and runs browser-level checks of the app: entry, name matching, undo, overdue flags, statements, the UPI button, backup and restore, search, stock, Hindi, keyboard use, the self-check page, and recovery from damaged saved data.

## Deploy (visitors need no login)
Easiest from a computer: unzip, then upload the folder's contents (not the zip) to a new GitHub repo. It can be done from a phone browser, but you have to add the files one at a time.

The [deploy guide](docs/DEPLOY.md) has the same steps with a troubleshooting table for the self-check. Short version:

**Vercel**
1. Push this repo to GitHub. Keep `api/parse.js` inside the `api` folder.
2. On vercel.com, create a new project and import the repo. Leave build settings empty.
3. Add the environment variable `ANTHROPIC_API_KEY`. Optional: `DAILY_CAP` (default 300 AI requests a day) and `CLAUDE_MODEL` (default `claude-sonnet-5-5`; a smaller model such as `claude-haiku-5-5` is faster and cheaper, so try it on your own sentences first). Then deploy.
4. Open the `.vercel.app` link it gives you. Anyone can use it. Add `#check` to the end of the link on your phone to run the self-check.

**Any Node host:** set `ANTHROPIC_API_KEY` and run `npm start`. Behind a proxy the rate limiter uses the last `X-Forwarded-For` address. If the server is exposed directly, someone could fake that header to dodge the per-minute limit; the daily cap still applies.

**Static hosting only (for example GitHub Pages):** upload `index.html`, `app.js`, `app.css`, `sw.js`, `manifest.webmanifest` and the three icon files. It also works from a sub-folder such as a project page. Everything works except AI parsing, which falls back to the offline parser.

Both `vercel.json` and `server.js` send a strict Content-Security-Policy: scripts, styles, images and connections are allowed only from the app's own address.

> The `/api/parse` endpoint is public. Set a spend limit on your Anthropic account before sharing the link, and never commit your API key.

## Known limits
- There is no app lock: anyone who can open the phone can open the ledger.
- Data lives on one device. Backup and restore are manual; there is no live sync between phones yet.
- Undo only reverts the most recent entry.
- Matching Hindi and English spellings is approximate (it compares consonant sounds), so check the confirmation line after each entry.
- Entries made before timestamps were stored only have a day and month, so "overdue" is estimated for them.
- A statement link is a snapshot: anyone who has the link can read it, and it does not update.
- UPI buttons depend on the customer's phone and UPI app; Android is the best case.
- The offline parser only handles simple phrases.
- Voice input needs a Chrome- or Safari-style browser.
- The rate limit and daily cap live in memory, so on serverless hosts they are best-effort. Use a shared store in production.
- Tested with automated browser-style tests and in desktop Chrome; not yet tried on iPhone Safari or with a real microphone.

## Roadmap
Live sync between phones, an optional PIN lock, full edit history, clickable UPI links inside WhatsApp reminders, more regional languages, a weekly "who is running late" digest.
