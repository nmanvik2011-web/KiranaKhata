# Putting KiranaKhata online

This is the step-by-step version of the README's deploy section. You need a GitHub account, a Vercel account (or another host) and an Anthropic API key for the AI part. Check each service's current plans and prices yourself, because they change.

## 1. Put the code on GitHub

**From a computer (easiest)**
1. Unzip `kiranakhata.zip`.
2. On github.com choose **New repository**, give it a name and make it **Public**.
3. Choose **uploading an existing file**, drag in the *contents* of the unzipped folder (not the zip itself) and commit.
4. Check that the `api`, `docs`, `test`, `ui-tests` and `examples` folders arrived. Hidden items such as `.github` and `.gitignore` are easy to miss when dragging; the app runs without them, but the automatic tests need `.github`.

**From a phone browser** (possible, but slow): use **Add file → Create new file** for each file. Typing `api/parse.js` as the file name creates the folder for you. The icons are images, so add them with **Upload files**. The app needs at least: `index.html`, `app.js`, `app.css`, `sw.js`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `parse-core.js`, `package.json`, `api/parse.js` and `vercel.json`.

## 2. Get an Anthropic API key
Create an account in the Anthropic Console and make a key. **Set a spend limit on your account before you share your link.** The AI endpoint is public: anyone with the link can use it. Without a key the app still works with its built-in parser, just without the AI.

## 3. Deploy on Vercel
1. Sign in to vercel.com with GitHub, add a new project and import your repository. Leave the build settings empty.
2. Before you deploy, open the project's environment variables and add `ANTHROPIC_API_KEY`. Optional: `DAILY_CAP` (AI calls per day, default 300) and `CLAUDE_MODEL` (default `claude-sonnet-5-5`; a smaller model such as `claude-haiku-5-5` is faster and cheaper, so try it on your own sentences first). The menu names may differ slightly from these.
3. Deploy. Vercel gives you a link that ends in `.vercel.app`.

If you add or change the key after the first deploy, redeploy so it takes effect.

## 4. Check it on your phone
Open your link with `#check` on the end and tap **Run check**. Each line should show a tick, except the optional ones.

| Line | If it shows ✗ |
| --- | --- |
| Secure connection | Open the link that starts with `https://`. Install and offline mode need it. |
| Saving data on this device | The browser blocks storage (private browsing, or storage is full). Use a normal tab. |
| Works offline | Reload once; the helper registers on the first visit. It also needs `https://`. |
| Added to Home Screen | Optional. Android: browser menu → Install app. iPhone: Share → Add to Home Screen. |
| Browser keeps data | Optional. Keep making backups from Summary. |
| Voice input | Use Chrome or Safari. Typing always works. |
| AI understanding: "no API key on the server" | Add `ANTHROPIC_API_KEY` in the host's settings and redeploy. |
| AI understanding: "no backend here" | The host is static-only, or `api/parse.js` was not uploaded inside an `api` folder. |
| AI understanding: "limit reached" | The per-minute limit or the daily cap was hit. Wait, or raise `DAILY_CAP`. |
| AI understanding: "unexpected reply" | The endpoint answered, but not with the sample entry. Look at the host's logs, or try another `CLAUDE_MODEL`. |

The app never needs the AI to work. If that line fails, entries still go through the offline parser.

## 5. Updating
Push your changes to GitHub and Vercel redeploys. The service worker asks the network first, so people get the new version on their next visit. On a very slow connection they may see the saved version once.

## Other hosts
- **Any Node host:** set `ANTHROPIC_API_KEY` and run `npm start`. Behind a proxy the rate limiter uses the last `X-Forwarded-For` address.
- **Static hosting only (for example GitHub Pages):** upload `index.html`, `app.js`, `app.css`, `sw.js`, `manifest.webmanifest` and the three icons. It works from a sub-folder too. Everything works except AI parsing.

## Costs and safety
- Every AI call costs a little. The server limits input to 300 characters, allows 20 requests a minute per visitor and stops at `DAILY_CAP` calls a day. Your account's spend limit is the real safety net.
- Never put your key in the repository. `.gitignore` already excludes `.env`.
