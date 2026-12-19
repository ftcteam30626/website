/* Parts Catch — slide the bin with the mouse and catch the parts on your build list.
   Part artwork is drawn on canvas in the style of goBILDA hardware (Yellow Jacket motor, dual-mode servo,
   M4 hardware, nylon-insert nut, hex drivers, RGB indicator light, JST cable). Bombs cost a life. */
(function () {
  'use strict';
  var cv = document.getElementById('c-cv'); if (!cv) return;
  var ctx = cv.getContext('2d'), W = 900, H = 600;
  var $ = function (i) { return document.getElementById(i); };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  var A = window.PartsArt, SIL = A.SIL, GLD = A.GLD, BLK = A.BLK, rr = A.rr, cylV = A.cylV, cylH = A.cylH, dot = A.dot, mk = A.mk, wire = A.wire, motor = A.motor, servo = A.servo, screw = A.screw, nut = A.nut, tools = A.tools, light = A.light, cable = A.cable, bomb = A.bomb, LIGHTC = A.LIGHTC;
  var SPR = {};
  var PARTS = [
    { k: 'motor', n: 'Motors', one: 'motor', pts: 10 }, { k: 'servo', n: 'Servos', one: 'servo', pts: 10 }, { k: 'screw', n: 'Screws', one: 'screw', pts: 10 },
    { k: 'nut', n: 'Lock nuts', one: 'lock nut', pts: 10 }, { k: 'tool', n: 'Screwdrivers and lock nut tools', one: 'tool', pts: 10 }, { k: 'light', n: 'Lights', one: 'light', pts: 10 }, { k: 'wire', n: 'Wires', one: 'wire', pts: 10 }
  ], KEYS = PARTS.map(function (p) { return p.k; }), NAME = {}; PARTS.forEach(function (p) { NAME[p.k] = p; });
  function buildSprites() {
    SPR.motor = mk(motor); SPR.servo = mk(servo); SPR.screw = mk(screw); SPR.nut = mk(nut); SPR.tool = mk(tools); SPR.wire = mk(cable); SPR.bomb = mk(bomb);
    SPR.light = LIGHTC.map(function (col) { return mk(function (c) { light(c, col); }); });
  }

  /* ================= BACKGROUND AND BIN ================= */
  var BG = null;
  function buildBG() {
    BG = document.createElement('canvas'); BG.width = W; BG.height = H; var c = BG.getContext('2d');
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d1a1a'); g.addColorStop(1, '#2e1212'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var r = 34, hh = r * Math.sqrt(3); c.strokeStyle = 'rgba(243,185,74,.07)'; c.lineWidth = 1.5;
    for (var col = -1; col < W / (r * 1.5) + 2; col++) for (var row = -1; row < H / hh + 2; row++) {
      var cx = col * r * 1.5, cy = row * hh + (col % 2 ? hh / 2 : 0); c.beginPath();
      for (var i = 0; i < 6; i++) { var a2 = i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a2) * r, cy + Math.sin(a2) * r); } c.closePath(); c.stroke();
    }
    var v = c.createRadialGradient(W / 2, H * .45, 120, W / 2, H / 2, W * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
    var fl = c.createLinearGradient(0, H - 26, 0, H); fl.addColorStop(0, '#2b2d31'); fl.addColorStop(1, '#101113'); c.fillStyle = fl; c.fillRect(0, H - 26, W, 26); c.fillStyle = '#e2a826'; c.fillRect(0, H - 26, W, 2.5);
  }
  var BIN = { w: 150, top: H - 92, mouth: 66 };
  function drawBin(x, squash) {
    var c = ctx, t = BIN.top, s = squash || 0;
    c.save(); c.translate(x, H - 26); c.scale(1 + s * .06, 1 - s * .08); c.translate(0, 26 - H);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x * 0 , H - 24, 82, 8, 0, 0, 7); c.fill();
    var g = c.createLinearGradient(-75, 0, 75, 0); g.addColorStop(0, '#0e0e10'); g.addColorStop(.3, '#34363b'); g.addColorStop(.7, '#1d1e21'); g.addColorStop(1, '#0a0a0b');
    c.fillStyle = g; c.beginPath(); c.moveTo(-76, t + 4); c.lineTo(76, t + 4); c.lineTo(62, H - 26); c.lineTo(-62, H - 26); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(226,168,38,.55)'; c.lineWidth = 1.4; for (var i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(i * 28, t + 12); c.lineTo(i * 24, H - 32); c.stroke(); }
    var gl = c.createLinearGradient(0, t - 6, 0, t + 10); gl.addColorStop(0, '#ffdc85'); gl.addColorStop(.5, '#e2a826'); gl.addColorStop(1, '#85580a'); c.fillStyle = gl; rr(c, -82, t - 6, 164, 16, 4); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-78, t - 4, 156, 1.6);
    [-70, -35, 0, 35, 70].forEach(function (rx) { dot(c, rx, t + 2, 2, '#5a3b06'); });
    c.fillStyle = '#e2a826'; c.font = '700 15px "Zen Dots","Bricolage Grotesque",sans-serif'; c.textAlign = 'center'; c.fillText('FEAR OF BOT', 0, t + 38); c.fillStyle = '#c9ced6'; c.font = '600 11px Outfit,sans-serif'; c.fillText('PARTS BIN · 30626', 0, t + 54);
    c.restore();
  }

  /* ================= GAME STATE ================= */
  var S = { run: false, over: false, paused: false, t: 0, score: 0, level: 1, lives: 3, combo: 0, best: +localStorage.getItem('pc-best') || 0, bx: W / 2, tx: W / 2, items: [], fx: [], list: [], spawn: 0, shake: 0, flash: 0, banner: 0, bannerTxt: '', caught: 0, squash: 0, keys: {} };
  var audio = null, muted = false;
  function beep(f, d, type, v, f2) {
    if (muted) return; try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); var o = audio.createOscillator(), g = audio.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, audio.currentTime); if (f2) o.frequency.exponentialRampToValueAtTime(f2, audio.currentTime + d); g.gain.setValueAtTime(v || .06, audio.currentTime); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + d); o.connect(g); g.connect(audio.destination); o.start(); o.stop(audio.currentTime + d); } catch (e) { }
  }
  function boom() { beep(140, .5, 'sawtooth', .12, 40); beep(90, .6, 'square', .08, 30); }
  function newList() {
    var n = Math.min(5, 3 + Math.floor((S.level - 1) / 3)), maxNeed = Math.min(3, 1 + Math.ceil(S.level / 2));
    S.list = shuffle(KEYS.slice()).slice(0, n).map(function (k) { return { k: k, need: 1 + Math.floor(Math.random() * maxNeed), got: 0 }; });
    renderList();
  }
  var icons = {};
  function renderList() {
    var el = $('c-list'), html = '<div class="c-lh">Build list</div>';
    S.list.forEach(function (l) { html += '<div class="c-li" data-k="' + l.k + '"><canvas width="88" height="88" data-i="' + l.k + '"></canvas><div><b>' + NAME[l.k].n + '</b><span><i class="bar"><u></u></i><em>0 / ' + l.need + '</em></span></div></div>'; });
    el.innerHTML = html;
    el.querySelectorAll('canvas').forEach(function (k) { var s = SPR[k.getAttribute('data-i')]; s = s.length ? s[0] : s; k.getContext('2d').drawImage(s, 0, 0, 88, 88); });
    S.list.forEach(syncRow);
  }
  function syncRow(l) {
    var row = document.querySelector('.c-li[data-k="' + l.k + '"]'); if (!row) return;
    row.querySelector('em').textContent = l.got + ' / ' + l.need; row.querySelector('u').style.width = (l.got / l.need * 100) + '%'; row.classList.toggle('done', l.got >= l.need);
  }
  function hud() {
    $('c-score').textContent = S.score; $('c-level').textContent = S.level; $('c-best').textContent = S.best;
    var h = ''; for (var i = 0; i < 3; i++) h += '<i class="' + (i < S.lives ? 'on' : '') + '"></i>'; $('c-lives').innerHTML = h;
    $('c-combo').textContent = S.combo > 1 ? 'x' + Math.min(4, S.combo) : '';
  }
  function float(x, y, txt, col) { S.fx.push({ txt: txt, x: x, y: y, vy: -60, l: 1, col: col }); }
  function sparks(x, y, cols, n, sp) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), v = rnd(30, sp || 160); S.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, l: rnd(.4, .9), col: pick(cols), r: rnd(1.5, 3.6) }); } }

  function reset() {
    S.score = 0; S.level = 1; S.lives = 3; S.combo = 0; S.items = []; S.fx = []; S.t = 0; S.spawn = .6; S.over = false; S.banner = 0; S.caught = 0; newList(); hud();
  }
  function difficulty() { var L = S.level; return { gap: Math.max(.36, .98 - .06 * L), v0: 70 + 14 * L, g: 190 + 12 * L, bomb: Math.min(.3, .13 + .02 * L) }; }
  function spawnItem() {
    var d = difficulty(), it = { x: rnd(54, W - 54), y: -50, vy: rnd(0, 40) + d.v0, g: d.g, rot: rnd(-.4, .4), vr: rnd(-1.6, 1.6), seed: Math.random() * 9, s: 88 };
    if (Math.random() < d.bomb) { it.bomb = true; it.s = 80; }
    else { var need = S.list.filter(function (l) { return l.got < l.need; }); it.k = Math.random() < .58 && need.length ? pick(need).k : pick(KEYS); }
    S.items.push(it);
  }
  function catchItem(it) {
    if (it.bomb) {
      S.lives--; S.combo = 0; S.shake = .5; S.flash = .45; sparks(it.x, BIN.top, ['#ff7a1a', '#ffd23f', '#ff3b30', '#ffffff'], 46, 300); boom(); float(it.x, BIN.top - 30, 'BOMB  −1 life', '#ff6a5a'); hud();
      if (S.lives <= 0) endGame(); return;
    }
    var l = S.list.filter(function (q) { return q.k === it.k; })[0];
    if (l && l.got < l.need) {
      l.got++; S.combo++; var m = Math.min(4, S.combo), pts = 10 * m; S.score += pts; S.caught++; S.squash = 1; sparks(it.x, BIN.top, ['#ffdc85', '#e2a826', '#ffffff'], 14, 170); float(it.x, BIN.top - 28, '+' + pts, '#ffdc85'); beep(660 + S.combo * 40, .12, 'triangle', .07); syncRow(l); hud();
      if (S.list.every(function (q) { return q.got >= q.need; })) levelDone();
    } else { S.combo = 0; S.score = Math.max(0, S.score - 5); sparks(it.x, BIN.top, ['#8d939c', '#c9ced6'], 8, 110); float(it.x, BIN.top - 28, 'Not on list  −5', '#c9ced6'); beep(180, .18, 'square', .05, 120); hud(); }
  }
  function levelDone() {
    var bonus = 50 + S.lives * 10; S.score += bonus; S.banner = 1.6; S.bannerTxt = 'Build list complete  +' + bonus; beep(520, .12, 'triangle', .08); setTimeout(function () { beep(780, .18, 'triangle', .08); }, 130); setTimeout(function () { beep(1040, .26, 'triangle', .08); }, 280); hud();
    S.nextAt = S.t + 1.7;
  }
  function endGame() {
    S.over = true; S.run = false; if (S.score > S.best) { S.best = S.score; try { localStorage.setItem('pc-best', S.best); } catch (e) { } } hud();
    $('c-ov-t').textContent = 'Game over'; $('c-ov-p').innerHTML = 'You scored <b>' + S.score + '</b> and reached level <b>' + S.level + '</b>.' + (S.score && S.score >= S.best ? ' That is your best score.' : ' Best: <b>' + S.best + '</b>.'); $('c-go').textContent = 'Play again'; $('c-ov').classList.add('show', 'over');
  }

  function update(dt) {
    S.t += dt;
    var kx = (S.keys.ArrowRight || S.keys.d || S.keys.D ? 1 : 0) - (S.keys.ArrowLeft || S.keys.a || S.keys.A ? 1 : 0); if (kx) S.tx = clamp(S.tx + kx * 700 * dt, 70, W - 70);
    S.bx += (S.tx - S.bx) * Math.min(1, dt * 16); S.squash = Math.max(0, S.squash - dt * 5);
    S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt); S.banner = Math.max(0, S.banner - dt);
    if (S.nextAt && S.t >= S.nextAt) { S.nextAt = 0; S.level++; newList(); hud(); }
    if (!S.nextAt) { S.spawn -= dt; if (S.spawn <= 0) { spawnItem(); S.spawn = difficulty().gap * rnd(.7, 1.25); } }
    S.items = S.items.filter(function (it) {
      var py = it.y; it.vy += it.g * dt; it.y += it.vy * dt; it.rot += it.vr * dt;
      if (it.y + 8 > BIN.top && py - 8 < BIN.top + 34 && Math.abs(it.x - S.bx) < BIN.mouth - it.s * .1) { catchItem(it); return false; }
      if (it.y > H - 30) { if (it.bomb) { sparks(it.x, H - 30, ['#ff7a1a', '#ffd23f'], 10, 140); beep(200, .2, 'sawtooth', .04, 60); } else sparks(it.x, H - 30, ['#6b717a', '#c9ced6'], 5, 90); return false; }
      return true;
    });
    S.fx = S.fx.filter(function (f) { f.l -= dt; if (f.txt) { f.y += f.vy * dt; f.vy *= .94; } else { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; } return f.l > 0; });
  }

  function draw() {
    var c = ctx, k = cv.width / W; c.setTransform(k, 0, 0, k, 0, 0);
    var sx = S.shake > 0 ? rnd(-1, 1) * S.shake * 22 : 0, sy = S.shake > 0 ? rnd(-1, 1) * S.shake * 22 : 0; c.translate(sx, sy);
    c.drawImage(BG, -30, -30, W + 60, H + 60);
    S.items.forEach(function (it) {
      c.save(); c.translate(it.x, it.y); c.rotate(it.rot); var sp = it.bomb ? SPR.bomb : it.k === 'light' ? SPR.light[Math.floor(S.t * 3 + it.seed) % 3] : SPR[it.k], z = it.s;
      c.shadowColor = it.bomb ? 'rgba(255,60,40,.55)' : 'rgba(0,0,0,.45)'; c.shadowBlur = it.bomb ? 18 : 8; c.shadowOffsetY = it.bomb ? 0 : 4; c.drawImage(sp, -z / 2 * 1.14, -z / 2 * 1.14, z * 1.14, z * 1.14); c.shadowBlur = 0; c.shadowOffsetY = 0;
      if (it.bomb) { var q = z / 160 * 1.7 * 1.14, fx = 16 * (z / 80) * 1.14 * (160 / 160), fy = -44 * (z / 80) * 1.14; var gl = c.createRadialGradient(fx, fy, 0, fx, fy, 14); gl.addColorStop(0, 'rgba(255,240,160,1)'); gl.addColorStop(.35, 'rgba(255,150,40,.9)'); gl.addColorStop(1, 'rgba(255,80,20,0)'); c.fillStyle = gl; c.beginPath(); c.arc(fx, fy, 6 + Math.sin(S.t * 40 + it.seed) * 2.2, 0, 7); c.fill(); }
      c.restore();
    });
    drawBin(S.bx, S.squash);
    S.fx.forEach(function (f) {
      if (f.txt) { c.globalAlpha = clamp(f.l * 1.6, 0, 1); c.font = '800 20px "Bricolage Grotesque",Outfit,sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = 'rgba(0,0,0,.65)'; c.strokeText(f.txt, f.x, f.y); c.fillStyle = f.col; c.fillText(f.txt, f.x, f.y); c.globalAlpha = 1; }
      else { c.globalAlpha = clamp(f.l * 2, 0, 1); c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); c.globalAlpha = 1; }
    });
    if (S.flash > 0) { c.fillStyle = 'rgba(255,60,40,' + (S.flash * .6) + ')'; c.fillRect(-40, -40, W + 80, H + 80); }
    if (S.banner > 0) { c.globalAlpha = clamp(S.banner * 2, 0, 1); c.fillStyle = 'rgba(14,14,16,.72)'; c.fillRect(-40, H / 2 - 44, W + 80, 78); c.fillStyle = '#ffdc85'; c.font = '800 38px "Bricolage Grotesque",Outfit,sans-serif'; c.textAlign = 'center'; c.fillText(S.bannerTxt, W / 2, H / 2 + 6); c.fillStyle = '#c9ced6'; c.font = '600 15px Outfit,sans-serif'; c.fillText('Next: level ' + (S.level + 1), W / 2, H / 2 + 28); c.globalAlpha = 1; }
  }

  /* ================= LOOP AND INPUT ================= */
  var last = 0, raf = 0;
  function loop(now) { raf = requestAnimationFrame(loop); var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (S.run && !S.paused) update(dt); else if (!S.run) { S.bx += (S.tx - S.bx) * Math.min(1, dt * 16); } draw(); }
  function resize() { var w = cv.clientWidth || W, d = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * d); cv.height = Math.round(w * d * H / W); }
  function pos(e) { var r = cv.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width * W, 70, W - 70); }
  function begin() { reset(); S.run = true; S.paused = false; $('c-ov').classList.remove('show', 'over'); beep(440, .1, 'triangle', .06); }
  function togglePause() { if (!S.run) return; S.paused = !S.paused; $('c-pause').textContent = S.paused ? 'Resume' : 'Pause'; $('c-paused').classList.toggle('show', S.paused); }

  buildSprites(); buildBG(); resize(); addEventListener('resize', resize);
  cv.addEventListener('pointermove', function (e) { S.tx = pos(e); });
  cv.addEventListener('pointerdown', function (e) { S.tx = pos(e); });
  addEventListener('keydown', function (e) {
    if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { togglePause(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && !S.run && $('c-ov').classList.contains('show')) { e.preventDefault(); begin(); return; }
    if (['ArrowLeft', 'ArrowRight', 'a', 'd', 'A', 'D'].indexOf(e.key) > -1) { S.keys[e.key] = true; if (e.key.indexOf('Arrow') === 0) e.preventDefault(); }
  });
  addEventListener('keyup', function (e) { S.keys[e.key] = false; });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.run && !S.paused) togglePause(); });
  $('c-go').addEventListener('click', begin); $('c-pause').addEventListener('click', togglePause); $('c-paused').addEventListener('click', togglePause);
  $('c-mute').addEventListener('click', function () { muted = !muted; this.textContent = muted ? 'Sound off' : 'Sound on'; });
  reset(); S.list = S.list; hud(); raf = requestAnimationFrame(loop);
  window.pc = { S: S, begin: begin, update: update, spawn: spawnItem };
})();
