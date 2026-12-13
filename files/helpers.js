// Loads the browser modules in js/ into a plain Node context so their logic can be tested without a browser.
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { webcrypto } from "node:crypto";

export function loadKK(files = ["kk.js", "schema.js", "analytics.js"]) {
  const ctx = { console, crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, Uint8Array };
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(readFileSync(new URL(`../js/${f}`, import.meta.url), "utf8"), ctx, { filename: f });
  return ctx.KK;
}
// a clock for tests: Thursday 10 Dec 2026, 3 PM local time
export const NOW = new Date(2026, 11, 10, 15, 0, 0).getTime();
export const DAY = 864e5;
