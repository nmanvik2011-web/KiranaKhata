/* CSV for accountants (export) and for loading a price list (import). Exported cells that could be read
   as a spreadsheet formula are made safe, and the file starts with a marker so Excel reads Hindi correctly. */
(function (KK) {
  "use strict";
  function cell(v) {
    var s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function parse(text) {
    var rows = [],
      row = [],
      cur = "",
      q = false;
    text = String(text || "").replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
        } else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cur); cur = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cur); cur = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else cur += c;
    }
    row.push(cur);
    if (row.length > 1 || row[0] !== "") rows.push(row);
    return rows;
  }
  var HEAD = { name: ["name", "item", "product", "naam", "नाम"], bc: ["barcode", "bar code", "code", "ean"], buy: ["buy", "cost", "buy price", "cost price", "purchase"], sell: ["sell", "price", "mrp", "selling price", "sell price"], qty: ["qty", "quantity", "stock", "count"], min: ["min", "reorder", "alert", "reorder level"], unit: ["unit"], gst: ["gst", "tax"], exp: ["expiry", "exp", "expiry date"] };
  KK.csv = {
    toCSV: function (head, rows) {
      return "\uFEFF" + [head].concat(rows).map(function (r) { return r.map(cell).join(","); }).join("\r\n") + "\r\n";
    },
    parse: parse,
    // product price list: finds the columns by their header names
    products: function (text) {
      var rows = parse(text),
        out = { items: [], skipped: 0 };
      if (rows.length < 2) return out;
      var idx = {},
        head = rows[0].map(function (h) { return h.trim().toLowerCase(); });
      Object.keys(HEAD).forEach(function (k) {
        idx[k] = head.findIndex(function (h) { return HEAD[k].indexOf(h) >= 0; });
      });
      if (idx.name < 0) return out;
      rows.slice(1).forEach(function (r) {
        var g = function (k) { return idx[k] >= 0 ? (r[idx[k]] || "").trim() : ""; },
          name = g("name");
        if (!name) { out.skipped++; return; }
        out.items.push({ name: name, bc: g("bc"), buy: g("buy"), sell: g("sell"), qty: g("qty"), min: g("min"), unit: g("unit"), gst: g("gst"), exp: g("exp") });
      });
      return out;
    },
  };
})(self.KK);
