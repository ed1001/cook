// Quantity scaling for the recipe/cook scale picker.
//
// scaleText is self-contained (no outer references) on purpose: build.mjs
// inlines its source into the page script with Function#toString, so the
// browser and the unit tests run the exact same code.
//
// What it scales: counts, decimals, unicode/ascii fractions, ranges (2–3) and
// metric amounts (g/kg/ml/L, re-unitised across 1000). In "2 × 400 g" only
// the count scales, never the pack size. Left alone: times (25–30 min),
// lengths (4 cm), percentages (5% fat), temperatures, clock times, dates and
// multipliers like "2×". Counts round to the nearest ½ (¼ below ½); metric
// rounds to a sensible step.

export function scaleText(text, factor) {
  if (factor === 1 || !text) return text;
  var FR = '½⅓⅔¼¾⅛⅜⅝⅞';
  var FRV = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
  var NUM = '(?:\\d+\\/\\d+|\\d+(?:\\.\\d+)?(?: ?[' + FR + '])?|[' + FR + '])';
  var DASH = '\\s?[–-]\\s?';
  var RANGE = NUM + '(?:' + DASH + NUM + ')?';
  var UNIT = '(?:kg|g|ml|L|l)(?![A-Za-z])';
  var KEEP = [
    '\\d{4}-\\d{2}-\\d{2}', // date
    '\\d{1,2}:\\d{2}', // clock time
    RANGE + '\\s?(?:%|°|(?:cm|mm|min|mins|minutes?|hrs?|hours?|secs?|seconds?|days?|weeks?|months?)(?![A-Za-z]))',
    NUM + '\\s?×(?!\\s?\\d)', // "2× each"
    RANGE + '\\s?' + UNIT + '\\s(?:packs?|bags?|tins?|jars?|bottles?|tubs?|blocks?)(?![A-Za-z])', // "100 g pack"
  ].join('|');
  var re = new RegExp(
    '(?<![\\w./])(?:(' + KEEP + ')' +
      '|(' + NUM + ')(\\s?[×x]\\s?' + RANGE + '(?:\\s?' + UNIT + ')?)' +
      '|(' + NUM + ')(?:(' + DASH + ')(' + NUM + '))?(?:(\\s?)(kg|g|ml|L|l)(?![A-Za-z]))?)',
    'g',
  );

  function parse(s) {
    s = s.replace(/\s/g, '');
    var m = s.match(/^(\d+)\/(\d+)$/);
    if (m) return +m[1] / +m[2];
    var last = s.charAt(s.length - 1);
    if (FRV[last] !== undefined) return (s.length > 1 ? parseFloat(s) : 0) + FRV[last];
    return parseFloat(s);
  }
  function count(x) {
    var r = x >= 0.5 ? Math.round(x * 2) / 2 : Math.max(0.25, Math.round(x * 4) / 4);
    var whole = Math.floor(r);
    var frac = { 0: '', 0.25: '¼', 0.5: '½', 0.75: '¾' }[r - whole];
    return whole ? whole + frac : frac;
  }
  function small(x) {
    var step = x < 50 ? 1 : x < 250 ? 5 : 10;
    return Math.max(1, Math.round(x / step) * step);
  }
  function trim(x) {
    return String(Number(x.toFixed(2)));
  }
  // values: amounts in the original unit → [formatted strings, unit]
  function metric(values, unit) {
    var big = unit === 'kg' || unit === 'L' || unit === 'l';
    var base = values.map(function (v) { return big ? v * 1000 : v; });
    var rounded = base.map(small);
    var isMass = unit === 'g' || unit === 'kg';
    if (Math.max.apply(null, rounded) >= 1000) {
      return [base.map(function (b) { return trim(Math.max(0.05, Math.round(b / 50) * 0.05)); }),
        isMass ? 'kg' : unit === 'l' ? 'l' : 'L'];
    }
    return [rounded.map(String), isMass ? 'g' : 'ml'];
  }

  return text.replace(re, function (m, keep, packN, packRest, n1, dash, n2, sp, unit) {
    if (keep) return m;
    if (packN) return count(parse(packN) * factor) + packRest;
    var vals = [parse(n1) * factor];
    if (n2) vals.push(parse(n2) * factor);
    if (unit) {
      var res = metric(vals, unit);
      return res[0].join(dash || '') + sp + res[1];
    }
    return vals.map(count).join(dash || '');
  });
}
