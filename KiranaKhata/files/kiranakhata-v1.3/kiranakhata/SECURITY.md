# Security

## Reporting a problem
Please report security problems privately rather than in a public issue. Use GitHub's **Report a vulnerability** option on the repository's Security tab, or email the maintainer at _add your email here_. Say what you did, what you expected and what happened, and avoid including real customer data.

## How it is protected
- **The API key stays on the server.** It is read from an environment variable and never sent to the browser or stored in the repository.
- **The AI endpoint is public by design,** because a shopkeeper has no login. It is limited by input length (300 characters), a per-visitor rate limit, a daily cap on AI calls and your own Anthropic spend limit. The main risk is that someone uses up the daily cap, which only makes the app fall back to its built-in parser.
- **Everything shown on a page is escaped,** including customer names, notes, statement links and restored backups, and a strict Content-Security-Policy blocks scripts that are not the app's own. Hostile names and tampered backups are covered by tests.
- **Statement links contain the statement itself.** Anyone who has a link can read it, so share it only with that customer.

## Known gaps
- There is no login or app lock. Anyone who can open the phone can open the ledger.
- The ledger is kept in the browser's storage on the device and is not encrypted by the app.
- On serverless hosts the rate limit and daily cap live in memory and are best-effort.
