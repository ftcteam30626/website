/* BioBuzz Simulator extras: match recording and replays, analysis, ghosts, touch sticks and pause. Talks to game.js only through bbX (state) and bbHook (events). */
(function () {
  'use strict';
  var X = window.bbX, H = window.bbHook, I = window.bbInput; if (!X || !H) return;
  var $ = function (i) { return document.getElementById(i); }, app = $('app'), stage = $('d-game');
  var HZ = 20, TEAMS = ['red', 'blue'], TY = 'prb', GOAL = ['HIVE', 'FLOWER', 'GARDEN'];
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function mmss(t) { t = Math.max(0, t); return Math.floor(t / 60) + ':' + ('0' + Math.floor(t % 60)).slice(-2); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function lerpA(a, b, k) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k; }
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html) d.innerHTML = html; return d; }
  function other(tm) { return tm === 'red' ? 'blue' : 'red'; }

  /* ================= WIN CHANCE =================
     The projected margin (score now, plus the value sitting in each HIVE) against how much a margin usually
     moves in the time that is left. The spread was fitted to 45 bot-only matches:
     about 36 points with 150 s left, 17 with 60 s and 5 with 10 s. */
  var WP_SD = { base: 2.2, rate: .235 };
  function phi(z) { var t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
  function winChance(G, r, b) {
    function pot(tm) { var h = G.hives[tm]; return 14 * Math.min(1, X.wt(h.cells[h.up]) / h.thr); }
    var left = Math.max(0, G.total - G.t); if (left <= 0 && G.phase !== 'tele') { var k = left > 0 ? 1 : .5; return phi((r - b) / (1.5 * k)); }
    return phi((r - b + (pot('red') - pot('blue')) * Math.min(1, left / 12)) / (WP_SD.base + WP_SD.rate * left));
  }

  /* ================= RECORDER ================= */
  var rec = null, nextT = 0, rid = 1, lastState = '', lastRec = null, lastAn = null;
  function newRec(G) {
    rec = { v: 1, hz: HZ, meta: { date: Date.now(), mode: G.mode, label: X.modeLabel(), side: X.side, total: G.total, auto: G.T.auto, trans: G.T.trans, nec: G.T.nec },
      bots: G.robots.map(function (r) { return { team: r.team, human: !!r.human, slot: r.slot || 0, num: String(r.num), b: JSON.parse(JSON.stringify(r.b)) }; }),
      rob: [], ba: [], bo: [0], st: [], sc: [], wp: [], ev: G.ev };
    nextT = 0; lastState = '';
  }
  function slowState(G) {
    return { h: TEAMS.map(function (t) { var h = G.hives[t]; return [h.up === 'top' ? 1 : 0, h.cells.top.join(''), h.cells.bottom.join(''), +h.thr.toFixed(2)]; }), f: G.fl.map(function (d) { return [d.p, d.r, d.b]; }),
      s: [G.stock.red, G.stock.blue], tp: [G.tips.red, G.tips.blue], hd: G.robots.map(function (r) { return r.held.join(''); }), tg: G.robots.map(function (r) { return r.tgt; }), n: G.nectarOn ? 1 : 0, ph: G.phase, pen: [G.fouls.red.pts, G.fouls.blue.pts], sn: G.robots.map(function (r) { var s = G.snap[r.id]; return s ? (s.leave ? 1 : 0) + (s.park ? 2 : 0) : -1; }) };
  }
  function sample(G) {
    var n = rec.bo.length - 1;
    G.robots.forEach(function (r) { rec.rob.push(Math.round(r.x * 50), Math.round(r.y * 50), Math.round(Math.atan2(Math.sin(r.a), Math.cos(r.a)) * 5000), r.shooting > 0 ? 1 : 0); });
    G.balls.forEach(function (b) { if (!b.rid) { b.rid = rid++; if (rid > 32000) rid = 1; } rec.ba.push(b.rid, TY.indexOf(b.t), Math.round(b.x * 50), Math.round(b.y * 50), Math.round(X.clamp(b.z || 0, 0, 600) * 50)); });
    rec.bo.push(rec.ba.length);
    var s = slowState(G), j = JSON.stringify(s); if (j !== lastState) { rec.st.push([n, s]); lastState = j; }
    if (n % 10 === 0) { var r = X.tally('red').total, b = X.tally('blue').total; rec.sc.push([r, b]); rec.wp.push(+winChance(G, r, b).toFixed(3)); }
  }
  function pack(r) { r.rob = Int16Array.from(r.rob); r.ba = Int16Array.from(r.ba); r.bo = Uint32Array.from(r.bo); return r; }
  function frames(r) { return r.bo.length - 1; }
  function dur(r) { return (frames(r) - 1) / r.hz; }

  /* ---------- saved replays (IndexedDB) ---------- */
  var KEEP = 12;
  function db(fn) { try { var q = indexedDB.open('bb-sim', 1); q.onupgradeneeded = function () { q.result.createObjectStore('rec', { keyPath: 'id' }); }; q.onsuccess = function () { fn(q.result); }; q.onerror = function () { fn(null); }; } catch (e) { fn(null); } }
  function dbSave(r) { db(function (d) { if (!d) return; var tx = d.transaction('rec', 'readwrite'), s = tx.objectStore('rec'); s.put({ id: r.meta.date, meta: r.meta, rec: r }); s.getAllKeys().onsuccess = function (e) { var k = e.target.result.sort(function (a, b) { return a - b; }); while (k.length > KEEP) s.delete(k.shift()); }; tx.oncomplete = function () { d.close(); listReplays(); }; tx.onerror = tx.onabort = function () { d.close(); }; }); }
  function dbGet(id, fn) { db(function (d) { if (!d) return; d.transaction('rec').objectStore('rec').get(id).onsuccess = function (e) { d.close(); if (e.target.result) fn(e.target.result.rec); }; }); }
  function dbDel(id) { db(function (d) { if (!d) return; var tx = d.transaction('rec', 'readwrite'); tx.objectStore('rec').delete(id); tx.oncomplete = function () { d.close(); listReplays(); }; }); }
  function listReplays() {
    var box = $('rp-list'); if (!box) return;
    db(function (d) {
      if (!d) { box.innerHTML = '<p class="d-note">This browser is blocking saved replays.</p>'; return; }
      d.transaction('rec').objectStore('rec').getAll().onsuccess = function (e) {
        d.close(); var l = e.target.result.sort(function (a, b) { return b.id - a.id; });
        box.innerHTML = l.length ? l.map(function (q) { var m = q.meta; return '<div class="rp-row"><div><b>' + esc(m.label) + '</b><span>' + new Date(m.date).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + '</span></div><div class="rp-sc"><b class="c-red">' + (+m.red || 0) + '</b><b class="c-blue">' + (+m.blue || 0) + '</b></div><button type="button" class="d-btn" data-rw="' + q.id + '">Watch</button><button type="button" class="d-btn" data-rd="' + q.id + '">Download</button><button type="button" class="d-btn" data-rx="' + q.id + '">Delete</button></div>'; }).join('') : '<p class="d-note">Finish a match and its replay appears here. The last ' + KEEP + ' are kept in this browser.</p>';
      };
    });
  }

  /* ---------- replay files ---------- */
  function b64(a) { var u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), s = '', i; for (i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }
  function unb64(s, C) { var b = atob(s), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new C(u.buffer); }
  function download(r) {
    var o = {}; for (var k in r) o[k] = r[k]; o.rob = b64(r.rob); o.ba = b64(r.ba); o.bo = b64(r.bo);
    var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' })); a.download = 'biobuzz-replay-' + new Date(r.meta.date).toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  /* A replay file can come from anyone, so rebuild it field by field and keep only the types we expect. */
  function parseFile(txt) {
    var o = JSON.parse(txt), n = function (v, a, b) { v = +v; if (!isFinite(v)) throw 0; return X.clamp(v, a, b); }, word = function (s, l) { return String(s == null ? '' : s).replace(/[^\w #.\-–]/g, '').slice(0, l); };
    if (o.v !== 1 || !Array.isArray(o.bots) || !o.bots.length || o.bots.length > 4) throw 0;
    var def = X.mkBuild(), m = o.meta || {}, r = { v: 1, hz: HZ, rob: unb64(o.rob, Int16Array), ba: unb64(o.ba, Int16Array), bo: unb64(o.bo, Uint32Array) };
    r.meta = { date: n(m.date, 0, 1e14), mode: m.mode === 'quick' ? 'quick' : 'full', label: word(m.label, 40), side: m.side === 'blue' ? 'blue' : 'red', total: n(m.total, 1, 1000), auto: n(m.auto, 0, 300), trans: n(m.trans, 0, 60), nec: n(m.nec, 0, 1000), red: n(m.red || 0, 0, 1e4), blue: n(m.blue || 0, 0, 1e4) };
    r.bots = o.bots.map(function (q) { var b = {}; for (var k in def) { var v = (q.b || {})[k]; b[k] = typeof def[k] === 'number' && typeof v === 'number' && isFinite(v) ? X.clamp(v, 0, 2e4) : typeof def[k] === 'boolean' ? !!v : typeof def[k] === 'string' && typeof v === 'string' ? word(v, 18) : def[k]; } b.w = X.clamp(b.w, 6, 24); b.l = X.clamp(b.l, 6, 24); b.cap = X.clamp(b.cap, 1, 4); return { team: q.team === 'blue' ? 'blue' : 'red', human: !!q.human, slot: n(q.slot || 0, 0, 3), num: word(q.num, 6), b: b }; });
    var N = r.bo.length - 1, el2 = function (s) { return String(s).replace(/[^prb]/g, '').slice(0, 40); }, nums = function (a, len) { return Array.from({ length: len }, function (_, i) { return n((a || [])[i] || 0, -1, 1e4); }); };
    if (N < 2 || r.rob.length !== N * r.bots.length * 4) throw 0; for (var i = 0; i < N; i++) if (r.bo[i + 1] < r.bo[i]) throw 0; if (r.bo[N] > r.ba.length) throw 0;
    r.st = o.st.map(function (q) { var s = q[1]; return [n(q[0], 0, N), { h: [0, 1].map(function (k) { return [s.h[k][0] ? 1 : 0, el2(s.h[k][1]), el2(s.h[k][2]), n(s.h[k][3], 1, 20)]; }), f: [0, 1, 2, 3].map(function (k) { return nums(s.f[k], 3); }), s: nums(s.s, 2), tp: nums(s.tp, 2), hd: r.bots.map(function (_, k) { return el2(s.hd[k]).slice(0, 4); }), tg: nums(s.tg, r.bots.length).map(function (v) { return X.clamp(v | 0, 0, 2); }), n: s.n ? 1 : 0, ph: word(s.ph, 8), pen: nums(s.pen, 2), sn: nums(s.sn, r.bots.length) }]; });
    if (!r.st.length || r.st[0][0] !== 0) throw 0;
    r.sc = o.sc.map(function (q) { return nums(q, 2); }); r.wp = o.wp.map(function (q) { return n(q, 0, 1); });
    r.ev = o.ev.filter(function (e) { return /^(tip|foul|shot|score|pick)$/.test(e.k); }).map(function (e) { return { k: e.k, t: n(e.t, 0, 1e4), team: e.team === 'blue' ? 'blue' : 'red', id: e.id == null ? undefined : n(e.id, 0, 3) | 0, g: n(e.g || 0, 0, 2) | 0, n: n(e.n || 0, 0, 9), sx: n(e.sx || 0, 0, 144), sy: n(e.sy || 0, 0, 144), code: word(e.code, 6), pts: n(e.pts || 0, 0, 100), text: word(e.text, 90) }; });
    return r;
  }

  /* ================= ANALYSIS ================= */
  function stateAt(r, f) { var lo = 0, hi = r.st.length - 1, m; while (lo < hi) { m = (lo + hi + 1) >> 1; if (r.st[m][0] <= f) lo = m; else hi = m - 1; } return r.st[lo][1]; }
  function analyse(r, id) {
    var N = frames(r), nb = r.bots.length, me = r.bots[id], cap = me.b.cap, dt = 1 / r.hz, A = { id: id, team: me.team, dist: 0, idle: 0, full: 0, heat: new Array(144).fill(0), shots: 0, made: 0, made3: [0, 0, 0], tips: 0, pts: 0, picks: 0, cycles: [], miss: [], hits: [], costs: [], active: 0 };
    var si = 0, i, k, px = null, py, run = 0, runAt = 0, worst = { d: 0 }, shotT = -9, acts = r.ev.filter(function (e) { return e.id === id && (e.k === 'shot' || e.k === 'pick'); }), ai = 0;
    for (i = 0; i < N; i++) {
      while (si + 1 < r.st.length && r.st[si + 1][0] <= i) si++;
      var s = r.st[si][1], t = i * dt, o = (i * nb + id) * 4, x = r.rob[o] / 50, y = r.rob[o + 1] / 50, v = px === null ? 0 : Math.hypot(x - px, y - py); px = x; py = y; A.dist += v;
      A.heat[X.clamp(Math.floor(y / 12), 0, 11) * 12 + X.clamp(Math.floor(x / 12), 0, 11)]++;
      while (ai < acts.length && acts[ai].t <= t) { shotT = acts[ai].t; ai++; }
      if (s.ph !== 'auto' && s.ph !== 'tele') { run = 0; continue; }
      A.active += dt; if (s.hd[id].length >= cap) A.full += dt;
      if (v / dt < 4 && t - shotT > 1 && t < r.meta.total - 8) { if (!run) runAt = t; run += dt; if (run > 1) A.idle += run - dt > 1 ? dt : run; if (run > worst.d) worst = { d: run, t: runAt }; } else run = 0;
    }
    /* points each robot created: a tip is shared by everyone who filled that CELL */
    var pool = { red: [], blue: [] }, first = null;
    r.ev.forEach(function (e) {
      if (e.k === 'score') { if (e.g === 0) pool[e.team].push(e.id); if (e.id === id) { A.made++; A.made3[e.g]++; A.hits.push(e); if (e.g === 1) A.pts += 2; if (e.g === 2) A.pts += 1; } }
      else if (e.k === 'tip') { var q = pool[e.team], mine = q.filter(function (z) { return z === id; }).length; if (q.length) A.pts += 20 * mine / q.length; if (e.id === id) A.tips++; pool[e.team] = []; }
      else if (e.k === 'shot' && e.id === id) { A.shots++; if (first !== null) { A.cycles.push(e.t - first); first = null; } }
      else if (e.k === 'pick' && e.id === id) { A.picks++; if (first === null) first = e.t; }
    });
    var used = A.hits.map(function (h) { return h.sx + ',' + h.sy + ',' + h.g; }); r.ev.forEach(function (e) { if (e.k !== 'shot' || e.id !== id) return; var j = used.indexOf(e.sx + ',' + e.sy + ',' + e.g); if (j > -1) used.splice(j, 1); else A.miss.push(e); });
    A.acc = A.shots ? Math.min(1, A.made / A.shots) : 0; A.cyc = A.cycles.length ? A.cycles.reduce(function (a, b) { return a + b; }, 0) / A.cycles.length : null;
    var end = stateAt(r, N - 1), sn = end.sn[id], z = X.LZ[me.team], o2 = ((N - 1) * nb + id) * 4, fake = { x: r.rob[o2] / 50, y: r.rob[o2 + 1] / 50, a: r.rob[o2 + 2] / 5000, hl: me.b.l / 2, hw: me.b.w / 2 };
    A.leave = sn > -1 && (sn & 1); A.parkA = sn > -1 && (sn & 2); A.parkE = X.overlapsLZ(fake, z); A.pts += (A.leave ? 3 : 0) + (A.parkA ? 5 : 0) + (A.parkE ? 5 : 0);
    /* what cost points, largest first */
    var c = A.costs, rate = A.pts / Math.max(1, A.active);
    r.ev.forEach(function (e) { if (e.k === 'foul' && e.id === id) c.push({ p: e.pts, h: 'Foul: ' + (e.text || e.code), a: { G421: 'Back away before the pin count reaches 3.', G402: 'Stay on your half until autonomous ends.', G410: 'Hold NECTAR until the last minute before shooting a FLOWER.' }[e.code] || 'Check the rule in the Guide.', t: e.t }); });
    if (A.miss.length) c.push({ p: A.miss.length * 2.7, h: A.miss.length + ' missed shot' + (A.miss.length > 1 ? 's' : ''), a: 'Wait for IN RANGE and slow down before you shoot.', t: A.miss[Math.floor(A.miss.length / 2)].t });
    if (A.idle > 4) c.push({ p: A.idle * Math.max(rate, .25), h: Math.round(A.idle) + ' seconds standing still', a: 'Pick your next POLLEN while the last volley is in the air.', t: worst.t });
    if (A.full > 12) c.push({ p: (A.full - 12) * Math.max(rate, .25) * .6, h: Math.round(A.full) + ' seconds holding a full robot', a: 'Head for the HIVE as soon as you are full.' });
    if (sn > -1 && !A.leave) c.push({ p: 3, h: 'No LEAVE in autonomous', a: 'Drive off the wall before autonomous ends.', t: r.meta.auto - 2 });
    if (sn > -1 && !A.parkA) c.push({ p: 5, h: 'Not parked at the end of autonomous', a: 'Be in your LOADING ZONE when autonomous ends.', t: r.meta.auto - 2 });
    if (!A.parkE) c.push({ p: 5, h: 'Not parked at the end', a: 'Leave for your LOADING ZONE with 8 seconds to go.', t: r.meta.total - 8 });
    c.sort(function (a, b) { return b.p - a.p; });
    return A;
  }
  /* the moments that moved the win chance the most */
  function swings(r, side) {
    var w = r.wp, out = [], i, W = 8, used = [];
    var c = w.map(function (v, k) { return [k, k + W < w.length ? w[k + W] - v : 0]; }).sort(function (a, b) { return Math.abs(b[1]) - Math.abs(a[1]); });
    for (i = 0; i < c.length && out.length < 3; i++) {
      if (Math.abs(c[i][1]) < .08) break; if (used.some(function (u) { return Math.abs(u - c[i][0]) < 16; })) continue; used.push(c[i][0]);
      var t0 = c[i][0] / 2, e = r.ev.filter(function (q) { return (q.k === 'tip' || q.k === 'foul') && q.t >= t0 - .5 && q.t <= t0 + W / 2 + .5; })[0], d = side === 'blue' ? -c[i][1] : c[i][1];
      out.push({ t: e ? e.t : t0, d: d, h: e ? caption(r, e) : (c[i][1] > 0 ? 'Red' : 'Blue') + ' gains ground without a tip' });
    }
    return out.sort(function (a, b) { return a.t - b.t; });
  }
  function caption(r, e) {
    var b = r.bots[e.id], who = b ? b.num : ''; if (e.k === 'tip') return X.NAME[e.team] + ' tips the HIVE' + (who ? ' (' + who + ')' : ''); if (e.k === 'foul') return 'Foul on ' + X.NAME[e.team] + (who ? ' ' + who : '') + ': ' + (e.text || e.code); return '';
  }
  /* shared chart: win chance for one side, with a mark for every tip and foul */
  function chart(cv, r, side, now) {
    var d = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    var c = cv.getContext('2d'), D = dur(r), top = 20, H2 = h - top - 4, X0 = function (t) { return t / D * w; }, Y = function (p) { return top + (1 - p) * H2; }, my = side === 'blue', i;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(0, top, X0(r.meta.auto), H2); c.fillRect(X0(r.meta.total - r.meta.nec), top, X0(r.meta.nec), H2);
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, Y(.5)); c.lineTo(w, Y(.5)); c.stroke(); c.setLineDash([]);
    var pts = r.wp.map(function (p, k) { return [X0(k / 2), Y(my ? 1 - p : p)]; });
    [[my ? '#3f7be0' : '#e0463f', 0, Y(.5)], [my ? '#e0463f' : '#3f7be0', Y(.5), h]].forEach(function (q) { c.save(); c.beginPath(); c.rect(0, q[1], w, q[2] - q[1]); c.clip(); c.beginPath(); c.moveTo(0, Y(.5)); pts.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.lineTo(pts[pts.length - 1][0], Y(.5)); c.closePath(); c.globalAlpha = .38; c.fillStyle = q[0]; c.fill(); c.globalAlpha = 1; c.beginPath(); pts.forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.strokeStyle = q[0]; c.lineWidth = 2; c.stroke(); c.restore(); });
    r.ev.forEach(function (e) {
      if (e.k !== 'tip' && e.k !== 'foul') return; var x = X.clamp(X0(e.t), 6, w - 6); c.fillStyle = e.team === 'red' ? '#ff6b62' : '#6a9bff';
      c.beginPath(); if (e.k === 'tip') for (i = 0; i < 6; i++) c.lineTo(x + Math.sin(i * Math.PI / 3) * 6, 9 + Math.cos(i * Math.PI / 3) * 6); else { c.moveTo(x, 3); c.lineTo(x + 6, 14); c.lineTo(x - 6, 14); } c.closePath(); if (e.k === 'tip') c.fill(); else { c.strokeStyle = c.fillStyle; c.lineWidth = 2; c.stroke(); }
    });
    if (now != null) { c.fillStyle = '#fff'; c.fillRect(X0(now) - 1, 0, 2, h); }
  }
  function heatmap(cv, r, A) {
    var c = cv.getContext('2d'), S = cv.width / 144, mx = Math.max.apply(null, A.heat) || 1, i; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2a2a2e'; c.fillRect(0, 0, cv.width, cv.height); c.scale(S, S);
    for (i = 0; i < 144; i++) if (A.heat[i]) { c.fillStyle = 'rgba(227,172,69,' + (.08 + .72 * Math.sqrt(A.heat[i] / mx)).toFixed(2) + ')'; c.fillRect((i % 12) * 12, Math.floor(i / 12) * 12, 12, 12); }
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(47, 51, 2, 40); c.fillRect(71, 51, 2, 40); c.fillRect(95, 51, 2, 40); TEAMS.forEach(function (t) { var z = X.LZ[t]; c.strokeStyle = X.COL[t]; c.lineWidth = 1.4; c.strokeRect(z.x, z.y, z.w, z.h); }); X.FL.forEach(function (f) { c.fillStyle = '#c77ba0'; c.beginPath(); c.arc(f.x, f.y, 4, 0, 7); c.fill(); });
    r.ev.forEach(function (e) { if (e.k !== 'foul' || e.id !== A.id || !e.sx) return; c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(e.sx, e.sy - 4); c.lineTo(e.sx + 4, e.sy + 3); c.lineTo(e.sx - 4, e.sy + 3); c.fill(); });
    A.hits.forEach(function (e) { c.fillStyle = '#fff'; c.beginPath(); c.arc(e.sx, e.sy, 2, 0, 7); c.fill(); }); c.strokeStyle = '#ff6b62'; c.lineWidth = 1.3; A.miss.forEach(function (e) { c.beginPath(); c.moveTo(e.sx - 2, e.sy - 2); c.lineTo(e.sx + 2, e.sy + 2); c.moveTo(e.sx + 2, e.sy - 2); c.lineTo(e.sx - 2, e.sy + 2); c.stroke(); });
  }
  function renderAnalysis(r, id) {
    var A = analyse(r, id), box = $('g-an'), side = r.bots[id].team, h = '', hist = (store('bb-hist') || []).filter(function (q) { return q.t !== r.meta.date; }).slice(-10);
    function avg(k) { var l = hist.map(function (q) { return q[k]; }).filter(function (v) { return v != null; }); return l.length >= 2 ? l.reduce(function (a, b) { return a + b; }, 0) / l.length : null; }
    function cmp(v, k, up, f) { var a = r.bots[id].human && !r.bots[id].slot ? avg(k) : null; if (a == null || v == null) return ''; var g = up ? v >= a : v <= a; return '<em class="' + (g ? 'up' : 'dn') + '">your average ' + f(a) + '</em>'; }
    var pc = function (v) { return Math.round(v * 100) + '%'; }, sec = function (v) { return v.toFixed(1) + ' s'; }, wh = function (v) { return String(Math.round(v)); };
    h += '<div class="an-who">' + r.bots.map(function (b, i) { return '<button type="button" data-an="' + i + '" class="' + b.team + (i === id ? ' on' : '') + '">' + esc(b.num) + (b.human ? (b.slot ? '' : ' (you)') : '') + '</button>'; }).join('') + '</div>';
    h += '<h3>Chance to win</h3><canvas class="an-chart" id="an-chart" tabindex="0" aria-label="Chance to win over the match. Select a point to watch it."></canvas><p class="an-cap">Hexagons are HIVE tips and triangles are fouls. Click the graph to watch that moment.</p>';
    var sw = swings(r, side); if (sw.length) h += '<ul class="an-list">' + sw.map(function (s) { return '<li><b class="' + (s.d > 0 ? 'up' : 'dn') + '">' + (s.d > 0 ? '+' : '−') + Math.abs(Math.round(s.d * 100)) + '%</b><span>' + esc(s.h) + '</span>' + jump(s.t) + '</li>'; }).join('') + '</ul>';
    h += '<h3>What cost points</h3>' + (A.costs.length ? '<ul class="an-list">' + A.costs.slice(0, 4).map(function (c) { return '<li><b class="dn">−' + Math.max(1, Math.round(c.p)) + '</b><span>' + esc(c.h) + '<small>' + c.a + '</small></span>' + (c.t != null ? jump(c.t) : '') + '</li>'; }).join('') + '</ul><p class="an-cap">Missed shots and time are estimates. Fouls and parking are exact.</p>' : '<p class="an-cap">Nothing. A clean match.</p>');
    h += '<div class="an-two"><div><h3>Driving</h3><dl class="an-st">' + [['Points created', wh(A.pts), cmp(A.pts, 'pts', 1, wh)], ['Shooting', A.shots ? A.made + ' of ' + A.shots + ' (' + pc(A.acc) + ')' : 'No shots', A.shots ? cmp(A.acc, 'acc', 1, pc) : ''], ['Pick up to shot', A.cyc == null ? 'No cycles' : sec(A.cyc), cmp(A.cyc, 'cyc', 0, sec)], ['HIVE tips finished', A.tips, ''], ['Standing still', Math.round(A.idle) + ' s', cmp(A.idle, 'idle', 0, function (v) { return Math.round(v) + ' s'; })], ['Distance driven', Math.round(A.dist / 12) + ' ft', '']].map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + q[2] + '</dd></div>'; }).join('') + '</dl></div><div><h3>Where you drove</h3><canvas id="an-heat" width="288" height="288" aria-label="Map of time spent on the field with shots marked"></canvas><p class="an-cap">Brighter means more time. Dots scored, crosses missed, triangles fouls.</p></div></div>';
    box.innerHTML = h; heatmap($('an-heat'), r, A); var cv = $('an-chart'); requestAnimationFrame(function () { chart(cv, r, side); }); cv.onclick = function (e) { var q = cv.getBoundingClientRect(); openReplay(r, (e.clientX - q.left) / q.width * dur(r)); }; return A;
  }
  function jump(t) { return '<button type="button" class="d-btn" data-jump="' + Math.max(0, t - 3).toFixed(1) + '">Watch</button>'; }
  function resTab(v) { if ($('g-card')) $('g-card').style.display = 'none'; app.querySelectorAll('[data-res]').forEach(function (b) { var on = b.dataset.res === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $('g-rbody').style.display = $('g-xp').style.display = v === 'an' ? 'none' : ''; $('g-an').style.display = v === 'an' ? 'block' : 'none'; if (v === 'an' && lastRec) { var i = lastRec.bots.findIndex(function (b) { return b.human && !b.slot; }); renderAnalysis(lastRec, Math.max(0, i)); } }

  /* ================= REPLAY ================= */
  var RP = null, SPEEDS = [.25, .5, 1, 2, 4], orbit = { az: -Math.PI / 2, el: .8, d: 190, x: 0, z: 0 };
  function openReplay(r, t) {
    closeReplay(true); if (T_()) X.clear3d(); X.stopLoop(); X.playing = true; app.classList.add('playing', 'replaying'); $('g-result').classList.remove('show'); ghost(null);
    var m = r.meta, robots = r.bots.map(function (b, i) { var q = X.mkRobot(b.team, b.human, 0, 0, 0, X.mkBuild(b.b), b.num); q.id = i; q.slot = b.slot; return q; });
    var V = { replay: true, mode: m.mode, T: { auto: m.auto, trans: m.trans, nec: m.nec, tele: m.total - m.auto - m.trans }, total: m.total, t: 0, phase: 'auto', balls: [], robots: robots, hives: { red: { team: 'red', x: 60, cells: {} }, blue: { team: 'blue', x: 84, cells: {} } }, fl: [], shots: [], fx: [], log: [], tips: {}, stock: {}, snap: {}, over: true, fouls: { red: { pts: 0, list: [] }, blue: { pts: 0, list: [] } }, pin: {}, flag: 0, me: robots[Math.max(0, r.bots.findIndex(function (b) { return b.human && !b.slot; }))] };
    RP = { r: r, V: V, t: 0, on: true, sp: 1, last: performance.now(), hl: false, marks: r.ev.filter(function (e) { return e.k === 'tip' || e.k === 'foul'; }) };
    X.G = V; $('g-pops').innerHTML = ''; X.opts.view3d = !!(X.T3 && $('g-3d').checked); app.classList.toggle('no3d', !X.opts.view3d); if (X.T3) X.resize3d();
    $('rp-who').innerHTML = r.bots.map(function (b, i) { return '<button type="button" data-rf="' + i + '" class="' + b.team + '">' + esc(b.num) + '</button>'; }).join('');
    seek(t || 0); $('bc-match').textContent = 'Replay'; RP.raf = requestAnimationFrame(rpLoop); stage.scrollIntoView({ block: 'nearest' }); syncRp();
  }
  function T_() { return X.T3; }
  function closeReplay(quiet) {
    if (!RP) return; cancelAnimationFrame(RP.raf); RP.V.fx.forEach(function (f) { if (f.el) f.el.remove(); }); var r = RP.r; RP = null; app.classList.remove('replaying'); if (T_()) X.clear3d(); if (X.cam === 'free') X.cam = 'overview'; if (quiet) return;
    if (r === lastRec) { $('g-result').classList.add('show'); resTab('an'); } else { X.toMenu(); X.showView('records'); listReplays(); }
  }
  function seek(t) { RP.t = X.clamp(t, 0, dur(RP.r)); RP.V.fx.forEach(function (f) { if (f.el) f.el.remove(); }); RP.V.fx = []; apply(); }
  function apply() {
    var r = RP.r, V = RP.V, f = RP.t * r.hz, i = Math.min(frames(r) - 1, Math.floor(f)), j = Math.min(frames(r) - 1, i + 1), k = f - i, nb = r.bots.length, s = stateAt(r, i), n, o, p;
    V.robots.forEach(function (q, z) { o = (i * nb + z) * 4; p = (j * nb + z) * 4; var R = r.rob; q.x = lerp(R[o], R[p], k) / 50; q.y = lerp(R[o + 1], R[p + 1], k) / 50; q.a = lerpA(R[o + 2] / 5000, R[p + 2] / 5000, k); q.vx = (R[p] - R[o]) / 50 * r.hz; q.vy = (R[p + 1] - R[o + 1]) / 50 * r.hz; q.shooting = R[o + 3] ? .2 : 0; q.held = s.hd[z].split(''); q.tgt = s.tg[z] | 0; var sn = s.sn[z]; if (sn > -1) V.snap[z] = { leave: !!(sn & 1), park: !!(sn & 2) }; else delete V.snap[z]; });
    var nx = {}; for (n = r.bo[j]; n < r.bo[j + 1]; n += 5) nx[r.ba[n]] = n; var old = {}; V.balls.forEach(function (b) { old[b.rid] = b; });
    V.balls = []; for (n = r.bo[i]; n < r.bo[i + 1]; n += 5) { var q = nx[r.ba[n]], b = old[r.ba[n]] || { rid: r.ba[n] }, x = r.ba[n + 2], y = r.ba[n + 3], z0 = r.ba[n + 4]; if (q === undefined) q = n; b.t = TY[r.ba[n + 1]] || 'p'; b.x = lerp(x, r.ba[q + 2], k) / 50; b.y = lerp(y, r.ba[q + 3], k) / 50; b.z = lerp(z0, r.ba[q + 4], k) / 50; b.vx = (r.ba[q + 2] - x) / 50 * r.hz; b.vy = (r.ba[q + 3] - y) / 50 * r.hz; V.balls.push(b); }
    TEAMS.forEach(function (tm, z) {
      var h = V.hives[tm], a = s.h[z], tip = -99, e; h.up = a[0] ? 'top' : 'bottom'; h.cells.top = a[1].split(''); h.cells.bottom = a[2].split(''); h.thr = +a[3]; for (e = 0; e < r.ev.length && r.ev[e].t <= RP.t; e++) if (r.ev[e].k === 'tip' && r.ev[e].team === tm) tip = r.ev[e].t;
      var goal = a[0] ? -1 : 1, d = RP.t - tip; h.tilt = tip < 0 ? goal : goal - 2 * goal * Math.exp(-5 * d); h.flip = tip < 0 ? 0 : Math.max(0, 1 - 2 * d); V.tips[tm] = +s.tp[z]; V.stock[tm] = +s.s[z]; V.fouls[tm].pts = +s.pen[z];
    });
    V.fl = s.f.map(function (a) { return { p: a[0], r: a[1], b: a[2], cd: 0 }; }); V.nectarOn = !!s.n; V.t = RP.t; V.phase = RP.t < r.meta.auto ? 'auto' : RP.t < r.meta.auto + r.meta.trans ? 'trans' : RP.t < r.meta.total ? 'tele' : 'settle';
    var last = null; RP.marks.forEach(function (e) { if (e.t <= RP.t && RP.t - e.t < 3.5) last = e; }); V.flag = last && last.k === 'foul' ? 1 : 0; $('rp-cap').textContent = last ? caption(r, last) : '';
  }
  function rpLoop(now) {
    if (!RP) return; var dt = Math.min(.1, (now - RP.last) / 1000), V = RP.V; RP.last = now; I.poll();
    if (RP.on) {
      var t0 = RP.t, t1 = Math.min(dur(RP.r), t0 + dt * RP.sp);
      if (RP.hl) { var inClip = RP.marks.some(function (e) { return t1 > e.t - 4 && t1 < e.t + 2.5; }); if (!inClip) { var nx = RP.marks.filter(function (e) { return e.t - 4 >= t1 - .2; })[0]; if (nx) { t1 = nx.t - 3.9; t0 = t1; } else { RP.on = RP.hl = false; syncRp(); } } }
      RP.t = t1; apply();
      RP.marks.forEach(function (e) { if (e.k === 'tip' && e.t > t0 && e.t <= t1) { X.snd('tip'); var hx = V.hives[e.team].x; V.fx.push({ x: hx, y: 70, txt: '+20 HIVE TIP', col: X.COL[e.team], vy: -14, l: 1.4 }); for (var i = 0; i < 18; i++) V.fx.push({ x: hx, y: 70, vx: Math.random() * 70 - 35, vy: Math.random() * 70 - 35, l: .4 + Math.random() * .5, col: '#f4b942' }); } });
      V.fx = V.fx.filter(function (f) { f.l -= dt * RP.sp; f.x += (f.vx || 0) * dt * RP.sp; f.y += (f.vy || 0) * dt * RP.sp; if (f.l > 0) return true; if (f.el) f.el.remove(); return false; });
      if (RP.t >= dur(RP.r)) { RP.on = false; RP.hl = false; syncRp(); }
    }
    if (X.opts.view3d) { X.draw3d(RP.on ? dt * RP.sp : 1e-4); RP.fr = (RP.fr || 0) + 1; if (RP.fr % 3 === 0) X.draw(); } else X.draw();
    if (now - (RP.hudT || 0) > 90) { RP.hudT = now; X.hud(); $('bc-match').textContent = 'Replay'; $('rp-time').textContent = mmss(RP.t) + ' / ' + mmss(dur(RP.r)); var wp = RP.r.wp[Math.min(RP.r.wp.length - 1, Math.floor(RP.t * 2))], sd = V.me.team; $('rp-wp').textContent = X.NAME[sd] + ' win chance ' + Math.round((sd === 'blue' ? 1 - wp : wp) * 100) + '%'; chart($('rp-chart'), RP.r, sd, RP.t); }
    RP.raf = requestAnimationFrame(rpLoop);
  }
  function syncRp() { if (!RP) return; $('rp-play').classList.toggle('is-on', RP.on); $('rp-play').setAttribute('aria-label', RP.on ? 'Pause' : 'Play'); $('rp-speed').value = String(RP.sp); $('rp-hl').classList.toggle('on', RP.hl); app.querySelectorAll('[data-rf]').forEach(function (b) { b.classList.toggle('on', RP.V.robots[+b.dataset.rf] === RP.V.me); }); }
  function rpAct(a) {
    if (!RP) return; var t = RP.t, m = RP.marks;
    if (a === 'play') { if (!RP.on && RP.t >= dur(RP.r) - .05) seek(0); RP.on = !RP.on; }
    else if (a === 'prev') { var p = m.filter(function (e) { return e.t - 3 < t - 1.5; }).pop(); seek(p ? p.t - 3 : 0); } else if (a === 'next') { var n = m.filter(function (e) { return e.t - 3 > t + .3; })[0]; seek(n ? n.t - 3 : dur(RP.r)); }
    else if (a === 'back') seek(t - 5); else if (a === 'fwd') seek(t + 5); else if (a === 'stepb') { RP.on = false; seek(t - 1 / HZ); } else if (a === 'stepf') { RP.on = false; seek(t + 1 / HZ); }
    else if (a === 'hl') { RP.hl = !RP.hl; if (RP.hl) { RP.on = true; if (!m.some(function (e) { return e.t - 4 >= t; })) seek(0); } } else if (a === 'close') { closeReplay(); return; }
    syncRp();
  }

  /* ---------- free camera ---------- */
  (function () {
    var v = $('view3d'), P = {}, pinch = 0; if (!v) return;
    v.addEventListener('pointerdown', function (e) { if (RP && X.cam !== 'free') { X.cam = 'free'; X.hud(); } if (X.cam !== 'free') return; P[e.pointerId] = [e.clientX, e.clientY]; pinch = 0; v.setPointerCapture(e.pointerId); });
    v.addEventListener('pointermove', function (e) {
      var q = P[e.pointerId]; if (!q) return; var dx = e.clientX - q[0], dy = e.clientY - q[1], ids = Object.keys(P); P[e.pointerId] = [e.clientX, e.clientY];
      if (ids.length > 1) { var a = P[ids[0]], b = P[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) orbit.d = X.clamp(orbit.d * pinch / d, 30, 330); pinch = d; return; }
      if (e.shiftKey || e.buttons === 2) { var c = Math.cos(orbit.az), s = Math.sin(orbit.az), k = orbit.d / 600; orbit.x = X.clamp(orbit.x + (s * dx - c * dy) * k, -80, 80); orbit.z = X.clamp(orbit.z + (-c * dx - s * dy) * k, -80, 80); }
      else { orbit.az += dx * .006; orbit.el = X.clamp(orbit.el + dy * .005, .06, 1.5); }
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { v.addEventListener(n, function (e) { delete P[e.pointerId]; pinch = 0; }); });
    v.addEventListener('contextmenu', function (e) { if (X.cam === 'free') e.preventDefault(); });
    v.addEventListener('wheel', function (e) { if (X.cam !== 'free') return; e.preventDefault(); orbit.d = X.clamp(orbit.d * Math.exp(e.deltaY * .001), 30, 330); }, { passive: false });
  })();
  H.camera = function () {
    if (X.cam !== 'free') return null; var V3 = window.THREE.Vector3, o = orbit;
    return { p: new V3(o.x + Math.cos(o.az) * Math.cos(o.el) * o.d, 4 + Math.sin(o.el) * o.d, o.z - Math.sin(o.az) * Math.cos(o.el) * o.d), l: new V3(o.x, 6, o.z), snap: true };
  };

  /* ================= GHOSTS ================= */
  var ghosts = store('bb-ghost') || {}, gh = null, track = null;
  function gKey(G) { return G.mode + '-' + X.side; }
  function ghost(g) {
    if (gh && gh.m && X.T3) X.T3.scene.remove(gh.m.g); gh = null; if (!g || !$('g-ghost').checked) return;
    var r = X.mkRobot(X.side, false, 0, 0, 0, X.mkBuild(window.bbCore.build), 'BEST'); r.b.light = false; r.b.glow = 'none'; r.b.tagText = 'number'; gh = { d: g.d, sc: g.sc, v: g.v, r: r, x: 0, y: 0, a: 0 };
    if (X.T3) { gh.m = X.mkRobot3d(r); gh.m.g.traverse(function (o) { o.castShadow = false; if (o.material && !o.isSprite) { o.material = o.material.clone(); var was = o.material.opacity; o.material.transparent = true; o.material.opacity = (was < 1 ? was : 1) * .28; o.material.depthWrite = false; } }); gh.m.held.forEach(function (m) { m.visible = false; }); gh.m.glow.visible = gh.m.pinR.visible = false; }
  }
  function ghostAt(t) { if (!gh) return false; var n = gh.d.length / 3, f = Math.min(n - 1, t * 10), i = Math.floor(f), j = Math.min(n - 1, i + 1), k = f - i, d = gh.d; gh.x = lerp(d[i * 3], d[j * 3], k) / 10; gh.y = lerp(d[i * 3 + 1], d[j * 3 + 1], k) / 10; gh.a = lerpA(d[i * 3 + 2] / 100, d[j * 3 + 2] / 100, k); return true; }
  function trackStep(G) { if (track && G.t >= track.n) { track.n += .1; track.d.push(Math.round(G.me.x * 10), Math.round(G.me.y * 10), Math.round(Math.atan2(Math.sin(G.me.a), Math.cos(G.me.a)) * 100)); if (track.d.length % 30 === 3) track.sc.push(X.tally(X.side).total); } }
  function keepGhost(key, v, better) { var old = ghosts[key]; if (!track || (old && !better(v, old.v))) return false; ghosts[key] = { v: v, d: track.d, sc: track.sc }; store('bb-ghost', ghosts); return !!old; }

  /* ================= HOOKS FROM THE GAME ================= */
  H.start = function () {
    closeReplay(true); ghost(null); track = null; $('g-pause').classList.remove('show'); resTab('score');
    if (touch) fill(true);
  };
  H.new = function (G) {
    var c = X.cfg; if (!X.playing) return; rec = null;
    if (G.mode !== 'free' && !(c && c.online)) newRec(G);
    if (!(c && c.watch) && G.mode !== 'free') { track = { n: 0, d: [], sc: [] }; ghost(ghosts[gKey(G)]); }
  };
  H.event = function (e) { if (X.G.resim) return; if (e.k === 'shot' && X.G.robots[e.id].human) X.snd('shot'); if (e.k === 'score' && X.G.robots[e.id] && X.G.robots[e.id].human) X.snd('score'); };
  H.step = function () { var G = X.G; if (rec) while (G.t >= nextT) { sample(G); nextT += 1 / HZ; } trackStep(G); };
  H.last = function () { if (rec) sample(X.G); };
  H.finish = function (o) {
    if (!rec) return; rec.meta.red = o.red.total; rec.meta.blue = o.blue.total; rec.wp[rec.wp.length - 1] = o.res === 'red' ? 1 : o.res === 'blue' ? 0 : .5; lastRec = pack(rec); rec = null; dbSave(lastRec); var c = X.cfg || {}, note = '';
    var mine = o.side === 'red' ? o.red.total : o.blue.total, theirs = o.side === 'red' ? o.blue.total : o.red.total;
    if (!c.watch && !c.lab) { var A = analyse(lastRec, 0), hs = store('bb-hist') || []; hs.push({ t: lastRec.meta.date, pts: Math.round(A.pts), acc: A.shots ? +A.acc.toFixed(2) : null, cyc: A.cyc, idle: Math.round(A.idle) }); store('bb-hist', hs.slice(-30)); if (keepGhost(gKey(X.G), mine, function (a, b) { return a > b; })) note = 'New best score. It is now your ghost.'; }
    $('g-xp').textContent = note; track = null; ghost(null); X.draw3d && X.T3 && X.opts.view3d && X.draw3d(.016);
  };
  H.menu = function () { closeReplay(true); rec = null; track = null; ghost(null); $('g-pause').classList.remove('show'); fill(false); };
  H.scene = function (T) {
    var G = X.G; if (gh && gh.m) { gh.m.g.visible = !G.over && G.cdown <= 0 && ghostAt(G.t); gh.m.g.position.set(gh.x - 72, 0, gh.y - 72); gh.m.g.rotation.y = -gh.a; }
  };
  H.draw2d = function (c) {
    var G = X.G;
    if (gh && !G.over && G.cdown <= 0 && ghostAt(G.t)) { c.save(); c.globalAlpha = .35; c.translate(gh.x, gh.y); c.rotate(gh.a); X.paintRobot(c, gh.r.b, { team: X.side, held: [], t: 0, noshadow: true, noglow: true }); c.restore(); }
  };
  /* top scoreboard, HIVE chips and the robot panel */
  function hud2(G, rt, bt) {
    TEAMS.forEach(function (tm) {
      var k = tm[0], rs = G.robots.filter(function (r) { return r.team === tm; }), h = G.hives[tm], w = X.wt(h.cells[h.up]), left = Math.max(1, Math.ceil(h.thr - w)), tipping = h.flip > 0, o = tm === 'red' ? rt : bt, n = G.tips[tm];
      $('hl-' + k).textContent = X.NAME[tm] + ', ' + n + (n === 1 ? ' tip' : ' tips');
      $('hn-' + k).textContent = rs.map(function (r) { return r.human && !r.slot && !G.replay && r.num.length > 3 ? 'You' : r.num; }).join('  ');
      var c = $('hv-' + k); c.className = 'hv' + (tipping ? ' tip' : left <= 2 ? ' near' : ''); c.innerHTML = '<i><u style="width:' + Math.round(Math.min(1, w / h.thr) * 100) + '%"></u></i><span>' + (tipping ? 'Tipping' : left + ' to tip') + '</span>' + (G.nectarOn && G.mode !== 'free' ? '<em>Flowers ' + (o.flowerOwn + o.nectarBonus) + ', garden ' + o.garden + '</em>' : '');
    });
    $('ph').textContent = G.mode === 'free' ? 'Free drive' : G.phase === 'auto' ? 'Auto' : G.phase === 'trans' ? 'Get ready' : G.phase === 'tele' ? (G.nectarOn ? 'Nectar live' : 'Teleop') : 'Final';
    var m = G.me; $('rb-name').textContent = m.human && !m.slot ? (m.b.name || 'Your robot') : m.num; $('rb-sp').textContent = (Math.hypot(m.vx, m.vy) * .0254).toFixed(1) + ' m/s'; $('g-camsel').value = X.cam;
  }
  $('g-camsel').addEventListener('change', function () { X.cam = this.value; this.blur(); });
  H.hud = function (rt, bt) {
    var G = X.G, c = $('g-chip'); hud2(G, rt, bt);
    keys(G);
    if (gh && gh.sc && !G.over) { var s = gh.sc[Math.min(gh.sc.length - 1, Math.floor(G.t))], d = X.tally(X.side).total - s; $('g-delta').textContent = d === 0 ? 'Level with your best' : Math.abs(d) + (d > 0 ? ' ahead of' : ' behind') + ' your best'; $('g-delta').className = 'g-delta show ' + (d < 0 ? 'dn' : 'up'); return; }
    $('g-delta').className = 'g-delta';
  };
  /* ---------- how to drive, shown while a match gets going ---------- */
  var keysHtml = null;
  function keys(G) {
    var el = $('g-keys'), show = !G.over && !G.replay && G.me.human && G.t < 8;
    el.classList.toggle('show', show); if (!show) return;
    var k = function (a) { return '<kbd>' + esc(I.label(a).split(' / ')[0]) + '</kbd>'; }, tank = G.me.b.dt === 'tank';
    var h = I.connected ? 'Left stick drives, right stick turns, right trigger shoots'
      : touch ? 'Left stick drives, right stick turns'
      : k('fwd') + k('left') + k('back') + k('right') + ' drive ' + k('rotL') + k('rotR') + ' turn ' + k('fire') + ' shoot';
    if (tank && !I.connected && !touch) h = k('fwd') + k('back') + ' drive ' + k('left') + k('right') + ' turn ' + k('fire') + ' shoot';
    if (h !== keysHtml) el.innerHTML = keysHtml = h;
  }
  /* ---------- pause ---------- */
  var pollI = 0;
  function pause(on) { var G = X.G; if (!X.playing || !G || G.over || RP || (X.cfg && X.cfg.online)) return; G.paused = on === undefined ? !G.paused : on; $('g-pause').classList.toggle('show', G.paused); clearInterval(pollI); if (G.paused) { pollI = setInterval(I.poll, 60); $('pz-go').focus(); } }
  H.pause = function () { pause(); };
  document.addEventListener('visibilitychange', function () { if (document.hidden && X.G && X.G.mode !== 'free') pause(true); });

  /* ---------- full window and touch sticks ---------- */
  var touch = window.matchMedia('(hover:none) and (pointer:coarse)').matches; if (touch) app.classList.add('touch');
  function fill(on) { app.classList.toggle('fill', on); document.documentElement.classList.toggle('sim-fill', on); if (X.T3) X.resize3d(); }
  (function () {
    var ax = { fw: 0, st: 0, rt: 0 };
    app.querySelectorAll('.stick').forEach(function (s) {
      var k = s.firstElementChild, id = null, L = s.dataset.s === 'l';
      function mv(e) { var q = s.getBoundingClientRect(), R = q.width / 2, x = (e.clientX - q.left - R) / (R * .75), y = (e.clientY - q.top - R) / (R * .75), m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; k.style.transform = 'translate(' + x * R * .6 + 'px,' + (L ? y : 0) * R * .6 + 'px)'; var c = function (v) { return Math.abs(v) < .12 ? 0 : v * Math.abs(v); }; if (L) { ax.st = c(x); ax.fw = -c(y); } else ax.rt = c(x); I.axes(ax); }
      function up(e) { if (e.pointerId !== id) return; id = null; k.style.transform = ''; if (L) ax.fw = ax.st = 0; else ax.rt = 0; I.axes(ax); }
      s.addEventListener('pointerdown', function (e) { e.preventDefault(); id = e.pointerId; s.setPointerCapture(id); mv(e); }); s.addEventListener('pointermove', function (e) { if (e.pointerId === id) mv(e); }); s.addEventListener('pointerup', up); s.addEventListener('pointercancel', up);
    });
    var f = $('t-fire'); f.addEventListener('pointerdown', function (e) { e.preventDefault(); I.virtual('fire', true); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { f.addEventListener(n, function () { I.virtual('fire', false); }); });
    $('t-tgt').addEventListener('pointerdown', function (e) { e.preventDefault(); I.fire('target'); });
  })();

  /* ---------- clicks ---------- */
  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.act === 'watch') X.start('full', { watch: true, label: 'Bot match' });
    else if (d.act === 'menu') X.toMenu(); else if (d.act === 'pause') pause(); else if (d.act === 'resume') pause(false); else if (d.act === 'restart') X.start(X.mode); else if (d.act === 'fill') fill(!app.classList.contains('fill'));
    else if (d.res) resTab(d.res); else if (d.an) renderAnalysis(lastRec, +d.an); else if (d.jump) openReplay(lastRec, +d.jump); else if (d.act === 'replay') { if (lastRec) openReplay(lastRec, 0); }
    else if (d.rp) rpAct(d.rp); else if (d.rf && RP) { RP.V.me = RP.V.robots[+d.rf]; X.cam = 'follow'; X.hud(); syncRp(); }
    else if (d.rw) dbGet(+d.rw, function (r) { openReplay(r, 0); }); else if (d.rd) dbGet(+d.rd, download); else if (d.rx) dbDel(+d.rx);
    else if (d.view === 'records') listReplays();
  });
  app.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'rp-speed' && RP) { RP.sp = +t.value; t.blur(); }
    else if (t.id === 'rp-file' && t.files[0]) { var f = t.files[0]; t.value = ''; $('rp-err').textContent = ''; if (f.size > 3e7) { $('rp-err').textContent = 'That file is too large to be a replay.'; return; } f.text().then(function (x) { openReplay(parseFile(x), 0); }).catch(function () { $('rp-err').textContent = 'That file is not a BioBuzz replay. Choose a .json file downloaded from this page.'; }); }
  });
  (function () { var c = $('rp-chart'), on = false; function go(e) { if (!RP) return; var q = c.getBoundingClientRect(); seek((e.clientX - q.left) / q.width * dur(RP.r)); } c.addEventListener('pointerdown', function (e) { on = true; RP.hl = false; c.setPointerCapture(e.pointerId); go(e); syncRp(); }); c.addEventListener('pointermove', function (e) { if (on) go(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { c.addEventListener(n, function () { on = false; }); }); })();
  addEventListener('keydown', function (e) {
    if (!RP || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; var a = { ' ': 'play', ArrowLeft: 'back', ArrowRight: 'fwd', ArrowUp: 'next', ArrowDown: 'prev', ',': 'stepb', '.': 'stepf', h: 'hl', Escape: 'close' }[e.key]; if (a) { e.preventDefault(); if (e.key === ' ' && e.target.tagName === 'BUTTON') e.target.blur(); rpAct(a); }
  });
  $('g-ghost').checked = store('bb-ghoston') !== false; $('g-ghost').addEventListener('change', function () { store('bb-ghoston', this.checked); });

  /* ---------- works offline after the first visit ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sim-sw.js').catch(function () {});

  window.bbPlus = { analyse: analyse, openReplay: openReplay, parseFile: parseFile, winChance: winChance, WP_SD: WP_SD, get rec() { return lastRec; }, get cur() { return rec; }, get rp() { return RP; }, seek: seek, download: download, b64: b64 };
})();
