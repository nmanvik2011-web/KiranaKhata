# Changelog

Versions are grouped from the project's history, newest first.

## 1.3
- Built-in help page (**Help** in the footer, or `#help`): example sentences and what each button does, in English and Hindi.
- **Pick from contacts** on Android Chrome fills in a new customer's name and phone number.
- Deploy guide, English and Hindi user guides, security policy, bug-report and pull-request templates.

## 1.2
- Paise are kept exactly, with no silent rounding. Absurdly large numbers are refused.
- Two open tabs stay in sync. A failed save shows a warning instead of failing silently.
- Sample data is labelled and clears in one tap. Loading it or restoring a backup asks first. Sample customers have no phone numbers.
- Double taps are ignored, a slow AI request falls back to the built-in parser after 6 seconds, and typed text survives a screen refresh.
- A strict Content-Security-Policy and other security headers, enabled by moving the code into `app.js` and `app.css`.
- Customer rows work from the keyboard, and inputs and buttons have accessible names.
- Self-check page (`#check`) that shows what works on a device.
- Service worker: slow connections fall back to the saved copy after 3 seconds, and all paths are relative so the app also works from a sub-folder.
- Server: proxy-aware rate limiting, daily cap on AI calls, gzip, HEAD requests, clearer error codes.

## 1.1
- Undo, delete any of the last 10 entries, rename a customer, add a phone number later.
- Backup and restore as a file, last-backup tracking and a reminder, Home Screen tip.
- Statements a customer can open, with a Pay by UPI button. Full payment in one tap.
- Smart name matching across Hindi and English spellings. Overdue flags after 30 days.
- Number words ("do sau", "दो सौ") and Hindi-script input. Voice input with a listening indicator.
- Installable, offline app. Search, today's totals, example sentences.
- Automated tests and a GitHub Actions workflow.

## 1.0
- First version: udhaar ledger, stock list, WhatsApp reminders, Hindi and English interface.
- AI reading of typed or spoken sentences through a small server, with a built-in parser as fallback.
