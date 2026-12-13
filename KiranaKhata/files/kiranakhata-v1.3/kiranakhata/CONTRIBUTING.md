# Contributing

Thanks for helping. The app is small plain HTML, CSS and JavaScript, with a tiny Node server. There is no build step.

## Run it
```bash
npm start            # http://localhost:3000 (add ANTHROPIC_API_KEY for AI reading; the app works without it)
```

## Test it
```bash
npm test             # backend tests, no dependencies
npm run test:ui      # browser-level tests (installs jsdom temporarily)
```
Both must pass before a pull request is merged. GitHub Actions runs them on every push.

## Where things are
See the file map in the README and `docs/ARCHITECTURE.md`. In short: `app.js` is the app, split into labelled sections; `parse-core.js` is the server-side sentence reader; `server.js` and `api/parse.js` are the two ways to host it.

## Style
- Plain JavaScript, no frameworks and no build tools. Keep it readable on a phone's slow connection.
- Format with Prettier at width 100 (`.prettierrc.json`) and follow `.editorconfig`.
- Escape everything that is shown on a page. New text goes through the language dictionary so Hindi and English both work.
- Money is rupees with at most two decimals. Anything that records money should be easy to undo.

## Pull requests
Use the template. Describe what changed, how you tested it, and add screenshots for anything people can see. Please keep real customer data out of screenshots and issues.

## Translations
Hindi text should be read by a native speaker before shopkeepers use it. Improvements to `docs/USER-GUIDE.hi.md` and the Hindi strings in `app.js` are very welcome.

## Security
Report problems privately, as described in `SECURITY.md`.
