/* Match Lab: run many matches with nothing drawn, and compare two set-ups on the same random seeds. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX, S = window.bbStats, C = window.bbCore; if (!Lab || !S) return;
  var $ = Lab.$, esc = Lab.esc, running = null, last = null;
  var CHANGE = {
    drpm: ['Drive motor RPM', [223, 312, 435, 1150]], wheelSize: ['Wheel diameter, in', [3.5, 3.78, 4]], dt: ['Drivetrain', ['mecanum', 'tank', 'swerve']],
    ballast: ['Added mass, lb', [0, 4, 8, 12, 20]], cap: ['Elements held', [1, 2, 3, 4]], flyRpm: ['Flywheel RPM', [3000, 3400, 3780, 4200, 4600]], hood: ['Launch angle, degrees', [48, 53, 58, 63, 68]],
    iw: ['Intake width, in', [9, 11, 13, 15]], ispd: ['Intake speed', [1, 1.5, 2, 2.5, 3]], turret: ['Turret', [true, false]], comH: ['Weight height, in', [3, 6, 9, 12]]
  };
  var library = function () { return Lab.store('bb-library') || []; };
  var label = function (v) { return v === true ? 'yes' : v === false ? 'no' : String(v); };
  function options(list, sel) { return list.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  var val = function (id) { return $(id).value; };
  function robots() { return [['current', 'Active robot (' + (C.build.name || 'unnamed') + ')']].concat(library().map(function (r, i) { return ['lib' + i, r.name]; })); }
  function refresh() {
    var keep = {}; ['ml-a', 'ml-b', 'ml-field', 'ml-key', 'ml-v'].forEach(function (id) { keep[id] = val(id); });
    $('ml-a').innerHTML = options(robots(), keep['ml-a']);
    $('ml-b').innerHTML = options(robots(), keep['ml-b']);
    $('ml-field').innerHTML = options([['random', 'Random robots, new each match']].concat(library().map(function (r, i) { return ['lib' + i, 'Copies of ' + r.name]; })), keep['ml-field']);
    $('ml-key').innerHTML = options(Object.keys(CHANGE).map(function (k) { return [k, CHANGE[k][0]]; }), keep['ml-key'] || 'flyRpm');
    values(keep['ml-v']); shape(); history();
  }
  function values(sel) { $('ml-v').innerHTML = options(CHANGE[val('ml-key')][1].map(function (v) { return [v, label(v)]; }), sel); }
  function shape() {
    var c = val('ml-cmp');
    $('ml-rob').hidden = c !== 'robot'; $('ml-one').hidden = c !== 'change' && c !== 'sweep'; $('ml-v').parentNode.hidden = c === 'sweep'; $('ml-auto-b-w').hidden = c !== 'auto';
  }
  function buildOf(key) { var l = library()[+key.slice(3)]; return X.mkBuild(key === 'current' || !l ? C.build : l.build); }
  var AUTO = { ai: 'AI autonomous', still: 'no autonomous', path: 'planned path' };
  function params() {
    var n = +val('ml-n'), seed = Math.floor(+val('ml-seed')) || 1;
    var p = { runs: n, seed: seed, mode: val('ml-mode'), side: val('ml-side'), diff: val('ml-diff'), cmp: val('ml-cmp'), field: val('ml-field') === 'random' ? null : buildOf(val('ml-field')), sets: [] };
    var a = { build: buildOf(val('ml-a')), auto: val('ml-auto') }; a.name = a.build.name || 'Robot'; p.sets.push(a);
    var changed = function (k, v) { var nb = X.mkBuild(a.build); nb[k] = v; nb.iw = Math.min(nb.iw, nb.w - 2); return { build: nb, auto: a.auto, name: CHANGE[k][0] + ': ' + label(v) }; };
    if (p.cmp === 'robot') { var b = { build: buildOf(val('ml-b')), auto: a.auto }; b.name = b.build.name || 'Robot B'; p.sets.push(b); }
    else if (p.cmp === 'auto') p.sets.push({ build: a.build, auto: val('ml-auto-b'), name: a.name });
    else if (p.cmp === 'change') { var k = val('ml-key'), raw = val('ml-v'); p.sets.push(changed(k, CHANGE[k][1].filter(function (x) { return String(x) === raw; })[0])); }
    else if (p.cmp === 'sweep') { var key = val('ml-key'); CHANGE[key][1].forEach(function (v) { if (v !== a.build[key]) p.sets.push(changed(key, v)); }); }
    else if (p.cmp === 'library') library().slice(0, 5).forEach(function (r) { p.sets.push({ build: X.mkBuild(r.build), auto: a.auto, name: r.name }); });
    if (p.sets.some(function (c) { return c.auto === 'path'; })) p.path = JSON.parse(JSON.stringify(Lab.path.data));
    p.sets.forEach(function (c, i) { c.title = String.fromCharCode(65 + i) + ': ' + c.name + ', ' + AUTO[c.auto]; });
    return p;
  }
  var cores = function () { return Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)); };
  function run(p) {
    if (running) return;
    var sets = p.sets, total = p.runs * sets.length, res = sets.map(function () { return []; }), next = 0, got = 0, job = running = { workers: [] };
    $('ml-run').hidden = true; $('ml-stop').hidden = false; $('ml-prog').hidden = false; $('ml-prog').max = total; $('ml-msg').textContent = 'Starting…';
    var t0 = performance.now(), threads = 0;
    function done(err) {
      if (running !== job) return;
      running = null; job.workers.forEach(function (w) { w.terminate(); }); $('ml-run').hidden = false; $('ml-stop').hidden = true; $('ml-prog').hidden = true;
      if (err) { $('ml-msg').textContent = 'The run stopped: ' + err; return; }
      /* keep only matches every set-up finished, so they still pair up seed for seed */
      var n = 0; while (n < p.runs && res.every(function (r) { return r[n]; })) n++;
      res.forEach(function (r) { r.length = n; });
      if (!n) { $('ml-msg').textContent = 'Stopped before any match finished.'; return; }
      last = { p: p, res: res, ms: performance.now() - t0, threads: threads };
      $('ml-msg').textContent = n + ' matches per set-up in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s on ' + (threads || 1) + ' thread' + (threads > 1 ? 's' : '') + (n < p.runs ? ' (stopped early)' : '') + '.';
      report(last); save(last);
    }
    function take() { if (next >= total) return null; var t = { k: next % sets.length, i: Math.floor(next / sets.length) }; next++; return t; }
    function record(k, i, r) {
      res[k][i] = r; got++;
      var left = Math.round((performance.now() - t0) / got * (total - got) / 1000);
      $('ml-prog').value = got; $('ml-msg').textContent = got + ' of ' + total + ' matches, about ' + (left < 90 ? left + ' s' : Math.round(left / 60) + ' min') + ' left.';
      if (got === total) done();
    }
    /* if background threads are not available, play them here a few at a time */
    function inPage() {
      if (running !== job) return;
      try { var start = performance.now(), t; do { t = take(); if (!t) break; record(t.k, t.i, window.bbEngine.match(window, p, t.k, t.i)); } while (running === job && performance.now() - start < 60); }
      catch (e) { done(e.message); return; }
      if (running === job) setTimeout(inPage, 0);
    }
    job.stop = function () { done(); };
    var fell = false;
    function fallBack() { if (fell || got) return false; fell = true; job.workers.forEach(function (w) { w.terminate(); }); job.workers = []; threads = 0; next = 0; setTimeout(inPage, 0); return true; }
    try {
      for (var w = 0; w < Math.min(cores(), total); w++) (function () {
        var wk = new Worker('engine-worker.js'); job.workers.push(wk); threads++;
        var give = function () { var t = take(); if (t) wk.postMessage(t); };
        wk.onmessage = function (e) { if (running !== job) return; if (e.data.error) { if (!fallBack()) done(e.data.error); return; } record(e.data.k, e.data.i, e.data.r); give(); };
        wk.onerror = function (e) { e.preventDefault(); if (running === job && !fallBack()) done(e.message); };
        wk.postMessage({ params: p }); give();
      })();
    } catch (e) { fallBack(); }
  }
  Lab.on('start', function () { if (running) running.stop(); });   // a live match gets the whole processor

  /* ---------- results ---------- */
  var num = function (v, d) { return v == null || !isFinite(v) ? '–' : v.toFixed(d == null ? 1 : d); };
  var pct = function (v) { return v == null || !isFinite(v) ? '–' : Math.round(v * 100) + '%'; };
  var pick = function (r, k) { return r.map(function (x) { return x[k]; }); };
  var sum = function (r, k) { return pick(r, k).reduce(function (a, b) { return a + b; }, 0); };
  function stats(r) {
    var sc = pick(r, 'score'), shots = sum(r, 'shots'), cyc = r.filter(function (x) { return x.cycle != null; }).map(function (x) { return x.cycle; });
    return { n: r.length, ci: S.ci(sc), median: S.median(sc), sd: S.sd(sc), win: S.wilson(r.filter(function (x) { return x.win === 1; }).length, r.length), auto: S.mean(pick(r, 'auto')), autoSd: S.sd(pick(r, 'auto')),
      against: S.mean(pick(r, 'against')), tips: S.mean(pick(r, 'tips')), acc: shots ? sum(r, 'scored') / shots : null, shots: S.mean(pick(r, 'shots')), jams: S.mean(pick(r, 'jams')), fouls: S.mean(pick(r, 'fouls')), cycle: cyc.length ? S.mean(cyc) : null, distance: S.mean(pick(r, 'distance')), still: S.mean(pick(r, 'still')) };
  }
  var ROWS = [
    ['Average alliance score', function (s) { return num(s.ci.mean); }], ['95% interval of that average', function (s) { return s.n > 1 ? num(s.ci.lo) + ' to ' + num(s.ci.hi) : '–'; }],
    ['Median', function (s) { return num(s.median); }], ['Standard deviation', function (s) { return num(s.sd); }], ['Win rate (95% interval)', function (s) { return pct(s.win.p) + ' (' + pct(s.win.lo) + ' to ' + pct(s.win.hi) + ')'; }],
    ['Average opponent score', function (s) { return num(s.against); }], ['Autonomous points, alliance', function (s) { return num(s.auto) + ' ± ' + num(s.autoSd); }], ['HIVE tips, alliance', function (s) { return num(s.tips, 2); }],
    ['Your shots per match', function (s) { return num(s.shots); }], ['Your accuracy', function (s) { return pct(s.acc); }], ['Your cycle time, pick up to shot', function (s) { return s.cycle == null ? '–' : num(s.cycle) + ' s'; }],
    ['Distance you drove', function (s) { return s.distance == null ? '–' : num(s.distance / 12) + ' ft'; }], ['Time you stood still', function (s) { return s.still == null ? '–' : num(s.still) + ' s'; }],
    ['Your intake jams per match', function (s) { return num(s.jams, 2); }], ['Your fouls per match', function (s) { return num(s.fouls, 2); }]
  ];
  var COL = ['#3b82f6', '#22d3ee', '#fbbf24', '#34d399', '#f472b6', '#a78bfa'];
  function chart(res) {
    var h = S.histogram(res.map(function (r) { return pick(r, 'score'); }), 16), n = h.counts[0].length, W = 640, H = 220, L = 34, B = 30, max = Math.max.apply(null, [].concat.apply([], h.counts)), bw = (W - L) / n, k = res.length;
    var out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Distribution of alliance scores">';
    for (var g = 0; g <= 2; g++) { var v = Math.round(max * g / 2), y = H - B - (H - B - 8) * v / max; out += '<line x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + v + '</text>'; }
    h.counts.forEach(function (c, s) { c.forEach(function (v, i) { var bh = (H - B - 8) * v / max; out += '<rect x="' + (L + i * bw + 2 + s * (bw - 4) / k) + '" y="' + (H - B - bh) + '" width="' + Math.max(1, (bw - 4) / k - 1) + '" height="' + bh + '" fill="' + COL[s] + '"><title>' + (h.lo + i * h.width) + ' to ' + (h.lo + (i + 1) * h.width - 1) + ' points: ' + v + ' matches</title></rect>'; }); });
    for (var i = 0; i < n; i += Math.ceil(n / 8)) out += '<text x="' + (L + i * bw + bw / 2) + '" y="' + (H - 12) + '" text-anchor="middle">' + (h.lo + i * h.width) + '</text>';
    return out + '</svg>';
  }
  function report(x) {
    var p = x.p, sets = p.sets, st = x.res.map(stats), html = '';
    if (sets.length > 1) {
      var diffs = sets.slice(1).map(function (c, i) { return S.paired(pick(x.res[0], 'score'), pick(x.res[i + 1], 'score')); });
      html += diffs.map(function (d, i) {
        var L = String.fromCharCode(66 + i);
        return '<p class="ml-verdict' + (d.clear ? ' clear' : '') + '"><b>' + (d.clear ? L + ' scores ' + (d.mean > 0 ? 'higher' : 'lower') + ' than A by ' + num(Math.abs(d.mean)) + ' points on average.' : d.n < 20 ? 'Too few matches to call a difference. Run at least 20.' : 'No clear difference between A and ' + L + '.') + '</b> Same-seed difference, ' + L + ' minus A: ' + num(d.mean) + ' points, 95% interval ' + num(d.lo) + ' to ' + num(d.hi) + ', ' + d.n + ' pairs.</p>';
      }).join('');
      if (sets.length > 2) html += '<p class="d-note">With several comparisons at once, one can look clear by chance. Run that pair again with a new seed before trusting it.</p>';
    }
    html += '<div class="ml-scroll"><table class="ml-table"><thead><tr><th scope="col">Measure</th>' + sets.map(function (c, i) { return '<th scope="col"><i style="background:' + COL[i % COL.length] + '"></i>' + esc(c.title) + '</th>'; }).join('') + '</tr></thead><tbody>'
      + ROWS.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th>' + st.map(function (s) { return '<td>' + r[1](s) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'
      + '<h3>Score distribution</h3>' + chart(x.res) + '<div class="lab-row"><button type="button" class="d-btn" id="ml-csv">Download CSV</button></div>'
      + '<p class="d-note">An AI driver runs your robot, so these numbers compare set-ups inside this simulator. They are not a prediction of a real match until the physics has been checked against your robot.</p>';
    $('ml-out').innerHTML = html;
    $('ml-csv').onclick = function () { download('match-lab-' + p.seed + '.csv', csv(x)); };
  }
  function csv(x) {
    var p = x.p, keys = ['score', 'against', 'auto', 'win', 'penalties', 'tips', 'shots', 'scored', 'picks', 'jams', 'fouls', 'cycle', 'distance', 'still'];
    var cell = function (v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v) && isNaN(+v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var out = [['setup', 'match', 'seed', 'mode', 'alliance', 'difficulty'].concat(keys)];
    x.res.forEach(function (r, s) { var c = p.sets[s]; r.forEach(function (m, i) { out.push([c.title, i + 1, (p.seed + i * 7919) | 0, p.mode, p.side, p.diff].concat(keys.map(function (k) { return m[k]; }))); }); });
    return out.map(function (l) { return l.map(cell).join(','); }).join('\n');
  }
  function download(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); }

  /* ---------- saved experiments: the settings are kept with the results, so they can be run again ---------- */
  function save(x) {
    var l = Lab.store('bb-exp') || [], st = x.res.map(stats);
    l.unshift({ t: Date.now(), p: x.p, n: x.res[0].length, avg: st.map(function (q) { return q.ci.mean; }) });
    Lab.store('bb-exp', l.slice(0, 8)); history();
  }
  function experiments() { return (Lab.store('bb-exp') || []).filter(function (e) { return e && e.p && e.p.sets; }); }
  function history() {
    var l = experiments();
    $('ml-hist').innerHTML = l.length ? l.map(function (e, i) { return '<li><span><b>' + e.p.sets.map(function (c) { return esc(c.title); }).join(' vs ') + '</b><small>' + new Date(e.t).toLocaleString() + ', ' + e.n + ' matches, seed ' + e.p.seed + '. Average ' + num(e.a) + (e.b != null ? ' and ' + num(e.b) : '') + '</small></span><button type="button" class="d-btn" data-rerun="' + i + '">Run again</button></li>'; }).join('') : '<li class="muted">No experiments yet.</li>';
  }
  $('ml-hist').addEventListener('click', function (e) { var b = e.target.closest('[data-rerun]'); if (!b) return; var x = experiments()[+b.dataset.rerun]; if (x) run(x.p); });
  $('ml-cmp').addEventListener('change', shape);
  $('ml-key').addEventListener('change', function () { values(); });
  $('ml-run').addEventListener('click', function () { if (window.bbMy && !(window.bbMy.inspect().pass)) $('ml-msg').textContent = 'Note: the active robot does not pass inspection.'; run(params()); });
  $('ml-stop').addEventListener('click', function () { if (running) running.stop(); });
  addEventListener('lab-show', refresh);
  Lab.match = { run: run, params: params, refresh: refresh, stats: stats, csv: csv, get last() { return last; }, get busy() { return !!running; }, experiments: experiments };
  refresh();
})();
