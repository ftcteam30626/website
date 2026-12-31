/* BioBuzz Simulator report card: a percentage grade after every match, feedback and progress over time.
   Reads the finished recording through bbPlus and adds itself to the results screen. */
(function () {
  'use strict';
  var X = window.bbX, P = window.bbPlus, H = window.bbHook, C = window.bbCore; if (!X || !P || !H) return;
  var $ = function (i) { return document.getElementById(i); }, app = $('app');
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }

  /* ---------- grading ----------
     Full marks were set from bot-only matches: a typical robot creates about 32 points in a full match, a top one about 70. */
  var FULL_RATE = 70 / 150;
  var CATS = {
    score: { name: 'Scoring', w: 35, good: 'You put real points on the board.', tip: 'Fill up, then tip your HIVE. A tip is worth 20, far more than loose elements.' },
    acc: { name: 'Accuracy', w: 20, good: 'Your shots went where you aimed.', tip: 'Wait for “Ready” before you press shoot, and stop strafing while the burst leaves.' },
    cycle: { name: 'Cycle speed', w: 12, good: 'Quick from pickup to shot.', tip: 'Collect on the side of the field nearest your shooting spot, and aim while you drive back.' },
    busy: { name: 'Staying busy', w: 8, good: 'You were always doing something useful.', tip: 'Choose your next pickup while the last burst is still in the air.' },
    auto: { name: 'Autonomous', w: 10, good: 'Clean autonomous.', tip: 'Drive off the wall, then finish autonomous inside your LOADING ZONE. That is 8 points.' },
    end: { name: 'Endgame parking', w: 10, good: 'Home on time.', tip: 'With 8 seconds left, stop scoring and get to your LOADING ZONE. That is 5 points.' },
    clean: { name: 'Clean play', w: 5, good: 'No penalties.', tip: 'Back off before a pin count reaches 3 and stay on your half in autonomous.' }
  };
  function grade(r, id) {
    var A = P.analyse(r, id), fouls = r.ev.filter(function (e) { return e.k === 'foul' && e.id === id; }).reduce(function (s, e) { return s + e.pts; }, 0), act = Math.max(1, A.active);
    var v = {
      score: clamp(A.pts / act / FULL_RATE), acc: A.shots ? clamp(A.acc / .95) * clamp(A.shots / 8) : 0, cycle: A.cyc == null ? 0 : clamp((18 - A.cyc) / 13),
      busy: clamp((.75 - A.idle / act) / .6), auto: (A.leave ? .4 : 0) + (A.parkA ? .6 : 0), end: A.parkE ? 1 : 0, clean: clamp(1 - fouls / 30)
    };
    var note = {
      score: Math.round(A.pts) + ' points created', acc: A.shots ? A.made + ' of ' + A.shots + ' shots' : 'No shots taken', cycle: A.cyc == null ? 'No full cycle' : A.cyc.toFixed(1) + ' s from pickup to shot',
      busy: Math.round(A.idle) + ' s standing still', auto: A.parkA ? 'Parked' : A.leave ? 'Left, not parked' : 'Never left the wall', end: A.parkE ? 'Parked' : 'Not parked', clean: fouls ? fouls + ' penalty points given away' : 'No fouls'
    };
    var pct = 0; for (var k in CATS) pct += CATS[k].w * v[k];
    return { pct: Math.round(pct), v: v, note: note, A: A };
  }
  function word(p) { return p >= 90 ? 'Outstanding' : p >= 75 ? 'Strong match' : p >= 60 ? 'Solid work' : p >= 40 ? 'Getting there' : 'Warm-up round'; }
  function tone(p) { return p >= 75 ? '#f5b92e' : p >= 45 ? '#b9812a' : '#a3242f'; }

  var grades = store('bb-grades') || [], goal = store('bb-goal') || 0, last = null;
  try { localStorage.removeItem('bb-badges'); } catch (e) {}

  var calm = function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  /* a jar that fills with honey up to your grade */
  function jar(p) {
    var top = 40, bot = 196, y = bot - (bot - top) * p / 100, wave = 'M-160 0 q20 -9 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V180 H-160Z';
    var bub = [[62, 0, 4], [100, .7, 3], [128, 1.3, 5], [84, 1.9, 2.5]].map(function (b) { return '<circle class="jr-bub" cx="' + b[0] + '" cy="182" r="' + b[2] + '" style="animation-delay:' + b[1] + 's"/>'; }).join('');
    return '<svg class="jr" viewBox="0 0 190 215" aria-hidden="true"><defs><clipPath id="jr-c"><path d="M45 34H145V48Q170 60 170 88V176Q170 200 144 200H46Q20 200 20 176V88Q20 60 45 48Z"/></clipPath></defs>' +
      '<g clip-path="url(#jr-c)"><rect x="0" y="0" width="190" height="215" class="jr-glass"/><g class="jr-fill" style="--y:' + y + 'px;transform:translateY(' + y + 'px)"><path class="jr-w2" d="' + wave + '"/><path class="jr-w1" d="' + wave + '"/></g>' + (p > 8 ? bub : '') + '</g>' +
      '<path class="jr-line" d="M45 34H145V48Q170 60 170 88V176Q170 200 144 200H46Q20 200 20 176V88Q20 60 45 48Z"/><rect x="38" y="12" width="114" height="24" rx="7" class="jr-lid"/><path d="M36 92q-3 40 2 78" class="jr-shine"/></svg>';
  }
  /* the seven categories as a honeycomb web */
  function web(keys, v) {
    var n = keys.length, R = 96, pt = function (i, k) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [(Math.cos(a) * R * k).toFixed(1), (Math.sin(a) * R * k).toFixed(1)]; };
    var poly = function (k) { return keys.map(function (_, i) { return pt(i, typeof k === 'function' ? k(i) : k); }).join(' '); };
    return '<svg class="wb" viewBox="-195 -128 390 256" role="img" aria-label="Your seven skills compared">' + [.25, .5, .75, 1].map(function (k) { return '<polygon class="wb-ring" points="' + poly(k) + '"/>'; }).join('') +
      keys.map(function (_, i) { var p = pt(i, 1); return '<line class="wb-ring" x1="0" y1="0" x2="' + p[0] + '" y2="' + p[1] + '"/>'; }).join('') +
      '<g class="wb-shape"><polygon points="' + poly(function (i) { return Math.max(.04, v[keys[i]]); }) + '"/>' + keys.map(function (k, i) { var p = pt(i, Math.max(.04, v[k])); return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4"/>'; }).join('') + '</g>' +
      keys.map(function (k, i) { var p = pt(i, 1.2); return '<text x="' + p[0] + '" y="' + p[1] + '" text-anchor="' + (Math.abs(p[0]) < 10 ? 'middle' : p[0] > 0 ? 'start' : 'end') + '" dominant-baseline="middle">' + CATS[k].name + '</text>'; }).join('') + '</svg>';
  }
  function countUp(root) {
    root.querySelectorAll('[data-n]').forEach(function (el) {
      var to = +el.dataset.n, t0 = performance.now(), done = function () { el.textContent = to; };
      if (calm()) return done();
      el.textContent = 0; (function f(now) { var p = Math.min(1, ((now || t0) - t0) / 1400); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); })(); setTimeout(done, 1600);
    });
  }
  function party(n) {
    if (calm()) return; var box = document.createElement('div'), C = ['#f5b92e', '#7a1620', '#ffd05c', '#a3242f', '#fff3dd'], i; box.className = 'party'; box.setAttribute('aria-hidden', 'true');
    for (i = 0; i < n; i++) { var s = document.createElement('i'); s.style.cssText = 'left:' + Math.random() * 100 + '%;background:' + C[i % 5] + ';animation-delay:' + Math.random() * .9 + 's;animation-duration:' + (1.8 + Math.random() * 1.6) + 's;--dx:' + (Math.random() * 160 - 80) + 'px;--r:' + (Math.random() * 720 - 360) + 'deg;width:' + (8 + Math.random() * 10) + 'px'; box.appendChild(s); }
    $('d-game').appendChild(box); setTimeout(function () { box.remove(); }, 4600);
  }

  function meter(p, label) { return '<div class="jr-box" style="--c:' + tone(p) + '" role="img" aria-label="' + p + ' percent, ' + label + '">' + jar(p) + '<div class="jr-n"><b><span data-n="' + p + '">' + p + '</span>%</b><em>' + label + '</em></div></div>'; }
  var LEVELS = ['easy', 'normal', 'hard'];

  function card(o, id) {
    var r = P.rec, g = grade(r, id), keys = Object.keys(CATS), best = keys.filter(function (k) { return g.v[k] >= .7; }).sort(function (a, b) { return g.v[b] * CATS[b].w - g.v[a] * CATS[a].w; }).slice(0, 3),
      work = keys.filter(function (k) { return g.v[k] < .7; }).sort(function (a, b) { return (1 - g.v[b]) * CATS[b].w - (1 - g.v[a]) * CATS[a].w; }).slice(0, 3),
      me = r.bots[id], mine = me.b.name && me.human && !me.slot ? me.b.name : me.num, own = last.own && id === last.id, h = '';
    var prev = own && grades.length > 1 ? grades[grades.length - 2].p : null;
    if (r.bots.length > 1) h += '<div class="an-who">' + r.bots.map(function (b, i) { return '<button type="button" data-rc="' + i + '" class="' + b.team + (i === id ? ' on' : '') + '">' + esc(b.num) + '</button>'; }).join('') + '</div>';
    var R = o.red.total, B = o.blue.total, mx = Math.max(R, B, 1);
    h += '<div class="rc-duel">' + [['red', 'Red', R], ['blue', 'Blue', B]].map(function (q) { return '<div class="' + q[0] + '"><span>' + q[1] + '</span><i><u style="width:' + Math.max(3, q[2] / mx * 100) + '%"></u></i><b data-n="' + q[2] + '">' + q[2] + '</b></div>'; }).join('') + '</div>';
    h += '<div class="rc-top">' + meter(g.pct, word(g.pct)) + '<div class="rc-sum"><h3>' + (own ? 'How you did' : 'How ' + esc(mine) + ' did') + '</h3><p>' +
      (prev == null ? (own ? 'Your first graded match. This is the number to beat.' : 'Graded the same way your own matches are.') : g.pct > prev ? 'Up ' + (g.pct - prev) + ' points on your last match.' : g.pct < prev ? 'Down ' + (prev - g.pct) + ' points on your last match.' : 'Level with your last match.') + '</p>' +
      (own && goal ? '<p class="rc-goal">' + (g.pct >= goal ? 'You hit your goal of ' + goal + '%.' : (goal - g.pct) + ' points short of your ' + goal + '% goal.') + '</p>' : '') +
      '</div></div>';
    h += web(keys, g.v) + '<ul class="rc-bars">' + keys.map(function (k, n) { var p = Math.round(g.v[k] * 100); return '<li style="--d:' + (n * .12).toFixed(2) + 's"><span>' + CATS[k].name + '<small>' + esc(g.note[k]) + '</small></span><i><u style="width:' + p + '%;background:' + tone(p) + '"></u></i><b>' + p + '%</b></li>'; }).join('') + '</ul>';
    h += '<div class="rc-two"><section class="rc-good"><h3>What went well</h3>' + (best.length ? '<ul>' + best.map(function (k) { return '<li>' + CATS[k].good + '</li>'; }).join('') + '</ul>' : '<p>You finished a match. Pick one thing from the list and beat it next time.</p>') + '</section>' +
      '<section class="rc-work"><h3>Work on next</h3>' + (work.length ? '<ul>' + work.map(function (k) { return '<li><b>' + CATS[k].name + '.</b> ' + CATS[k].tip + '</li>'; }).join('') + '</ul>' : '<p>Nothing stands out. Try a harder opponent.</p>') + '</section></div>';
    var lv = LEVELS.indexOf(last.diff), next = g.pct >= 70 ? LEVELS[lv + 1] : g.pct < 40 ? LEVELS[lv - 1] : null, t = g.A.costs.filter(function (c) { return c.t != null; })[0];
    h += '<h3>Do next</h3><div class="rc-acts">' +
      (next ? '<button type="button" class="d-btn" data-rcl="' + next + '">Rematch on ' + next + '</button>' : '') +
      (t ? '<button type="button" class="d-btn" data-jump="' + Math.max(0, t.t - 3).toFixed(1) + '">Watch your costliest moment</button>' : '') +
      '<button type="button" class="d-btn" data-rcx="copy">Copy report</button><button type="button" class="d-btn" data-rcx="img">Save picture</button></div>';
    if (own) h += '<div class="rc-set"><span>Goal for next time</span><div class="seg">' + [0, 50, 70, 85].map(function (v) { return '<button type="button" data-rcg="' + v + '" class="' + (goal === v ? 'on' : '') + '">' + (v ? v + '%' : 'None') + '</button>'; }).join('') + '</div></div>';
    h += '<p class="rc-msg" role="status"></p>';
    $('g-card').innerHTML = h; countUp($('g-card')); last.shown = { g: g, id: id, name: mine, work: work };
  }

  function summary() {
    var s = last.shown, o = last.o;
    return 'BioBuzz practice report, ' + s.name + ': ' + s.g.pct + '% (' + word(s.g.pct) + ')\nFinal score: Red ' + o.red.total + ', Blue ' + o.blue.total + '\n' +
      Object.keys(CATS).map(function (k) { return CATS[k].name + ': ' + Math.round(s.g.v[k] * 100) + '% (' + s.g.note[k] + ')'; }).join('\n') +
      (s.work.length ? '\nWork on next: ' + s.work.map(function (k) { return CATS[k].name.toLowerCase(); }).join(', ') : '');
  }
  function picture() {
    var s = last.shown, c = document.createElement('canvas'), x = c.getContext('2d'), y = 330; c.width = 900; c.height = 780;
    var F = function (w, px) { x.font = w + ' ' + px + 'px Figtree, system-ui, sans-serif'; };
    x.fillStyle = '#fff8e9'; x.fillRect(0, 0, 900, 780); x.fillStyle = '#7a1620'; x.fillRect(0, 0, 900, 250); x.fillStyle = '#f5b92e'; x.fillRect(0, 250, 900, 12);
    x.fillStyle = '#fff8e9'; F(700, 32); x.fillText('Fear Of Bot practice report', 50, 70); F(800, 110); x.fillText(s.g.pct + '%', 50, 190); F(700, 36); x.fillText(word(s.g.pct), 330, 160); F(500, 26); x.fillText(s.name + '  |  ' + new Date(P.rec.meta.date).toLocaleDateString(), 330, 200);
    Object.keys(CATS).forEach(function (k) { var v = s.g.v[k]; x.fillStyle = '#33201c'; F(700, 26); x.fillText(CATS[k].name, 50, y); x.fillStyle = '#ecdcbb'; x.fillRect(320, y - 18, 430, 18); x.fillStyle = v >= .75 ? '#f5b92e' : v >= .45 ? '#b9812a' : '#a3242f'; x.fillRect(320, y - 18, 430 * v, 18); x.fillStyle = '#33201c'; x.fillText(Math.round(v * 100) + '%', 775, y); y += 62; });
    var a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'biobuzz-report-' + s.g.pct + '.png'; a.click();
  }

  /* ---------- hook into the end of a match ---------- */
  var finish = H.finish;
  H.finish = function (o) {
    finish(o); var r = P.rec; if (!r) return; var c = X.cfg || {}, id = Math.max(0, r.bots.findIndex(function (b) { return b.human && !b.slot; }));
    var own = !c.watch && !c.players && !c.lab; last = { o: { red: o.red, blue: o.blue, ranked: !!c.ranked }, id: id, own: own, diff: X.diff };
    if (own) {
      var g = grade(r, id); grades.push({ t: r.meta.date, p: g.pct, m: r.meta.label, pts: Math.round(g.A.pts) }); grades = grades.slice(-40); store('bb-grades', grades);
    }
    card(last.o, id); tab('card'); progress(); $('g-result').scrollTop = 0; party(Math.round(last.shown.g.pct * .9) + 10);
  };
  function tab(v) {
    app.querySelectorAll('[data-res]').forEach(function (b) { var on = b.dataset.res === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('g-card').style.display = v === 'card' ? 'block' : 'none';
    if (v === 'card') { $('g-rbody').style.display = $('g-xp').style.display = $('g-an').style.display = 'none'; }
  }

  /* ---------- progress on the Records tab ---------- */
  function progress() {
    var box = $('pg'); if (!box) return; var n = grades.length, best = n ? Math.max.apply(null, grades.map(function (q) { return q.p; })) : 0, avg = n ? Math.round(grades.slice(-5).reduce(function (s, q) { return s + q.p; }, 0) / Math.min(5, n)) : 0;
    box.innerHTML = '<h3>Your progress</h3>' + (n ? '<div class="pg-n"><div><b>' + best + '%</b><span>Best match</span></div><div><b>' + avg + '%</b><span>Average of last ' + Math.min(5, n) + '</span></div><div><b>' + n + '</b><span>Graded matches</span></div></div><div class="pg-bars">' +
      grades.slice(-20).map(function (q) { return '<i style="height:' + Math.max(4, q.p) + '%;background:' + tone(q.p) + '" title="' + q.p + '% on ' + new Date(q.t).toLocaleDateString() + '"></i>'; }).join('') + '</div>' : '<p class="d-note">Finish a match and your grades will build up here.</p>') +
      '';
  }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.res) tab(d.res);
    else if (d.rc) card(last.o, +d.rc);
    else if (d.rcg) { goal = +d.rcg; store('bb-goal', goal); card(last.o, last.shown.id); }
    else if (d.rcl) { app.querySelector('[data-diff="' + d.rcl + '"]').click(); C.start(X.mode, null); }
    else if (d.rcx === 'copy') { var m = function (t) { var el = app.querySelector('.rc-msg'); if (el) el.textContent = t; }; if (navigator.clipboard) navigator.clipboard.writeText(summary()).then(function () { m('Report copied.'); }, function () { m('This browser blocked copying.'); }); else m('This browser blocked copying.'); }
    else if (d.rcx === 'img') picture();
    else if (d.id === undefined && b.id === 'rec-clear') { grades = []; store('bb-grades', grades); progress(); }
  });
  progress();
  window.bbReport = { grade: grade, get last() { return last; } };
})();
