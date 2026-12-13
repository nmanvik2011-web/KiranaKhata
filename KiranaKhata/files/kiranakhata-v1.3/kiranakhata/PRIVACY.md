# Privacy: what data goes where

KiranaKhata has no accounts, no analytics, no ads and no cookies. This page says exactly what leaves your phone, and when.

## Your ledger stays on your device
Customers, entries, stock, shop name and UPI ID are saved in your browser's local storage on your own device. The app does not upload them anywhere. Backups are files saved to your device, and you decide where they go.

## The sentence you type or speak
- **With AI understanding on** (the server has an API key): the sentence, for example "Sharma ji ko 200 udhaar diya", is sent to this app's server and from there to Anthropic's Claude API, which turns it into an entry. The sentence can contain a customer's name and an amount. The server code keeps no database and does not store sentences. Your hosting provider may keep ordinary request logs such as IP addresses and times, and Anthropic handles the text under its own terms.
- **With AI off, or when it is slow or unavailable:** the built-in parser runs inside the page and nothing leaves your device.

## Voice input
The microphone button uses your browser's built-in speech recognition. In Chrome and some other browsers the audio is processed by the browser maker's online service. KiranaKhata never receives or stores the audio, only the text the browser returns.

## Statement links
"Send statement" creates a link that contains the statement itself: customer name, balance, recent entries, shop name and UPI ID. Nothing is stored on a server, so anyone who has the link can read it. Send it only to that customer.

## WhatsApp and UPI
Reminders and statements open WhatsApp with a message already written. After that, WhatsApp's own terms apply. The "Pay by UPI" button opens the customer's UPI app with your UPI ID and the amount filled in.

## Contacts (Android Chrome only)
"Pick from contacts" asks your browser to open the phone's contact list. You choose one contact and the app copies its name and number into the form. The app cannot see your other contacts, and nothing is sent anywhere.

## No third parties
The app loads nothing from other websites: no fonts, scripts, trackers or ads. A strict security policy (see `vercel.json` and `server.js`) tells the browser to refuse anything that is not the app's own files, so the page cannot quietly send data elsewhere.

## What the app saves on the device
The ledger and settings (local storage) and the app's own files (a service worker cache, so it opens offline). Nothing else.

## The self-check page
Opening `/#check` and tapping "Run check" sends one sample sentence ("Ramesh ne 100 diye") to the AI endpoint to test it. No ledger data is sent.
