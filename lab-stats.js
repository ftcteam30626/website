/* Statistics for experiments. No page or game code here, so it can be tested on its own with `node --test tests/`. */
(function (root) {
  'use strict';
  var T = [0, 12.71, 4.30, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.20, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.10, 2.09, 2.09, 2.08, 2.07, 2.07, 2.06, 2.06, 2.06, 2.05, 2.05, 2.05, 2.04];
  function tcrit(df) { return df < 1 ? NaN : df <= 30 ? T[df] : df <= 60 ? 2.00 : df <= 120 ? 1.98 : 1.96; }
  function mean(a) { return a.length ? a.reduce(function (s, v) { return s + v; }, 0) / a.length : NaN; }
  function median(a) { if (!a.length) return NaN; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  function sd(a) { if (a.length < 2) return 0; var m = mean(a); return Math.sqrt(a.reduce(function (s, v) { return s + (v - m) * (v - m); }, 0) / (a.length - 1)); }
  /* 95% confidence interval of the mean */
  function ci(a) { var m = mean(a), h = a.length < 2 ? NaN : tcrit(a.length - 1) * sd(a) / Math.sqrt(a.length); return { mean: m, half: h, lo: m - h, hi: m + h }; }
  /* Wilson score interval for a proportion such as a win rate */
  function wilson(k, n) { if (!n) return { p: NaN, lo: NaN, hi: NaN }; var z = 1.96, p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return { p: p, lo: Math.max(0, c - h), hi: Math.min(1, c + h) }; }
  /* A and B played the same seeds, so compare them match by match. "clear" only when the interval leaves out zero and there are enough matches. */
  function paired(a, b) { var d = a.map(function (v, i) { return b[i] - v; }), r = ci(d); r.n = d.length; r.clear = d.length >= 20 && (r.lo > 0 || r.hi < 0); return r; }
  function histogram(sets, bins) {
    var all = [].concat.apply([], sets), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), w = Math.max(1, Math.ceil((hi - lo + 1) / bins)), n = Math.floor((hi - lo) / w) + 1;
    return { lo: lo, width: w, counts: sets.map(function (s) { var c = []; for (var i = 0; i < n; i++) c.push(0); s.forEach(function (v) { c[Math.floor((v - lo) / w)]++; }); return c; }) };
  }
  /* what one finished match says about one robot and its alliance */
  function summarise(o) {
    var us = o[o.side], them = o[o.side === 'red' ? 'blue' : 'red'], s = { score: us.total, against: them.total, auto: us.leave + us.parkA, penalties: us.pen, tips: us.tips, shots: 0, scored: 0, picks: 0, jams: 0, fouls: 0, cycles: [] }, from = null;
    o.ev.forEach(function (e) {
      if (e.id !== o.me) return;
      if (e.k === 'shot') { s.shots++; if (from !== null) { s.cycles.push(e.t - from); from = null; } }
      else if (e.k === 'pick') { s.picks++; if (from === null) from = e.t; }
      else if (e.k === 'score') s.scored++;
      else if (e.k === 'jam') s.jams++;
      else if (e.k === 'foul') s.fouls++;
    });
    s.cycle = s.cycles.length ? mean(s.cycles) : null; delete s.cycles;
    s.distance = o.distance == null ? null : o.distance; s.still = o.still == null ? null : o.still;
    s.win = s.score > s.against ? 1 : s.score === s.against ? .5 : 0;
    return s;
  }
  var api = { tcrit: tcrit, mean: mean, median: median, sd: sd, ci: ci, wilson: wilson, paired: paired, histogram: histogram, summarise: summarise };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.bbStats = api;
})(typeof window !== 'undefined' ? window : this);
