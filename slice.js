/* Zip Tie Slicer — a swipe-to-slice arcade game. Cut zip ties, cable bundles, tape and heat shrink as they
   fly up from the pit. Do not cut the battery, motors or servos. Miss three good items or cut three
   hazards and the match is over. */
(function () {
  'use strict';
  var cv = document.getElementById('sl-cv'); if (!cv) return;
  var A = window.PartsArt, ctx = cv.getContext('2d'), W = 900, H = 600;
  var rr = A.rr, cylH = A.cylH, cylV = A.cylV, dot = A.dot, mk = A.mk, wire = A.wire, SIL = A.SIL, GLD = A.GLD, BLK = A.BLK;
  var $ = function (i) { return document.getElementById(i); };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ================= ARTWORK ================= */
  var WHITE = ['#ffffff', '#e9ebef', '#9ea3ab'];
  function zip(c, m, edge, sparkle) {
    var cx = 0, cy = 7, R = 26, a0 = -Math.PI / 2 + .3, a1 = a0 + Math.PI * 2 - .6, a;
    c.lineCap = 'butt';
    c.strokeStyle = edge; c.lineWidth = 9.6; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
    var g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, m[0]); g.addColorStop(.5, m[1]); g.addColorStop(1, m[2]);
    c.strokeStyle = g; c.lineWidth = 7.2; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = .9;
    for (a = a0 + .08; a < a1 - .05; a += .105) { c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 3.5), cy + Math.sin(a) * (R - 3.5)); c.lineTo(cx + Math.cos(a) * (R + 3.5), cy + Math.sin(a) * (R + 3.5)); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.6; c.beginPath(); c.arc(cx, cy, R + 1.5, Math.PI * .72, Math.PI * 1.32); c.stroke();
    c.lineCap = 'round';                                                                                              /* tail */
    c.strokeStyle = edge; c.lineWidth = 7.4; c.beginPath(); c.moveTo(4, -22); c.lineTo(30, -41); c.stroke();
    c.strokeStyle = m[1]; c.lineWidth = 5.4; c.stroke(); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = .9;
    for (var t = 0; t < 6; t++) { c.beginPath(); c.moveTo(9 + t * 3.8 - 1.4, -26 - t * 2.6 + 1.5); c.lineTo(9 + t * 3.8 + 1.4, -26 - t * 2.6 - 1.5); c.stroke(); }
    var hg = c.createLinearGradient(-9, 0, 9, 0); hg.addColorStop(0, m[1]); hg.addColorStop(.35, m[0]); hg.addColorStop(1, m[2]);       /* head */
    c.fillStyle = edge; rr(c, -10, -32, 20, 17, 3.4); c.fill(); c.fillStyle = hg; rr(c, -8.6, -30.6, 17.2, 14.2, 3); c.fill();
    c.fillStyle = 'rgba(0,0,0,.78)'; rr(c, -5, -26, 10, 4.6, 1.2); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(-7.2, -29.6, 5, 1.4);
    if (sparkle) { c.fillStyle = '#fff'; [[-26, -8, 5], [28, 20, 4], [-12, 32, 3.4]].forEach(function (s) { c.beginPath(); c.moveTo(s[0], s[1] - s[2]); c.lineTo(s[0] + s[2] * .3, s[1] - s[2] * .3); c.lineTo(s[0] + s[2], s[1]); c.lineTo(s[0] + s[2] * .3, s[1] + s[2] * .3); c.lineTo(s[0], s[1] + s[2]); c.lineTo(s[0] - s[2] * .3, s[1] + s[2] * .3); c.lineTo(s[0] - s[2], s[1]); c.lineTo(s[0] - s[2] * .3, s[1] - s[2] * .3); c.closePath(); c.fill(); }); }
  }
  function bundle(c) {         /* wires bound with a zip tie */
    c.rotate(-.35);
    [[-10, '#d7352d', '#8f1d18'], [-3.4, '#e8c14b', '#9a7414'], [3.4, '#2f6fdc', '#1b3f8a'], [10, '#2a2b2e', '#0a0a0b']].forEach(function (w, i) {
      c.lineCap = 'round'; c.strokeStyle = w[2]; c.lineWidth = 8; c.beginPath(); c.moveTo(-42, w[0]); c.bezierCurveTo(-18, w[0] + (i % 2 ? 3 : -3), 18, w[0] + (i % 2 ? -3 : 3), 42, w[0]); c.stroke();
      c.strokeStyle = w[1]; c.lineWidth = 6.2; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-40, w[0] - 1.8); c.bezierCurveTo(-18, w[0] - 1.8 + (i % 2 ? 3 : -3), 18, w[0] - 1.8 + (i % 2 ? -3 : 3), 40, w[0] - 1.8); c.stroke();
      c.fillStyle = '#d99a5b'; c.fillRect(-48, w[0] - 2.2, 7, 4.4); c.fillRect(41, w[0] - 2.2, 7, 4.4);
    });
    var g = c.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, '#d5d8de'); g.addColorStop(.4, '#ffffff'); g.addColorStop(1, '#8e949c');
    c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, -6.3, -18, 12.6, 36, 3); c.fill(); c.fillStyle = g; rr(c, -5, -16.8, 10, 33.6, 3); c.fill();
    c.fillStyle = '#e9ebef'; rr(c, -8, -23, 16, 10, 2.5); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .9; c.stroke(); c.fillStyle = 'rgba(0,0,0,.75)'; rr(c, -4.6, -20.2, 9.2, 3.6, 1); c.fill();
    c.strokeStyle = '#e9ebef'; c.lineWidth = 4; c.beginPath(); c.moveTo(6, -19); c.lineTo(20, -30); c.stroke(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = .8; c.stroke();
  }
  function tape(c) {           /* roll of electrical tape */
    var g = c.createRadialGradient(-9, -9, 4, 0, 0, 30); g.addColorStop(0, '#4a4d54'); g.addColorStop(.6, '#1d1e22'); g.addColorStop(1, '#050506');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; [24, 20, 16].forEach(function (r) { c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); });
    var h = c.createRadialGradient(0, 0, 4, 0, 0, 12.5); h.addColorStop(0, '#26272b'); h.addColorStop(1, '#c9ced6'); c.fillStyle = h; c.beginPath(); c.arc(0, 0, 12.5, 0, 7); c.fill();
    c.fillStyle = '#0a0a0b'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-12, -17, 9, 3.6, -.9, 0, 7); c.fill();
    c.fillStyle = '#1b1c20'; c.beginPath(); c.moveTo(24, 16); c.quadraticCurveTo(38, 22, 40, 38); c.lineTo(31, 36); c.quadraticCurveTo(29, 27, 18, 22); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = .9; c.stroke();
  }
  function shrink(c) {         /* heat-shrink tubing */
    c.rotate(-.28);
    [[-17, '#f2c12e', '#a97a05', 74], [-1, '#d7352d', '#7e1612', 62], [15, '#222327', '#050506', 70]].forEach(function (t, i) {
      var len = t[3], x = -len / 2 + (i - 1) * 3, m = [t[1], t[1], t[2]];
      cylH(c, x, t[0] - 7, len, 14, [lighten(t[1]), t[1], t[2]], 6.5);
      c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.ellipse(x + len - 1.5, t[0], 3.2, 6.2, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(x + 1.5, t[0], 2.6, 5.8, 0, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, x + 6, t[0] - 4.8, len - 18, 1.8, .9); c.fill();
    });
  }
  function lighten(h) { var n = parseInt(h.slice(1), 16), r = Math.min(255, (n >> 16) + 70), g = Math.min(255, ((n >> 8) & 255) + 70), b = Math.min(255, (n & 255) + 70); return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1); }
  function battery(c) {        /* 12 V battery pack */
    c.rotate(-.12);
    cylH(c, -33, -20, 66, 42, ['#6a6d74', '#2a2c31', '#0b0b0d'], 5);
    c.fillStyle = '#f2c12e'; rr(c, -26, -10, 52, 20, 3); c.fill(); c.strokeStyle = '#8a6a05'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#17181a'; c.beginPath(); c.moveTo(3, -9); c.lineTo(-8, 2); c.lineTo(-1.5, 2); c.lineTo(-4, 9); c.lineTo(8, -2.5); c.lineTo(1.5, -2.5); c.lineTo(4.5, -9); c.closePath(); c.fill();
    cylV(c, -22, -26, 12, 7, ['#ff6b5e', '#c62828', '#6e1110'], 1.5); cylV(c, 10, -26, 12, 7, ['#6a6d74', '#26272b', '#0b0b0d'], 1.5);
    wire(c, '#c62828', [-16, -26, -22, -40, -34, -38, -38, -26], 3.2); wire(c, '#1b1b1d', [16, -26, 22, -40, 34, -38, 38, -26], 3.2);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-31, -17, 3, 36);
  }
  function mkSpr(fn) { return mk(fn); }

  var ITEMS = {
    zipw: { n: 'White zip tie', pts: 10, w: 20, spr: function () { return mkSpr(function (c) { zip(c, WHITE, 'rgba(60,64,72,.75)'); }); } },
    zipb: { n: 'Black zip tie', pts: 10, w: 20, spr: function () { return mkSpr(function (c) { zip(c, ['#5a5d64', '#2b2d31', '#0e0e10'], 'rgba(255,255,255,.28)'); }); } },
    bundle: { n: 'Cable bundle', pts: 15, w: 14, spr: function () { return mkSpr(bundle); } },
    tape: { n: 'Electrical tape', pts: 10, w: 14, spr: function () { return mkSpr(tape); } },
    shrink: { n: 'Heat shrink', pts: 10, w: 13, spr: function () { return mkSpr(shrink); } },
    gold: { n: 'Golden zip tie', pts: 50, w: 0, special: true, spr: function () { return mkSpr(function (c) { zip(c, GLD, 'rgba(70,40,0,.85)', true); }); } },
    battery: { n: 'Battery', bad: true, w: 6, spr: function () { return mkSpr(battery); } },
    motor: { n: 'Motor', bad: true, w: 5, spr: function () { return mkSpr(A.motor); } },
    servo: { n: 'Servo', bad: true, w: 5, spr: function () { return mkSpr(A.servo); } }
  }, GOOD = ['zipw', 'zipb', 'bundle', 'tape', 'shrink'], BAD = ['battery', 'motor', 'servo'], SPR = {};
  Object.keys(ITEMS).forEach(function (k) { SPR[k] = ITEMS[k].spr(); });

  /* ================= BACKGROUND ================= */
  var BG = document.createElement('canvas'); BG.width = W; BG.height = H;
  (function () {
    var c = BG.getContext('2d'), g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#26282c'); g.addColorStop(1, '#141517'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#0c0d0e'; for (var y = 22; y < H; y += 44) for (var x = (y / 44) % 2 ? 22 : 44; x < W; x += 44) { c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill(); }          /* pegboard holes */
    c.fillStyle = 'rgba(255,255,255,.035)'; for (y = 22; y < H; y += 44) for (x = (y / 44) % 2 ? 22 : 44; x < W; x += 44) { c.beginPath(); c.arc(x - 1, y - 1, 5.5, 3.6, 5.8); c.fill(); }
    var v = c.createRadialGradient(W / 2, H * .45, 140, W / 2, H / 2, W * .72); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    c.fillStyle = '#e2a826'; c.fillRect(0, 0, W, 4); c.fillStyle = '#6e0000'; c.fillRect(0, 4, W, 2);
  })();

  /* ================= STATE ================= */
  var S = { run: false, over: false, paused: false, t: 0, score: 0, lives: 3, best: +localStorage.getItem('sl-best') || 0, items: [], pieces: [], fx: [], trail: [], last: null, spawn: 1, queue: [], shake: 0, flash: 0, cn: 0, ct: 0, dbl: 0, sliced: 0 };
  var audio = null, muted = false;
  function beep(f, d, type, v, f2) {
    if (muted) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); var o = audio.createOscillator(), g = audio.createGain(), n = audio.currentTime; o.type = type || 'sine'; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v || .05, n); g.gain.exponentialRampToValueAtTime(.0001, n + d); o.connect(g); g.connect(audio.destination); o.start(); o.stop(n + d); } catch (e) { }
  }
  function float(x, y, txt, col, big) { S.fx.push({ txt: txt, x: x, y: y, vy: -70, l: 1.1, col: col, big: big }); }
  function sparks(x, y, cols, n, sp) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), v = rnd(40, sp || 220); S.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: rnd(.35, .85), col: pick(cols), r: rnd(1.4, 3.4) }); } }
  function hud() {
    $('sl-score').textContent = S.score; $('sl-best').textContent = S.best;
    var h = ''; for (var i = 0; i < 3; i++) h += '<i class="' + (i < S.lives ? 'on' : '') + '"></i>'; $('sl-lives').innerHTML = h;
    $('sl-combo').textContent = S.dbl > 0 ? 'x2 · ' + Math.ceil(S.dbl) + 's' : '';
  }
  function reset() { S.score = 0; S.lives = 3; S.t = 0; S.items = []; S.pieces = []; S.fx = []; S.trail = []; S.last = null; S.spawn = .8; S.queue = []; S.cn = 0; S.dbl = 0; S.over = false; S.sliced = 0; hud(); }
  function level() { return Math.min(8, 1 + Math.floor(S.t / 18)); }
  function choose() {
    var bad = Math.min(.3, .13 + level() * .02), r = Math.random();
    if (r < bad) return pick(BAD);
    if (Math.random() < .035 && S.t > 12) return 'gold';
    var tot = 0, k; GOOD.forEach(function (g) { tot += ITEMS[g].w; }); r = Math.random() * tot;
    for (var i = 0; i < GOOD.length; i++) { k = GOOD[i]; r -= ITEMS[k].w; if (r <= 0) return k; } return GOOD[0];
  }
  function launch(k) {
    var x = rnd(110, W - 110), vy = -rnd(740, 900), g = 880 + level() * 10;
    S.items.push({ k: k, x: x, y: H + 60, vx: (W / 2 - x) * rnd(.12, .34) + rnd(-70, 70), vy: vy, g: g, rot: rnd(0, 6.28), vr: rnd(-4, 4), s: 92, r: 36, seed: Math.random() * 9 });
  }
  function slice(it, ang, px, py) {
    it.dead = true; var def = ITEMS[it.k];
    var cut = ang - it.rot;
    [-1, 1].forEach(function (side) { var nx = Math.cos(ang + Math.PI / 2) * side, ny = Math.sin(ang + Math.PI / 2) * side; S.pieces.push({ k: it.k, x: it.x, y: it.y, rot: it.rot, vr: it.vr + side * rnd(1, 3.5), vx: it.vx * .5 + nx * rnd(90, 190), vy: it.vy * .5 + ny * rnd(90, 190) - 30, g: it.g, cut: cut, side: side, l: 1.3, s: it.s, bad: !!def.bad }); });
    S.fx.push({ slash: true, x: it.x, y: it.y, ang: ang, l: .3 });
    if (def.bad) {
      S.lives--; S.shake = .45; S.flash = .5; S.cn = 0; sparks(it.x, it.y, ['#ff7a1a', '#ffd23f', '#ff3b30', '#ffffff'], 50, 340); float(it.x, it.y - 30, def.n + '!  −1 life', '#ff6a5a', true); beep(140, .5, 'sawtooth', .1, 40); hud();
      if (S.lives <= 0) endGame(); return;
    }
    var pts = def.pts * (S.dbl > 0 ? 2 : 1); S.score += pts; S.sliced++; S.cn++; S.ct = .3;
    sparks(it.x, it.y, it.k === 'gold' ? ['#ffdc85', '#e2a826', '#ffffff'] : it.k === 'zipb' ? ['#8d939c', '#c9ced6', '#ffffff'] : ['#ffffff', '#ffdc85', '#c9ced6'], 14, 230);
    float(it.x, it.y - 28, '+' + pts, it.k === 'gold' ? '#ffdc85' : '#ffffff'); beep(700 + Math.min(S.cn, 6) * 90, .07, 'sawtooth', .035, 260);
    if (it.k === 'gold') { S.dbl = 8; float(W / 2, 110, 'Double points for 8 seconds', '#ffdc85', true); beep(880, .25, 'triangle', .07, 1320); }
    hud();
  }
  function endGame() {
    S.over = true; S.run = false; var nb = S.score > S.best; if (nb) { S.best = S.score; try { localStorage.setItem('sl-best', S.best); } catch (e) { } } hud();
    $('sl-ov-t').textContent = 'Game over'; $('sl-ov-p').innerHTML = 'You cut <b>' + S.sliced + '</b> items for <b>' + S.score + '</b> points.' + (nb && S.score ? ' That is a new best score.' : ' Best: <b>' + S.best + '</b>.'); $('sl-go').textContent = 'Play again'; $('sl-ov').classList.add('show', 'over');
  }

  /* ================= UPDATE / DRAW ================= */
  function update(dt) {
    S.t += dt; S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt);
    if (S.dbl > 0) { var was = Math.ceil(S.dbl); S.dbl = Math.max(0, S.dbl - dt); if (Math.ceil(S.dbl) !== was) hud(); }
    if (S.cn > 0) { S.ct -= dt; if (S.ct <= 0) { if (S.cn >= 3) { var b = S.cn * 5 * (S.dbl > 0 ? 2 : 1); S.score += b; float(W / 2, H / 2 - 40, S.cn + ' in one swipe  +' + b, '#ffdc85', true); beep(990, .2, 'triangle', .07, 1480); hud(); } S.cn = 0; } }
    S.spawn -= dt;
    if (S.spawn <= 0) { var n = 1 + Math.floor(Math.random() * Math.min(4, 1 + level() / 2)); for (var i = 0; i < n; i++) S.queue.push(.14 * i); S.spawn = Math.max(.95, 1.9 - level() * .12) * rnd(.85, 1.2); }
    S.queue = S.queue.filter(function (q, i) { return true; }); for (var qi = S.queue.length - 1; qi >= 0; qi--) { S.queue[qi] -= dt; if (S.queue[qi] <= 0) { launch(choose()); S.queue.splice(qi, 1); } }
    S.items = S.items.filter(function (it) {
      if (it.dead) return false; it.vy += it.g * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
      if (it.y > H + 70 && it.vy > 0) { if (!ITEMS[it.k].bad && it.k !== 'gold') { S.lives--; float(clamp(it.x, 90, W - 90), H - 36, 'Missed ' + ITEMS[it.k].n.toLowerCase() + '  −1 life', '#ff9a8a', true); beep(200, .25, 'square', .05, 110); S.flash = .25; hud(); if (S.lives <= 0) endGame(); } return false; }
      return true;
    });
    S.pieces = S.pieces.filter(function (p) { p.l -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; return p.l > 0 && p.y < H + 120; });
    S.fx = S.fx.filter(function (f) { f.l -= dt; if (f.txt) { f.y += f.vy * dt; f.vy *= .94; } else if (!f.slash) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 520 * dt; } return f.l > 0; });
    var now = performance.now(); S.trail = S.trail.filter(function (p) { return now - p.t < 200; });
  }
  function drawItem(sp, s) { ctx.drawImage(sp, -s / 2 * 1.14, -s / 2 * 1.14, s * 1.14, s * 1.14); }
  function draw() {
    var c = ctx, k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
    var sx = S.shake > 0 ? rnd(-1, 1) * S.shake * 20 : 0, sy = S.shake > 0 ? rnd(-1, 1) * S.shake * 20 : 0; c.translate(sx, sy);
    c.drawImage(BG, -30, -30, W + 60, H + 60);
    S.pieces.forEach(function (p) {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = clamp(p.l * 1.6, 0, 1);
      c.save(); c.rotate(p.cut); c.beginPath(); c.rect(-200, p.side > 0 ? 0 : -200, 400, 200); c.clip(); c.rotate(-p.cut); drawItem(SPR[p.k], p.s); c.restore();
      c.restore();
    });
    S.items.forEach(function (it) {
      var def = ITEMS[it.k]; c.save(); c.translate(it.x, it.y); c.rotate(it.rot);
      if (def.bad) { c.shadowColor = 'rgba(255,70,50,.7)'; c.shadowBlur = 18 + Math.sin(S.t * 10 + it.seed) * 6; } else if (it.k === 'gold') { c.shadowColor = 'rgba(255,210,90,.9)'; c.shadowBlur = 22; } else { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 8; c.shadowOffsetY = 4; }
      drawItem(SPR[it.k], it.s); c.restore();
    });
    c.shadowBlur = 0; c.shadowOffsetY = 0;
    S.fx.forEach(function (f) {
      if (f.slash) { c.save(); c.translate(f.x, f.y); c.rotate(f.ang); c.globalAlpha = clamp(f.l * 3.3, 0, 1); var g = c.createLinearGradient(-70, 0, 70, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-70, -2 - f.l * 6, 140, 4 + f.l * 12); c.restore(); }
      else if (f.txt) { c.globalAlpha = clamp(f.l * 1.6, 0, 1); c.font = (f.big ? '800 24px' : '800 20px') + ' "Bricolage Grotesque",Outfit,sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(f.txt, f.x, f.y); c.fillStyle = f.col; c.fillText(f.txt, f.x, f.y); c.globalAlpha = 1; }
      else { c.globalAlpha = clamp(f.l * 2, 0, 1); c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); c.globalAlpha = 1; }
    });
    var now = performance.now(), tr = S.trail;
    if (tr.length > 1) for (var i = 1; i < tr.length; i++) {
      var a = 1 - (now - tr[i].t) / 200, w = 2 + 9 * a * (i / tr.length);
      c.lineCap = 'round'; c.strokeStyle = 'rgba(226,168,38,' + (a * .55) + ')'; c.lineWidth = w + 6; c.beginPath(); c.moveTo(tr[i - 1].x, tr[i - 1].y); c.lineTo(tr[i].x, tr[i].y); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,' + clamp(a * 1.1, 0, 1) + ')'; c.lineWidth = w; c.stroke();
    }
    if (S.flash > 0) { c.fillStyle = 'rgba(255,60,40,' + (S.flash * .5) + ')'; c.fillRect(-40, -40, W + 80, H + 80); }
    if (S.dbl > 0) { c.strokeStyle = 'rgba(255,210,90,' + (.35 + .2 * Math.sin(S.t * 8)) + ')'; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8); }
  }

  /* ================= INPUT / LOOP ================= */
  function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H, t: performance.now() }; }
  function move(e) {
    if (!S.run || S.paused) return; if (e.pointerType !== 'mouse' && !e.buttons) return;
    var p = pt(e), q = S.last; S.last = p; S.trail.push(p);
    if (!q || p.t - q.t > 120) return;
    var dx = p.x - q.x, dy = p.y - q.y, len = Math.hypot(dx, dy), speed = len / Math.max(.008, (p.t - q.t) / 1000); if (len < 3 || speed < 420) return;
    var ang = Math.atan2(dy, dx);
    S.items.forEach(function (it) {
      if (it.dead) return; var t = clamp(((it.x - q.x) * dx + (it.y - q.y) * dy) / (len * len), 0, 1), cx = q.x + dx * t, cy = q.y + dy * t;
      if (Math.hypot(it.x - cx, it.y - cy) < it.r) slice(it, ang, cx, cy);
    });
  }
  var last = 0;
  function loop(now) { requestAnimationFrame(loop); var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (S.run && !S.paused) update(dt); else S.trail = S.trail.filter(function (p) { return performance.now() - p.t < 200; }); draw(); }
  function resize() { var w = cv.clientWidth || W, d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(w * d * H / W); }
  function begin() { reset(); S.run = true; S.paused = false; $('sl-ov').classList.remove('show', 'over'); beep(440, .1, 'triangle', .06); }
  function togglePause() { if (!S.run) return; S.paused = !S.paused; $('sl-pause').textContent = S.paused ? 'Resume' : 'Pause'; $('sl-paused').classList.toggle('show', S.paused); S.last = null; }

  /* legend */
  function legend(id, keys, bad) {
    $(id).innerHTML = keys.map(function (k) { return '<div class="c-li' + (bad ? ' bad' : '') + '"><canvas width="88" height="88" data-i="' + k + '"></canvas><div><b>' + ITEMS[k].n + '</b><span>' + (bad ? 'Costs a life' : '+' + ITEMS[k].pts + ' points') + '</span></div></div>'; }).join('');
    $(id).querySelectorAll('canvas').forEach(function (cc) { cc.getContext('2d').drawImage(SPR[cc.getAttribute('data-i')], 0, 0, 88, 88); });
  }
  legend('sl-good', GOOD, false); legend('sl-bad', BAD, true);
  resize(); addEventListener('resize', resize); hud();
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', function (e) { S.last = pt(e); }); cv.addEventListener('pointerleave', function () { S.last = null; });
  addEventListener('keydown', function (e) { if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') togglePause(); else if ((e.key === 'Enter' || e.key === ' ') && !S.run && $('sl-ov').classList.contains('show')) { e.preventDefault(); begin(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.run && !S.paused) togglePause(); });
  $('sl-go').addEventListener('click', begin); $('sl-pause').addEventListener('click', togglePause); $('sl-paused').addEventListener('click', togglePause);
  $('sl-mute').addEventListener('click', function () { muted = !muted; this.textContent = muted ? 'Sound off' : 'Sound on'; });
  requestAnimationFrame(loop);
  window.sl = { S: S, begin: begin, update: update, launch: launch, slice: slice, ITEMS: ITEMS };
})();
