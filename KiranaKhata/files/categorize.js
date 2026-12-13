/* Guesses an expense category from the note ("light bill", "बिजली", "అద్దె"). A guess only: the shopkeeper
   can always change it. Words are listed for English, Hinglish, Hindi, Telugu, Tamil, Kannada, Marathi, Bengali. */
(function (KK) {
  "use strict";
  var RULES = [
    ["electricity", ["electricity", "electric", "light bill", "bijli", "बिजली", "current bill", "power bill", "eb bill", "కరెంట్", "విద్యుత్", "மின்", "ವಿದ್ಯುತ್", "वीज", "বিদ্যুৎ"]],
    ["rent", ["rent", "kiraya", "kiraaya", "किराया", "అద్దె", "வாடகை", "ಬಾಡಿಗೆ", "भाडे", "ভাড়া"]],
    ["salary", ["salary", "salaries", "wage", "wages", "tankhwah", "tankha", "तनख्वाह", "वेतन", "मजदूरी", "mazdoor", "labour", "helper", "జీతం", "జీతాలు", "சம்பளம்", "ಸಂಬಳ", "पगार", "বেতন"]],
    ["transport", ["transport", "freight", "tempo", "lorry", "truck", "delivery", "petrol", "diesel", "fuel", "gaadi", "गाड़ी", "రవాణా", "పెట్రోల్", "డీజిల్", "போக்குவரத்து", "ಸಾರಿಗೆ", "वाहतूक", "পরিবহন"]],
    ["packaging", ["packing", "packaging", "carry bag", "bags", "thaila", "थैला", "cartons", "carton", "కవర్లు", "பை"]],
    ["repair", ["repair", "maintenance", "mistri", "मरम्मत", "fridge", "freezer", "రిపేర్", "பழுது", "ದುರಸ್ತಿ", "दुरुस्ती", "মেরামত"]],
    ["phone", ["phone", "recharge", "mobile bill", "internet", "wifi", "broadband", "jio", "airtel", "रिचार्ज", "ఫోన్", "రీఛార్జ్", "இணையம்"]],
    ["tax", ["tax", "gst", "licence", "license", "fssai", "fine", "challan", "municipal", "टैक्स", "పన్ను", "வரி", "ತೆರಿಗೆ", "কর"]],
  ];
  function esc(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  var compiled = RULES.map(function (r) {
    return {
      cat: r[0],
      words: r[1].map(function (w) {
        return /^[a-z ]+$/i.test(w) ? new RegExp("\\b" + esc(w) + "\\b", "i") : w.toLowerCase();
      }),
    };
  });
  KK.categorize = function (note) {
    var s = String(note || "").toLowerCase();
    for (var i = 0; i < compiled.length; i++) {
      var c = compiled[i];
      for (var j = 0; j < c.words.length; j++) {
        var w = c.words[j];
        if (typeof w === "string" ? s.indexOf(w) >= 0 : w.test(s)) return { cat: c.cat, sure: true };
      }
    }
    return { cat: "other", sure: false };
  };
})(self.KK);
