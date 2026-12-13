/* GST on bills. Shop prices in India are normally MRP, which already includes GST, so the tax inside a
   price is  price x rate / (100 + rate).  A bill's tax is split into CGST and SGST halves (sales inside
   one state). This is a helper for printing bills, not tax advice. */
(function (KK) {
  "use strict";
  var r2 = KK.r2;
  function inside(amount, rate) {
    return rate > 0 ? r2((amount * rate) / (100 + rate)) : 0;
  }
  // net value of each line after sharing the bill discount out in proportion
  function lineNets(items, disc) {
    var sub = items.reduce(function (t, i) { return t + i.q * i.pr; }, 0);
    return items.map(function (i) {
      var v = i.q * i.pr;
      return v - (sub > 0 && disc > 0 ? (disc * v) / sub : 0);
    });
  }
  KK.tax = {
    inside: inside,
    total: function (items, disc) {
      var nets = lineNets(items, disc || 0);
      return r2(items.reduce(function (t, i, k) { return t + inside(nets[k], i.g || 0); }, 0));
    },
    // [{rate, taxable, tax, cgst, sgst}] for every rate on the bill
    breakup: function (sale) {
      var nets = lineNets(sale.items, sale.disc || 0),
        by = {};
      sale.items.forEach(function (i, k) {
        var g = i.g || 0,
          t = inside(nets[k], g),
          x = by[g] || (by[g] = { rate: g, taxable: 0, tax: 0 });
        x.taxable += nets[k] - t;
        x.tax += t;
      });
      return Object.keys(by)
        .map(function (k) { return by[k]; })
        .sort(function (a, b) { return a.rate - b.rate; })
        .map(function (x) {
          return { rate: x.rate, taxable: r2(x.taxable), tax: r2(x.tax), cgst: r2(x.tax / 2), sgst: r2(x.tax / 2) };
        });
    },
    // plain-text bill for WhatsApp or printing
    text: function (sale, shop, custName) {
      var L = [];
      L.push((shop.name || "Shop") + (shop.gstin ? "  GSTIN " + shop.gstin : ""));
      if (shop.addr) L.push(shop.addr);
      L.push((sale.inv ? sale.inv + "  " : "") + new Date(sale.ts).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }));
      if (custName) L.push(custName);
      L.push("");
      sale.items.forEach(function (i) {
        L.push(i.n + "  " + i.q + " x " + KK.inr(i.pr) + " = " + KK.inr(i.q * i.pr));
      });
      if (sale.disc > 0) L.push("Discount  -" + KK.inr(sale.disc));
      L.push("TOTAL  " + KK.inr(sale.tot));
      var b = KK.tax.breakup(sale).filter(function (x) { return x.rate > 0; });
      b.forEach(function (x) { L.push("GST " + x.rate + "% (CGST " + KK.inr(x.cgst) + " + SGST " + KK.inr(x.sgst) + ")"); });
      if (sale.paid < sale.tot) L.push("Paid " + KK.inr(sale.paid) + "  Due " + KK.inr(sale.tot - sale.paid));
      L.push("");
      L.push("Thank you!");
      return L.join("\n");
    },
  };
})(self.KK);
