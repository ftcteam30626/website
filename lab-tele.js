/* Live telemetry: battery, motor current, odometry error and cycle splits, in the style of a robot dashboard. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var $ = Lab.$, on = !!Lab.store('bb-tele'), N = 300, D, est, cyc, drive, n = 0, seen = 0;
  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'g-data'; btn.className = 'd-btn ib'; btn.textContent = 'Data'; btn.setAttribute('aria-pressed', on);
  document.querySelector('.d-game .g-top').appendChild(btn);
  var box = $('g-graphs'); box.hidden = !on;
  btn.addEventListener('click', function () { on = !on; box.hidden = !on; btn.setAttribute('aria-pressed', on); Lab.store('bb-tele', on); btn.blur(); draw(); });
  function reset() { drive = { far: 0, top: 0, still: 0, time: 0 }; D = { v: [], a: [], e: [] }; est = null; cyc = { from: null, list: [] }; n = 0; seen = 0; }
  reset();
  Lab.on('new', reset);
  Lab.on('event', function (e) {
    var G = X.G; if (G.resim || !G.me || e.id !== G.me.id) return;
    if (e.k === 'pick' && cyc.from === null) cyc.from = e.t;
    else if (e.k === 'shot' && cyc.from !== null) { cyc.list.push(e.t - cyc.from); cyc.from = null; }
  });
  /* where the robot's own code would think it is: dead wheels drift a little, drive encoders drift with every bit of wheel slip */
  function odometry(r, dt) {
    if (!est) est = { x: r.x, y: r.y };
    var c = Math.cos(r.a), s = Math.sin(r.a), fx, fy;
    if (r.b.odo || !r.enc || r.b.dt === 'swerve') { est.x += r.vx * dt * 1.004 + (Math.random() - .5) * .01; est.y += r.vy * dt * .997 + (Math.random() - .5) * .01; return; }
    var w = r.enc; fx = (w[0] + w[1] + w[2] + w[3]) / 4; fy = r.b.dt === 'mecanum' ? (w[0] - w[1] - w[2] + w[3]) / 4 : 0;
    est.x += (fx * c - fy * s) * dt; est.y += (fx * s + fy * c) * dt;
  }
  Lab.steps.push(function (dt) {
    var G = X.G, r = G.me; if (!r || G.resim) return; odometry(r, dt);
    if (G.cdown <= 0 && (G.phase === 'auto' || G.phase === 'tele')) { var v = Math.hypot(r.vx, r.vy); drive.far += v * dt; drive.time += dt; drive.top = Math.max(drive.top, v); if (v < 2) drive.still += dt; }
    if (n++ % 6) return;
    var q = $('tg-s'); if (on && q) { var head = Math.round((-r.a * 180 / Math.PI % 360 + 360) % 360); q.textContent = 'x ' + r.x.toFixed(0) + '  y ' + r.y.toFixed(0) + '  heading ' + head + '°  flywheel ' + Math.round((r.fv || 0) / r.s.vel * r.s.flyRpm) + ' rpm  holding ' + r.held.length + (r.jam > G.t ? '  intake jammed' : ''); }
    D.v.push(r.volt); D.a.push(r.amps || 0); D.e.push(Math.hypot(est.x - r.x, est.y - r.y));
    for (var k in D) if (D[k].length > N) D[k].shift();
    if (on) draw();
  });
  function graph(id, a, lo, hi, col, unit, digits) {
    var cv = $(id), c = cv.getContext('2d'), w = cv.width, h = cv.height, i; c.clearRect(0, 0, w, h); if (!a.length) return;
    var mx = Math.max(hi, Math.max.apply(null, a));
    c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); for (i = 0; i < a.length; i++) { var x = i / (N - 1) * w, y = h - 3 - (a[i] - lo) / (mx - lo) * (h - 6); if (i) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke();
    cv.previousElementSibling.lastElementChild.textContent = a[a.length - 1].toFixed(digits) + ' ' + unit;
  }
  function draw() {
    if (!on) return;
    graph('tg-v', D.v, 8, 14, '#4fc487', 'V', 1); graph('tg-a', D.a, 0, 30, '#e3ac45', 'A', 0); graph('tg-e', D.e, 0, 4, '#ff8a80', 'in', 1);
    $('tg-e').previousElementSibling.firstElementChild.textContent = X.G && X.G.me && X.G.me.b.odo ? 'Drift, dead wheels' : 'Drift, encoders';
    var l = cyc.list; $('tg-c').textContent = l.length ? 'Cycles (pick up to shot): ' + l.slice(-4).map(function (v) { return v.toFixed(1) + ' s'; }).join(', ') + '. Best ' + Math.min.apply(null, l).toFixed(1) + ' s' : 'Cycle splits appear after your first volley.';
  }
  /* driving summary under the result, for matches you drove yourself */
  var box2 = document.createElement('div'); box2.id = 'g-drive'; $('g-xp').parentNode.insertBefore(box2, $('g-xp'));
  Lab.on('finish', function () {
    var G = X.G, mine = G.me && G.me.human && drive.time > 1;
    box2.hidden = !mine; if (!mine) return;
    var l = cyc.list, items = [['Distance driven', (drive.far / 12).toFixed(0) + ' ft'], ['Average speed', (drive.far / drive.time).toFixed(1) + ' in/s'], ['Top speed', drive.top.toFixed(0) + ' in/s'], ['Time standing still', drive.still.toFixed(0) + ' s'], ['Average cycle', l.length ? (l.reduce(function (a, b) { return a + b; }, 0) / l.length).toFixed(1) + ' s' : '–']];
    box2.innerHTML = '<dl class="kv">' + items.map(function (p) { return '<div><dt>' + p[0] + '</dt><dd>' + p[1] + '</dd></div>'; }).join('') + '</dl>';
  });
  Lab.tele = { get drive() { return drive; }, get data() { return D; }, get cycles() { return cyc.list; } };
})();
