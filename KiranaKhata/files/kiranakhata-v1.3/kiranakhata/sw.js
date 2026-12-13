// Network first, so a new version shows up straight away. If the network is slow (over 3 seconds)
// or missing, the last saved copy is used instead, so the app always opens. All paths are relative,
// so it also works when the app is hosted in a sub-folder.
const CACHE = "kiranakhata-v2";
const FILES = ["./", "index.html", "app.js", "app.css", "manifest.webmanifest", "icon-192.png"];
const NETWORK_WAIT_MS = 3000; // how long to wait for the network before using the saved copy
const SLOW_PERIOD_MS = 20000; // after one slow answer, skip the waiting for a while (the page's files load one after another)
let slowUntil = 0;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;

  // always ask the network too, so the saved copy is refreshed whenever an answer does arrive
  let answered = false;
  const fromNetwork = fetch(e.request).then((response) => {
    answered = true;
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
    }
    return response;
  });
  e.waitUntil(fromNetwork.catch(() => {}));

  const saved = () =>
    caches.match(e.request).then((hit) => hit || (e.request.mode === "navigate" ? caches.match("index.html") : undefined));

  if (Date.now() < slowUntil) {
    e.respondWith(saved().then((hit) => hit || fromNetwork));
    return;
  }
  const tooSlow = new Promise((_, reject) =>
    setTimeout(() => {
      if (!answered) slowUntil = Date.now() + SLOW_PERIOD_MS;
      reject();
    }, NETWORK_WAIT_MS),
  );
  e.respondWith(Promise.race([fromNetwork, tooSlow]).catch(() => saved().then((hit) => hit || fromNetwork)));
});
