/* Encrypted backups and PIN hashing with the browser's own Web Crypto (no libraries).
   A backup is locked with AES-256-GCM. The key comes from the passphrase with PBKDF2-SHA256, 600,000
   rounds and a random salt, so a stolen file is useless without the passphrase. */
(function (KK) {
  "use strict";
  var ITER = 600000,
    FORMAT = "kiranakhata-encrypted-backup";
  function te() {
    return new TextEncoder();
  }
  function b64(buf) {
    var b = new Uint8Array(buf),
      s = "";
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return btoa(s);
  }
  function unb64(s) {
    var r = atob(s),
      b = new Uint8Array(r.length);
    for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i);
    return b;
  }
  function rnd(n) {
    return crypto.getRandomValues(new Uint8Array(n));
  }
  async function derive(pass, salt, iter, usage) {
    var base = await crypto.subtle.importKey("raw", te().encode(pass), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, usage);
  }
  KK.crypto = {
    FORMAT: FORMAT,
    ITER: ITER,
    available: function () {
      return typeof crypto !== "undefined" && !!crypto.subtle;
    },
    isEncrypted: function (o) {
      return !!o && typeof o === "object" && o.format === FORMAT && !!o.data && !!o.salt && !!o.iv;
    },
    encrypt: async function (text, pass, iter) {
      iter = iter || ITER;
      var salt = rnd(16),
        iv = rnd(12),
        key = await derive(pass, salt, iter, ["encrypt"]),
        ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, te().encode(text));
      return { format: FORMAT, v: 1, kdf: "PBKDF2-SHA256", iter: iter, salt: b64(salt), iv: b64(iv), data: b64(ct) };
    },
    // throws Error("wrong passphrase") when the passphrase is wrong or the file was changed
    decrypt: async function (o, pass) {
      if (!KK.crypto.isEncrypted(o)) throw new Error("not an encrypted backup");
      var iter = Math.min(Math.max(Number(o.iter) || ITER, 1000), 5e6);
      try {
        var key = await derive(pass, unb64(o.salt), iter, ["decrypt"]),
          pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv) }, key, unb64(o.data));
        return new TextDecoder().decode(pt);
      } catch (e) {
        throw new Error("wrong passphrase");
      }
    },
    newSalt: function () {
      return b64(rnd(16));
    },
    // PINs are short, so this only keeps casual snoopers out. It does not protect against a determined attacker.
    hashPin: async function (pin, salt) {
      var base = await crypto.subtle.importKey("raw", te().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
      return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: unb64(salt), iterations: 100000, hash: "SHA-256" }, base, 256));
    },
  };
})(self.KK);
