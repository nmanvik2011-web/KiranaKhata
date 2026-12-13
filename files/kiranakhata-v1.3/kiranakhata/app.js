/* KiranaKhata: the whole app, with no framework and no build step.
   Sections: state and storage, formatting, language, understanding a sentence, matching names,
   overdue tracking, voice input, ledger actions, sharing, screens, self-check, events, start-up. */
(function () {

  // -----------------------------------------------------------------------------
  // State and storage
  // -----------------------------------------------------------------------------
  var KEY = "kiranakhata:v1",
    S = { customers: [], items: [] },
    tab = "ledger",
    open = null,
    LAST = null,
    bmsg = "",
    SQ = "",
    SAVEERR = false;
  var qmsg = "";
  function load() {
    try {
      var r = localStorage.getItem(KEY);
      if (r) {
        try {
          S = clean(JSON.parse(r));
        } catch (e) {
          try {
            localStorage.setItem(KEY + ":corrupt", r);
          } catch (x) {}
        }
      }
    } catch (e) {}
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
      SAVEERR = false;
    } catch (e) {
      SAVEERR = true;
    }
  }
  function clean(d) {
    if (!d || !Array.isArray(d.customers) || !Array.isArray(d.items)) throw 0;
    return {
      sample: !!d.sample,
      bk: Number(d.bk) || 0,
      snz: Number(d.snz) || 0,
      shop: String(d.shop || "").slice(0, 40),
      upi: String(d.upi || "").slice(0, 60),
      customers: d.customers.map(function (c) {
        return {
          id: uid(),
          name: String(c.name || "?").slice(0, 60),
          phone: String(c.phone || "").slice(0, 20),
          txns: (Array.isArray(c.txns) ? c.txns : []).map(function (t) {
            return {
              k: t.k === "pay" ? "pay" : "credit",
              amt: money(t.amt),
              n: String(t.n || "").slice(0, 80),
              d: String(t.d || "").slice(0, 20),
              ts: Number(t.ts) || 0,
            };
          }),
        };
      }),
      items: d.items.map(function (i) {
        return {
          id: uid(),
          name: String(i.name || "?").slice(0, 60),
          qty: Math.max(0, Number(i.qty) || 0),
          min: Math.max(0, Number(i.min) || 0),
        };
      }),
    };
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  // Amounts are rupees with at most two decimals. Anything that is not a sensible
  // positive number (including Infinity from a very long run of digits) is refused.
  var MAX_AMOUNT = 1e12;
  function reducedMotion() {
    try {
      return matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (e) {
      return false;
    }
  }
  function money(x) {
    x = Number(x);
    return isFinite(x) && x > 0 && x <= MAX_AMOUNT ? Math.round(x * 100) / 100 : 0;
  }
  function okAmt(x) {
    return money(x) > 0;
  }

  // -----------------------------------------------------------------------------
  // Formatting helpers
  // -----------------------------------------------------------------------------
  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s;
    return d.innerHTML.replace(/"/g, "&quot;");
  }
  function inr(n) {
    n = Math.round(Math.abs(n) * 100) / 100;
    return (
      "₹" +
      (n % 1
        ? n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : n.toLocaleString("en-IN"))
    );
  }
  function bal(c) {
    return (
      Math.round(
        c.txns.reduce(function (a, t) {
          return a + (t.k === "credit" ? t.amt : -t.amt);
        }, 0) * 100,
      ) / 100
    );
  }
  function ago(ts) {
    var n = Math.floor((Date.now() - ts) / 864e5);
    return n <= 0 ? "today" : n === 1 ? "yesterday" : n + " days ago";
  }
  function today() {
    return new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  // -----------------------------------------------------------------------------
  // Language (Hindi / English)
  // -----------------------------------------------------------------------------
  function T(en, hi) {
    return LANG === "hi" ? hi : en;
  }
  var LANG = "en",
    HM = Object.assign(Object.create(null), {
      "Udhaar ledger and stock alerts for your neighbourhood shop. Works offline on any phone.":
        "आपकी दुकान के लिए उधार खाता और स्टॉक अलर्ट। किसी भी फ़ोन पर ऑफ़लाइन चलता है।",
      Udhaar: "उधार",
      Undo: "पूर्ववत करें",
      Help: "मदद",
      "📇 Pick from contacts": "📇 संपर्कों से चुनें",
      "🧪 You are looking at sample data. Clear it before you enter your own customers.":
        "🧪 यह नमूना डेटा है। अपने ग्राहक जोड़ने से पहले इसे हटा दें।",
      "Clear sample data": "नमूना डेटा हटाएं",
      "Add your shop name and UPI ID so reminders look right and statements get a Pay button.":
        "अपनी दुकान का नाम और UPI ID जोड़ें, ताकि याद दिलाने के संदेश सही दिखें और हिसाब में भुगतान का बटन आए।",
      "⚠️ This device can’t save your ledger right now (private browsing or full storage). Save a backup before you close this page.":
        "⚠️ यह डिवाइस अभी आपका खाता सेव नहीं कर पा रहा (प्राइवेट ब्राउज़िंग या स्टोरेज भरा)। पेज बंद करने से पहले बैकअप सेव करें।",
      "Try:": "आज़माएं:",
      "No backup yet": "अभी तक कोई बैकअप नहीं",
      Later: "बाद में",
      "💾 Save a backup so a lost phone doesn’t lose your ledger.":
        "💾 बैकअप सेव करें, ताकि फ़ोन खो जाने पर भी आपका खाता न जाए।",
      "Tip: add KiranaKhata to your Home Screen. On iPhone, Safari can clear a site’s saved data if you don’t open it for about a week.":
        "सुझाव: KiranaKhata को होम स्क्रीन पर जोड़ें। iPhone पर Safari लगभग एक हफ़्ते तक न खोलने पर साइट का सेव किया डेटा मिटा सकता है।",
      "Phone number": "फ़ोन नंबर",
      "Credit given today": "आज दिया उधार",
      "Received today": "आज मिले",
      Overdue: "देरी",
      "no payment yet": "अब तक कोई भुगतान नहीं",
      "Search customers": "ग्राहक खोजें",
      "Full payment received": "पूरा पैसा मिला",
      "Send statement": "हिसाब भेजें",
      "Shop details": "दुकान की जानकारी",
      "Used in WhatsApp reminders.": "WhatsApp याद दिलाने के संदेश में इस्तेमाल होता है।",
      "Shop name": "दुकान का नाम",
      "UPI ID (optional)": "UPI ID (वैकल्पिक)",
      Backup: "बैकअप",
      "Your ledger lives on this phone only. Save a copy now and then.":
        "आपका खाता सिर्फ़ इसी फ़ोन में रहता है। समय-समय पर कॉपी सेव करें।",
      "Save backup": "बैकअप सेव करें",
      "Restore backup": "बैकअप वापस लाएं",
      "Say it. It’s in the ledger.": "बोलिए, खाते में दर्ज।",
      "Shopkeepers don’t have time for forms. Speak or type “Sharma ji ko 200 udhaar diya” and KiranaKhata records it, tracks who owes you, and sets up the reminder in one tap.":
        "दुकानदार के पास फ़ॉर्म भरने का समय नहीं होता। “शर्मा जी को 200 उधार दिया” बोलें या लिखें, KiranaKhata उसे दर्ज करता है, बकाया का हिसाब रखता है और एक टैप में याद दिलाने का संदेश तैयार करता है।",
      "Try with demo data": "डेमो डेटा के साथ आज़माएं",
      Free: "मुफ़्त",
      "No login": "बिना लॉगिन",
      "Works offline": "ऑफ़लाइन चलता है",
      "Built by Manvik for Rack It Up 2026. Your ledger stays on your device.":
        "Rack It Up 2026 के लिए Manvik द्वारा बनाया गया। आपका खाता आपके फ़ोन पर ही रहता है।",
      Stock: "स्टॉक",
      Summary: "सारांश",
      "✨ Just say it": "✨ बस बोलिए",
      "Type or speak in Hindi, Hinglish or English: “Sharma ji ko 200 udhaar diya, chawal”":
        "हिंदी, हिंग्लिश या अंग्रेज़ी में लिखें या बोलें: “शर्मा जी को 200 उधार दिया, चावल”",
      Add: "जोड़ें",
      "Gave on credit": "उधार दिया",
      "Got payment": "पैसे मिले",
      "WhatsApp reminder": "WhatsApp पर याद दिलाएं",
      "Remove customer": "ग्राहक हटाएं",
      settled: "चुकता",
      Restock: "स्टॉक भरें",
      "Total udhaar pending": "कुल बकाया उधार",
      "Customers owing": "बकाया वाले ग्राहक",
      "Items to restock": "भरने वाला सामान",
      "Collect first": "पहले वसूली करें",
      "Shopping list": "खरीदारी सूची",
      "Nobody owes you. 🎉": "किसी का बकाया नहीं। 🎉",
      "Everything is stocked.": "सारा सामान मौजूद है।",
      "Reset all data": "सारा डेटा मिटाएं",
      "No customers yet. Add one, or": "अभी कोई ग्राहक नहीं। जोड़ें, या",
      "load demo data": "डेमो डेटा लोड करें",
      "No items yet. Add what you sell and when you want a restock alert.":
        "अभी कोई सामान नहीं। जो बेचते हैं और कब अलर्ट चाहिए, जोड़ें।",
      "Customer name": "ग्राहक का नाम",
      "Phone (optional)": "फ़ोन (वैकल्पिक)",
      "Amount ₹": "राशि ₹",
      "Note (rice, oil…)": "नोट (चावल, तेल…)",
      "Item (e.g. Toor dal 1kg)": "सामान (जैसे तूर दाल 1 किग्रा)",
      Qty: "मात्रा",
      "Alert at": "अलर्ट पर",
      हिन्दी: "English",
    }),
    HR = [
      [/^owes /, "देना है "],
      [/^advance /, "एडवांस "],
      [/^last paid (\d+) days ago$/, "आख़िरी भुगतान $1 दिन पहले"],
      [/^last paid yesterday$/, "आख़िरी भुगतान कल"],
      [/^last paid today$/, "आख़िरी भुगतान आज"],
      [/^Last backup: today$/, "आख़िरी बैकअप: आज"],
      [/^Last backup: yesterday$/, "आख़िरी बैकअप: कल"],
      [/^Last backup: (\d+) days ago$/, "आख़िरी बैकअप: $1 दिन पहले"],
      [/^alert at (\d+)$/, "अलर्ट: $1"],
      [/^\(only (\d+) left\)$/, "(सिर्फ़ $1 बचे)"],
    ];
  function trs(s) {
    var t = s.trim();
    if (!t) return s;
    if (HM[t]) return s.replace(t, HM[t]);
    for (var i = 0; i < HR.length; i++)
      if (HR[i][0].test(t)) return s.replace(t, t.replace(HR[i][0], HR[i][1]));
    return s;
  }
  function tr() {
    var w = document.createTreeWalker(document.querySelector("main"), NodeFilter.SHOW_TEXT),
      n;
    while ((n = w.nextNode())) {
      if (n.__en === undefined) n.__en = n.nodeValue;
      n.nodeValue = LANG === "hi" ? trs(n.__en) : n.__en;
    }
    Array.prototype.forEach.call(document.querySelectorAll("input[placeholder]"), function (e) {
      if (e.__ph === undefined) e.__ph = e.placeholder;
      e.placeholder = LANG === "hi" && HM[e.__ph] ? HM[e.__ph] : e.__ph;
      e.setAttribute(
        "aria-label",
        e.id === "qt" ? T("Say or type an entry", "एंट्री बोलें या लिखें") : e.placeholder,
      );
    });
    document.documentElement.lang = LANG === "hi" ? "hi" : "en";
  }

  // -----------------------------------------------------------------------------
  // Understanding a sentence: AI first, then the built-in parser
  // -----------------------------------------------------------------------------
  function offline(s) {
    s = s.replace(/[०-९]/g, function (d) {
      return "०१२३४५६७८९".indexOf(d);
    });
    if (/\d\.\d{3,}/.test(s)) return null;
    var m = s.match(/(\d[\d,]*(?:\.\d{1,2})?)/),
      amt = m
        ? parseFloat(m[1].replace(/,/g, ""))
        : /\s(?:ko|ne|को|ने)(?=\s|$)/i.test(s)
          ? numwords(s)
          : 0;
    if (!okAmt(amt)) return null;
    var pay =
      /(^|\s)(ne|ने)(\s|$)|paid|received|jama|mila|payment|wapas|chukaya|चुकाया|जमा|मिले|मिला/i.test(
        s,
      );
    return {
      kind: pay ? "pay" : "credit",
      name: s.split(/\s+(?:ko|ne|को|ने|paid|received|gave)(?=\s|$)|\d/i)[0].trim(),
      amount: amt,
      note: "",
    };
  }
  var NW = Object.assign(Object.create(null), {
      ek: 1,
      एक: 1,
      do: 2,
      दो: 2,
      teen: 3,
      तीन: 3,
      char: 4,
      chaar: 4,
      चार: 4,
      paanch: 5,
      panch: 5,
      पांच: 5,
      पाँच: 5,
      chhe: 6,
      chhah: 6,
      छह: 6,
      छे: 6,
      saat: 7,
      सात: 7,
      aath: 8,
      आठ: 8,
      nau: 9,
      नौ: 9,
      das: 10,
      दस: 10,
      bees: 20,
      बीस: 20,
      pachas: 50,
      pachaas: 50,
      पचास: 50,
    }),
    NU = Object.assign(Object.create(null), {
      sau: 100,
      सौ: 100,
      hazaar: 1000,
      hazar: 1000,
      hajar: 1000,
      हज़ार: 1000,
      हजार: 1000,
      lakh: 100000,
      लाख: 100000,
    }),
    NH = Object.assign(Object.create(null), { dedh: 1.5, डेढ़: 1.5, dhai: 2.5, ढाई: 2.5 });
  function numwords(s) {
    var p = s.toLowerCase().split(/\s+(?:ko|ne|को|ने)(?=\s|$)/),
      t = (p.length > 1 ? p.slice(1).join(" ") : p[0]).split(/[\s,.]+/),
      tot = 0,
      cur = 0,
      used = 0;
    t.forEach(function (w, i) {
      var nx = t[i + 1];
      if (NU[nx] && (NW[w] || NH[w])) cur = NW[w] || NH[w];
      else if (NW[w] >= 10) {
        cur += NW[w];
        used = 1;
      } else if (NU[w]) {
        tot += (cur || 1) * NU[w];
        cur = 0;
        used = 1;
      }
    });
    tot += cur;
    return used && tot > 0 ? Math.round(tot) : 0;
  }
  async function parse(s) {
var ac = window.AbortController ? new AbortController() : null,
      tm =
        ac &&
        setTimeout(function () {
          ac.abort();
        }, window.KK_AI_MS || 6000);
    try {
      var q = await fetch("api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: s }),
        signal: ac ? ac.signal : undefined,
      });
      if (q.ok) {
        var r2 = await q.json();
        if (r2 && okAmt(r2.amount) && r2.name) return r2;
      }
    } catch (e) {
    } finally {
      if (tm) clearTimeout(tm);
    }
    return offline(s);
  }
  var BUSY = false;
  async function submitEntry() {
    if (BUSY) return;
    BUSY = true;
    var b = document.getElementById("qgo");
    if (b) b.disabled = true;
    try {
      await processEntry();
    } finally {
      BUSY = false;
      var b2 = document.getElementById("qgo");
      if (b2) b2.disabled = false;
    }
  }
  async function processEntry() {
    var el = document.getElementById("qt"),
      s = el.value.trim();
    if (!s) return;
    document.getElementById("qm").textContent = T("Understanding…", "समझ रहे हैं…");
    var p = await parse(s);
    if (!p || !okAmt(p.amount) || !p.name) {
      qmsg = T(
        "Couldn’t understand. Try: Ramesh ko 200 udhaar.",
        "समझ नहीं आया। ऐसे बोलें: रमेश को 200 उधार।",
      );
      render();
      return;
    }
    var f = find(p.name);
    if (f.length > 1) {
      qmsg =
        T("Which one? Say the full name: ", "कौन सा? पूरा नाम बोलें: ") +
        f
          .map(function (x) {
            return x.name;
          })
          .join(", ");
      render();
      document.getElementById("qt").value = s;
      return;
    }
    var c = f[0];
    var made = !c;
    if (!c) {
      c = { id: uid(), name: p.name, phone: "", txns: [] };
      S.customers.push(c);
    }
    c.txns.push({
      ts: Date.now(),
      k: p.kind === "pay" ? "pay" : "credit",
      amt: Math.round(p.amount * 100) / 100,
      n: p.note || "",
      d: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    });
    var qi = document.getElementById("qt");
    if (qi) qi.value = "";
    LAST = { id: c.id, made: made };
    save();
    qmsg =
      "✓ " +
      (p.kind === "pay" ? T("Received ", "मिले ") : T("Credit ", "उधार ")) +
      inr(p.amount) +
      " · " +
      c.name +
      " " +
      (bal(c) > 0 ? T("owes ", "का बकाया ") + inr(bal(c)) : T("is settled", "का हिसाब चुकता"));
    render();
  }

  // -----------------------------------------------------------------------------
  // Matching names across spellings and scripts
  // -----------------------------------------------------------------------------
  var HON =
      /^(ji|bhaiya|bhai|aunty|auntie|uncle|sir|madam|didi|ben|bhabhi|sahab|saab|shri|shree|mr|mrs|जी|भैया|भाई|आंटी|अंकल|दीदी|भाभी|साहब|श्री)$/,
    DV = {};
  "क k|ख kh|ग g|घ gh|ङ n|च ch|छ ch|ज j|झ jh|ञ n|ट t|ठ th|ड d|ढ dh|ण n|त t|थ th|द d|ध dh|न n|प p|फ f|ब b|भ bh|म m|य y|र r|ल l|ळ l|व v|श sh|ष sh|स s|ह h"
    .split("|")
    .forEach(function (p) {
      DV[p[0]] = p.slice(2);
    });
  function words(n) {
    return n
      .toLowerCase()
      .split(/[^\p{L}\p{M}]+/u)
      .filter(Boolean);
  }
  function skel(w) {
    var x = "";
    if (/[\u0900-\u097F]/.test(w)) {
      for (var i = 0; i < w.length; i++) x += DV[w[i]] || "";
    } else x = w.replace(/ph/g, "f").replace(/[^a-z]/g, "");
    return x
      .replace(/[aeiouy]/g, "")
      .replace(/w/g, "v")
      .replace(/h/g, "")
      .replace(/(.)\1+/g, "$1");
  }
  function plain(w) {
    return w.replace(/(.)\1+/g, "$1");
  }
  function toks(n, sk) {
    var t = words(n),
      core = t.filter(function (w) {
        return !HON.test(w);
      });
    return (core.length ? core : t).map(sk ? skel : plain);
  }
  function hon(n) {
    return words(n)
      .filter(function (w) {
        return HON.test(w) && w !== "ji" && w !== "जी";
      })
      .join();
  }
  function find(name) {
    var dv = /[\u0900-\u097F]/.test(name),
      ex = [],
      su = [];
    S.customers.forEach(function (c) {
      var x = /[\u0900-\u097F]/.test(c.name) !== dv,
        a = toks(name, x),
        b = toks(c.name, x);
      if (!a.length || !b.length) return;
      var ha = hon(name),
        hb = hon(c.name);
      if (!x && ha && hb && ha !== hb) return;
      if (a.slice().sort().join("|") === b.slice().sort().join("|")) ex.push(c);
      else if (
        a.every(function (w) {
          return b.indexOf(w) > -1;
        })
      )
        su.push(c);
    });
    return ex.length ? ex : su;
  }

  // -----------------------------------------------------------------------------
  // Overdue tracking
  // -----------------------------------------------------------------------------
  function when(t) {
    if (t.ts) return t.ts;
    var m = /^(\d{1,2})\s+([A-Za-z]{3})/.exec(t.d || "");
    var mo = m ? "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(m[2].toLowerCase()) : -1;
    if (mo < 0) return 0;
    var y = new Date().getFullYear(),
      x = new Date(y, mo, +m[1]).getTime();
    if (x > Date.now() + 864e5) x = new Date(y - 1, mo, +m[1]).getTime();
    return x;
  }
  function lastPay(c) {
    return c.txns.reduce(function (m, t) {
      return t.k === "pay" ? Math.max(m, when(t)) : m;
    }, 0);
  }
  function firstAt(c) {
    return c.txns.reduce(function (m, t) {
      var w = when(t);
      return w && (!m || w < m) ? w : m;
    }, 0);
  }
  function late(c) {
    if (bal(c) <= 0) return 0;
    var r = lastPay(c) || firstAt(c);
    return r && Date.now() - r > 30 * 864e5 ? 1 : 0;
  }
  function age(c, b) {
    if (b <= 0) return "";
    var lp = lastPay(c);
    return (
      '<div class="sub" style="margin:0">' +
      (lp ? "last paid " + ago(lp) : "no payment yet") +
      (late(c) ? ' <span class="low">Overdue</span>' : "") +
      "</div>"
    );
  }

  // -----------------------------------------------------------------------------
  // Voice input
  // -----------------------------------------------------------------------------
  function setMic(on) {
    var b = document.getElementById("qmic");
    if (b) {
      b.classList.toggle("listening", on);
      b.textContent = on ? "⏺" : "🎤";
    }
  }
  function flash(m) {
    var e = document.getElementById("qm");
    if (e) e.textContent = m;
  }
  function listen() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition,
      R = new SR();
    R.lang = "hi-IN";
    R.interimResults = true;
    R.maxAlternatives = 1;
    R.onstart = function () {
      setMic(true);
      flash(T("Listening… speak now", "सुन रहे हैं… बोलिए"));
    };
    R.onend = function () {
      setMic(false);
    };
    R.onerror = function (ev) {
      flash(
        ev.error === "not-allowed" || ev.error === "service-not-allowed"
          ? T(
              "Microphone is blocked. Allow it in your browser settings.",
              "माइक्रोफ़ोन बंद है। ब्राउज़र सेटिंग में अनुमति दें।",
            )
          : ev.error === "no-speech"
            ? T(
                "Didn’t hear anything. Tap the mic and try again.",
                "कुछ सुनाई नहीं दिया। माइक दबाकर फिर बोलें।",
              )
            : T("Couldn’t hear that. Try again or type it.", "सुनाई नहीं दिया। फिर बोलें या लिखें।"),
      );
    };
    R.onresult = function (ev) {
      var s = "";
      for (var i = 0; i < ev.results.length; i++) s += ev.results[i][0].transcript;
      var q = document.getElementById("qt");
      if (q) q.value = s;
      if (ev.results[ev.results.length - 1].isFinal)
        flash(T("Check the text, then tap Add.", "टेक्स्ट देख लें, फिर ‘जोड़ें’ दबाएं।"));
    };
    try {
      R.start();
    } catch (e) {
      flash(T("Couldn’t start the microphone.", "माइक्रोफ़ोन शुरू नहीं हुआ।"));
    }
  }

  // -----------------------------------------------------------------------------
  // Actions on the ledger
  // -----------------------------------------------------------------------------
  function tx(id, k) {
    var c = S.customers.filter(function (x) {
        return x.id === id;
      })[0],
      a =
        Math.round(
          parseFloat(String(document.getElementById("amt").value).replace(/,/g, "")) * 100,
        ) / 100;
    if (!c || !okAmt(a)) return;
    c.txns.push({
      ts: Date.now(),
      k: k,
      amt: a,
      n: document.getElementById("note").value.trim(),
      d: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
    });
    LAST = { id: id, made: false };
    qmsg = T("✓ Saved", "✓ सेव हुआ");
    save();
    render();
  }
  function settle(id) {
    var c = S.customers.filter(function (x) {
      return x.id === id;
    })[0];
    if (!c) return;
    var b = bal(c);
    if (b <= 0) return;
    c.txns.push({ ts: Date.now(), k: "pay", amt: b, n: "full payment", d: today() });
    LAST = { id: id, made: false };
    qmsg = "✓ " + c.name + T(" settled ", " का हिसाब चुकता ") + inr(b);
    save();
    render();
  }
  function undo() {
    if (!LAST) return;
    var c = S.customers.filter(function (x) {
      return x.id === LAST.id;
    })[0];
    if (!c) {
      LAST = null;
      qmsg = T("Nothing to undo", "पूर्ववत करने को कुछ नहीं");
      render();
      return;
    }
    c.txns.pop();
    if (LAST.made && !c.txns.length)
      S.customers = S.customers.filter(function (x) {
        return x !== c;
      });
    LAST = null;
    qmsg = T("Undone ✓", "वापस लिया ✓");
    save();
    render();
  }
  // Android Chrome can open the phone's contact list. A pick only fills the name and phone boxes;
  // nothing is saved until the shopkeeper taps Add, and contacts are never sent anywhere.
  function contactsOk() {
    return !!(navigator.contacts && navigator.contacts.select);
  }
  async function pickContact() {
    try {
      var picked = await navigator.contacts.select(["name", "tel"], { multiple: false });
      var c = picked && picked[0];
      if (!c) return;
      var name = document.getElementById("cn"),
        tel = document.getElementById("cp");
      if (name && c.name && c.name[0]) name.value = String(c.name[0]).slice(0, 60);
      if (tel && c.tel && c.tel[0]) tel.value = String(c.tel[0]).slice(0, 20);
    } catch (e) {}
  }
  function demo() {
    S.customers = [
      {
        id: uid(),
        name: "Sharma Aunty",
        phone: "",
        txns: [
          { k: "credit", amt: 850, n: "weekly ration", d: "10 Nov" },
          { k: "pay", amt: 300, n: "", d: "14 Nov" },
        ],
      },
      {
        id: uid(),
        name: "Ramesh Bhaiya",
        phone: "",
        txns: [{ k: "credit", amt: 1240, n: "rice, oil", d: "2 Oct" }],
      },
      {
        id: uid(),
        name: "Priya PG",
        phone: "",
        txns: [
          { k: "credit", amt: 220, n: "snacks", d: "15 Nov" },
          { k: "pay", amt: 220, n: "", d: "16 Nov" },
        ],
      },
    ];
    S.items = [
      { id: uid(), name: "Toor dal 1kg", qty: 3, min: 5 },
      { id: uid(), name: "Amul butter", qty: 12, min: 4 },
      { id: uid(), name: "Maggi 12-pack", qty: 2, min: 3 },
    ];
    save();
    render();
  }
  function backup() {
    try {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: "application/json" }));
      a.download = "kiranakhata-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      S.bk = Date.now();
      save();
      bm(T("Backup saved to your downloads.", "बैकअप डाउनलोड में सेव हुआ।"));
    } catch (e) {
      bm(T("Couldn’t save a backup here.", "यहाँ बैकअप सेव नहीं हो सका।"));
    }
  }
  function bm(m) {
    bmsg = m;
    var e = document.getElementById("bm");
    if (e) e.textContent = m;
  }

  // -----------------------------------------------------------------------------
  // Sharing: reminders, statements and UPI
  // -----------------------------------------------------------------------------
  function wa(c) {
    var p = (c.phone || "").replace(/\D/g, "");
    if (p.length === 10) p = "91" + p;
    var m =
      "Namaste " +
      c.name +
      ", " +
      (S.shop || "hamari dukaan") +
      " se ek chhoti si yaad dilayi: " +
      inr(bal(c)) +
      " baaki hai." +
      (S.upi ? " UPI: " + S.upi + "." : "") +
      " Dhanyavaad!";
    return "https://wa.me/" + p + "?text=" + encodeURIComponent(m);
  }
  function enc(o) {
    return btoa(unescape(encodeURIComponent(JSON.stringify(o))))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  function dec(x) {
    x = x.replace(/-/g, "+").replace(/_/g, "/");
    while (x.length % 4) x += "=";
    return JSON.parse(decodeURIComponent(escape(atob(x))));
  }
  function stmt(c) {
    var u =
      location.href.split("#")[0] +
      "#s=" +
      enc({
        s: S.shop || "",
        u: S.upi || "",
        n: c.name,
        b: bal(c),
        g: new Date().toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        t: c.txns.slice(-8).map(function (x) {
          return [x.k === "pay" ? "p" : "c", x.amt, x.n || "", x.d];
        }),
      });
    var p = (c.phone || "").replace(/\D/g, "");
    if (p.length === 10) p = "91" + p;
    return (
      "https://wa.me/" +
      p +
      "?text=" +
      encodeURIComponent("Namaste " + c.name + ", yeh aapka hisaab hai: " + u)
    );
  }
  function statement() {
    var m = location.hash.match(/^#s=([\w-]+)$/);
    if (!m) return false;
    try {
      var o = dec(m[1]);
      if (!o || !Array.isArray(o.t)) throw 0;
      var b = Number(o.b) || 0;
      var up =
        /^[\w.\-]{2,}@[\w.\-]{2,}$/.test(String(o.u || "")) && b > 0
          ? '<p><a class="btn" href="' +
            esc(
              "upi://pay?pa=" +
                o.u +
                "&pn=" +
                encodeURIComponent(String(o.s || "Shop")) +
                "&am=" +
                b.toFixed(2) +
                "&cu=INR&tn=Udhaar",
            ) +
            '">Pay ' +
            inr(b) +
            " by UPI</a></p>"
          : "";
      document.title = "Statement – " + String(o.n || "");
      document.querySelector("main").innerHTML =
        "<h1>🧾 " +
        esc(String(o.s || "Shop statement")) +
        '</h1><p class="sub">Hisaab for <b>' +
        esc(String(o.n || "")) +
        "</b> · as of " +
        esc(String(o.g || "")) +
        '</p><div class="stat"><b class="' +
        (b > 0 ? "owe" : "clear") +
        '">' +
        (b > 0 ? inr(b) : "₹0") +
        "</b><span>" +
        (b > 0 ? "Baaki / balance due" : "Sab chukta / all settled") +
        "</span></div>" +
        up +
        '<div class="card"><ul class="hist" style="margin:0">' +
        o.t
          .slice(-8)
          .reverse()
          .map(function (x) {
            return (
              "<li><span>" +
              esc(String(x[3] || "")) +
              " · " +
              esc(String(x[2] || (x[0] === "p" ? "payment" : "credit"))) +
              "</span><span>" +
              (x[0] === "p" ? "−" : "+") +
              inr(Number(x[1]) || 0) +
              "</span></li>"
            );
          })
          .join("") +
        '</ul></div><p class="sub" style="text-align:center">A snapshot sent by your shop. Made with KiranaKhata.</p>';
      return true;
    } catch (e) {
      return false;
    }
  }

  // -----------------------------------------------------------------------------
  // Screens
  // -----------------------------------------------------------------------------
  function installed() {
    try {
      return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    } catch (e) {
      return false;
    }
  }
  function nag() {
    var n = S.customers.reduce(function (a, c) {
        return a + c.txns.length;
      }, 0),
      now = Date.now();
    if (n < 15 || (S.bk && now - S.bk < 14 * 864e5) || now - (S.snz || 0) < 7 * 864e5) return "";
    return '<div class="card row"><span class="grow">💾 Save a backup so a lost phone doesn’t lose your ledger.</span><button id="bk2">Save backup</button><button class="alt" id="snz">Later</button></div>';
  }
  function tries() {
    if (S.customers.length && !S.sample) return "";
    return (
      '<div class="row" style="margin-top:8px"><span class="sub" style="margin:0">Try:</span>' +
      [
        "Sharma ji ko 200 udhaar diya, chawal",
        "Meena ko do sau udhaar",
        "Sharma ji ne 100 diye",
        "रमेश ने दो सौ दिए",
      ]
        .map(function (x) {
          return (
            '<button class="alt" data-say="' +
            esc(x) +
            '" style="min-height:36px;padding:6px 10px;font-size:13px">' +
            esc(x) +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function sampleBar() {
    if (!S.sample) return "";
    return '<div class="card row"><span class="grow">🧪 You are looking at sample data. Clear it before you enter your own customers.</span><button id="clrs" class="alt">Clear sample data</button></div>';
  }
  function quick() {
    return (
      '<div class="card"><b>✨ Just say it</b><div class="sub" style="margin:2px 0 8px">Type or speak in Hindi, Hinglish or English: “Sharma ji ko 200 udhaar diya, chawal”</div><div class="row"><input id="qt" class="grow" placeholder="Ramesh ne 500 diye…"><button class="alt" id="qmic" title="Speak" aria-label="Speak">🎤</button><button id="qgo">Add</button></div>' +
      tries() +
      '<div class="sub" id="qm" role="status" aria-live="polite" style="margin-top:8px">' +
      esc(qmsg) +
      "</div>" +
      (LAST
        ? '<div style="margin-top:8px"><button class="alt" id="undo">Undo</button></div>'
        : "") +
      "</div>"
    );
  }
  function ledger() {
    var h =
      quick() +
      sampleBar() +
      nag() +
      '<div class="card"><div class="row"><input id="cn" class="grow" placeholder="Customer name"><input id="cp" class="grow" inputmode="tel" placeholder="Phone (optional)"><button id="addc">Add</button></div>' +
      (contactsOk()
        ? '<div class="row" style="margin-top:8px"><button class="alt" id="pickc">📇 Pick from contacts</button></div>'
        : "") +
      "</div>";
    if (!S.customers.length)
      h +=
        '<div class="empty">No customers yet. Add one, or <a href="#" id="demo">load demo data</a>.</div>';
    if (S.customers.length > 5)
      h +=
        '<input id="qs" placeholder="Search customers" value="' +
        esc(SQ) +
        '" style="margin-top:8px">';
    S.customers
      .slice()
      .sort(function (a, b) {
        return bal(b) - bal(a);
      })
      .forEach(function (c) {
        var b = bal(c),
          o = open === c.id;
        h +=
          '<div class="card" data-n="' +
          esc(c.name.toLowerCase()) +
          '"><div class="row" data-open="' +
          c.id +
          '" role="button" tabindex="0" aria-expanded="' +
          (o ? "true" : "false") +
          '" style="cursor:pointer"><div class="grow"><b>' +
          esc(c.name) +
          "</b>" +
          age(c, b) +
          '</div><div class="bal ' +
          (b > 0 ? "owe" : "clear") +
          '">' +
          (b > 0 ? "owes " + inr(b) : b < 0 ? "advance " + inr(b) : "settled") +
          "</div></div>";
        if (o) {
          h +=
            '<div class="row" style="margin-top:10px"><input id="amt" class="grow" inputmode="decimal" placeholder="Amount ₹"><input id="note" class="grow" placeholder="Note (rice, oil…)"></div>' +
            '<div class="row" style="margin-top:8px"><button data-cr="' +
            c.id +
            '">Gave on credit</button><button class="alt" data-pay="' +
            c.id +
            '">Got payment</button>' +
            (b > 0
              ? '<a class="btn alt" target="_blank" rel="noopener" href="' +
                wa(c) +
                '">WhatsApp reminder</a>'
              : "") +
            (b > 0
              ? '<button class="alt" data-settle="' + c.id + '">Full payment received</button>'
              : "") +
            '<a class="btn alt" target="_blank" rel="noopener" href="' +
            stmt(c) +
            '">Send statement</a></div><div class="row" style="margin-top:8px"><input id="en" class="grow" value="' +
            esc(c.name) +
            '" aria-label="Name"><input id="ep" class="grow" inputmode="tel" placeholder="Phone number" value="' +
            esc(c.phone || "") +
            '"></div>' +
            (!S.shop && !S.upi
              ? '<div class="sub" style="margin:8px 0 0">Add your shop name and UPI ID so reminders look right and statements get a Pay button.</div><button class="alt" data-go="sum" style="margin-top:6px">Shop details</button>'
              : "") +
            '<ul class="hist">';
          c.txns
            .slice(-10)
            .reverse()
            .forEach(function (t, j) {
              var ix = c.txns.length - 1 - j;
              h +=
                "<li><span>" +
                esc(t.d) +
                " · " +
                esc(t.n || (t.k === "credit" ? "credit" : "payment")) +
                "</span><span>" +
                (t.k === "credit" ? "+" : "−") +
                inr(t.amt) +
                ' <button class="alt" data-dt="' +
                c.id +
                ":" +
                ix +
                '" style="padding:1px 8px;margin-left:6px;min-height:30px;min-width:30px" aria-label="Delete entry">×</button></span></li>';
            });
          h +=
            '</ul><div style="margin-top:8px"><button class="alt" data-delc="' +
            c.id +
            '">Remove customer</button></div>';
        }
        h += "</div>";
      });
    return h;
  }
  function stock() {
    var h =
      '<div class="card"><div class="row"><input id="in" class="grow" placeholder="Item (e.g. Toor dal 1kg)"><input id="iq" style="width:80px" inputmode="numeric" placeholder="Qty"><input id="im" style="width:80px" inputmode="numeric" placeholder="Alert at"><button id="addi">Add</button></div></div>';
    if (!S.items.length)
      h +=
        '<div class="empty">No items yet. Add what you sell and when you want a restock alert.</div>';
    S.items
      .slice()
      .sort(function (a, b) {
        return (a.qty <= a.min ? 0 : 1) - (b.qty <= b.min ? 0 : 1);
      })
      .forEach(function (i) {
        var l = i.qty <= i.min;
        h +=
          '<div class="card row"><div class="grow"><b>' +
          esc(i.name) +
          "</b> " +
          (l ? '<span class="low">Restock</span>' : "") +
          '<div class="sub" style="margin:0">alert at ' +
          i.min +
          '</div></div><div class="qty"><button class="alt" data-dec="' +
          i.id +
          '" aria-label="' +
          T("Decrease ", "घटाएं ") +
          esc(i.name) +
          '">−</button><b>' +
          i.qty +
          '</b><button class="alt" data-inc="' +
          i.id +
          '" aria-label="' +
          T("Increase ", "बढ़ाएं ") +
          esc(i.name) +
          '">+</button><button class="alt" data-deli="' +
          i.id +
          '" aria-label="' +
          T("Remove ", "हटाएं ") +
          esc(i.name) +
          '" style="margin-left:6px">×</button></div></div>';
      });
    return h;
  }
  function summary() {
    var tot = 0,
      n = 0;
    S.customers.forEach(function (c) {
      var b = bal(c);
      if (b > 0) {
        tot += b;
        n++;
      }
    });
    var low = S.items.filter(function (i) {
      return i.qty <= i.min;
    });
    var t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    var gv = 0,
      rc = 0;
    S.customers.forEach(function (c) {
      c.txns.forEach(function (t) {
        if (when(t) >= t0.getTime()) {
          if (t.k === "credit") gv += t.amt;
          else rc += t.amt;
        }
      });
    });
    var h =
      '<div class="stats"><div class="stat"><b class="owe">' +
      inr(tot) +
      '</b><span>Total udhaar pending</span></div><div class="stat"><b>' +
      n +
      '</b><span>Customers owing</span></div><div class="stat"><b>' +
      low.length +
      '</b><span>Items to restock</span></div><div class="stat"><b>' +
      inr(gv) +
      '</b><span>Credit given today</span></div><div class="stat"><b class="clear">' +
      inr(rc) +
      "</b><span>Received today</span></div></div>";
    var top = S.customers
      .filter(function (c) {
        return bal(c) > 0;
      })
      .sort(function (a, b) {
        return late(b) - late(a) || bal(b) - bal(a);
      })
      .slice(0, 3);
    h += '<div class="card"><b>Collect first</b>';
    h += top.length
      ? top
          .map(function (c) {
            return (
              '<div class="row" style="margin-top:8px"><span class="grow">' +
              esc(c.name) +
              (late(c) ? ' <span class="low">Overdue</span>' : "") +
              '</span><span class="bal owe">' +
              inr(bal(c)) +
              "</span></div>"
            );
          })
          .join("")
      : '<div class="sub" style="margin-top:6px">Nobody owes you. 🎉</div>';
    h += '</div><div class="card"><b>Shopping list</b>';
    h += low.length
      ? '<ul style="margin:8px 0 0;padding-left:18px">' +
        low
          .map(function (i) {
            return (
              "<li>" + esc(i.name) + ' <span class="sub">(only ' + i.qty + " left)</span></li>"
            );
          })
          .join("") +
        "</ul>"
      : '<div class="sub" style="margin-top:6px">Everything is stocked.</div>';
    return (
      h +
      '</div><div class="card"><b>Shop details</b><div class="sub" style="margin:2px 0 8px">Used in WhatsApp reminders.</div><div class="row"><input id="sn" class="grow" placeholder="Shop name" value="' +
      esc(S.shop || "") +
      '"><input id="su" class="grow" placeholder="UPI ID (optional)" value="' +
      esc(S.upi || "") +
      '"></div></div>' +
      '<div class="card"><b>Backup</b><div class="sub" style="margin:2px 0 8px">Your ledger lives on this phone only. Save a copy now and then.</div><div class="sub" style="margin:0 0 8px">' +
      (S.bk ? "Last backup: " + ago(S.bk) : "No backup yet") +
      "</div>" +
      (installed()
        ? ""
        : '<div class="sub" style="margin:0 0 8px">Tip: add KiranaKhata to your Home Screen. On iPhone, Safari can clear a site’s saved data if you don’t open it for about a week.</div>') +
      '<div class="row"><button class="alt" id="bk">Save backup</button><button class="alt" id="rs">Restore backup</button></div><input type="file" id="rf" accept="application/json,.json" hidden><div class="sub" id="bm" style="margin-top:8px">' +
      esc(bmsg) +
      "</div></div>" +
      '<div class="card"><button class="alt" id="reset">Reset all data</button></div>'
    );
  }
  function filt() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-n]"), function (e) {
      e.style.display = !SQ || e.dataset.n.indexOf(SQ) > -1 ? "" : "none";
    });
  }
  function render() {
    var oq = document.getElementById("qt"),
      qv = oq ? oq.value : "";
    var v = document.getElementById("view");
    v.innerHTML =
      (SAVEERR
        ? '<div class="card" role="alert" style="border-color:var(--bad)">⚠️ This device can’t save your ledger right now (private browsing or full storage). Save a backup before you close this page.<div style="margin-top:8px"><button id="bk3">Save backup</button></div></div>'
        : "") + (tab === "ledger" ? ledger() : tab === "stock" ? stock() : summary());
    var nq = document.getElementById("qt");
    if (nq && qv) nq.value = qv;
    var hr = document.getElementById("hero");
    if (hr) hr.style.display = S.customers.length || S.items.length ? "none" : "";
    Array.prototype.forEach.call(document.querySelectorAll("#tabs button"), function (b) {
      b.className = b.dataset.t === tab ? "on" : "";
      b.setAttribute("aria-current", b.dataset.t === tab ? "page" : "false");
    });
    tr();
    filt();
  }

  // -----------------------------------------------------------------------------
  // Self-check page (open the app with #check on the end)
  // -----------------------------------------------------------------------------
  function checkpage() {
    if (location.hash !== "#check") return false;
    var rows = [
      ["https", "Secure connection (needed for install and offline)"],
      ["store", "Saving data on this device"],
      ["sw", "Works offline (service worker)"],
      ["inst", "Added to Home Screen"],
      ["persist", "Browser keeps data when space is low"],
      ["mic", "Voice input in the browser"],
      ["ai", "AI understanding (server)"],
    ];
    document.querySelector("main").innerHTML =
      '<h1>🔧 Self-check</h1><p class="sub">Open this on the phone and link you will actually use. It shows what works there.</p><div class="card">' +
      rows
        .map(function (r) {
          return (
            '<div class="row" style="margin:6px 0"><span id="ck-' +
            r[0] +
            '" style="width:1.5em">…</span><span class="grow">' +
            r[1] +
            '</span><span class="sub" id="cd-' +
            r[0] +
            '" style="margin:0"></span></div>'
          );
        })
        .join("") +
      '</div><button id="ckgo">Run check</button> <a class="btn alt" href="' +
      esc(location.pathname) +
      '">Back to app</a>';
    return true;
  }
  function helppage() {
    if (location.hash !== "#help") return false;
    var examples = [
      ["Sharma ji ko 200 udhaar diya", T("You gave Sharma ji ₹200 on credit", "शर्मा जी को 200 का उधार दिया")],
      ["Ramesh ne 500 diye", T("Ramesh paid you ₹500", "रमेश ने 500 चुकाए")],
      ["Meena ko do sau udhaar", T("Number words work too (₹200)", "शब्दों में रकम भी चलती है (200)")],
      ["रमेश ने दो सौ दिए", T("Hindi script works too (₹200 received)", "हिंदी में भी चलता है (200 मिले)")],
      ["Fatima ko 49.50 udhaar", T("Paise are kept exactly (₹49.50)", "पैसे भी सही-सही दर्ज होते हैं (₹49.50)")],
    ];
    var steps = [
      T("WhatsApp reminder: a polite message with the amount and your UPI ID", "WhatsApp पर याद दिलाएं: रकम और आपकी UPI ID के साथ विनम्र संदेश"),
      T("Send statement: a page the customer can open, with a Pay by UPI button", "हिसाब भेजें: ग्राहक के लिए एक पेज, जिसमें UPI से भुगतान का बटन है"),
      T("Full payment received: records the whole balance as paid", "पूरा पैसा मिला: पूरा बकाया चुकता दर्ज करता है"),
      T("The × next to an entry deletes it. You can also rename the customer or add a phone number.", "एंट्री के पास × उसे हटाता है। ग्राहक का नाम बदल सकते हैं या फ़ोन नंबर जोड़ सकते हैं।"),
    ];
    var list = function (items) {
      return '<ul style="margin:8px 0 0;padding-left:18px">' + items.join("") + "</ul>";
    };
    document.querySelector("main").innerHTML =
      '<header class="row"><h1 class="grow">' +
      T("❓ How to use KiranaKhata", "❓ KiranaKhata कैसे इस्तेमाल करें") +
      '</h1><button class="alt" id="hl">' +
      (LANG === "hi" ? "English" : "हिन्दी") +
      "</button></header>" +
      '<div class="card"><b>' +
      T("Say it like this", "ऐसे बोलें या लिखें") +
      "</b>" +
      list(
        examples.map(function (x) {
          return '<li><b>“' + esc(x[0]) + '”</b><br><span class="sub">' + esc(x[1]) + "</span></li>";
        }),
      ) +
      '<p class="sub" style="margin-top:10px">' +
      T(
        "Tap the 🎤 button to speak. Check the text, then tap Add. Undo takes back the last entry.",
        "बोलने के लिए 🎤 दबाएं। टेक्स्ट देख लें, फिर ‘जोड़ें’ दबाएं। ‘पूर्ववत करें’ आख़िरी एंट्री वापस ले लेता है।",
      ) +
      '</p></div><div class="card"><b>' +
      T("Open a customer to…", "ग्राहक को खोलकर…") +
      "</b>" +
      list(
        steps.map(function (x) {
          return "<li>" + esc(x) + "</li>";
        }),
      ) +
      '</div><div class="card"><b>' +
      T("Keep your data safe", "अपना डेटा सुरक्षित रखें") +
      '</b><p class="sub" style="margin:8px 0 0">' +
      T(
        "Your ledger is saved only on this phone. Save a backup from Summary now and then, and add the app to your Home Screen so the browser does not clear it.",
        "आपका खाता सिर्फ़ इसी फ़ोन में सेव रहता है। समय-समय पर ‘सारांश’ से बैकअप सेव करें और ऐप को होम स्क्रीन पर जोड़ें, ताकि ब्राउज़र उसे न मिटाए।",
      ) +
      '</p></div><a class="btn" href="' +
      esc(location.pathname) +
      '">' +
      T("Back to the app", "ऐप पर वापस जाएं") +
      "</a>";
    document.documentElement.lang = LANG === "hi" ? "hi" : "en";
    return true;
  }
  async function runcheck() {
    function set(k, ok, d) {
      document.getElementById("ck-" + k).textContent = ok === null ? "–" : ok ? "✓" : "✗";
      document.getElementById("cd-" + k).textContent = d || "";
    }
    set(
      "https",
      location.protocol === "https:" || location.hostname === "localhost",
      location.protocol,
    );
    try {
      localStorage.setItem("kk:t", "1");
      var ok = localStorage.getItem("kk:t") === "1";
      localStorage.removeItem("kk:t");
      set("store", ok);
    } catch (e) {
      set("store", false, "blocked");
    }
    try {
      var reg = navigator.serviceWorker && (await navigator.serviceWorker.getRegistration());
      set("sw", !!reg, reg ? "" : "not registered yet; reload once");
    } catch (e) {
      set("sw", false);
    }
    set("inst", installed() ? true : null, installed() ? "" : "optional");
    try {
      var pr =
        navigator.storage && navigator.storage.persisted && (await navigator.storage.persisted());
      set("persist", pr ? true : null, pr ? "" : "not granted; keep making backups");
    } catch (e) {
      set("persist", null);
    }
    set("mic", !!(window.webkitSpeechRecognition || window.SpeechRecognition), "");
    try {
      var r = await fetch("api/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: "Ramesh ne 100 diye" }),
      });
      var j = await r.json().catch(function () {
        return {};
      });
      set(
        "ai",
        r.ok && j.kind === "pay" && j.amount === 100,
        r.ok
          ? j.amount === 100
            ? ""
            : "unexpected reply"
          : r.status === 503
            ? "no API key on the server (offline parser in use)"
            : r.status === 404
              ? "no backend here (offline parser in use)"
              : r.status === 429
                ? "limit reached (" + (j.error || "") + ")"
                : "HTTP " + r.status,
      );
    } catch (e) {
      set("ai", false, "not reachable (offline parser in use)");
    }
  }

  // -----------------------------------------------------------------------------
  // Events
  // -----------------------------------------------------------------------------
  document.addEventListener("click", function (e) {
    var t = e.target,
      d = t.dataset || {};
    if (t.id === "demo" || t.id === "demo0") {
      e.preventDefault();
      if (
        (S.customers.length || S.items.length) &&
        !confirm(
          T(
            "Replace your current ledger with sample data?",
            "आपके मौजूदा खाते की जगह नमूना डेटा आ जाएगा। जारी रखें?",
          ),
        )
      )
        return;
      tab = "ledger";
      LAST = null;
      qmsg = "";
      demo();
      S.sample = true;
      save();
      render();
      if (t.id === "demo0") document.getElementById("view").scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" });
      return;
    }
    if (t.id === "pickc") {
      pickContact();
      return;
    }
    if (t.id === "hl") {
      LANG = LANG === "hi" ? "en" : "hi";
      try {
        localStorage.setItem("kiranakhata:lang", LANG);
      } catch (e) {}
      helppage();
      return;
    }
    if (t.id === "lang") {
      LANG = LANG === "hi" ? "en" : "hi";
      try {
        localStorage.setItem("kiranakhata:lang", LANG);
      } catch (e) {}
      tr();
      return;
    }
    if (d.say) {
      document.getElementById("qt").value = d.say;
      submitEntry();
      return;
    }
    if (t.id === "qgo") {
      submitEntry();
      return;
    }
    if (t.id === "qmic") {
      if (window.SpeechRecognition || window.webkitSpeechRecognition) {
        listen();
      } else {
        document.getElementById("qm").textContent = T(
          "Voice isn’t available here. Please type.",
          "यहाँ आवाज़ उपलब्ध नहीं है। कृपया लिखें।",
        );
      }
      return;
    }
    if (d.t) {
      tab = d.t;
      render();
      return;
    }
    if (t.id === "addc") {
      var n = document.getElementById("cn").value.trim();
      if (n) {
        S.customers.push({
          id: uid(),
          name: n,
          phone: document.getElementById("cp").value.trim(),
          txns: [],
        });
        save();
        render();
      }
      return;
    }
    if (t.id === "addi") {
      var m = document.getElementById("in").value.trim();
      if (m) {
        S.items.push({
          id: uid(),
          name: m,
          qty: parseInt(document.getElementById("iq").value, 10) || 0,
          min: parseInt(document.getElementById("im").value, 10) || 0,
        });
        save();
        render();
      }
      return;
    }
    if (d.dt) {
      var q = d.dt.split(":"),
        dc = S.customers.filter(function (x) {
          return x.id === q[0];
        })[0];
      if (dc && confirm(T("Delete this entry?", "यह एंट्री हटाएं?"))) {
        dc.txns.splice(Number(q[1]), 1);
        LAST = null;
        qmsg = T("Entry deleted", "एंट्री हटाई");
        save();
        render();
      }
      return;
    }
    if (d.go) {
      tab = d.go;
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (d.settle) {
      settle(d.settle);
      return;
    }
    if (d.cr) {
      tx(d.cr, "credit");
      return;
    }
    if (d.pay) {
      tx(d.pay, "pay");
      return;
    }
    if (d.delc) {
      if (
        !confirm(T("Remove this customer and their history?", "इस ग्राहक और उसका पूरा हिसाब हटाएं?"))
      )
        return;
      S.customers = S.customers.filter(function (c) {
        return c.id !== d.delc;
      });
      open = null;
      save();
      render();
      return;
    }
    if (d.deli) {
      if (confirm(T("Remove this item?", "यह सामान हटाएं?"))) {
        S.items = S.items.filter(function (i) {
          return i.id !== d.deli;
        });
        save();
        render();
      }
      return;
    }
    if (d.inc || d.dec) {
      S.items.forEach(function (i) {
        if (i.id === (d.inc || d.dec)) i.qty = Math.max(0, i.qty + (d.inc ? 1 : -1));
      });
      save();
      render();
      return;
    }
    if (t.id === "ckgo") {
      runcheck();
      return;
    }
    if (t.id === "clrs") {
      if (!confirm(T("Remove all sample customers and stock?", "सारे नमूना ग्राहक और स्टॉक हटाएं?")))
        return;
      S.customers = [];
      S.items = [];
      S.sample = false;
      LAST = null;
      save();
      render();
      return;
    }
    if (t.id === "undo") {
      undo();
      return;
    }
    if (t.id === "rs") {
      document.getElementById("rf").click();
      return;
    }
    if (t.id === "bk2") {
      backup();
      qmsg = Date.now() - (S.bk || 0) < 5000 ? T("Backup saved ✓", "बैकअप सेव हुआ ✓") : bmsg;
      render();
      return;
    }
    if (t.id === "snz") {
      S.snz = Date.now();
      save();
      render();
      return;
    }
    if (t.id === "bk" || t.id === "bk3") {
      backup();
      return;
    }
    if (t.id === "reset") {
      if (
        !confirm(
          T(
            "Delete all customers and stock? This cannot be undone.",
            "सारे ग्राहक और स्टॉक मिटाएं? इसे वापस नहीं लाया जा सकता।",
          ),
        )
      )
        return;
      S = { customers: [], items: [] };
      LAST = null;
      qmsg = "";
      save();
      render();
      return;
    }
    var o = t.closest && t.closest("[data-open]");
    if (o) {
      open = open === o.dataset.open ? null : o.dataset.open;
      render();
      var again = document.querySelector('[data-open="' + o.dataset.open + '"]');
      if (again && document.activeElement === document.body) again.focus({ preventScroll: true });
    }
  });
  document.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "en" || t.id === "ep") {
      var ec = S.customers.filter(function (x) {
        return x.id === open;
      })[0];
      if (ec) {
        if (t.id === "en" && t.value.trim()) ec.name = t.value.trim().slice(0, 60);
        if (t.id === "ep") ec.phone = t.value.trim().slice(0, 20);
        save();
        render();
      }
      return;
    }
    if (t.id === "sn") {
      S.shop = t.value.trim().slice(0, 40);
      save();
      return;
    }
    if (t.id === "su") {
      S.upi = t.value.trim().slice(0, 60);
      save();
      return;
    }
    if (t.id === "rf" && t.files && t.files[0]) {
      var r = new FileReader();
      r.onload = function () {
        try {
          var nd = clean(JSON.parse(r.result));
          if (
            (S.customers.length || S.items.length) &&
            !confirm(
              T(
                "Replace your current ledger (" +
                  S.customers.length +
                  " customers) with this backup (" +
                  nd.customers.length +
                  " customers)?",
                "आपके मौजूदा खाते (" +
                  S.customers.length +
                  " ग्राहक) की जगह यह बैकअप (" +
                  nd.customers.length +
                  " ग्राहक) आएगा। जारी रखें?",
              ),
            )
          ) {
            t.value = "";
            return;
          }
          S = nd;
          LAST = null;
          qmsg = "";
          S.bk = Date.now();
          save();
          bmsg = T("Restored ✓", "वापस आ गया ✓");
          render();
        } catch (x) {
          bm(T("That file isn’t a KiranaKhata backup.", "यह KiranaKhata का बैकअप नहीं है।"));
        }
      };
      r.readAsText(t.files[0]);
    }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.open) {
      e.preventDefault(); // a customer row works like a button for keyboard users
      e.target.click();
      return;
    }
    if (e.key !== "Enter") return;
    var i = e.target.id,
      go =
        i === "qt"
          ? "qgo"
          : i === "cn" || i === "cp"
            ? "addc"
            : i === "in" || i === "iq" || i === "im"
              ? "addi"
              : "";
    if (go) {
      e.preventDefault();
      document.getElementById(go).click();
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "qs") {
      SQ = e.target.value.trim().toLowerCase();
      filt();
    }
  });
  window.addEventListener("hashchange", function () {
    location.reload();
  });
  window.addEventListener("storage", function (e) {
    if (e.key === KEY && document.getElementById("view")) {
      LAST = null;
      load();
      render();
    }
  });

  // -----------------------------------------------------------------------------
  // Start-up
  // -----------------------------------------------------------------------------
  try {
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol))
      navigator.serviceWorker.register("sw.js");
  } catch (e) {}
  try {
    LANG = localStorage.getItem("kiranakhata:lang") === "hi" ? "hi" : "en";
  } catch (e) {}
  if (!statement() && !checkpage() && !helppage()) {
    load();
    render();
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    } catch (e) {}
  }
})();
