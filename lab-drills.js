/* Skill drills: 30 seconds each, with your own best scores kept in this browser. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var $ = Lab.$, TIME = 30, d = null;
  var LIST = { cycle: { name: 'Cycle sprint', unit: 'in the HIVE', how: 'Put as many elements into your HIVE as you can.' }, track: { name: 'Moving target', unit: '% on target', how: 'Keep your shooter pointed at the moving ring while it travels.' }, guard: { name: 'Tight defence', unit: 'points', how: 'Keep the blue robot out of the marked spot without pinning it for 3 seconds.' } };
  function best(id) { return (Lab.store('bb-drill') || {})[id] || []; }
  function cards() {
    $('dr-list').innerHTML = Object.keys(LIST).map(function (id) { var q = LIST[id], b = best(id); return '<div class="dr"><h4>' + q.name + '</h4><p>' + q.how + '</p><p class="dr-best">' + (b.length ? 'Your best: ' + b.map(function (s) { return s.v; }).join(', ') + ' ' + q.unit : 'Not tried yet') + '</p><button type="button" class="d-btn main" data-drill="' + id + '">Start</button></div>'; }).join('');
  }
  cards();
  $('dr-list').addEventListener('click', function (e) { var b = e.target.closest('[data-drill]'); if (b) start(b.dataset.drill); });
  function start(id) {
    Lab.start('free', { lab: true, drill: id, side: 'red', label: LIST[id].name, assist: true });
    var bar = Lab.bar('<b id="dr-s"></b><button type="button" data-dr="again">Restart</button>'); bar.onclick = function (e) { if (e.target.dataset.dr === 'again') start(id); };
    var G = X.G;
    d = { id: id, end: null, score: 0, on: 0, ticks: 0, entries: 0, foulPts: 0, target: { x: 72, y: 30 }, spot: { x: 30, y: 34 } };
    if (id === 'cycle') for (var i = 0; i < 14; i++) G.balls.push({ x: 14 + (i % 7) * 8, y: i < 7 ? 112 : 124, vx: 0, vy: 0, t: 'p' });
    if (id === 'guard') {
      var r = X.mkRobot('blue', false, 112, 100, Math.PI, X.mkBuild({ name: 'Attacker', num: '1111', body: '#1f3566' }), '1111'); r.id = G.robots.length; r.prof = X.AIP.hard; r.skill = .7; r.doLeave = r.doPark = false; r.idle = 0; r.backT = 0; r.dn = 'hard'; r.arch = 'classic'; G.robots.push(r);
      G.me.x = 60; G.me.y = 60; G.me.a = 0;
    }
  }
  Lab.drills = { start: start, list: LIST, get state() { return d; } };
  Lab.stops.push(function () { d = null; clear(); });
  /* the attacker heads for the spot, and starts again from the far side once it gets there */
  Lab.on('brain', function (r) { if (d && d.id === 'guard') return { goal: d.spot, face: d.spot }; });
  Lab.steps.push(function (dt) {
    if (!d || d.end) return;
    var G = X.G, me = G.me, t = G.t; if (t <= 0) return;
    if (d.id === 'cycle') d.score = G.ev.filter(function (e) { return e.k === 'score' && e.id === me.id && e.g === 0; }).length;
    else if (d.id === 'track') {
      var q = d.target; q.x = 72 + 52 * Math.sin(t * .55); q.y = 72 + 50 * Math.sin(t * .83 + 1.2);
      var bear = Math.atan2(q.y - me.y, q.x - me.x), head = me.b.back ? me.a + Math.PI : me.a, err = Math.abs(Math.atan2(Math.sin(bear - head), Math.cos(bear - head)));
      if (me.b.turret && err < 1.7) err = 0;
      d.ticks++; if (err < .12) d.on++; d.score = Math.round(d.on / d.ticks * 100); d.hit = err < .12;
    } else {
      var a = G.robots[1];
      if (a && X.dist(a.x, a.y, d.spot.x, d.spot.y) < 9) { d.entries++; a.x = 112; a.y = 40 + Math.floor(X.rand() * 70); a.vx = a.vy = 0; }
      var fouls = G.fouls.red.major + G.fouls.red.minor;
      d.score = Math.max(0, Math.round(Math.min(t, TIME) / TIME * 100) - d.entries * 15 - fouls * 25);
    }
    var el = $('dr-s'); if (el) el.textContent = LIST[d.id].name + ': ' + Math.max(0, TIME - t).toFixed(0) + ' s left, ' + d.score + ' ' + LIST[d.id].unit;
    if (t >= TIME) finish();
  });
  function finish() {
    d.end = true; X.G.paused = true;
    var all = Lab.store('bb-drill') || {}, l = (all[d.id] || []).concat([{ v: d.score, t: Date.now() }]).sort(function (a, b) { return b.v - a.v; }).slice(0, 5); all[d.id] = l; Lab.store('bb-drill', all);
    var el = $('dr-s'); if (el) el.textContent = LIST[d.id].name + ' done: ' + d.score + ' ' + LIST[d.id].unit + (l[0].v === d.score ? '. Your best so far.' : '. Best: ' + l[0].v); cards();
  }
  /* the target ring and the guarded spot, on the floor */
  var mark = null;
  function clear() { if (mark && X.T3) X.T3.scene.remove(mark); mark = null; }
  function at() { return !d ? null : d.id === 'track' ? d.target : d.id === 'guard' ? d.spot : null; }
  Lab.on('scene', function (T) {
    var p = at(); if (!p) { clear(); return; }
    if (!mark) { var V = window.THREE; mark = new V.Mesh(new V.TorusGeometry(d.id === 'guard' ? 9 : 5, .8, 8, 40), new V.MeshBasicMaterial({ color: 0xffd23f })); mark.rotation.x = Math.PI / 2; T.scene.add(mark); }
    mark.position.set(p.x - 72, 1.2, p.y - 72); mark.material.color.set(d.hit ? 0x3cdc7a : 0xffd23f);
  });
  Lab.on('draw2d', function (c) { var p = at(); if (!p) return; c.strokeStyle = d.hit ? '#3cdc7a' : '#ffb000'; c.lineWidth = 1.4; c.beginPath(); c.arc(p.x, p.y, d.id === 'guard' ? 9 : 5, 0, 7); c.stroke(); });
})();
