/* BioBuzz Simulator — top-down recreation of the 2026-27 FIRST Tech Challenge game.
   Field layout follows Competition Manual Section 9 (Figure 9-2): 144 x 144 in, 6x6 tiles (columns A-F, rows 1-6),
   HIVE frame on the centre four tiles, FLOWERS on each wall two tiles from a corner, 23 x 11 in LOADING ZONES,
   23 in GARDEN strips along the walls. Scoring follows the Table 10-2 summaries. Fouls are not simulated. */
(function () {
  'use strict';
  var cv = document.getElementById('game'); if (!cv) return;
  var ctx = cv.getContext('2d'), F = 144, M = 14, SZ = F + 2 * M, S = cv.width / SZ;
  var COL = { red: '#c8312c', blue: '#2a63c7' }, NAME = { red: 'Red', blue: 'Blue' };
  var TL = { full: { auto: 30, trans: 8, tele: 120, nec: 60 }, quick: { auto: 15, trans: 3, tele: 60, nec: 30 }, free: { auto: 0, trans: 0, tele: 1e6, nec: 1e6 + 1 } };
  var LZ = { red: { x: 0, y: 24, w: 11, h: 24 }, blue: { x: 133, y: 96, w: 11, h: 24 } };
  var GD = { red: { x: 0, y: 140, w: 24, h: 4 }, blue: { x: 120, y: 0, w: 24, h: 4 } };
  var HX = { red: 60, blue: 84 }, CT = 47, CB = 93;
  var FL = [{ x: 48, y: 3 }, { x: 141, y: 48 }, { x: 3, y: 96 }, { x: 96, y: 141 }];
  var RAILS = [[47, 51, 2, 40], [71, 51, 2, 40], [95, 51, 2, 40]];
  var keys = {}, G = null, raf = 0, last = 0, mode = 'full', diff = 'normal', side = localStorage.getItem('bb-side') === 'blue' ? 'blue' : 'red', best = +localStorage.getItem('bb-best2') || 0;
  var opts = { assist: true }, matchCfg = null, lastCfg = null, AC = null;
  /* ---- match sounds (Web Audio, no files) ---- */
  function tone(f, d, t0, type, vol) { var o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'square'; o.frequency.value = f; g.gain.setValueAtTime(vol || .06, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + d); o.connect(g); g.connect(AC.destination); o.start(t0); o.stop(t0 + d + .02); }
  function snd(k) {
    var el = document.getElementById('g-snd'); if (el && !el.checked) return;
    try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (e) { return; }
    var t = AC.currentTime;
    if (k === 'tick') tone(660, .14, t); else if (k === 'go') { tone(990, .7, t, 'square', .08); tone(1320, .5, t, 'sine', .05); }
    else if (k === 'autoend') { [0, .22, .44].forEach(function (d) { tone(880, .16, t + d); }); } else if (k === 'chime') { tone(784, .25, t, 'sine', .08); tone(1047, .4, t + .18, 'sine', .08); }
    else if (k === 'end') { tone(330, 1.3, t, 'sawtooth', .07); tone(220, 1.3, t, 'square', .05); } else if (k === 'tip') { tone(523, .12, t, 'triangle', .1); tone(784, .12, t + .1, 'triangle', .1); tone(1047, .3, t + .2, 'triangle', .1); }
  }
  var PEN = { minor: 5, major: 20 };
  var AIP = { easy: { spd: .5, sig: 2.6, cdm: 5, park: .5, leave: .6, flower: 0, wait: 4.5, clean: .8 }, normal: { spd: .65, sig: 1.8, cdm: 3.6, park: .88, leave: .9, flower: .04, wait: 3, clean: .92 }, hard: { spd: .8, sig: 1.3, cdm: 2.8, park: 1, leave: 1, flower: .4, wait: 1.9, clean: .98 } };
  var $ = function (i) { return document.getElementById(i); };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 0.5; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function dist(a, b, c, d) { return Math.hypot(a - c, b - d); }
  function angDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
  function wt(list) { var s = 0; list.forEach(function (t) { s += t === 'p' ? 1 : 1.67; }); return s; }
  function cellPos(h, end) { return end === 'top' ? { x: h.x, y: CT, nx: 0, ny: -1 } : { x: h.x, y: CB, nx: 0, ny: 1 }; }
  function nectarOf(team) { return team === 'red' ? 'r' : 'b'; }
  function inRect(x, y, r, m) { return x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m; }

  /* ================= ROBOT BUILDS ================= */
  var DEF = { name: 'Fear Of Bot', w: 17, l: 17.5, dt: 'mecanum', gear: 1, ballast: 0, cap: 4, iw: 13, ispd: 2, power: 6, acc: 7, rate: 5, lh: 14, turret: false, back: false, lime: true, cam: true,
    body: '#2b2d31', accent: '#e8c14b', wheel: '#15161a', roller: '#e8c14b', glow: 'none', num: '30626', decal: 'bee', trail: 'none', stripes: true,
    frame: 'box', frameMat: 'aluminum', wheelSize: 3.5, bumperCol: 'alliance', bumperColor: '#ffffff', bumperH: 'std', skirts: false, spoiler: false, antenna: false, flagColor: '#e8c14b', pattern: 'none', patColor: '#ffffff', body2: '#3a3d44',
    intakeType: 'roller', guards: false, hood: 45, dual: false, flySize: 2.7, flyAuto: true, flyCol: '#e8c14b', barrel: 'std',
    camCol: '#1d4ed8', ledRing: false, sensor: false, odo: false, hubCol: '#9b1c1c', batCol: '#1a1b1d', wireCol: '#ffd23f', wires: true,
    light: true, lightMode: 'count', lightStyle: 'bar', lightPos: 'top', lightOn: '#3cdc7a', lightOff: '#2a2d33', lightFull: '#ffd23f', lightFlash: 'blink', lightBright: 7,
    decalAuto: true, decalCol: '#e8c14b', decalSize: 1, decalPos: 'rear', glowColor: '#ff7a1a', tagText: 'number', trailAuto: true, trailCol: '#ff7a1a', celebrate: 'sparks', shotFx: 'none', shotCol: '#f4d03f',
    my: null, accMul: 1, turnMul: 1, push: 1, strafe: .82, endure: .5, idleSpin: .5, hoodAuto: 0, ext: 0, hgt: 16, limeSig: .65, odoSig: .94, soc: 1 };
  var PRESETS = {
    'Fear Of Bot': {},
    'Speedster': { w: 15, l: 15, dt: 'swerve', gear: 1.3, cap: 3, iw: 11, ispd: 3, power: 5, acc: 6, rate: 7, body: '#d9d9de', accent: '#2a63c7', roller: '#2a63c7', decal: 'bolt', trail: 'sparks', num: '2077' },
    'Pusher': { w: 18, l: 18, dt: 'tank', gear: .8, ballast: 6, cap: 4, iw: 16, ispd: 2, power: 7, acc: 6, rate: 4, body: '#5a1a1a', accent: '#f4b942', roller: '#f4b942', decal: 'hex', num: '4410', lime: true },
    'Sniper': { w: 14, l: 16, dt: 'mecanum', gear: .95, cap: 2, iw: 9, ispd: 2, power: 10, acc: 10, rate: 2, lh: 24, turret: true, lime: true, body: '#1f3d2b', accent: '#9be37a', roller: '#9be37a', decal: 'star', glow: 'cyan', num: '9911' },
    'Rear Gunner': { w: 16, l: 17, dt: 'mecanum', gear: 1, cap: 4, iw: 14, ispd: 3, power: 6, acc: 7, rate: 6, back: true, body: '#3b2a52', accent: '#c9a8ff', roller: '#c9a8ff', decal: 'bee', glow: 'magenta', num: '6200' }
  };
  PRESETS['Carbon Racer'] = { w: 14.5, l: 16, dt: 'swerve', gear: 1.35, cap: 3, iw: 11, ispd: 3, power: 6, acc: 8, rate: 7, frame: 'chamfer', frameMat: 'carbon', wheelSize: 3, pattern: 'carbon', patColor: '#9aa0aa', body: '#101114', accent: '#ff3b30', roller: '#ff3b30', flyAuto: false, flyCol: '#ff3b30', decal: 'flame', trail: 'flames', spoiler: true, skirts: true, odo: true, lightStyle: 'ring', lightOn: '#ff3b30', num: '1337', glow: 'custom', glowColor: '#ff3b30' };
  PRESETS['Hive Mind'] = { w: 17, l: 17, dt: 'mecanum', cap: 4, iw: 14, frame: 'hex', frameMat: 'steel', body: '#2b2410', accent: '#ffc61a', roller: '#ffc61a', pattern: 'chevron', patColor: '#ffc61a', decal: 'hive', decalPos: 'centre', decalSize: 1.3, dual: true, lightStyle: 'dots', lightOn: '#ffc61a', lightFull: '#ffffff', celebrate: 'bees', trail: 'pollen', num: '7007', antenna: true, flagColor: '#ffc61a' };
  PRESETS['Garden Gnome'] = { w: 16, l: 16, dt: 'tank', gear: .85, ballast: 3, cap: 4, iw: 15, frame: 'rounded', frameMat: 'polycarbonate', body: '#6fb55a', accent: '#f08fb5', roller: '#f08fb5', pattern: 'dots', patColor: '#ffffff', decal: 'flower', decalSize: 1.2, intakeType: 'brush', lightStyle: 'tower', lightPos: 'rear', lightOn: '#f08fb5', trail: 'confetti', celebrate: 'flowers', num: '420', guards: true };
  var AI_PRE = ['Fear Of Bot', 'Speedster', 'Pusher', 'Sniper', 'Rear Gunner'];
  var DT = { mecanum: { m: 4, sp: .95, ac: 1, tn: 3.1 }, tank: { m: 6, sp: 1.12, ac: .85, tn: 2.5 }, swerve: { m: 7, sp: 1.06, ac: 1.25, tn: 4.2 } };
  function mkBuild(p) { var b = {}, k; for (k in DEF) b[k] = DEF[k]; var o = PRESETS[p] || {}; for (k in o) b[k] = o[k]; if (o.iw === undefined) b.iw = Math.min(b.iw, b.w - 2); return b; }
  function stats(b) {
    var d = DT[b.dt], fm = { aluminum: 0, carbon: -1.6, steel: 3.2, polycarbonate: .8 }[b.frameMat || 'aluminum'] || 0, raw = 14 + d.m + b.w * b.l / 300 * 6 + b.cap * .8 + b.ballast + b.power * .5 + b.rate * .25 + (b.lh - 14) * .15 + (b.turret ? 1.5 : 0) + (b.lime ? .5 : 0) + fm + (b.dual ? 1.6 : 0) + (b.odo ? .6 : 0) + (b.spoiler ? .5 : 0) + (b.guards ? .4 : 0) + (b.skirts ? .3 : 0) + (b.antenna ? .2 : 0) + ((b.wheelSize || 3.5) - 3.5) * 1.2;
    var mass = Math.max(8, raw); /* R104: there is no robot weight limit */
    var sig = (1.75 - .135 * b.acc) * (1 + (b.power - 5) * .04) * (1 + (b.rate - 5) * .04) * (b.lime ? (b.limeSig || .65) : 1) * (b.turret ? 1.05 : 1) * (b.dual ? .88 : 1) * (b.odo ? (b.odoSig || .94) : 1) * (1 + Math.abs((b.hood || 45) - 45) * .004 * (1 - (b.hoodAuto || 0)));
    return { raw: raw, mass: mass, over: false, speed: 48 * b.gear * d.sp * Math.pow(34 / mass, .2) * (1 - Math.max(0, b.iw - 12) * .004) * Math.pow((b.wheelSize || 3.5) / 3.5, .7) * (b.spoiler ? 1.01 : 1), accel: 7 * d.ac * Math.pow(34 / mass, .5) / Math.sqrt(b.gear) * Math.pow(3.5 / (b.wheelSize || 3.5), .4) * (b.accMul || 1), turn: d.tn * (b.turnMul || 1),
      range: (50 + b.power * 8) * (1 + (45 - (b.hood || 45)) * .004), sig: Math.max(.25, sig), cd: (.95 - b.rate * .07) * (b.dual ? .9 : 1), reach: 4 + b.ispd * 2.2 + (b.sensor ? 1 : 0) + (b.intakeType === 'brush' ? .6 : b.intakeType === 'flap' ? .3 : 0), vel: 120 + b.power * 12, pm: mass * (b.push || 1), strafe: b.strafe || .82, endure: b.endure == null ? .5 : b.endure, idle: b.idleSpin || .5, spinT: Math.max(.35, 1.15 - b.power * .05 - (b.dual ? .15 : 0)) };
  }
  var build = (function () { try { var s = JSON.parse(localStorage.getItem('bb-build3')); if (s) { var b = mkBuild('Fear Of Bot'); for (var k in s) if (k in DEF) b[k] = s[k]; return b; } } catch (e) {} return mkBuild('Fear Of Bot'); })();
  function saveBuild() { try { localStorage.setItem('bb-build3', JSON.stringify(build)); } catch (e) {} }

  /* ================= SETUP ================= */
  function mkRobot(team, human, x, y, a, b, num) {
    var r = { team: team, human: human, x: x, y: y, a: a, vx: 0, vy: 0, b: b, s: stats(b), held: ['p', 'p', 'p', 'p'].slice(0, b.cap), cd: 0, tgt: 0, num: num || b.num, seed: Math.random(), skip: [], chk: { t: 0, d: 999 }, shooting: 0, hue: Math.random() * 360 };
    r.batt = human ? (matchCfg && matchCfg.batt != null ? matchCfg.batt : 1) : .78 + Math.random() * .22; r.volt = 13; r.vf = 1; r.fw = human ? (b.idleSpin || .5) : 1; r.wantFire = false;
    r.hl = b.l / 2; r.hw = b.w / 2; r.rad = Math.hypot(r.hl, r.hw) * .82; return r;
  }
  function newMatch(m) {
    var T = TL[m], mc = matchCfg;
    G = { mode: m, T: T, total: T.auto + T.trans + T.tele, t: 0, phase: 'auto', balls: [], robots: [], hives: {}, fl: [], shots: [], fx: [], log: [], tips: { red: 0, blue: 0 }, stock: { red: 5, blue: 5 }, nectarOn: false, snap: {}, over: false, cdown: m === 'free' ? 0 : 3.2, cn: 4, fouls: { red: { minor: 0, major: 0, pts: 0, list: [] }, blue: { minor: 0, major: 0, pts: 0, list: [] } }, pin: {}, pinDec: {}, refMsg: null, refNote: '', flag: 0 };
    ['red', 'blue'].forEach(function (tm) {
      var h = { team: tm, x: HX[tm], up: tm === 'red' ? 'bottom' : 'top', cells: { top: [], bottom: [] }, tilt: 0, thr: 7.5 + rnd(-.35, .35) };
      for (var i = 0; i < 3; i++) h.cells[h.up].push(nectarOf(tm));
      G.hives[tm] = h;
      for (var k = 0; k < 4; k++) G.balls.push({ x: (tm === 'red' ? 4 : 122) + k * 6, y: tm === 'red' ? 142.2 : 1.8, vx: 0, vy: 0, t: 'p' });
    });
    FL.forEach(function () { G.fl.push({ p: 4, r: 0, b: 0, cd: 0 }); }); G.flb = FL.map(function (f, i) { return { x: f.x, y: f.y, vx: 0, vy: 0, t: 'p', fi: i }; });
    var pick = function () { return mkBuild(AI_PRE[Math.floor(Math.random() * AI_PRE.length)]); };
    var cpick = function (i) { return mc && mc.bots && mc.bots[i] ? mc.bots[i].build : pick(); };
    function slot(team, n, bb) { var l = bb.l / 2; if (team === 'red') return n ? [l, 70, 0] : [60, 144 - l, -Math.PI / 2]; return n ? [144 - l, 74, Math.PI] : [84, l, Math.PI / 2]; }
    var opp = side === 'red' ? 'blue' : 'red', me = (function () { var s = slot(side, 0, build); return mkRobot(side, true, s[0], s[1], s[2], build, build.num); })();
    if (m === 'free') G.robots.push(me); else { var pb = [cpick(0), cpick(1), cpick(2)], s1 = slot(side, 1, pb[0]), s2 = slot(opp, 0, pb[1]), s3 = slot(opp, 1, pb[2]); G.robots.push(me, mkRobot(side, false, s1[0], s1[1], s1[2], pb[0]), mkRobot(opp, false, s2[0], s2[1], s2[2], pb[1]), mkRobot(opp, false, s3[0], s3[1], s3[2], pb[2])); }
    G.robots.forEach(function (r, i) { r.id = i; if (!r.human) { var bo = mc && mc.bots && mc.bots[i - 1]; r.dn = bo ? bo.diff : diff; var pf = AIP[r.dn]; r.prof = pf; r.skill = pf.spd; r.doLeave = Math.random() < pf.leave; r.doPark = Math.random() < pf.park; r.useFlower = Math.random() < pf.flower; r.idle = 0; r.backT = 0; r.num = bo ? String(bo.num) : String(1000 + Math.floor(Math.random() * 18000)); } });
    G.me = me; say(m === 'free' ? 'Free drive. Practice as long as you like.' : 'Match started. Good luck, ' + (build.name || 'Fear Of Bot') + '.');
  }
  function say(msg) { G.log.unshift({ rem: G.total - G.t, m: msg }); if (G.log.length > 40) G.log.pop(); renderLog(); }
  function fmt(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function renderLog() { var l = $('g-log'); if (!l) return; l.innerHTML = G.log.slice(0, 6).map(function (e) { return '<li><b>' + (G.mode === 'free' ? '•' : fmt(e.rem)) + '</b> ' + e.m + '</li>'; }).join(''); }
  function floatText(x, y, txt, col) { G.fx.push({ x: x, y: y, txt: txt, col: col, vy: -14, l: 1.2 }); }
  function burst(x, y, col, n) { for (var i = 0; i < (n || 8); i++) G.fx.push({ x: x, y: y, vx: rnd(-30, 30), vy: rnd(-30, 30), l: rnd(.3, .6), col: col }); }

  /* ================= HIVE / FLOWERS / SHOTS ================= */
  function addToCell(h, t) { var c = h.cells[h.up]; c.push(t); if (wt(c) >= h.thr) tip(h); }
  function tip(h) {
    var tm = h.team, old = h.up, cp = cellPos(h, old), c = h.cells[old];
    c.forEach(function (t) { G.balls.push({ x: cp.x + rnd(-6, 6), y: cp.y + cp.ny * 10, vx: rnd(-25, 25), vy: cp.ny * rnd(35, 70), t: t }); });
    h.cells[old] = []; h.up = old === 'top' ? 'bottom' : 'top'; h.thr = 7.5 + rnd(-.35, .35);
    if (G.stock[tm] > 0) { G.stock[tm]--; h.cells[h.up].push(nectarOf(tm)); }
    G.tips[tm]++; h.flip = 1;
    snd('tip'); floatText(h.x, 70, '+20 HIVE TIP', COL[tm]); burst(h.x, cp.y, '#f4b942', 16); celebrate(tm, h, cp);
    say('<span class="c-' + tm + '">' + NAME[tm] + '</span> tipped the HIVE (+20).');
  }
  function celebrate(tm, h, cp) {
    var m = G.me; if (!m || m.team !== tm) return; var t = m.b.celebrate || 'sparks', cols = t === 'confetti' ? ['#ff5d8f', '#ffd23f', '#3cdc7a', '#3cb4ff', '#c77dff'] : t === 'flowers' ? ['#f08fb5', '#f6b5cf', '#fff'] : t === 'bees' ? ['#ffd23f', '#2b2d31'] : t === 'sparks' ? ['#ffb347', '#fff'] : null; if (!cols) return;
    for (var i = 0; i < 26; i++) G.fx.push({ x: h.x + rnd(-8, 8), y: cp.y + rnd(-6, 6), vx: rnd(-45, 45), vy: rnd(-45, 45), l: rnd(.6, 1.3), col: cols[i % cols.length] });
  }
  function shootDir(r) { return r.b.back ? r.a + Math.PI : r.a; }
  function muzzle(r) { var d = r.b.back ? -1 : 1; return { x: r.x + Math.cos(r.a) * r.hl * d, y: r.y + Math.sin(r.a) * r.hl * d }; }
  function targetPos(r) {
    if (r.tgt === 1) { var b = null, bd = 1e9; FL.forEach(function (f, i) { var d = dist(r.x, r.y, f.x, f.y); if (d < bd) { bd = d; b = { x: f.x, y: f.y, i: i }; } }); return b; }
    if (r.tgt === 2) { var g = GD[r.team]; return { x: g.x + g.w / 2, y: r.team === 'red' ? 139 : 5 }; }
    var h = G.hives[r.team], cp = cellPos(h, h.up); return { x: cp.x, y: cp.y, nx: cp.nx, ny: cp.ny, h: h };
  }
  function pickElement(r) { var pref = r.tgt === 1 ? ['r', 'b', 'p'] : ['p', 'r', 'b'], i, j; for (i = 0; i < 3; i++) { j = r.held.indexOf(pref[i]); if (j > -1) return j; } return -1; }
  function aimErr(r, tp) {
    var bearing = Math.atan2(tp.y - r.y, tp.x - r.x), e = angDiff(bearing, shootDir(r));
    if (r.b.turret) { if (Math.abs(e) <= 1.75) return 0; return 99; } return e;
  }
  function fire(r) {
    if (r.cd > 0 || !r.held.length) return false;
    if (r.human && r.fw < .9) return false;
    var j = pickElement(r); if (j < 0) return false;
    var t = r.held.splice(j, 1)[0], tp = targetPos(r), d = dist(r.x, r.y, tp.x, tp.y), err = aimErr(r, tp), speed = Math.hypot(r.vx, r.vy), tol, lo, hi, ok = true;
    var rng = r.s.range;
    if (r.tgt === 0) { lo = 18; hi = Math.min(105, rng); tol = Math.atan2(9, d); var cos = ((r.x - tp.x) * tp.nx + (r.y - tp.y) * tp.ny) / (d || 1); if (cos < Math.cos(1.15)) ok = false; }
    else if (r.tgt === 1) { lo = 14; hi = Math.min(80, rng); tol = Math.atan2(5.5, d); }
    else { lo = 10; hi = Math.min(70, rng); tol = Math.atan2(11, d); }
    var sigma = (.012 + .0007 * d + speed * .0009) * r.s.sig * (r.prof ? r.prof.sig : 1) * (matchCfg && matchCfg.tune && r.human ? .92 : 1);
    if (d < lo || d > hi) ok = false;
    if (Math.abs(err + gauss() * sigma) > tol) ok = false;
    var mz = muzzle(r), shot = { x0: mz.x, y0: mz.y, t: 0, type: t, team: r.team, kind: r.tgt, ok: ok, tpIdx: tp.i, vel: r.s.vel };
    if (ok) { shot.x1 = tp.x; shot.y1 = tp.y; shot.h = tp.h; }
    else { var m = Math.min(d * rnd(.7, 1.15), Math.min(95, rng)), ang = (r.b.turret ? Math.atan2(tp.y - r.y, tp.x - r.x) : shootDir(r)) + gauss() * .05; shot.x1 = clamp(r.x + Math.cos(ang) * m, 4, F - 4); shot.y1 = clamp(r.y + Math.sin(ang) * m, 4, F - 4); }
    shot.arc = 8 + dist(mz.x, mz.y, shot.x1, shot.y1) * .18; shot.dur = Math.max(.32, Math.sqrt(8 * shot.arc / GRAV));
    G.shots.push(shot); if (r.human) { r.fw = Math.max(0, r.fw - (.1 + (10 - r.b.power) * .012)); bbInput.rumble(.3, 80); }
    r.cd = r.s.cd * (r.human ? Math.min(1, .16 / r.s.cd) : ((r.prof && r.prof.cdm) || 1.25) / (r.skill || 1)); if (!r.human && !r.held.length) r.idle = r.prof.wait * rnd(.5, 1.5); r.shooting = .2; burst(mz.x, mz.y, r.b.accent, 3); if (r.human && r.b.shotFx && r.b.shotFx !== 'none') { var sf = r.b.shotFx; for (var q = 0; q < (sf === 'streak' ? 8 : 5); q++) G.fx.push({ x: mz.x + Math.cos(shootDir(r)) * q * 2, y: mz.y + Math.sin(shootDir(r)) * q * 2, vx: rnd(-6, 6), vy: rnd(-6, 6), l: sf === 'streak' ? .35 : .55, col: sf === 'bees' ? (q % 2 ? '#ffd23f' : '#2b2d31') : r.b.shotCol }); }
    return true;
  }
  function land(s) {
    if (s.ok && s.kind === 0) { addToCell(s.h, s.type); burst(s.x1, s.y1, '#f4d03f', 6); floatText(s.x1, s.y1 + (s.h.up === 'top' ? -4 : 6), '+2', COL[s.team]); }
    else if (s.ok && s.kind === 1 && s.type !== 'p' && !G.nectarOn) { G.balls.push({ x: clamp(s.x1, 6, 138), y: clamp(s.y1, 6, 138), vx: rnd(-20, 20), vy: rnd(-20, 20), t: s.type }); foul(s.team, 'major', 'G410', 'NECTAR entered a FLOWER before the last minute'); }
    else if (s.ok && s.kind === 1) {
      var f = G.fl[s.tpIdx];
      if (f.p + f.r + f.b >= 7) G.balls.push({ x: clamp(s.x1, 6, 138), y: clamp(s.y1, 6, 138), vx: rnd(-20, 20), vy: rnd(-20, 20), t: s.type });
      else { f[s.type]++; floatText(s.x1, s.y1 + (s.y1 < 20 ? 8 : -6), 'FLOWER', COL[s.team]); }
      burst(s.x1, s.y1, '#f08fb5', 6);
    } else if (s.ok && s.kind === 2) { var g = GD[s.team]; G.balls.push({ x: rnd(g.x + 3, g.x + g.w - 3), y: g.y + g.h / 2, vx: 0, vy: 0, t: s.type }); floatText(s.x1, s.y1 + (s.team === 'red' ? -6 : 8), '+1', '#3a8a3a'); }
    else {
      var dl = dist(s.x0, s.y0, s.x1, s.y1) || 1, hv = dl / s.dur * .5, vzi = GRAV * s.dur / 2;
      G.balls.push({ x: s.x1, y: s.y1, vx: (s.x1 - s.x0) / dl * hv + rnd(-6, 6), vy: (s.y1 - s.y0) / dl * hv + rnd(-6, 6), z: .01, vz: vzi * .5, t: s.type }); burst(s.x1, s.y1, '#999', 5);
    }
  }

  /* ================= SCORING ================= */
  function ext(r) { var c = Math.abs(Math.cos(r.a)), s = Math.abs(Math.sin(r.a)); return { ex: c * r.hl + s * r.hw, ey: s * r.hl + c * r.hw }; }
  function overlapsLZ(r, z) { var e = ext(r); return r.x + e.ex > z.x && r.x - e.ex < z.x + z.w && r.y + e.ey > z.y && r.y - e.ey < z.y + z.h; }
  function touchingWall(r) { var e = ext(r); return r.x - e.ex < .6 || r.x + e.ex > F - .6 || r.y - e.ey < .6 || r.y + e.ey > F - .6; }
  function tally(team) {
    var o = { pen: G.fouls[team === 'red' ? 'blue' : 'red'].pts, leave: 0, parkA: 0, parkE: 0, tips: G.tips[team], tipPts: G.tips[team] * 20, cell: 0, flowerOwn: 0, nectarBonus: 0, garden: 0 };
    G.robots.forEach(function (r) {
      if (r.team !== team) return;
      var sn = G.snap[r.id]; if (sn) { if (sn.leave) o.leave += 3; if (sn.park) o.parkA += 5; }
      if (overlapsLZ(r, LZ[team])) o.parkE += 5;
    });
    var h = G.hives[team]; o.cell = h.cells[h.up].length * 2;
    G.fl.forEach(function (f) {
      var tot = f.p + f.r + f.b, mine = team === 'red' ? f.r : f.b, theirs = team === 'red' ? f.b : f.r;
      if (!tot || mine === theirs) return; if (mine > theirs) o.flowerOwn += 2 * tot; else o.nectarBonus += 5;
    });
    G.balls.forEach(function (b) { if (inRect(b.x, b.y, GD[team], 1.2)) o.garden++; });
    o.total = o.leave + o.parkA + o.parkE + o.tipPts + o.cell + o.flowerOwn + o.nectarBonus + o.garden + o.pen; return o;
  }

  /* ================= REFEREE ================= */
  function warn(team, code, text) {
    G.refMsg = { kind: 'warn', team: team, text: 'VERBAL WARNING · ' + NAME[team].toUpperCase() + ' · ' + text, until: G.t + 3 }; G.warns = (G.warns || 0) + 1;
    say('<span class="ref warn">REF</span> VERBAL WARNING to <span class="c-' + team + '">' + NAME[team] + '</span> (' + code + '): ' + text + '. No penalty.');
  }
  function foul(team, kind, code, text, once) {
    if (once) { G.once = G.once || {}; if (G.once[code + team]) return; G.once[code + team] = 1; }
    var f = G.fouls[team], p = PEN[kind], opp = team === 'red' ? 'blue' : 'red'; f[kind]++; f.pts += p;
    f.list.push({ rem: G.total - G.t, kind: kind, code: code, text: text });
    G.refMsg = { kind: kind, team: team, text: kind.toUpperCase() + ' FOUL · ' + NAME[team].toUpperCase() + ' · ' + text, until: G.t + 3.4 }; G.flag = 3.4;
    say('<span class="ref ' + kind + '">REF</span> ' + kind.toUpperCase() + ' FOUL on <span class="c-' + team + '">' + NAME[team] + '</span> (' + code + '): ' + text + '. +' + p + ' to ' + NAME[opp] + '.');
  }
  function nearObstacle(b) {
    var hit = false; FL.forEach(function (f) { if (dist(b.x, b.y, f.x, f.y) < b.rad + 6.5) hit = true; });
    RAILS.forEach(function (q) { var cx = clamp(b.x, q[0], q[0] + q[2]), cy = clamp(b.y, q[1], q[1] + q[3]); if (dist(b.x, b.y, cx, cy) < b.rad * .9 + 1.6) hit = true; }); return hit;
  }
  function refCheck(dt) {
    var note = '';
    G.robots.forEach(function (b) {
      var pinner = null, sp = Math.hypot(b.vx, b.vy), e = ext(b);
      if (sp < 9 && (b.x - e.ex < 1.4 || b.x + e.ex > F - 1.4 || b.y - e.ey < 1.4 || b.y + e.ey > F - 1.4 || nearObstacle(b))) {
        G.robots.forEach(function (a) { if (a.team !== b.team && dist(a.x, a.y, b.x, b.y) < a.rad + b.rad + 1.6) { var dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if ((a.vx * dx + a.vy * dy) / d > -2) pinner = a; } });
      }
      var k = b.id, t = G.pin[k] || 0;
      if (pinner) { t += dt; if (!pinner.human && t >= 1.9 && !G.pinDec[k]) { G.pinDec[k] = 1; if (Math.random() < (pinner.prof ? pinner.prof.clean : .8)) { pinner.backT = 1.6; t = 0; } }
      if (t >= 1) note = 'PIN COUNT ' + Math.min(3, Math.floor(t)) + ' · ' + NAME[pinner.team].toUpperCase() + ' ON ' + b.num; if (t >= 3) { foul(pinner.team, 'major', 'G421', 'Pinned a robot for more than 3 seconds'); t = 0; if (!pinner.human) pinner.backT = 1.4; } }
      else { t = Math.max(0, t - dt * 2); if (t === 0) G.pinDec[k] = 0; }
      G.pin[k] = t;
      if (!b.human && t > 2.1 && !b.backT) { var o2 = null; G.robots.forEach(function (a) { if (a.team !== b.team && dist(a.x, a.y, b.x, b.y) < a.rad + b.rad + 2 && !a.human) o2 = a; }); if (o2) o2.backT = 1.2; }
    });
    G.refNote = note;
    if (G.phase === 'auto') G.robots.forEach(function (r) { var opp = r.team === 'red' ? r.x > 72 : r.x < 72; if (!opp) return; G.robots.forEach(function (o) { if (o.team !== r.team && (o.team === 'red' ? o.x < 72 : o.x > 72) && dist(o.x, o.y, r.x, r.y) < o.rad + r.rad + 1.2) foul(r.team, 'major', 'G402', 'Contacted an opposing robot on its side during AUTO', 1); }); });
    G.flag = Math.max(0, (G.flag || 0) - dt);
  }

  /* ================= MOVEMENT ================= */
  function drive(r, fw, st, rt, dt, slow) {
    var s = r.s, sp = s.speed * (slow ? .4 : 1) * (r.skill || 1) * (r.vf || 1), m = Math.hypot(fw, st); if (m > 1) { fw /= m; st /= m; }
    if (r.b.dt === 'tank') st = 0; else if (r.b.dt === 'mecanum') st *= s.strafe;
    var tx = (fw * Math.cos(r.a) - st * Math.sin(r.a)) * sp, ty = (fw * Math.sin(r.a) + st * Math.cos(r.a)) * sp, k = Math.min(1, dt * s.accel * (r.vf || 1)), cur0 = Math.hypot(r.vx, r.vy); if (Math.hypot(tx, ty) < cur0) k = Math.min(1, k * 1.5);
    r.vx += (tx - r.vx) * k; r.vy += (ty - r.vy) * k;
    if (r.b.dt !== 'tank') { r.vx += (tx - r.vx) * 0; } else { var c = Math.cos(r.a), sn = Math.sin(r.a), vf = r.vx * c + r.vy * sn, vs = r.vx * -sn + r.vy * c; vs *= Math.max(0, 1 - dt * 14); r.vx = vf * c - vs * sn; r.vy = vf * sn + vs * c; }
    r.a += rt * s.turn * dt * (slow ? .5 : 1) * (1 - .22 * Math.min(1, Math.hypot(r.vx, r.vy) / s.speed));
    r.x += r.vx * dt; r.y += r.vy * dt;
    if (r.b.trail !== 'none' && Math.hypot(r.vx, r.vy) > 15 && Math.random() < .5) trail(r);
  }
  function trail(r) {
    var t = r.b.trail, CF = ['#ff5d8f', '#ffd23f', '#3cdc7a', '#3cb4ff', '#c77dff'], tcol = r.b.trailAuto === false ? r.b.trailCol : t === 'sparks' ? '#ffb347' : t === 'pollen' ? '#f4d03f' : t === 'flames' ? (Math.random() < .5 ? '#ff7a1a' : '#ffd23f') : t === 'bubbles' ? '#9be4ff' : t === 'stars' ? '#ffe27a' : t === 'confetti' ? CF[Math.floor(rnd(0, 5))] : t === 'smoke' ? '#8d8d92' : COL[r.team];
    G.fx.push({ x: r.x - Math.cos(r.a) * r.hl, y: r.y - Math.sin(r.a) * r.hl, vx: rnd(-8, 8), vy: rnd(-8, 8), l: (t === 'glow' || t === 'smoke' || t === 'flames') ? .8 : .45, col: tcol, big: t === 'glow' || t === 'smoke' });
  }
  function pushOut(r, cx, cy, minD, rm) {
    var d = dist(r.x, r.y, cx, cy); if (d >= minD) return; if (d === 0) { r.y += 1; return; }
    r.x = cx + (r.x - cx) / d * minD; r.y = cy + (r.y - cy) / d * minD;
  }
  function collide(r) {
    var e = ext(r), lo = G.phase === 'auto' ? (r.team === 'red' ? 0 : 72) : 0, hi = G.phase === 'auto' ? (r.team === 'red' ? 72 : F) : F;
    if (r.human) { lo = 0; hi = F; } r.x = clamp(r.x, lo + e.ex, hi - e.ex); r.y = clamp(r.y, e.ey, F - e.ey);
    FL.forEach(function (f) { pushOut(r, f.x, f.y, r.rad + 4); });
    RAILS.forEach(function (q) { var cx = clamp(r.x, q[0], q[0] + q[2]), cy = clamp(r.y, q[1], q[1] + q[3]); pushOut(r, cx, cy, r.rad * .9); });
    G.robots.forEach(function (o) {
      if (o === r || o.id < r.id) return; var d = dist(r.x, r.y, o.x, o.y), m = r.rad + o.rad;
      if (d < m && d > 0) { var p = m - d, ux = (r.x - o.x) / d, uy = (r.y - o.y) / d, tm = r.s.pm + o.s.pm, a = o.s.pm / tm, b = r.s.pm / tm; r.x += ux * p * a; r.y += uy * p * a; o.x -= ux * p * b; o.y -= uy * p * b;
        var vn = (r.vx - o.vx) * ux + (r.vy - o.vy) * uy;
        if (vn < 0) { var jj = -(1.15) * vn / (1 / r.s.pm + 1 / o.s.pm); r.vx += jj * ux / r.s.pm; r.vy += jj * uy / r.s.pm; o.vx -= jj * ux / o.s.pm; o.vy -= jj * uy / o.s.pm; r.vx *= .94; r.vy *= .94; o.vx *= .94; o.vy *= .94; if ((r.human || o.human) && -vn > 22) bbInput.rumble(Math.min(.9, -vn / 90), 150); } }
    });
  }
  function allowed(r, b) { return b.t === 'p' || b.t === nectarOf(r.team); }
  function flowerBase(f) { var ix = f.x < 10 ? 1 : f.x > 134 ? -1 : 0, iy = f.y < 10 ? 1 : f.y > 134 ? -1 : 0; return { x: f.x + ix * 3.2, y: f.y + iy * 3.2 }; }
  function intake(r) {
    if (r.held.length >= r.b.cap || r.shooting > 0) return;
    var c = Math.cos(r.a), s = Math.sin(r.a), reach = r.s.reach, hw = r.b.iw / 2;
    for (var fi = 0; fi < FL.length && r.held.length < r.b.cap; fi++) {
      var fd = G.fl[fi]; if (fd.p <= 0 || G.t < fd.cd) continue; var fb = flowerBase(FL[fi]), fdx = fb.x - r.x, fdy = fb.y - r.y, flx = fdx * c + fdy * s, fly = -fdx * s + fdy * c;
      if (flx > r.hl - 1 && flx < r.hl + reach + 4.5 && Math.abs(fly) < hw + 2.5) {
        if (G.phase === 'auto' && (r.team === 'red' ? fb.x > 72 : fb.x < 72)) foul(r.team, 'major', 'G402', 'CONTROLLED an element on the opposing side during AUTO', 1);
        fd.p--; fd.cd = G.t + .32; r.held.push('p'); floatText(fb.x, fb.y + (fb.y < 20 ? 7 : -7), 'POLLEN', '#c9a400'); burst(fb.x, fb.y, '#f4d03f', 3);
      }
    }
    for (var i = G.balls.length - 1; i >= 0; i--) {
      var b = G.balls[i]; if (Math.hypot(b.vx, b.vy) > 60 || (b.noPick && b.noPick > G.t)) continue;
      var dx = b.x - r.x, dy = b.y - r.y, lx = dx * c + dy * s, ly = -dx * s + dy * c;
      if (!(lx > r.hl - 2 && lx < r.hl + reach && Math.abs(ly) < hw)) continue;
      if (!allowed(r, b)) { if (r.human) { b.noPick = G.t + 2; b.vx = Math.cos(r.a) * 30; b.vy = Math.sin(r.a) * 30; warn(r.team, 'G408', 'Do not CONTROL opponent NECTAR'); } continue; }
      if (G.phase === 'auto' && (r.team === 'red' ? b.x > 72 : b.x < 72)) foul(r.team, 'major', 'G402', 'CONTROLLED an element on the opposing side during AUTO', 1);
      r.held.push(b.t); G.balls.splice(i, 1); if (r.held.length >= r.b.cap) break;
    }
  }

  /* ================= AI ================= */
  function nearestBall(r) {
    var best = null, bd = 1e9, now = G.t;
    G.balls.concat(G.flb.filter(function (b) { return G.fl[b.fi].p > 0; })).forEach(function (b) {
      if (!allowed(r, b) || Math.hypot(b.vx, b.vy) > 40) return;
      for (var i = 0; i < r.skip.length; i++) if (r.skip[i].b === b && r.skip[i].until > now) return;
      if (G.phase === 'auto' && ((r.team === 'red' && b.x > 66) || (r.team === 'blue' && b.x < 78))) return;
      if (b.fi === undefined && (b.x < 6 || b.x > F - 6 || b.y < 6 || b.y > F - 6)) { if (r.b.iw < 10) return; }
      var d = dist(r.x, r.y, b.x, b.y) + ((r.team === 'red' ? b.x > 72 : b.x < 72) ? 20 : 0) + (b.fi !== undefined ? 24 : 0);
      if (d < bd) { bd = d; best = b; }
    });
    return best;
  }
  function parkSpot(r) { var e = ext({ a: 0, hl: r.hl, hw: r.hw }); return r.team === 'red' ? { x: e.ex + 2.2, y: 36 } : { x: F - e.ex - 2.2, y: 108 }; }
  function ai(r, dt) {
    var T = G.T, ph = G.phase;
    if (ph === 'trans' || ph === 'settle') { r.vx = r.vy = 0; return; }
    if (r.backT > 0) { r.backT -= dt; drive(r, -1, 0, 0, dt, false); return; }
    if (r.idle > 0) { r.idle -= dt; drive(r, 0, 0, 0, dt, false); return; }
    if (ph === 'auto' && !r.doLeave) { drive(r, 0, 0, 0, dt, false); return; }
    var left = ph === 'auto' ? T.auto - G.t : G.total - G.t, h = G.hives[r.team], cp = cellPos(h, h.up), n = r.held.length;
    var goal = null, face = null, doFire = false, nec = G.nectarOn && r.useFlower && r.held.indexOf(nectarOf(r.team)) > -1, ball = null, cap = r.b.cap;
    if (left < (ph === 'auto' ? 4.5 : 9) && (ph === 'auto' || r.doPark)) { goal = parkSpot(r); face = goal; }
    else if (n >= Math.min(3, cap) || (n > 0 && (!(ball = nearestBall(r)) || (ph === 'auto' && G.t > 8)))) {
      if (nec) {
        var bf = null, bd = 1e9; FL.forEach(function (f) { var d = dist(r.x, r.y, f.x, f.y); if (d < bd) { bd = d; bf = f; } });
        var vx = 72 - bf.x, vy = 72 - bf.y, vl = Math.hypot(vx, vy); goal = { x: bf.x + vx / vl * 34, y: bf.y + vy / vl * 34 }; face = bf; r.tgt = 1;
      } else { goal = { x: clamp(cp.x + (r.seed < .5 ? -12 : 12), 14, 130), y: clamp(cp.y + cp.ny * 34, 14, 130) }; face = cp; r.tgt = 0; }
      doFire = true;
    } else { ball = ball || nearestBall(r); if (ball) { goal = ball; face = ball; } else { goal = { x: r.team === 'red' ? 30 : 114, y: 72 }; face = { x: 72, y: 72 }; } }
    var gx = goal.x - r.x, gy = goal.y - r.y, gd = Math.hypot(gx, gy), dirx = gd ? gx / gd : 0, diry = gd ? gy / gd : 0, v = Math.min(1, gd / 14);
    var tankFar = r.b.dt === 'tank' && gd > 14 && !(face === goal), look = tankFar ? goal : face;
    var des = Math.atan2(look.y - r.y, look.x - r.x) - (doFire && r.b.back && !tankFar ? Math.PI : 0), ad = angDiff(des, r.a);
    if (doFire && r.b.turret && !tankFar) { ad = 0; des = r.a; }
    var rt = clamp(ad * 3.2, -1, 1), c = Math.cos(r.a), s = Math.sin(r.a), fw = (dirx * c + diry * s) * v, st = (-dirx * s + diry * c) * v;
    if (r.b.dt === 'tank') { fw = Math.max(0, fw) * Math.max(0, Math.cos(ad)); st = 0; }
    if (gd < 3) { fw = st = 0; }
    drive(r, fw, st, rt, dt, false);
    if (doFire && gd < 9 && Math.abs(ad) < .07) { var tp = targetPos(r); if (aimErr(r, tp) < 90 && Math.random() < dt * 4 * (r.skill || 1)) fire(r); }
    if (ball) { r.chk.d = Math.min(r.chk.d, gd); if (G.t - r.chk.t > 3) { if (r.chk.d > gd - .5 && gd > 10) r.skip.push({ b: ball, until: G.t + 8 }); r.chk = { t: G.t, d: 999 }; } }
  }

  /* ================= UPDATE ================= */
  function update(dt) {
    if (G.cdown > 0) {
      var cn = Math.ceil(G.cdown); G.cdown -= dt; var cn2 = Math.max(0, Math.ceil(G.cdown));
      if (cn2 !== G.cn) { G.cn = cn2; var ce = $('g-count'); if (cn2 > 0) { ce.textContent = cn2; ce.className = 'g-count on'; snd('tick'); } else { ce.textContent = 'GO'; ce.className = 'g-count on go'; snd('go'); setTimeout(function () { ce.className = 'g-count'; }, 700); } }
      if (G.cdown > 0) return;
    }
    var T = G.T; G.t += dt; var prev = G.phase;
    G.phase = G.t < T.auto ? 'auto' : G.t < T.auto + T.trans ? 'trans' : G.t < G.total ? 'tele' : (G.mode !== 'free' && G.t < G.total + 2.6) ? 'settle' : 'end';
    if (prev === 'auto' && G.phase !== 'auto') {
      G.robots.forEach(function (r) { G.snap[r.id] = { leave: !touchingWall(r), park: overlapsLZ(r, LZ[r.team]) }; });
      if (G.mode !== 'free') { say('Autonomous period complete.'); snd('autoend'); }
    }
    if (!G.nectarOn && G.t >= G.total - T.nec) {
      G.nectarOn = true;
      ['red', 'blue'].forEach(function (tm) { for (var i = 0; i < G.stock[tm]; i++) G.balls.push({ x: tm === 'red' ? 4 : 140, y: tm === 'red' ? 62 + i * 5 : 82 - i * 5, vx: tm === 'red' ? 30 : -30, vy: 0, t: nectarOf(tm) }); G.stock[tm] = 0; });
      say('NECTAR is now in play and FLOWERS can score.'); snd('chime');
    }
    if (G.phase === 'end') { snd('end'); return finish(); }
    if (prev === 'trans' && G.phase === 'tele') snd('go');
    G.robots.forEach(function (r) {
      r.cd = Math.max(0, r.cd - dt); r.shooting = Math.max(0, r.shooting - dt);
      if (G.phase === 'trans' || G.phase === 'settle') { r.vx = r.vy = 0; return; }
      if (r.human) humanControl(r, dt); else ai(r, dt);
      var spd0 = Math.hypot(r.vx, r.vy), load = Math.min(1, spd0 / (r.s.speed || 50)) * .8 + (r.shooting > 0 ? .15 : 0);
      r.batt = Math.max(0, r.batt - dt * .00085 * (.6 + load * 1.4) * (1.25 - r.s.endure * .5));
      r.volt = 13.1 - 2.5 * (1 - r.batt) - load * .9 * (1 - r.s.endure * .35);
      r.vf = clamp(.72 + .28 * clamp((r.volt - 10.5) / 2.3, 0, 1.1), .6, 1.04);
      if (r.human) { var want = r.wantFire ? 1 : (r.held.length ? r.s.idle : 0), rt2 = (want > r.fw ? 1 / r.s.spinT : .55) * r.vf; r.fw += clamp(want - r.fw, -rt2 * dt, rt2 * dt); }
    });
    for (var k = 0; k < 2; k++) G.robots.forEach(collide);
    G.robots.forEach(intake);
    if (G.phase !== 'trans' && G.phase !== 'settle') refCheck(dt);
    ballPhysics(dt);
    G.shots.forEach(function (s) { s.t += dt; });
    G.shots = G.shots.filter(function (s) { if (s.t >= s.dur) { land(s); return false; } return true; });
    ['red', 'blue'].forEach(function (tm) { var h = G.hives[tm], goal = h.up === 'bottom' ? 1 : -1; h.tilt += (goal - h.tilt) * Math.min(1, dt * 5); if (h.flip) h.flip = Math.max(0, h.flip - dt * 2); });
    G.fx.forEach(function (f) { f.l -= dt; f.x += (f.vx || 0) * dt; f.y += (f.vy || 0) * dt; });
    G.fx = G.fx.filter(function (f) { if (f.l > 0) return true; if (f.el) f.el.remove(); return false; });
  }

  /* ================= BALL PHYSICS =================
     Rigid spheres on a foam mat: gravity, bouncing, rolling resistance, ball-to-ball impacts,
     polycarbonate walls, FLOWER bases, HIVE legs and robot bumpers. Units are inches and seconds. */
  var BR = { p: 1.45, r: 1.85, b: 1.85 }, BM = { p: 1, r: 1.7, b: 1.7 }, GRAV = 386, SUB = 1 / 150;
  function bounceOff(a, nx, ny, e, push) {
    a.x += nx * push; a.y += ny * push;
    var vn = a.vx * nx + a.vy * ny; if (vn < 0) { a.vx -= (1 + e) * vn * nx; a.vy -= (1 + e) * vn * ny; a.hit = (a.hit || 0) + 1; }
  }
  function ballPhysics(dt) {
    var B = G.balls, n = Math.min(12, Math.max(1, Math.ceil(dt / SUB))), h = dt / n, st, i, j, a, b, r, d, nx, ny, sp, k;
    var obs = FL.map(function (f) { var fb = flowerBase(f); return { x: fb.x, y: fb.y, r: 4.4 }; });
    for (st = 0; st < n; st++) {
      for (i = 0; i < B.length; i++) {
        a = B[i]; r = BR[a.t]; if (a.z === undefined) { a.z = 0; a.vz = 0; }
        a.x += a.vx * h; a.y += a.vy * h;
        if (a.z > 0 || a.vz) {
          a.vz -= GRAV * h; a.z += a.vz * h;
          if (a.z <= 0) { a.z = 0; if (a.vz < -14) { a.vz *= -.52; a.vx *= .9; a.vy *= .9; } else a.vz = 0; }
        } else {
          sp = Math.hypot(a.vx, a.vy);
          if (sp > 0) { var ns = Math.max(0, sp - (22 + .7 * sp) * h); a.vx *= ns / sp; a.vy *= ns / sp; }
        }
        if (a.x < r) bounceOff(a, 1, 0, .55, r - a.x); else if (a.x > F - r) bounceOff(a, -1, 0, .55, a.x - (F - r));
        if (a.y < r) bounceOff(a, 0, 1, .55, r - a.y); else if (a.y > F - r) bounceOff(a, 0, -1, .55, a.y - (F - r));
        if (a.z < 7) {
          for (k = 0; k < obs.length; k++) { var o = obs[k]; d = Math.hypot(a.x - o.x, a.y - o.y); if (d < o.r + r && d > 1e-4) bounceOff(a, (a.x - o.x) / d, (a.y - o.y) / d, .45, o.r + r - d); }
          for (k = 0; k < RAILS.length; k++) {
            var q = RAILS[k], cx = clamp(a.x, q[0], q[0] + q[2]), cy = clamp(a.y, q[1], q[1] + q[3]); d = Math.hypot(a.x - cx, a.y - cy);
            if (d < r && d > 1e-4) bounceOff(a, (a.x - cx) / d, (a.y - cy) / d, .5, r - d);
          }
          for (k = 0; k < G.robots.length; k++) robotBall(G.robots[k], a, r);
        }
      }
      for (i = 0; i < B.length; i++) for (j = i + 1; j < B.length; j++) {
        a = B[i]; b = B[j]; if (Math.abs(a.z - b.z) > 2.4) continue;
        var dx = b.x - a.x, dy = b.y - a.y, md = BR[a.t] + BR[b.t]; if (dx > md || dx < -md || dy > md || dy < -md) continue;
        d = Math.hypot(dx, dy); if (d >= md) continue; if (d < 1e-4) { dx = 1; dy = 0; d = 1; }
        nx = dx / d; ny = dy / d; var ma = BM[a.t], mb = BM[b.t], ov = md - d;
        a.x -= nx * ov * mb / (ma + mb); a.y -= ny * ov * mb / (ma + mb); b.x += nx * ov * ma / (ma + mb); b.y += ny * ov * ma / (ma + mb);
        var vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) { var jm = -(1 + .78) * vn / (1 / ma + 1 / mb); a.vx -= jm * nx / ma; a.vy -= jm * ny / ma; b.vx += jm * nx / mb; b.vy += jm * ny / mb; a.hit = b.hit = (a.hit || 0) + 1; }
      }
    }
  }
  function robotBall(r, a, rad) {
    var c = Math.cos(r.a), s = Math.sin(r.a), dx = a.x - r.x, dy = a.y - r.y, lx = dx * c + dy * s, ly = -dx * s + dy * c;
    var cx = clamp(lx, -r.hl, r.hl), cy = clamp(ly, -r.hw, r.hw), ex = lx - cx, ey = ly - cy, d = Math.hypot(ex, ey), nlx, nly, pen;
    if (d >= rad) return;
    if (d < 1e-4) { var tx = r.hl - Math.abs(lx), ty = r.hw - Math.abs(ly); if (tx < ty) { nlx = lx < 0 ? -1 : 1; nly = 0; pen = tx + rad; } else { nlx = 0; nly = ly < 0 ? -1 : 1; pen = ty + rad; } }
    else { nlx = ex / d; nly = ey / d; pen = rad - d; }
    var nx = nlx * c - nly * s, ny = nlx * s + nly * c;
    a.x += nx * pen; a.y += ny * pen;
    var rv = (a.vx - r.vx) * nx + (a.vy - r.vy) * ny; if (rv < 0) { a.vx -= (1 + .3) * rv * nx; a.vy -= (1 + .3) * rv * ny; }
  }
  function humanControl(r, dt) {
    var I = bbInput.read(), fw = I.fw, st = I.st, rt = I.rt;
    if (I.fieldCentric && r.b.dt !== 'tank' && (fw || st)) {
      var wx = st, wy = -fw; if (r.team === 'blue') { wx = -wx; wy = -wy; }
      var c = Math.cos(r.a), sn = Math.sin(r.a); fw = wx * c + wy * sn; st = -wx * sn + wy * c;
    }
    if (r.b.dt === 'tank') { rt += st; st = 0; rt = clamp(rt, -1, 1); }
    var slow = I.slow, firing = I.fire, can = opts.assist && (r.b.lime || r.b.turret);
    r.wantFire = firing && r.held.length > 0;
    if (firing && can && r.held.length) {
      var tp = targetPos(r), ad = angDiff(Math.atan2(tp.y - r.y, tp.x - r.x), shootDir(r)), tur = r.b.turret;
      if (!rt && (!tur || Math.abs(ad) > 1.6)) rt = clamp(ad * 5, -1.4, 1.4);
      drive(r, fw, st, rt, dt, slow);
      if (tur ? Math.abs(ad) < 1.7 : Math.abs(ad) < .045) fire(r);
    } else { drive(r, fw, st, rt, dt, slow); if (firing) fire(r); }
  }
  function cycleTarget() { var r = G.me; r.tgt = (r.tgt + 1) % 3; hud(); }

  /* ================= DRAWING ================= */
  function framePoly(hl, hw, style, ins) {
    ins = ins || 0; var x = hl - ins, y = hw - ins, p = [], i, a, cut, rr;
    if (style === 'chamfer' || style === 'hex') { cut = Math.min(style === 'hex' ? 4.6 : 2.6, x * .5, y * .5); return [[x - cut, -y], [x, -y + cut], [x, y - cut], [x - cut, y], [-x + cut, y], [-x, y - cut], [-x, -y + cut], [-x + cut, -y]]; }
    if (style === 'rounded') { rr = Math.min(3.4, x * .5, y * .5); var cs = [[x - rr, -y + rr, -Math.PI / 2], [x - rr, y - rr, 0], [-x + rr, y - rr, Math.PI / 2], [-x + rr, -y + rr, Math.PI]]; cs.forEach(function (q) { for (i = 0; i <= 5; i++) { a = q[2] + i * Math.PI / 10; p.push([q[0] + Math.cos(a) * rr, q[1] + Math.sin(a) * rr]); } }); return p; }
    return [[x, -y], [x, y], [-x, y], [-x, -y]];
  }
  function polyPath(c, pts) { c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); }
  function lightColors(b, n) {
    var cap = b.cap, full = n >= cap && cap > 0, out = [];
    for (var i = 0; i < 4; i++) {
      if (i >= cap) { out.push(null); continue; }
      var on = b.lightMode === 'full' ? full : b.lightMode === 'chase' ? (i === n - 1 || full) && n > 0 : i < n;
      out.push(full && b.lightFlash !== 'off' ? b.lightFull : on ? b.lightOn : b.lightOff);
    }
    return out;
  }
  function decalDraw(c, d, col, body, sc) {
    c.fillStyle = col; c.strokeStyle = col; c.save(); c.scale(sc, sc);
    if (d === 'star') { c.beginPath(); for (var k = 0; k < 10; k++) { var rr = k % 2 ? 1.2 : 2.7, aa = k * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } c.fill(); }
    else if (d === 'bolt') { c.beginPath(); c.moveTo(1, -3); c.lineTo(-1.8, .4); c.lineTo(-.1, .4); c.lineTo(-1, 3); c.lineTo(1.9, -.5); c.lineTo(.2, -.5); c.fill(); }
    else if (d === 'hex') { c.beginPath(); for (var h = 0; h < 6; h++) c.lineTo(Math.cos(h * Math.PI / 3) * 2.6, Math.sin(h * Math.PI / 3) * 2.6); c.closePath(); c.lineWidth = .7; c.stroke(); }
    else if (d === 'bee') { c.beginPath(); c.ellipse(0, 0, 2.7, 1.7, 0, 0, 7); c.fill(); c.fillStyle = body; c.fillRect(-.9, -1.7, .7, 3.4); c.fillRect(.6, -1.6, .7, 3.2); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(-.2, -2.1, 1.3, .8, .6, 0, 7); c.fill(); c.beginPath(); c.ellipse(-.2, 2.1, 1.3, .8, -.6, 0, 7); c.fill(); }
    else if (d === 'flower') { for (var p = 0; p < 6; p++) { c.beginPath(); c.ellipse(Math.cos(p * Math.PI / 3) * 1.7, Math.sin(p * Math.PI / 3) * 1.7, 1.3, .9, p * Math.PI / 3, 0, 7); c.fill(); } c.fillStyle = body; c.beginPath(); c.arc(0, 0, .9, 0, 7); c.fill(); }
    else if (d === 'hive') { c.lineWidth = .5; for (var q = -1; q <= 1; q++) { c.beginPath(); for (var h2 = 0; h2 < 6; h2++) c.lineTo(q * 2.9 + Math.cos(h2 * Math.PI / 3) * 1.6, Math.sin(h2 * Math.PI / 3) * 1.6); c.closePath(); c.stroke(); } }
    else if (d === 'gear') { c.beginPath(); for (var g = 0; g < 16; g++) { var rg = g % 2 ? 2.1 : 2.8, ag = g * Math.PI / 8; c.lineTo(Math.cos(ag) * rg, Math.sin(ag) * rg); } c.closePath(); c.fill(); c.fillStyle = body; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); }
    else if (d === 'heart') { c.beginPath(); c.moveTo(0, 2.4); c.bezierCurveTo(-3.6, -.2, -2, -3, 0, -1.1); c.bezierCurveTo(2, -3, 3.6, -.2, 0, 2.4); c.fill(); }
    else if (d === 'crown') { c.beginPath(); c.moveTo(-2.7, 1.8); c.lineTo(-2.7, -1.6); c.lineTo(-1.2, .2); c.lineTo(0, -2.2); c.lineTo(1.2, .2); c.lineTo(2.7, -1.6); c.lineTo(2.7, 1.8); c.closePath(); c.fill(); }
    else if (d === 'arrow') { c.beginPath(); c.moveTo(3, 0); c.lineTo(-.4, -2.6); c.lineTo(-.4, -1); c.lineTo(-3, -1); c.lineTo(-3, 1); c.lineTo(-.4, 1); c.lineTo(-.4, 2.6); c.closePath(); c.fill(); }
    else if (d === 'skull') { c.beginPath(); c.arc(0, -.4, 2.4, 0, 7); c.fill(); c.fillRect(-1.3, 1, 2.6, 1.7); c.fillStyle = body; c.beginPath(); c.arc(-1, -.5, .75, 0, 7); c.arc(1, -.5, .75, 0, 7); c.fill(); }
    else if (d === 'flame') { c.beginPath(); c.moveTo(0, 3); c.bezierCurveTo(-3.2, 1.2, -2, -1, -.6, -3); c.bezierCurveTo(-.6, -1.2, .6, -1.2, 1, -2); c.bezierCurveTo(3.4, -.2, 3, 1.8, 0, 3); c.fill(); }
    else if (d === 'wave') { c.lineWidth = .8; c.lineCap = 'round'; for (var wv = -1; wv <= 1; wv++) { c.beginPath(); c.moveTo(-3, wv * 1.6); c.bezierCurveTo(-1.5, wv * 1.6 - 1.4, -.5, wv * 1.6 + 1.4, 1, wv * 1.6); c.bezierCurveTo(1.8, wv * 1.6 - .8, 2.4, wv * 1.6 - .5, 3, wv * 1.6); c.stroke(); } }
    c.restore();
  }
  function paintRobot(c, b, o) {
    /* draws at origin, facing +x; units = inches */
    var hl = b.l / 2, hw = b.w / 2, fs = b.frame || 'box', i, q;
    if (b.glow !== 'none' && !o.noglow) {
      var gc = b.glow === 'gold' ? '244,185,66' : b.glow === 'cyan' ? '60,220,255' : b.glow === 'magenta' ? '255,70,200' : b.glow === 'alliance' ? (o.team === 'blue' ? '42,99,199' : '200,49,44') : b.glow === 'custom' ? [parseInt(b.glowColor.slice(1, 3), 16), parseInt(b.glowColor.slice(3, 5), 16), parseInt(b.glowColor.slice(5, 7), 16)].join(',') : null;
      if (!gc) { gc = 'hsl'; }
      var gg = c.createRadialGradient(0, 0, hl * .5, 0, 0, hl + 9), base = gc === 'hsl' ? 'hsla(' + ((o.t * 90) % 360) + ',90%,60%,' : 'rgba(' + gc + ',';
      gg.addColorStop(0, base + '.55)'); gg.addColorStop(1, base + '0)'); c.fillStyle = gg; c.beginPath(); c.arc(0, 0, hl + 9, 0, 7); c.fill();
    }
    var poly = framePoly(hl, hw, fs, 0);
    if (!o.noshadow) { c.save(); c.translate(1, 1.4); polyPath(c, poly); c.fillStyle = 'rgba(0,0,0,.25)'; c.fill(); c.restore(); }
    polyPath(c, poly); c.fillStyle = b.body; c.fill();
    c.save(); polyPath(c, poly); c.clip();
    c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(-hl, -hw, hl * 2, 2.2);
    var pc = b.patColor || '#ffffff';
    if (b.pattern === 'stripes') { c.fillStyle = pc; c.globalAlpha = .35; c.fillRect(-hl, -1.7, hl * 2, 1); c.fillRect(-hl, .7, hl * 2, 1); c.globalAlpha = 1; }
    else if (b.pattern === 'racing') { c.fillStyle = pc; c.globalAlpha = .5; c.fillRect(-hl, -2.2, hl * 2, 1.5); c.fillRect(-hl, .7, hl * 2, 1.5); c.globalAlpha = 1; }
    else if (b.pattern === 'checker') { c.fillStyle = pc; c.globalAlpha = .3; for (var cx = -hl; cx < hl; cx += 2) for (var cy = -hw; cy < hw; cy += 2) if (((cx + hl) / 2 + (cy + hw) / 2) % 2 < 1) c.fillRect(cx, cy, 2, 2); c.globalAlpha = 1; }
    else if (b.pattern === 'chevron') { c.strokeStyle = pc; c.globalAlpha = .4; c.lineWidth = 1; for (q = -hl; q < hl; q += 3.2) { c.beginPath(); c.moveTo(q, -hw); c.lineTo(q + 2.4, 0); c.lineTo(q, hw); c.stroke(); } c.globalAlpha = 1; }
    else if (b.pattern === 'dots') { c.fillStyle = pc; c.globalAlpha = .35; for (var dx = -hl + 1.5; dx < hl; dx += 3) for (var dy = -hw + 1.5; dy < hw; dy += 3) { c.beginPath(); c.arc(dx, dy, .6, 0, 7); c.fill(); } c.globalAlpha = 1; }
    else if (b.pattern === 'carbon') { c.strokeStyle = pc; c.globalAlpha = .18; c.lineWidth = .45; for (q = -hl - hw; q < hl + hw; q += 1.3) { c.beginPath(); c.moveTo(q, -hw); c.lineTo(q + hw * 2, hw); c.stroke(); c.beginPath(); c.moveTo(q, hw); c.lineTo(q + hw * 2, -hw); c.stroke(); } c.globalAlpha = 1; }
    c.restore();
    c.fillStyle = b.body2 || '#3a3d44'; c.globalAlpha = .75; c.fillRect(-hl + 3.2, -hw + 3.4, hl * 2 - 11.5, hw * 2 - 6.8); c.globalAlpha = 1;
    var ws = b.wheelSize || 3.5, wl = ws * 1.257, wh = ws * 1.2;
    var wy = [[-hl - .6, -hw - .7], [-hl - .6, hw - wh + .7], [hl - wl + .6, -hw - .7], [hl - wl + .6, hw - wh + .7]];
    wy.forEach(function (p) {
      c.fillStyle = b.wheel; c.fillRect(p[0], p[1], wl, wh); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = .35;
      if (b.dt === 'mecanum') for (var q = 0; q < 4; q++) { c.beginPath(); c.moveTo(p[0] + q * wl / 4, p[1]); c.lineTo(p[0] + q * wl / 4 + 1, p[1] + wh); c.stroke(); }
      else if (b.dt === 'swerve') { c.fillStyle = b.accent; c.beginPath(); c.arc(p[0] + wl / 2, p[1] + wh / 2, 1.1, 0, 7); c.fill(); }
      else { c.beginPath(); c.moveTo(p[0], p[1] + wh / 2); c.lineTo(p[0] + wl, p[1] + wh / 2); c.stroke(); }
    });
    if (b.skirts) { c.fillStyle = 'rgba(15,15,18,.85)'; c.fillRect(-hl + 4, -hw - .3, hl * 2 - 9, .9); c.fillRect(-hl + 4, hw - .6, hl * 2 - 9, .9); }
    if (b.odo) { c.fillStyle = '#c9ccd2'; c.beginPath(); c.arc(-hl + 6.4, -hw + 2.6, 1, 0, 7); c.arc(-hl + 6.4, hw - 2.6, 1, 0, 7); c.arc(-hl + 4, 0, 1, 0, 7); c.fill(); }
    var bc = b.bumperCol === 'custom' ? b.bumperColor : (o.team === 'blue' ? COL.blue : COL.red), bt = b.bumperH === 'low' ? 1 : b.bumperH === 'tall' ? 2 : 1.5;
    polyPath(c, framePoly(hl, hw, fs, .7)); c.strokeStyle = bc; c.lineWidth = bt; c.stroke();
    if (b.stripes) { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = .4; c.setLineDash([2, 2]); c.stroke(); c.setLineDash([]); }
    /* intake */
    var iw = Math.min(b.iw, b.w - 1.5), it = b.intakeType || 'roller'; c.fillStyle = b.roller;
    if (it === 'wheels') { c.beginPath(); c.arc(hl - 1.6, -iw / 2 + 1.2, 1.4, 0, 7); c.arc(hl - 1.6, iw / 2 - 1.2, 1.4, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(hl - 2.6, -iw / 2 + 2.4, 2.2, iw - 4.8); }
    else if (it === 'flap') { c.fillRect(hl - 2.8, -iw / 2, 2.4, iw); c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = .35; for (q = 0; q < iw; q += 1.4) { c.beginPath(); c.moveTo(hl - 2.8, -iw / 2 + q); c.lineTo(hl - .4, -iw / 2 + q); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(hl - .8, -iw / 2, .8, iw); }
    else if (it === 'brush') { c.fillRect(hl - 2.8, -iw / 2, 1.2, iw); c.strokeStyle = b.roller; c.lineWidth = .35; for (q = 0; q < iw; q += .7) { c.beginPath(); c.moveTo(hl - 1.6, -iw / 2 + q); c.lineTo(hl + .4, -iw / 2 + q + (q % 1.4 ? .3 : -.3)); c.stroke(); } }
    else { c.fillRect(hl - 2.8, -iw / 2, 2.4, iw); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .3; for (var q2 = 0; q2 < iw / 2; q2++) { c.beginPath(); c.moveTo(hl - 2.8, -iw / 2 + .6 + q2 * 2); c.lineTo(hl - .4, -iw / 2 + .6 + q2 * 2); c.stroke(); } }
    if (b.guards) { c.fillStyle = 'rgba(30,30,34,.85)'; c.fillRect(hl - 3, -iw / 2 - 1, 3.4, .8); c.fillRect(hl - 3, iw / 2 + .2, 3.4, .8); }
    /* electronics */
    c.fillStyle = b.hubCol || '#9b1c1c'; c.fillRect(-hl * .5 - 2, hw * .2, 4.4, 3.2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(-hl * .5 - 1.4, hw * .2 + .5, 1, 1);
    c.fillStyle = b.batCol || '#1a1b1d'; c.fillRect(-hl * .5 - 1.6, -hw * .55 - 1.6, 3.6, 2.4);
    if (b.wires !== false) { c.strokeStyle = b.wireCol || '#ffd23f'; c.lineWidth = .35; c.beginPath(); c.moveTo(-hl * .5, hw * .2); c.bezierCurveTo(-hl * .5 - 3, hw * .05, -hl * .5 - 3, -hw * .3, -hl * .5, -hw * .55 + .6); c.stroke(); }
    /* shooter */
    var sx = b.back ? -hl + 4 : -1.5, fr = (b.flySize || 2.7) * .8 + .1, fcol = b.flyAuto === false ? (b.flyCol || b.accent) : b.accent, ys = b.dual ? [-2.3, 2.3] : [0];
    ys.forEach(function (yy) { c.fillStyle = '#3b3e44'; c.beginPath(); c.arc(sx, yy, fr + 1.1, 0, 7); c.fill(); c.fillStyle = fcol; c.beginPath(); c.arc(sx, yy, fr, 0, 7); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(sx, yy, .7, 0, 7); c.fill(); });
    var ta = b.turret ? (o.turret || 0) : (b.back ? Math.PI : 0), bl = (b.barrel === 'long' ? 7.2 : b.barrel === 'short' ? 3.8 : 5.2) + (b.lh > 18 ? 1 : 0);
    c.save(); c.translate(sx, 0); c.rotate(ta); c.fillStyle = '#16171a'; c.fillRect(0, -1, bl, 2); c.fillStyle = fcol; c.fillRect(bl - .8, -1.1, 1.1, 2.2); c.restore();
    if (b.turret) { c.strokeStyle = fcol; c.lineWidth = .4; c.beginPath(); c.arc(sx, 0, fr + 1.7, 0, 7); c.stroke(); }
    if (b.lime && b.cam) { c.fillStyle = b.camCol || '#1d4ed8'; c.fillRect(hl - 6.4, -2.2, 2.4, 4.4); c.fillStyle = '#9ecbff'; c.beginPath(); c.arc(hl - 4, 0, .9, 0, 7); c.fill(); if (b.ledRing) { c.strokeStyle = '#7dff9b'; c.lineWidth = .35; c.beginPath(); c.arc(hl - 4, 0, 1.5, 0, 7); c.stroke(); } }
    if (b.sensor) { c.fillStyle = '#24c0ff'; c.beginPath(); c.arc(hl - 3.4, -hw + 1.6, .7, 0, 7); c.arc(hl - 3.4, hw - 1.6, .7, 0, 7); c.fill(); }
    if (b.spoiler) { c.fillStyle = 'rgba(20,20,24,.9)'; c.fillRect(-hl - 1.4, -hw + 1.5, 1.9, hw * 2 - 3); c.fillStyle = b.accent; c.fillRect(-hl - 1.4, -hw + 1.5, .5, hw * 2 - 3); }
    if (b.antenna) { c.fillStyle = '#222'; c.beginPath(); c.arc(-hl + 1.6, -hw + 1.6, .6, 0, 7); c.fill(); c.fillStyle = b.flagColor || '#e8c14b'; c.beginPath(); c.moveTo(-hl + 1.6, -hw + 1.6); c.lineTo(-hl - 1.2, -hw + .3); c.lineTo(-hl - .4, -hw + 2.4); c.fill(); }
    /* decal */
    var dp = b.decalPos === 'front' ? hl - 9 : b.decalPos === 'centre' ? 0 : -hl + 6.2;
    c.save(); c.translate(dp, 0); decalDraw(c, b.decal, b.decalAuto === false ? (b.decalCol || b.accent) : b.accent, b.body, b.decalSize || 1); c.restore();
    var held = o.held || [];
    for (i = 0; i < held.length; i++) { c.fillStyle = held[i] === 'p' ? '#f4d03f' : held[i] === 'r' ? '#e0463f' : '#3f7be0'; c.beginPath(); c.arc(1.5 + (i % 2) * 3.8, -2 + Math.floor(i / 2) * 4, 1.6, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = .3; c.stroke(); }
    if (b.light !== false && !o.noLight) {
      var lc = lightColors(b, held.length), lx = b.lightPos === 'front' ? hl - 7.6 : b.lightPos === 'rear' ? -hl + 1.5 : -hl * .1, st = b.lightStyle || 'bar', blink = held.length >= b.cap && b.lightFlash !== 'off' ? (Math.sin((o.t || 0) * 14) > -.2 ? 1 : .35) : 1;
      c.save(); c.globalAlpha = blink;
      lc.forEach(function (col, k) {
        if (!col) return; var px, py;
        if (st === 'ring') { var an = k * Math.PI / 2 + Math.PI / 4; px = lx + Math.cos(an) * 2.6; py = Math.sin(an) * 2.6; }
        else if (st === 'tower') { px = lx + (k - 1.5) * .9; py = hw - 2.4 - (k * .1); }
        else if (st === 'dots') { px = lx + (k % 2) * 1.8 - .9; py = Math.floor(k / 2) * 1.8 - .9; }
        else { px = lx; py = (k - 1.5) * 2.2; }
        c.fillStyle = col; c.beginPath(); c.arc(px, py, st === 'tower' ? .9 : .85, 0, 7); c.fill();
        if (col !== b.lightOff) { var gl = c.createRadialGradient(px, py, .2, px, py, 2.6 + (b.lightBright || 7) * .12); gl.addColorStop(0, col + 'aa'); gl.addColorStop(1, col + '00'); c.fillStyle = gl; c.beginPath(); c.arc(px, py, 2.6 + (b.lightBright || 7) * .12, 0, 7); c.fill(); }
      });
      c.restore();
    }
    c.fillStyle = bc; c.beginPath(); c.moveTo(hl - 6.4, -1.4 - 3); c.lineTo(hl - 4.6, -3); c.lineTo(hl - 6.4, -1.6 - 1.2); c.fill();
  }
  function ballDraw(c, x, y, t, lift) {
    var r = t === 'p' ? 1.45 : 1.85, col = t === 'p' ? '#f4d03f' : t === 'r' ? '#e0463f' : '#3f7be0';
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(x + .4, y + .6, r, r * .8, 0, 0, 7); c.fill();
    var g = c.createRadialGradient(x - r * .35, y - (lift || 0) - r * .35, .2, x, y - (lift || 0), r); g.addColorStop(0, '#fff'); g.addColorStop(.25, col); g.addColorStop(1, t === 'p' ? '#b8921a' : '#222');
    c.fillStyle = g; c.beginPath(); c.arc(x, y - (lift || 0), r, 0, 7); c.fill();
  }
  function drawField() {
    var i, j; ctx.fillStyle = '#e9e4d6'; ctx.fillRect(-M, -M, SZ, SZ);
    ctx.fillStyle = 'rgba(200,49,44,.16)'; ctx.fillRect(-M, 23.5, M, 97); ctx.fillStyle = 'rgba(42,99,199,.16)'; ctx.fillRect(F, 23.5, M, 97);
    ctx.strokeStyle = COL.red; ctx.lineWidth = .8; ctx.strokeRect(-M + .4, 23.9, M - .4, 96.2); ctx.strokeStyle = COL.blue; ctx.strokeRect(F, 23.9, M - .4, 96.2);
    ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.font = '600 3.2px Outfit,sans-serif'; ctx.textAlign = 'center';
    ctx.save(); ctx.translate(-M / 2 - 1, 72); ctx.rotate(-Math.PI / 2); ctx.fillText('RED ALLIANCE AREA', 0, 0); ctx.restore();
    ctx.save(); ctx.translate(F + M / 2 + 1, 72); ctx.rotate(Math.PI / 2); ctx.fillText('BLUE ALLIANCE AREA', 0, 0); ctx.restore();
    for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) { ctx.fillStyle = (i + j) % 2 ? '#8e9296' : '#9a9ea2'; ctx.fillRect(i * 24, j * 24, 24, 24); }
    ctx.fillStyle = 'rgba(200,49,44,.06)'; ctx.fillRect(0, 0, 72, F); ctx.fillStyle = 'rgba(42,99,199,.06)'; ctx.fillRect(72, 0, 72, F);
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = .3; ctx.setLineDash([1.2, 1]); for (i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * 24, 0); ctx.lineTo(i * 24, F); ctx.moveTo(0, i * 24); ctx.lineTo(F, i * 24); ctx.stroke(); } ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.font = '600 3.4px Outfit,sans-serif';
    'ABCDEF'.split('').forEach(function (c, k) { ctx.fillText(c, k * 24 + 12, F + 5.6); });
    for (i = 0; i < 6; i++) ctx.fillText(String(6 - i), -4.2, i * 24 + 13);
    ['red', 'blue'].forEach(function (tm) {
      var z = LZ[tm]; ctx.fillStyle = tm === 'red' ? 'rgba(200,49,44,.28)' : 'rgba(42,99,199,.3)'; ctx.fillRect(z.x, z.y, z.w, z.h);
      ctx.strokeStyle = COL[tm]; ctx.lineWidth = 1.1; ctx.beginPath(); if (tm === 'red') { ctx.moveTo(0, z.y + .5); ctx.lineTo(z.w - .5, z.y + .5); ctx.lineTo(z.w - .5, z.y + z.h - .5); ctx.lineTo(0, z.y + z.h - .5); } else { ctx.moveTo(F, z.y + .5); ctx.lineTo(z.x + .5, z.y + .5); ctx.lineTo(z.x + .5, z.y + z.h - .5); ctx.lineTo(F, z.y + z.h - .5); } ctx.stroke();
      ctx.save(); ctx.translate(z.x + z.w / 2 + (tm === 'red' ? 0 : 0), z.y + z.h / 2); ctx.rotate(tm === 'red' ? -Math.PI / 2 : Math.PI / 2); ctx.fillStyle = '#fff'; ctx.font = '600 2.7px Outfit,sans-serif'; ctx.fillText('LOADING ZONE', 0, 1); ctx.restore();
      var g = GD[tm]; ctx.fillStyle = COL[tm]; ctx.fillRect(g.x, tm === 'red' ? g.y + g.h - 1.2 : g.y, g.w, 1.2);
      ctx.fillStyle = 'rgba(94,160,72,.5)'; ctx.fillRect(g.x, g.y, g.w, g.h - (tm === 'red' ? 1.2 : 0));
      ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = '600 2.6px Outfit,sans-serif'; ctx.fillText('GARDEN', g.x + g.w / 2, tm === 'red' ? g.y - 1.2 : g.y + g.h + 3.4);
      var s0 = G.stock[tm]; for (var q = 0; q < s0; q++) ballDraw(ctx, tm === 'red' ? -6 : F + 6, tm === 'red' ? 62 + q * 5 : 82 - q * 5, nectarOf(tm), 0);
    });
    ctx.fillStyle = '#44484c'; ctx.fillRect(-1.2, 0, 1.2, F); ctx.fillRect(F, 0, 1.2, F); ctx.fillRect(-1.2, -1.2, F + 2.4, 1.2); ctx.fillRect(-1.2, F, F + 2.4, 1.2);
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.font = '700 3.4px Outfit,sans-serif'; ctx.fillText('REAR WALL', 72, -3.4); ctx.fillText('AUDIENCE', 72, F + 10.6);
  }
  function drawFlower(f, idx) {
    var d = G.fl[idx], tot = d.p + d.r + d.b, ix = f.x < 10 ? 1 : f.x > 134 ? -1 : 0, iy = f.y < 10 ? 1 : f.y > 134 ? -1 : 0, cx = f.x + ix * 3.2, cy = f.y + iy * 3.2;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(cx + .8, cy + 1, 7.2, 0, 7); ctx.fill();
    for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; ctx.fillStyle = k % 2 ? '#f08fb5' : '#f6b5cf'; ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 5.6, cy + Math.sin(a) * 5.6, 3, 1.9, a, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#4c5a2a'; ctx.beginPath(); ctx.arc(f.x, f.y, 2.6, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a3a52'; ctx.beginPath(); ctx.arc(cx, cy, 4.8, 0, 7); ctx.fill(); ctx.fillStyle = '#f7e08a'; ctx.beginPath(); ctx.arc(cx, cy, 3.8, 0, 7); ctx.fill();
    var list = []; for (var i = 0; i < d.p; i++) list.push('p'); for (i = 0; i < d.r; i++) list.push('r'); for (i = 0; i < d.b; i++) list.push('b');
    list.slice(0, 7).forEach(function (t, q) { var a = q * 2.4, rr = q === 0 ? 0 : 2.1; ballDraw(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, t, 0); });
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#7a3a52'; ctx.lineWidth = .5; ctx.font = '700 3.4px Outfit,sans-serif'; var lx = f.x + (f.x < 20 ? 12 : f.x > 124 ? -12 : 0), ly = f.y + (f.y < 20 ? 11 : f.y > 124 ? -9 : 0); ctx.strokeText(tot + '/7', lx, ly + 1.2); ctx.fillText(tot + '/7', lx, ly + 1.2);
  }
  function cellBox(h, end) {
    var up = h.up === end, x = h.x, top = end === 'top', y0 = top ? CT : 76, y1 = top ? 64 : CB, out = top ? y0 : y1;
    var lift = up ? 1.5 + (h.flip || 0) * 1.5 : 0;
    ctx.fillStyle = 'rgba(0,0,0,' + (up ? .28 : .14) + ')'; ctx.fillRect(x - 10 + lift, y0 + lift, 20, y1 - y0);
    ctx.fillStyle = up ? '#f2f2f2' : '#bcbcbc'; ctx.beginPath();
    if (top) { ctx.moveTo(x - 10, y0 + 5); ctx.lineTo(x - 6, y0); ctx.lineTo(x + 6, y0); ctx.lineTo(x + 10, y0 + 5); ctx.lineTo(x + 10, y1); ctx.lineTo(x - 10, y1); }
    else { ctx.moveTo(x - 10, y0); ctx.lineTo(x + 10, y0); ctx.lineTo(x + 10, y1 - 5); ctx.lineTo(x + 6, y1); ctx.lineTo(x - 6, y1); ctx.lineTo(x - 10, y1 - 5); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = h.team === 'red' ? COL.red : COL.blue; ctx.lineWidth = up ? 1.1 : .7; ctx.stroke();
    ctx.fillStyle = up ? 'rgba(244,185,66,.5)' : 'rgba(0,0,0,.08)'; ctx.fillRect(x - 8, top ? y0 + 6 : y0 + 1, 16, 8);
    var list = h.cells[end]; list.slice(0, 8).forEach(function (t, q) { ballDraw(ctx, x - 6.2 + (q % 4) * 4.2, (top ? y0 + 8.4 : y0 + 5) + Math.floor(q / 4) * 3.8, t, 0); });
    if (list.length) { ctx.fillStyle = '#2b2522'; ctx.font = '700 3.2px Outfit,sans-serif'; ctx.fillText(String(list.length), x, top ? y1 - 1.6 : y0 + 5.4 + (list.length > 4 ? 3 : 0) + 8); }
  }
  function drawHive(h) {
    var w = wt(h.cells[h.up]), pct = clamp(w / h.thr, 0, 1), x = h.x;
    ctx.fillStyle = '#6a6f75'; ctx.fillRect(x - 3.5, 64, 7, 12); ctx.fillStyle = '#f4b942'; ctx.fillRect(x - 3.5, 69.4, 7, 1.2);
    cellBox(h, 'top'); cellBox(h, 'bottom');
    var mx = h.team === 'red' ? 41 : 100; ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(mx, 52, 3, 30); ctx.fillStyle = pct > .8 ? '#e0463f' : '#4aa34a'; ctx.fillRect(mx, 52 + 30 * (1 - pct), 3, 30 * pct);
    ctx.fillStyle = '#fff'; ctx.font = '600 2.6px Outfit,sans-serif'; ctx.fillText(w.toFixed(1), mx + 1.5, 50.4); ctx.fillText('/' + h.thr.toFixed(1), mx + 1.5, 85.2);
  }
  function drawFrame() {
    RAILS.forEach(function (q) { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(q[0] + .8, q[1] + .8, q[2], q[3]); ctx.fillStyle = '#d7d9dc'; ctx.fillRect(q[0], q[1], q[2], q[3]); ctx.strokeStyle = '#7a7e84'; ctx.lineWidth = .3; ctx.strokeRect(q[0], q[1], q[2], q[3]); });
    ctx.fillStyle = '#f4b942'; ctx.fillRect(48, 68.6, 48, 2.8); ctx.fillStyle = '#2b2522'; ctx.font = '700 2px Outfit,sans-serif'; ctx.fillText('BIOBUZZ', 72, 70.6);
  }
  function drawRobot(r) {
    ctx.save(); ctx.translate(r.x, r.y);
    if (r.human) { ctx.strokeStyle = 'rgba(244,185,66,' + (.5 + .4 * Math.sin(G.t * 6)) + ')'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(0, 0, r.rad + 3.5, 0, 7); ctx.stroke(); }
    ctx.rotate(r.a);
    var tt = 0; if (r.b.turret) { var tp = r.human || r.tgt >= 0 ? targetPos(r) : null; if (tp) tt = angDiff(Math.atan2(tp.y - r.y, tp.x - r.x), r.a); }
    paintRobot(ctx, r.b, { team: r.team, held: r.held, t: G.t + r.hue / 90, turret: tt });
    ctx.restore();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = .7; ctx.font = '700 3.4px Outfit,sans-serif'; var ny = r.y - ext(r).ey - 2.4; ctx.strokeText(r.num, r.x, ny); ctx.fillText(r.num, r.x, ny);
  }
  function draw() {
    ctx.setTransform(S, 0, 0, S, M * S, M * S); ctx.textAlign = 'center'; ctx.clearRect(-M, -M, SZ, SZ);
    drawField(); drawFrame(); FL.forEach(drawFlower); drawHive(G.hives.red); drawHive(G.hives.blue);
    G.balls.forEach(function (b) { ballDraw(ctx, b.x, b.y, b.t, b.z || 0); });
    G.robots.forEach(drawRobot);
    G.shots.forEach(function (s) { var p = s.t / s.dur, x = s.x0 + (s.x1 - s.x0) * p, y = s.y0 + (s.y1 - s.y0) * p, lift = 4 * (s.arc || 8) * p * (1 - p) * .5; ballDraw(ctx, x, y, s.type, lift); });
    G.fx.forEach(function (f) {
      if (f.txt) { ctx.globalAlpha = clamp(f.l, 0, 1); ctx.fillStyle = f.col; ctx.strokeStyle = '#fff'; ctx.lineWidth = .8; ctx.font = '700 4.4px Outfit,sans-serif'; ctx.strokeText(f.txt, f.x, f.y); ctx.fillText(f.txt, f.x, f.y); ctx.globalAlpha = 1; }
      else { ctx.globalAlpha = clamp(f.l * 2, 0, 1); ctx.fillStyle = f.col; var q = f.big ? 2 : 1; ctx.fillRect(f.x, f.y, q, q); ctx.globalAlpha = 1; }
    });
    if (G.phase === 'trans') { ctx.fillStyle = 'rgba(30,25,20,.55)'; ctx.fillRect(0, 60, F, 24); ctx.fillStyle = '#fff'; ctx.font = '700 9px Outfit,sans-serif'; ctx.fillText('TRANSITION — GET READY', 72, 76); }
  }
  function hud() {
    if (!G) return;
    var rt = tally('red'), bt = tally('blue'); $('sr').textContent = rt.total; $('sb').textContent = bt.total;
    var T = G.T, ph = G.phase, rem = Math.max(0, ph === 'auto' ? T.auto - G.t : ph === 'trans' ? T.auto + T.trans - G.t : G.total - G.t);
    $('clk').textContent = fmt(rem); $('ph').textContent = ph === 'auto' ? 'AUTONOMOUS' : ph === 'trans' ? 'TRANSITION' : ph === 'tele' ? (G.nectarOn ? 'TELEOP · NECTAR LIVE' : 'TELEOP') : ph === 'settle' ? 'SCORING' : 'FINAL';
    var rf = $('g-ref'), pn = $('g-pin'); if (rf) { if (G.refMsg && G.t < G.refMsg.until) { rf.textContent = G.refMsg.text; rf.className = 'g-ref show ' + G.refMsg.kind + ' ' + G.refMsg.team; } else rf.className = 'g-ref'; }
    if (pn) { pn.textContent = G.refNote || ''; pn.className = 'g-pin' + (G.refNote ? ' show' : ''); }
    var me = G.me, cap = me.b.cap; $('g-held').innerHTML = 'Carrying ' + [0, 1, 2, 3].slice(0, cap).map(function (i) { var t = me.held[i]; return '<i class="bd ' + (t || 'e') + '"></i>'; }).join('') + ' ' + me.held.length + '/' + cap;
    $('g-tgt').textContent = 'Target: ' + ['HIVE cell', 'Nearest FLOWER', 'Your GARDEN'][me.tgt] + ' · Aim assist ' + (opts.assist && (me.b.lime || me.b.turret) ? 'on' : 'off');
  }

  /* ================= 3D VIEW (Three.js, optional) ================= */
  var T3 = null, camMode = 'overview', lastMode = 'full', playing = false;
  var CAMS = ['overview', 'follow', 'top'];
  function initThree() {
    if (typeof THREE === 'undefined') return false;
    var host = $('view3d'); if (!host) return false;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
    host.appendChild(renderer.domElement);
    var scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e1116); scene.fog = new THREE.Fog(0x0e1116, 230, 620);
    var camera = new THREE.PerspectiveCamera(42, 1.6, 1, 900);
    scene.add(new THREE.HemisphereLight(0xdfe8f5, 0x20242b, .22)); scene.environment = makeEnv(renderer);
    var sun = new THREE.DirectionalLight(0xfff4e4, .95); sun.position.set(60, 170, 80); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 3;
    var sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 400; sun.shadow.bias = -.0004; scene.add(sun);
    T3 = { ax: new THREE.Vector3(), dq: new THREE.Quaternion(), renderer: renderer, scene: scene, camera: camera, host: host, pool: { p: [], r: [], b: [] }, robots: {}, camPos: new THREE.Vector3(0, 120, 140), camLook: new THREE.Vector3(0, 0, 4), pops: [] };
    T3.gP = new THREE.SphereGeometry(1.45, 28, 20); T3.gN = new THREE.SphereGeometry(1.85, 28, 20);
    T3.mat = { p: ballMat('#f2cb2e', .5), r: ballMat('#d93a34', .38), b: ballMat('#2f6fdc', .38) };
    buildWorld(); buildDecor(); resize3d(); addEventListener('resize', resize3d);
    return true;
  }

  /* ---- realistic materials ---- */
  function noiseCanvas(w, h, base, amp, speck) {
    var cv2 = document.createElement('canvas'); cv2.width = w; cv2.height = h; var g = cv2.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, w, h);
    var im = g.getImageData(0, 0, w, h), d = im.data, i, v; for (i = 0; i < d.length; i += 4) { v = (Math.random() - .5) * amp; d[i] += v; d[i + 1] += v; d[i + 2] += v; } g.putImageData(im, 0, 0);
    if (speck) for (i = 0; i < speck; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
    return cv2;
  }
  function ballMat(col, rough) {
    var c2 = document.createElement('canvas'); c2.width = 512; c2.height = 256; var g = c2.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke(); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 256); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.16)'; for (var y = 16; y < 256; y += 24) for (var x = (y / 24) % 2 ? 6 : 18; x < 512; x += 24) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
    var t = new THREE.CanvasTexture(c2); t.anisotropy = 4;
    return new THREE.MeshPhysicalMaterial({ map: t, roughness: rough, metalness: 0, clearcoat: .5, clearcoatRoughness: .3 });
  }
  function makeEnv(renderer) {
    var es = new THREE.Scene();
    var dg = new THREE.SphereGeometry(100, 32, 16), pos = dg.attributes.position, cols = [], q = new THREE.Color();
    for (var vi = 0; vi < pos.count; vi++) { var hh = pos.getY(vi) / 100 * .5 + .5, k2 = Math.pow(Math.max(0, hh - .3) / .7, 1.2); q.setRGB(.06 + .34 * k2, .065 + .36 * k2, .08 + .4 * k2); cols.push(q.r, q.g, q.b); }
    dg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); es.add(new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    [[-45, 80, -30], [45, 80, -30], [-45, 80, 35], [45, 80, 35], [0, 85, 0]].forEach(function (q) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(44, 12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.material.color.setRGB(2.6, 2.6, 2.5); m.position.set(q[0], q[1], q[2]); m.rotation.x = Math.PI / 2; es.add(m);
    });
    var pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(es, .03).texture; pm.dispose(); return tex;
  }
  function resize3d() {
    if (!T3) return; var w = T3.host.clientWidth, h = T3.host.clientHeight; if (!w || !h) return;
    T3.renderer.setSize(w, h); T3.camera.aspect = w / h; T3.camera.updateProjectionMatrix();
  }
  function floorTexture() {
    var ppi = 6, W = 252 * ppi, H = 190 * ppi, c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    function X(x) { return (x + 126) * ppi; } function Z(z) { return (z + 95) * ppi; }
    g.drawImage(noiseCanvas(W / 2, H / 2, '#1b222c', 22, 40000), 0, 0, W, H);
    var a, b;
    g.drawImage(noiseCanvas(144 * ppi / 2, 144 * ppi / 2, '#3c4046', 30, 60000), X(-72), Z(-72), 144 * ppi, 144 * ppi);
    for (a = 0; a < 6; a++) for (b = 0; b < 6; b++) { g.fillStyle = 'rgba(' + ((a * 7 + b * 13) % 3 ? '255,255,255,.012' : '0,0,0,.05') + ')'; g.fillRect(X(-72 + a * 24), Z(-72 + b * 24), 24 * ppi, 24 * ppi); }
    for (var sc2 = 0; sc2 < 160; sc2++) { g.strokeStyle = Math.random() < .6 ? 'rgba(15,15,16,.10)' : 'rgba(200,205,210,.06)'; g.lineWidth = .6 + Math.random() * 2.4; var sx = X(-72) + Math.random() * 144 * ppi, sy = Z(-72) + Math.random() * 144 * ppi, an = Math.random() * 3.14, ln = 20 + Math.random() * 120; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(an) * ln, sy + Math.sin(an) * ln); g.stroke(); }
    for (var pass = 0; pass < 2; pass++) { g.strokeStyle = pass ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.65)'; g.lineWidth = pass ? 1 : 2.6; for (a = 0; a <= 6; a++) { var o2 = pass ? 2 : 0; g.beginPath(); g.moveTo(X(-72 + a * 24) + o2, Z(-72)); g.lineTo(X(-72 + a * 24) + o2, Z(72)); g.moveTo(X(-72), Z(-72 + a * 24) + o2); g.lineTo(X(72), Z(-72 + a * 24) + o2); g.stroke(); } }
    function rect(x0, z0, x1, z1, col, fill) { if (fill) { g.fillStyle = fill; g.fillRect(X(x0), Z(z0), (x1 - x0) * ppi, (z1 - z0) * ppi); } g.strokeStyle = col; g.lineWidth = ppi; g.strokeRect(X(x0) + ppi / 2, Z(z0) + ppi / 2, (x1 - x0) * ppi - ppi, (z1 - z0) * ppi - ppi); }
    rect(-126, -48.5, -72, 48.5, '#d23a32', 'rgba(210,58,50,.14)'); rect(72, -48.5, 126, 48.5, '#3b6fd6', 'rgba(59,111,214,.14)');
    g.fillStyle = 'rgba(210,58,50,.35)'; g.fillRect(X(-72), Z(-48), 11 * ppi, 24 * ppi); g.fillStyle = 'rgba(59,111,214,.35)'; g.fillRect(X(61), Z(24), 11 * ppi, 24 * ppi);
    g.strokeStyle = '#d23a32'; g.lineWidth = ppi; g.beginPath(); g.moveTo(X(-72), Z(-47.5)); g.lineTo(X(-60.5), Z(-47.5)); g.lineTo(X(-60.5), Z(-24.5)); g.lineTo(X(-72), Z(-24.5)); g.stroke();
    g.strokeStyle = '#3b6fd6'; g.beginPath(); g.moveTo(X(72), Z(47.5)); g.lineTo(X(60.5), Z(47.5)); g.lineTo(X(60.5), Z(24.5)); g.lineTo(X(72), Z(24.5)); g.stroke();
    g.fillStyle = '#d23a32'; g.fillRect(X(-72), Z(68), 24 * ppi, ppi); g.fillStyle = '#3b6fd6'; g.fillRect(X(48), Z(-69), 24 * ppi, ppi);
    var t = new THREE.CanvasTexture(c); t.anisotropy = 16; return t;
  }
  function glassMat(col, op) { return new THREE.MeshPhysicalMaterial({ color: col, transparent: true, opacity: op, roughness: .06, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false }); }
  function box(w, h, d, mat, x, y, z, shadow) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (shadow !== false) { m.castShadow = true; m.receiveShadow = true; } return m; }
  function cyl(r1, r2, h, seg, mat) { var m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.castShadow = true; return m; }
  function buildWorld() {
    var s = T3.scene, floor = new THREE.Mesh(new THREE.PlaneGeometry(252, 190), (function () { var ft = floorTexture(); return new THREE.MeshStandardMaterial({ map: ft, bumpMap: ft, bumpScale: .6, roughness: .88, metalness: 0 }); })()); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
    var rail = new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: .32, metalness: .9 }), railR = new THREE.MeshStandardMaterial({ color: 0xc8312c, roughness: .6 }), railB = new THREE.MeshStandardMaterial({ color: 0x2a63c7, roughness: .6 }), gl = glassMat(0xe9f2f4, .14);
    s.add(box(148, 3, 2.6, rail, 0, 1.5, -73.3), box(148, 3, 2.6, rail, 0, 1.5, 73.3), box(2.6, 3, 144, railR, -73.3, 1.5, 0), box(2.6, 3, 144, railB, 73.3, 1.5, 0));
    s.add(box(144, 12, .5, gl, 0, 6, -72.4, false), box(144, 12, .5, gl, 0, 6, 72.4, false), box(.5, 12, 144, gl, -72.4, 6, 0, false), box(.5, 12, 144, gl, 72.4, 6, 0, false));
    s.add(box(148, 1, 1, rail, 0, 12.4, -73.3), box(148, 1, 1, rail, 0, 12.4, 73.3), box(1, 1, 148, rail, -73.3, 12.4, 0), box(1, 1, 148, rail, 73.3, 12.4, 0));

    /* aluminium uprights every 24 in, alliance skirting, outer arena */
    for (var u = -72; u <= 72; u += 24) { s.add(box(1.3, 12.6, 1.3, rail, u, 6.3, -73.1), box(1.3, 12.6, 1.3, rail, u, 6.3, 73.1), box(1.3, 12.6, 1.3, rail, -73.1, 6.3, u), box(1.3, 12.6, 1.3, rail, 73.1, 6.3, u)); }
    var carpet = noiseCanvas(256, 256, '#1b222c', 26, 3000), ct = new THREE.CanvasTexture(carpet); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(70, 70);
    var arena = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ map: ct, bumpMap: ct, bumpScale: .5, roughness: 1 })); arena.rotation.x = -Math.PI / 2; arena.position.y = -.08; arena.receiveShadow = true; s.add(arena);
    var drape = new THREE.MeshStandardMaterial({ color: 0x07080a, roughness: 1 });
    s.add(box(1000, 150, 3, drape, 0, 75, -330, false), box(1000, 150, 3, drape, 0, 75, 330, false), box(3, 150, 700, drape, -400, 75, 0, false), box(3, 150, 700, drape, 400, 75, 0, false));
    /* flowers */
    var green = new THREE.MeshStandardMaterial({ color: 0x9fd05a, roughness: .5 }), purple = new THREE.MeshStandardMaterial({ color: 0x8e3f8f, roughness: .5 }), tube = glassMat(0xbfe08a, .28), post = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });
    T3.flowers = FL.map(function (f) {
      var g = new THREE.Group(), ix = f.x < 10 ? 1 : f.x > 134 ? -1 : 0, iz = f.y < 10 ? 1 : f.y > 134 ? -1 : 0; g.position.set(f.x - 72 + ix * 3.4, 0, f.y - 72 + iz * 3.4);
      var base = cyl(4.4, 4.4, 1.6, 20, post); base.position.y = .8; g.add(base);
      [[22, 1.5], [28, 1.2], [34, 1.2]].forEach(function (q, i) { var rg = cyl(3.9, 3.9, q[1], 24, i === 2 ? purple : green); rg.position.y = q[0]; g.add(rg); });
      for (var k = 0; k < 4; k++) { var a = k * Math.PI / 2 + .6, rod = cyl(.55, .55, 34, 8, green); rod.position.set(Math.cos(a) * 3.5, 17.5, Math.sin(a) * 3.5); g.add(rod); }
      var tb = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 14, 20, 1, true), tube); tb.position.y = 27.5; g.add(tb);
      var capM = purple.clone(), cap = new THREE.Mesh(new THREE.TorusGeometry(3.9, .7, 8, 24), capM); cap.rotation.x = Math.PI / 2; cap.position.y = 35; g.add(cap);
      var sp = []; for (var q2 = 0; q2 < 7; q2++) { var m = new THREE.Mesh(T3.gP, T3.mat.p); m.position.set(q2 % 2 ? 1.2 : -1.2, 22 + Math.floor(q2 / 2) * 3.1, q2 % 2 ? .6 : -.6); m.visible = false; g.add(m); sp.push(m); }
      var dm = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .6 }), rm = new THREE.MeshStandardMaterial({ color: 0x3a3a3f, roughness: .6 });
      var door = ix ? box(.6, 3.2, 4.2, dm, ix * 3.7, 22.4, 0) : box(4.2, 3.2, .6, dm, 0, 22.4, iz * 3.7); g.add(door);
      var ramp = ix ? box(5, .5, 4.2, rm, ix * 6.2, 20.7, 0) : box(4.2, .5, 5, rm, 0, 20.7, iz * 6.2); g.add(ramp);
      var vol = new THREE.Mesh(new THREE.CylinderGeometry(4.1, 4.1, 14, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); vol.position.y = 27.5; g.add(vol);
      s.add(g); return { g: g, sp: sp, cap: capM, vol: vol };
    });
    /* HIVE frame + arms */
    var frameMat = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: .5 }), axle = cyl(1.3, 1.3, 54, 12, new THREE.MeshStandardMaterial({ color: 0x8b8f94, metalness: .5, roughness: .4 }));
    axle.rotation.z = Math.PI / 2; axle.position.set(0, 50, 0); s.add(axle);
    [-24.5, 0, 24.5].forEach(function (x) { [-1, 1].forEach(function (sg) { var len = Math.hypot(50, 22), leg = box(1.8, len, 1.8, frameMat, x, 25, sg * 11); leg.rotation.x = sg * Math.atan2(22, 50); s.add(leg); }); });
    var yel = box(48, 2.4, .4, new THREE.MeshStandardMaterial({ color: 0xf4b942 }), 0, 38, 0, false); s.add(yel);
    T3.hives = {};
    ['red', 'blue'].forEach(function (tm) {
      var col = tm === 'red' ? 0xc8312c : 0x2a63c7, arm = new THREE.Group(); arm.position.set(HX[tm] - 72, 50, 0);
      var bar = box(1.6, 1.6, 34, new THREE.MeshStandardMaterial({ color: 0x9a9ea3 }), 0, 0, 0); arm.add(bar); var cells = {};
      [['top', -16.5], ['bottom', 16.5]].forEach(function (e) {
        var cg = new THREE.Group(); cg.position.set(0, 0, e[1]);
        var body = new THREE.Mesh(new THREE.BoxGeometry(20, 13, 17), glassMat(col, .24)); cg.add(body);
        var ed = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(20, 13, 17)), new THREE.LineBasicMaterial({ color: col })); cg.add(ed);
        var fl = box(20, .6, 17, new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: .55 }), 0, -6.4, 0, false); cg.add(fl);
        var sp = []; for (var k = 0; k < 10; k++) { var m = new THREE.Mesh(T3.gN, T3.mat.b); m.position.set(-6 + (k % 4) * 4, -4.4, (e[0] === 'top' ? -1 : 1) * (-3 + Math.floor(k / 4) * 3.8)); m.visible = false; cg.add(m); sp.push(m); }
        arm.add(cg); cells[e[0]] = { g: cg, sp: sp };
      });
      s.add(arm); T3.hives[tm] = { arm: arm, cells: cells };
    });
    /* nectar trays */
    T3.trays = {};
    ['red', 'blue'].forEach(function (tm) {
      var g = new THREE.Group(); g.position.set(tm === 'red' ? -86 : 86, 0, tm === 'red' ? 6 : -6);
      var tr = box(14, 2, 12, new THREE.MeshStandardMaterial({ color: tm === 'red' ? 0xc8312c : 0x2a63c7, roughness: .5 }), 0, 1, 0); g.add(tr); var sp = [];
      for (var k = 0; k < 5; k++) { var m = new THREE.Mesh(T3.gN, T3.mat[nectarOf(tm)]); m.position.set(-3 + (k % 3) * 3.6, 3.6, -2.6 + Math.floor(k / 3) * 4.6); g.add(m); sp.push(m); }
      s.add(g); T3.trays[tm] = sp;
    });
  }
  function mkRef(x, z, ry) {
    var g = new THREE.Group(), blk = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: .7 }), wht = new THREE.MeshStandardMaterial({ color: 0xf5f3ee, roughness: .7 }), skin = new THREE.MeshStandardMaterial({ color: 0xd9a77c, roughness: .8 });
    var body = cyl(3.1, 3.4, 15, 14, blk); body.position.y = 17; g.add(body);
    for (var i = 0; i < 4; i++) { var st = cyl(3.2, 3.2, 1.7, 14, wht); st.position.y = 12.6 + i * 3.6; g.add(st); }
    var legs = cyl(2.6, 2.8, 10, 12, blk); legs.position.y = 5; g.add(legs);
    var head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 12), skin); head.position.y = 27; head.castShadow = true; g.add(head);
    var cap = cyl(2.8, 2.9, 1.4, 14, blk); cap.position.y = 28.8; g.add(cap);
    var arm = new THREE.Group(); arm.position.set(3.6, 22, 0); var ab = box(1.3, 9, 1.3, blk, 0, 4.5, 0); arm.add(ab);
    var flag = box(.2, 5, 6, new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: .5 }), 0, 10, 3); arm.add(flag); flag.visible = false; g.add(arm);
    g.position.set(x, 0, z); g.rotation.y = ry; T3.scene.add(g); return { g: g, arm: arm, flag: flag };
  }
  function buildDecor() {
    var s = T3.scene, truss = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: .5, metalness: .4 }), tabM = new THREE.MeshStandardMaterial({ color: 0x3a3a3f, roughness: .6 });
    /* scoring table and audience-side barrier */
    s.add(box(100, 7, 4, tabM, 0, 3.5, -86), box(26, 3, 3, truss, -30, 8.5, -86, true), box(26, 3, 3, truss, 30, 8.5, -86, true));
    [-38, 38].forEach(function (x) { var mon = box(10, 6, .8, new THREE.MeshStandardMaterial({ color: 0x15202b, emissive: 0x16324a, roughness: .3 }), x, 11.5, -86.2); s.add(mon); });
    /* corner posts with alliance lights */
    [[-1, -1, 0xc8312c], [-1, 1, 0xc8312c], [1, -1, 0x2a63c7], [1, 1, 0x2a63c7]].forEach(function (q) {
      var p = cyl(1.3, 1.5, 22, 12, truss); p.position.set(q[0] * 76.5, 11, q[1] * 76.5); s.add(p);
      var lm = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), new THREE.MeshStandardMaterial({ color: q[2], emissive: q[2], emissiveIntensity: .6 })); lm.position.set(q[0] * 76.5, 23, q[1] * 76.5); s.add(lm);
    });
    /* alliance stations with drive teams */
    [[-1, 0xc8312c], [1, 0x2a63c7]].forEach(function (a) {
      var tb = box(5, 6, 66, new THREE.MeshStandardMaterial({ color: a[1], roughness: .6 }), a[0] * 92, 3, 0); s.add(tb);
      s.add(box(1.2, 14, 70, glassMat(a[1], .12), a[0] * 88, 7, 0, false));
      for (var i = 0; i < 3; i++) { var pz = -20 + i * 20, pm = new THREE.MeshStandardMaterial({ color: a[1], roughness: .7 }); var bd = cyl(2.3, 2.6, 9, 12, pm); bd.position.set(a[0] * 97.5, 9.5, pz); s.add(bd); var hd = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 10), new THREE.MeshStandardMaterial({ color: 0xd9a77c })); hd.position.set(a[0] * 97.5, 15.5, pz); hd.castShadow = true; s.add(hd); }
    });
    /* audience rows */
    for (var r = 0; r < 3; r++) { var row = box(200, 3, 4, new THREE.MeshStandardMaterial({ color: 0x4a4540 + r * 0x080808, roughness: .9 }), 0, 1.5 + r * 3, 85 + r * 4.5); s.add(row); }
    T3.refs = [mkRef(-60, -80, 0), mkRef(62, -80, 0)];
  }
  var tipFx = [];
  var HALO = null;
  function haloTex() { if (HALO) return HALO; var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); HALO = new THREE.CanvasTexture(c); return HALO; }
  function mkRobot3d(r) {
    var b = r.b, g = new THREE.Group(), hl = r.hl, hw = r.hw, dir = b.back ? -1 : 1, fs = b.frame || 'box', M = function (col, ro, me) { return new THREE.MeshStandardMaterial({ color: col, roughness: ro === undefined ? .55 : ro, metalness: me || 0 }); };
    var matK = { aluminum: [.35, .75], carbon: [.4, .35], steel: [.3, .9], polycarbonate: [.1, .1] }[b.frameMat || 'aluminum'];
    var bodyMat = M(b.body, matK[0] + .15, matK[1] * .5); if (b.frameMat === 'polycarbonate') { bodyMat.transparent = true; bodyMat.opacity = .82; }
    /* chassis plate from outline */
    var pts = framePoly(hl, hw, fs, 0), sh = new THREE.Shape(); pts.forEach(function (q, i) { if (i) sh.lineTo(q[0], -q[1]); else sh.moveTo(q[0], -q[1]); });
    var plate = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false }), bodyMat); plate.rotation.x = -Math.PI / 2; plate.position.y = 1.7; plate.castShadow = plate.receiveShadow = true; g.add(plate);
    var ppi = 16, cvs = document.createElement('canvas'); cvs.width = Math.round((b.l + 6) * ppi); cvs.height = Math.round((b.w + 6) * ppi); var c = cvs.getContext('2d'); c.translate(cvs.width / 2, cvs.height / 2); c.scale(ppi, ppi);
    paintRobot(c, b, { team: r.team, held: [], t: 0, turret: 0, noglow: true, noLight: true, noshadow: true });
    var top = new THREE.Mesh(new THREE.PlaneGeometry(b.l + 6, b.w + 6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cvs), transparent: true, alphaTest: .05 })); top.rotation.x = -Math.PI / 2; top.position.y = 4.75; g.add(top);
    /* wheels */
    var ws = b.wheelSize || 3.5, wr = ws * .6, wm = M(b.wheel, .8);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { var w = cyl(wr, wr, 1.8, 18, wm); w.rotation.x = Math.PI / 2; w.position.set(q[0] * (hl - 3.2), wr, q[1] * (hw + .1)); g.add(w); if (b.dt === 'swerve') { var pod = cyl(1.1, 1.1, 1.2, 12, M(b.accent, .4, .5)); pod.position.set(q[0] * (hl - 3.2), wr + 1.6, q[1] * (hw - 1)); g.add(pod); } });
    /* bumpers */
    var bh = b.bumperH === 'low' ? 1.8 : b.bumperH === 'tall' ? 3.2 : 2.4, bm = M(b.bumperCol === 'custom' ? b.bumperColor : (r.team === 'red' ? 0xc8312c : 0x2a63c7), .6), bp = framePoly(hl, hw, fs, -.45);
    for (var bi = 0; bi < bp.length; bi++) { var p1 = bp[bi], p2 = bp[(bi + 1) % bp.length], len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); if (len < .05) continue; var seg = box(len + .1, bh, .9, bm, (p1[0] + p2[0]) / 2, 3.4 + (bh - 2.4) / 2, (p1[1] + p2[1]) / 2); seg.rotation.y = -Math.atan2(p2[1] - p1[1], p2[0] - p1[0]); g.add(seg); }
    if (b.skirts) { g.add(box(b.l - 6, 1.6, .5, M(0x0f0f12, .8), 0, 1.4, hw + .9), box(b.l - 6, 1.6, .5, M(0x0f0f12, .8), 0, 1.4, -hw - .9)); }
    /* intake */
    var iw = Math.min(b.iw, b.w - 1.5), it = b.intakeType || 'roller', rm = M(b.roller, .6), roll;
    if (it === 'wheels') { [-1, 1].forEach(function (s) { var w2 = cyl(1.6, 1.6, 1.2, 14, rm); w2.rotation.x = Math.PI / 2; w2.position.set(hl + 1.2, 2.4, s * (iw / 2 - 1)); g.add(w2); }); g.add(box(1, 1.6, iw - 3, M(0x222226, .7), hl + .6, 2.4, 0)); }
    else if (it === 'flap') { for (var fi = 0; fi < 6; fi++) g.add(box(2.2, 2.6, Math.max(.5, iw / 6 - .3), rm, hl + 1.2, 2.2, -iw / 2 + (fi + .5) * iw / 6)); }
    else if (it === 'brush') { roll = cyl(1.1, 1.1, iw, 12, rm); roll.rotation.x = Math.PI / 2; roll.position.set(hl + 1, 2.2, 0); g.add(roll); for (var bi2 = 0; bi2 < 14; bi2++) g.add(box(2.4, .25, .25, rm, hl + 1.6, 2.2 + Math.sin(bi2) * .6, -iw / 2 + (bi2 + .5) * iw / 14)); }
    else { roll = cyl(1.5, 1.5, iw, 14, rm); roll.rotation.x = Math.PI / 2; roll.position.set(hl + 1.2, 2.2, 0); g.add(roll); }
    if (b.guards) { g.add(box(3.4, 3, .5, M(0x2a2a30, .5), hl + .8, 3, iw / 2 + .8), box(3.4, 3, .5, M(0x2a2a30, .5), hl + .8, 3, -iw / 2 - .8)); }
    /* shooter */
    var sx = b.back ? -hl + 3.5 : -2, th = Math.max(5, b.lh - 4), tw = Math.min(8, b.w - 5), fcol = b.flyAuto === false ? (b.flyCol || b.accent) : b.accent, fsz = b.flySize || 2.7, fly = null, flys = [];
    g.add(box(3.4, th, tw, M(0x33363b, .5), sx, 4.6 + th / 2, 0));
    (b.dual ? [-2.5, 2.5] : [0]).forEach(function (zz) { var f = cyl(fsz, fsz, 2.4, 20, M(fcol, .4, .3)); f.rotation.x = Math.PI / 2; f.position.set(sx + dir * 2.2, b.lh, zz); g.add(f); flys.push(f); if (!fly) fly = f; });
    var bl = (b.barrel === 'long' ? 7.2 : b.barrel === 'short' ? 3.8 : 5.2), hood = box(bl, .5, tw - 1, M(0x1c1d20, .5), sx + dir * (1.8 + bl / 2), b.lh + fsz + .4, 0); hood.rotation.z = -dir * ((b.hood || 45) - 45) * Math.PI / 180 * .5; g.add(hood);
    if (b.turret) { var ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, .5, 8, 20), M(fcol)); ring.rotation.x = Math.PI / 2; ring.position.set(sx, 4.8 + th, 0); g.add(ring); }
    /* vision */
    if (b.lime && b.cam) { g.add(box(2.4, 2.4, 4.4, M(b.camCol || 0x1d4ed8), hl - 4, 8.6, 0)); if (b.ledRing) { var lr = new THREE.Mesh(new THREE.TorusGeometry(1.2, .18, 6, 16), new THREE.MeshBasicMaterial({ color: 0x7dff9b })); lr.rotation.y = Math.PI / 2; lr.position.set(hl - 2.7, 8.6, 0); g.add(lr); } }
    if (b.sensor) [-1, 1].forEach(function (s) { var sn = cyl(.45, .45, .9, 10, new THREE.MeshBasicMaterial({ color: 0x24c0ff })); sn.rotation.z = Math.PI / 2; sn.position.set(hl - 1.2, 3.2, s * (hw - 1.4)); g.add(sn); });
    if (b.odo) [[-hl + 6.4, -hw + 2.6], [-hl + 6.4, hw - 2.6], [-hl + 4, 0]].forEach(function (q) { var od = cyl(1, 1, .5, 14, M(0xc9ccd2, .3, .8)); od.position.set(q[0], .9, q[1]); g.add(od); });
    /* electronics */
    g.add(box(4.2, 2.2, 5.6, M(0x1a1b1d), -hl * .45, 5.6, hw * .35));
    g.add(box(3.2, 1.2, 4.6, M(b.hubCol || 0x9b1c1c, .5), -hl * .45, 5, -hw * .4), box(2.6, .9, 4, M(b.batCol || 0x1a1b1d, .5), -hl * .1, 5, -hw * .55));
    if (b.wires !== false) { var wire = new THREE.Mesh(new THREE.TorusGeometry(2.4, .14, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: b.wireCol || 0xffd23f })); wire.position.set(-hl * .2, 5.4, hw * .1); g.add(wire); }
    var dk = M(0x1a1b1d, .6), al = M(0xb8bcc2, .35, .8);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (q) { var bt = cyl(.55, .55, .7, 8, al); bt.position.set(q[0] * (hl - 1.2), 4.9, q[1] * (hw - 1.2)); g.add(bt); g.add(box(2.2, 3.4, .5, al, q[0] * (hl - 3.4), 3.4, q[1] * (hw - .6))); });
    /* extras */
    if (b.spoiler) { g.add(box(.6, 3.4, hw * 2 - 2, M(0x16161a, .5), -hl - 1.2, 8.6, 0), box(1.2, .4, hw * 2 - 2, M(b.accent, .4), -hl - 1.2, 10.4, 0), box(.5, 3.4, .5, dk, -hl - .6, 6.6, hw - 2), box(.5, 3.4, .5, dk, -hl - .6, 6.6, -hw + 2)); }
    if (b.antenna) { var an = cyl(.2, .2, 14, 6, dk); an.position.set(-hl + 1.6, 11, -hw + 1.6); g.add(an); var fl = box(.1, 3, 4, new THREE.MeshStandardMaterial({ color: b.flagColor || 0xe8c14b, side: THREE.DoubleSide }), -hl + 1.6, 16.5, -hw + 3.6); g.add(fl); }
    var held = []; for (var i = 0; i < 4; i++) { var m = new THREE.Mesh(T3.gP, T3.mat.p); m.position.set(3 + (i % 2) * 3.2, 6.4, -1.6 + Math.floor(i / 2) * 3.2); m.visible = false; g.add(m); held.push(m); }
    /* ball-count light */
    var leds = [], halos = [];
    if (b.light !== false) {
      var topY = 4.6 + th + 1.2, lx = b.lightPos === 'front' ? hl - 7.6 : b.lightPos === 'rear' ? -hl + 1.2 : sx, st = b.lightStyle || 'bar', ly = b.lightPos === 'top' ? topY : b.lightPos === 'rear' ? 7.4 : 9.6, ty0 = b.lightPos === 'top' ? topY - .4 : ly - .4;
      for (var li = 0; li < 4; li++) {
        var mat = new THREE.MeshBasicMaterial({ color: 0x2a2d33 }), lm;
        if (st === 'tower') { lm = cyl(1.3, 1.3, .9, 14, mat); lm.position.set(lx, ty0 + li * 1.15, 0); lm.castShadow = false; }
        else if (st === 'ring') { var an2 = li * Math.PI / 2 + Math.PI / 4; lm = new THREE.Mesh(new THREE.SphereGeometry(.95, 10, 8), mat); lm.position.set(lx + Math.cos(an2) * 2.6, ly, Math.sin(an2) * 2.6); }
        else if (st === 'dots') { lm = new THREE.Mesh(new THREE.SphereGeometry(.8, 10, 8), mat); lm.position.set(lx + (li % 2) * 1.9 - .95, ly, Math.floor(li / 2) * 1.9 - .95); }
        else { lm = box(1.2, 1.2, 1.9, mat, lx, ly, (li - 1.5) * 2.2, false); }
        g.add(lm); leds.push(lm);
        var ha = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); ha.position.copy(lm.position); ha.scale.setScalar(6); g.add(ha); halos.push(ha);
      }
      if (st === 'tower') { var pole = cyl(.35, .35, 5, 8, dk); pole.position.set(lx, ty0 + 2, 0); pole.scale.set(1, 1, 1); g.add(pole); }
    }
    var glow = new THREE.Mesh(new THREE.CircleGeometry(hl + 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = .12; g.add(glow);
    var pinR = new THREE.Mesh(new THREE.TorusGeometry(hl + 2.5, .5, 8, 36), new THREE.MeshBasicMaterial({ color: 0xff9a1a, transparent: true, opacity: 0 })); pinR.rotation.x = Math.PI / 2; pinR.position.y = .4; g.add(pinR);
    var label = (r.human && b.tagText === 'name') ? (b.name || r.num) : (r.human && b.tagText === 'both') ? (r.num + ' ' + (b.name || '')) : r.num;
    var lc = document.createElement('canvas'); lc.width = 200; lc.height = 64; var lx2 = lc.getContext('2d'); lx2.fillStyle = r.team === 'red' ? '#c8312c' : '#2a63c7'; lx2.beginPath(); if (lx2.roundRect) lx2.roundRect(4, 8, 192, 48, 14); else lx2.rect(4, 8, 192, 48); lx2.fill(); lx2.fillStyle = '#fff'; lx2.textAlign = 'center'; lx2.textBaseline = 'middle'; var fsz = 32; lx2.font = '700 ' + fsz + 'px Outfit,sans-serif'; while (lx2.measureText(label).width > 176 && fsz > 12) { fsz -= 2; lx2.font = '700 ' + fsz + 'px Outfit,sans-serif'; } lx2.fillText(label, 100, 33);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(lc), depthTest: false })); sp.scale.set(15, 4.8, 1); sp.position.y = b.lh + 8; sp.renderOrder = 5; g.add(sp);
    T3.scene.add(g); return { g: g, held: held, fly: fly, flys: flys, glow: glow, tag: sp, pinR: pinR, leds: leds, halos: halos };
  }
  function updateLight3d(rb, r) {
    if (!rb.leds.length) return; var b = r.b, n = r.held.length, cols = lightColors(b, n), full = n >= b.cap && b.cap > 0, blink = full && b.lightFlash !== 'off' ? (Math.sin(G.t * 14) > -.2 ? 1 : .25) : 1, br = (b.lightBright || 7) / 7;
    rb.leds.forEach(function (m, i) { var col = cols[i]; m.visible = !!col; rb.halos[i].visible = !!col; if (!col) return; var lit = col !== b.lightOff; m.material.color.set(col); if (lit) m.material.color.multiplyScalar(.7 + .6 * blink); rb.halos[i].material.color.set(col); rb.halos[i].material.opacity = lit ? .85 * blink * Math.min(1.3, br) : 0; rb.halos[i].scale.setScalar(4 + 3 * br * blink); });
  }
  function clear3dRobots() { if (!T3) return; Object.keys(T3.robots).forEach(function (k) { T3.scene.remove(T3.robots[k].g); }); T3.robots = {}; }
  function popFor(f) {
    if (f.el) return f.el; var d = document.createElement('div'); d.className = 'pop'; d.textContent = f.txt; d.style.color = f.col; $('g-pops').appendChild(d); f.el = d; return d;
  }
  function draw3d(dt) {
    var T = T3, cnt = { p: 0, r: 0, b: 0 };
    function put(t, x, y, z) { var pool = T.pool[t], k = cnt[t]++; if (!pool[k]) { var m = new THREE.Mesh(t === 'p' ? T.gP : T.gN, T.mat[t]); m.castShadow = true; T.scene.add(m); pool[k] = m; } var o = pool[k]; o.visible = true; o.position.set(x, y, z); return o; }
    G.balls.forEach(function (b) {
      var o = put(b.t, b.x - 72, BR[b.t] + (b.z || 0), b.y - 72), sp = Math.hypot(b.vx, b.vy);
      if (sp > .3 && (b.z || 0) < .5) { T.ax.set(b.vy, 0, -b.vx).normalize(); T.dq.setFromAxisAngle(T.ax, sp * dt / BR[b.t]); b.q = (b.q || new THREE.Quaternion()).premultiply(T.dq); }
      if (b.q) o.quaternion.copy(b.q);
    });
    G.shots.forEach(function (s) { var p = s.t / s.dur, x = s.x0 + (s.x1 - s.x0) * p, y = s.y0 + (s.y1 - s.y0) * p, d = dist(s.x0, s.y0, s.x1, s.y1), h0 = 12, h1 = s.ok && s.kind === 0 ? 60 : s.ok && s.kind === 1 ? 26 : 2; put(s.type, x - 72, h0 + (h1 - h0) * p + 4 * s.arc * p * (1 - p), y - 72); });
    ['p', 'r', 'b'].forEach(function (t) { for (var k = cnt[t]; k < T.pool[t].length; k++) T.pool[t][k].visible = false; });
    G.robots.forEach(function (r) {
      var rb = T.robots[r.id]; if (!rb) rb = T.robots[r.id] = mkRobot3d(r);
      rb.g.position.set(r.x - 72, 0, r.y - 72); rb.g.rotation.y = -r.a;
      rb.held.forEach(function (m, i) { var t = r.held[i]; m.visible = !!t; if (t) { m.material = T.mat[t]; m.geometry = t === 'p' ? T.gP : T.gN; } });
      (rb.flys || [rb.fly]).forEach(function (f) { f.rotation.y += (r.shooting > 0 ? 30 : 7) * dt; }); updateLight3d(rb, r);
      var gl = r.b.glow; if (gl === 'none') rb.glow.material.opacity = 0; else { rb.glow.material.opacity = .45; rb.glow.material.color.set(gl === 'gold' ? 0xf4b942 : gl === 'cyan' ? 0x3cdcff : gl === 'magenta' ? 0xff46c8 : gl === 'alliance' ? (r.team === 'red' ? 0xc8312c : 0x2a63c7) : gl === 'custom' ? new THREE.Color(r.b.glowColor) : new THREE.Color().setHSL(((G.t * .25) % 1), .9, .6)); }
      rb.tag.visible = true;
      var pt = (G.pin && G.pin[r.id]) || 0; rb.pinR.material.opacity = pt > .4 ? .55 + .4 * Math.sin(G.t * 14) : 0; rb.pinR.scale.setScalar(1 + Math.min(3, pt) * .06);
    });
    ['red', 'blue'].forEach(function (tm) {
      var h = G.hives[tm], hv = T.hives[tm]; hv.arm.rotation.x = -h.tilt * .8 - (h.flip || 0) * .05;
      ['top', 'bottom'].forEach(function (e) { var list = h.cells[e], c = hv.cells[e]; c.sp.forEach(function (m, i) { var t = list[i]; m.visible = !!t; if (t) { m.material = T.mat[t]; } }); });
      var st = G.stock[tm], tr = T.trays[tm]; tr.forEach(function (m, i) { m.visible = i < st; });
    });
    G.fl.forEach(function (d, i) { var list = []; for (var k = 0; k < d.p; k++) list.push('p'); for (k = 0; k < d.r; k++) list.push('r'); for (k = 0; k < d.b; k++) list.push('b'); T.flowers[i].sp.forEach(function (m, q) { var t = list[q]; m.visible = !!t; if (t) { m.material = T.mat[t]; m.geometry = t === 'p' ? T.gP : T.gN; } }); });
    if (T.refs) { var fg = G.flag > 0; T.refs.forEach(function (rf, i) { var target = fg ? -2.3 + Math.sin(G.t * 12 + i) * .15 : 0; rf.arm.rotation.z += (target - rf.arm.rotation.z) * Math.min(1, dt * 10); rf.flag.visible = fg; }); }
    var sparkN = 0; T.sparks = T.sparks || []; G.fx.forEach(function (f) { if (f.txt) return; var m = T.sparks[sparkN]; if (!m) { m = new THREE.Mesh(new THREE.SphereGeometry(.7, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); T.scene.add(m); T.sparks[sparkN] = m; } sparkN++; m.visible = true; m.material.color.set(f.col); m.position.set(f.x - 72, 8 + (0.6 - Math.min(.6, f.l)) * 40, f.y - 72); m.scale.setScalar(Math.max(.3, f.l * 2)); });
    for (var sq = sparkN; sq < T.sparks.length; sq++) T.sparks[sq].visible = false;
    G.fl.forEach(function (d, i) { var F3 = T.flowers[i]; F3.cap.color.set(d.r > d.b ? 0xc8312c : d.b > d.r ? 0x2a63c7 : 0x8e3f8f); F3.cap.emissive && F3.cap.emissive.set(d.r + d.b > 0 && d.r !== d.b ? (d.r > d.b ? 0x5a0d0b : 0x0d2358) : 0x000000); F3.vol.material.opacity = G.nectarOn ? .12 + .06 * Math.sin(G.t * 4 + i) : 0; F3.vol.material.color.set(d.r > d.b ? 0xff6a62 : d.b > d.r ? 0x6a9bff : 0xffffff); });
    if (!T.tgtRing) { T.tgtRing = new THREE.Mesh(new THREE.TorusGeometry(5.2, .55, 8, 28), new THREE.MeshBasicMaterial({ color: 0x3cdc7a, transparent: true, opacity: .9, depthTest: false })); T.tgtRing.rotation.x = Math.PI / 2; T.tgtRing.renderOrder = 6; T.scene.add(T.tgtRing); var lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); T.tgtLine = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x3cdc7a, transparent: true, opacity: .8, depthTest: false })); T.tgtLine.renderOrder = 6; T.tgtLine.frustumCulled = false; T.scene.add(T.tgtLine); }
    if (!G.over && G.me && G.phase !== 'trans' && G.phase !== 'settle') { var tq = targetPos(G.me), ty = G.me.tgt === 1 ? 36 : G.me.tgt === 0 ? (tq.h && tq.h.up === 'top' ? 56 : 44) : 3, good = G.tgtState === 'IN RANGE', pc = new THREE.Color(good ? 0x3cdc7a : 0xff9a1a), mzp = muzzle(G.me), pa = T.tgtLine.geometry.attributes.position;
      T.tgtRing.visible = T.tgtLine.visible = true; T.tgtRing.position.set(tq.x - 72, ty, tq.y - 72); T.tgtRing.scale.setScalar(1 + .08 * Math.sin(G.t * 6)); T.tgtRing.material.color.copy(pc); T.tgtLine.material.color.copy(pc);
      pa.setXYZ(0, mzp.x - 72, 7, mzp.y - 72); pa.setXYZ(1, tq.x - 72, ty, tq.y - 72); pa.needsUpdate = true; } else if (T.tgtRing) T.tgtRing.visible = T.tgtLine.visible = false;
    /* camera */
    var me = G.me, asp = T.camera.aspect, k = Math.max(1, 1.55 / asp), tp, tl, cm = camMode;
    if (cm === 'follow') { var fx = Math.cos(me.a), fz = Math.sin(me.a); tp = new THREE.Vector3(me.x - 72 - fx * 70, 78, me.y - 72 - fz * 70); tl = new THREE.Vector3(me.x - 72 + fx * 34, 0, me.y - 72 + fz * 34); T.camera.up.set(0, 1, 0); }
    else if (cm === 'top') { var sg2 = G.me.team === 'red' ? -1 : 1; tp = new THREE.Vector3(0, 215 * k * .96, 0); tl = new THREE.Vector3(0, 0, 0); T.camera.up.set(-sg2, 0, 0); }
    else { var sg = G.me.team === 'red' ? -1 : 1; tp = new THREE.Vector3(sg * 132 * k, 158 * k, 0); tl = new THREE.Vector3(-sg * 8, 0, 0); T.camera.up.set(0, 1, 0); }
    var a = 1 - Math.exp(-dt * 4.5); T.camPos.lerp(tp, a); T.camLook.lerp(tl, a); T.camera.position.copy(T.camPos); T.camera.lookAt(T.camLook); T.camera.updateMatrixWorld();
    G.fx.forEach(function (f) {
      if (!f.txt) return; var el = popFor(f), v = new THREE.Vector3(f.x - 72, 34, f.y - 72).project(T.camera), w = T.host.clientWidth, h = T.host.clientHeight;
      el.style.transform = 'translate(' + ((v.x * .5 + .5) * w) + 'px,' + ((-v.y * .5 + .5) * h) + 'px) translate(-50%,-50%)'; el.style.opacity = clamp(f.l, 0, 1);
    });
    T.renderer.render(T.scene, T.camera);
  }

  /* ================= APP FLOW ================= */
  var records = (function () { try { return JSON.parse(localStorage.getItem('bb-rec3')) || []; } catch (e) { return []; } })();
  var MODE_LABEL = { full: 'Solo practice', quick: 'Quick match', free: 'Free drive' };
  function modeLabel() { return (matchCfg && matchCfg.label) || MODE_LABEL[G.mode] || ''; }
  function hud() {
    if (!G) return;
    var rt = tally('red'), bt = tally('blue'); $('sr').textContent = rt.total; $('sb').textContent = bt.total;
    var T = G.T, ph = G.phase, rem = ph === 'auto' ? T.auto - G.t : ph === 'trans' ? T.auto + T.trans - G.t : G.total - G.t;
    $('clk').textContent = G.mode === 'free' ? '∞' : fmt(rem);
    $('ph').textContent = G.mode === 'free' ? 'FREE DRIVE' : ph === 'auto' ? 'AUTONOMOUS' : ph === 'trans' ? 'TRANSITION' : ph === 'tele' ? (G.nectarOn ? 'TELEOP · NECTAR LIVE' : 'TELEOP') : 'FINAL';
    bcast(rt, bt);
    var me = G.me, cap = me.b.cap; $('g-slots').innerHTML = [0, 1, 2, 3].map(function (i) { var t = me.held[i]; return i >= cap ? '<i class="slot off"></i>' : '<i class="slot ' + (t || 'e') + '"></i>'; }).join('');
    var h = G.hives[G.me.team], w = wt(h.cells[h.up]); $('g-wt').style.width = clamp(w / h.thr * 100, 0, 100) + '%'; $('g-wt').className = w / h.thr > .8 ? 'hot' : ''; $('g-wtl').textContent = 'HIVE ' + w.toFixed(1) + ' / ' + h.thr.toFixed(1);
    var tp0 = targetPos(me), d0 = dist(me.x, me.y, tp0.x, tp0.y), lim = [[18, Math.min(105, me.s.range)], [14, Math.min(80, me.s.range)], [10, Math.min(70, me.s.range)]][me.tgt], st0 = d0 < lim[0] ? 'TOO CLOSE' : d0 > lim[1] ? 'TOO FAR' : Math.abs(aimErr(me, tp0)) > Math.atan2([9, 5.5, 11][me.tgt], d0) ? 'LINE UP' : 'IN RANGE';
    var tg = $('g-tgt'); tg.innerHTML = '<b>' + ['1 HIVE', '2 FLOWER', '3 GARDEN'][me.tgt] + '</b> · ' + st0 + (opts.assist && (me.b.lime || me.b.turret) ? ' · AIM ASSIST' : '') + '<small>' + bbInput.label('target') + ' cycles target · hold ' + bbInput.label('fire') + ' to shoot' + (bbInput.connected ? ' · gamepad: right trigger shoots, A changes target' : '') + '</small>'; tg.className = 'g-tgt ' + (st0 === 'IN RANGE' ? 'good' : 'bad'); G.tgtState = st0;
    $('g-chip').textContent = modeLabel().toUpperCase();
    var tl = $('g-tele'); if (tl) tl.innerHTML = '<div class="tl"><span>BATTERY</span><i><b class="' + (me.batt < .35 ? 'low' : '') + '" style="width:' + Math.round(me.batt * 100) + '%"></b></i><em>' + me.volt.toFixed(1) + ' V</em></div><div class="tl"><span>FLYWHEEL</span><i><b class="' + (me.fw >= .9 ? 'rdy' : '') + '" style="width:' + Math.round(me.fw * 100) + '%"></b></i><em>' + (me.fw >= .9 ? 'READY' : Math.round(me.fw * 5600) + ' rpm') + '</em></div><div class="tl"><span>SPEED</span><em>' + Math.round(Math.hypot(me.vx, me.vy)) + ' in/s</em></div>' + (bbInput.settings.fieldCentric && me.b.dt !== 'tank' ? '<div class="tl"><em>FIELD-CENTRIC</em></div>' : '');
    document.querySelectorAll('[data-cam]').forEach(function (b) { b.classList.toggle('on', b.dataset.cam === camMode); });
  }
  var IC_HIVE = '<svg viewBox="0 0 24 20" width="22" height="18"><path d="M2 10 L12 2 L22 10 V18 H2 Z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>';
  var IC_LOCK = '<svg viewBox="0 0 20 24" width="16" height="20"><rect x="3" y="10" width="14" height="12" rx="2" fill="#fff"/><path d="M6 10 V7 a4 4 0 0 1 8 0 V10" fill="none" stroke="#fff" stroke-width="2"/></svg>';
  var IC_FLOWER = '<svg viewBox="0 0 20 20" width="14" height="14"><circle cx="10" cy="10" r="3" fill="#fff"/><g fill="#fff"><circle cx="10" cy="3.5" r="2.6"/><circle cx="10" cy="16.5" r="2.6"/><circle cx="3.5" cy="10" r="2.6"/><circle cx="16.5" cy="10" r="2.6"/></g></svg>';
  function bcast(rt, bt) {
    ['red', 'blue'].forEach(function (tm) {
      var p = tm === 'red' ? 'r' : 'b', o = tm === 'red' ? rt : bt, rs = G.robots.filter(function (r) { return r.team === tm; });
      var lv = rs.map(function (r) { var s = G.snap[r.id]; return s ? s.leave : (G.phase === 'auto' ? !touchingWall(r) : false); }), pk = rs.map(function (r) { return overlapsLZ(r, LZ[tm]); });
      function mk(v) { return v ? '<i class="ok">✓</i>' : '<i class="no">✗</i>'; }
      $('bc-' + p + 'rob').innerHTML = '<div><em>R</em>' + lv.map(mk).join('') + '</div><div><em>P</em>' + pk.map(mk).join('') + '</div>';
      $('bc-' + p + 'tip').innerHTML = IC_HIVE + '<b>' + G.tips[tm] + '</b><span>/4</span>';
      $('bc-' + p + 'aux').innerHTML = G.nectarOn ? '<b>' + (o.flowerOwn + o.nectarBonus) + '</b>' + IC_FLOWER + '<b>' + o.garden + '</b>' : IC_LOCK + '<b>' + G.stock[tm] + '</b>';
      $('bc-' + p + 'teams').innerHTML = rs.map(function (r) { return '<div class="' + (r.human ? 'me' : '') + '">' + r.num + (r.human ? '<small>YOU · ' + (build.name || 'Robot') + '</small>' : '') + '</div>'; }).join('');
    });
    $('bc-match').textContent = G.mode === 'free' ? 'Free drive' : (matchCfg && matchCfg.label ? matchCfg.label : (MODE_LABEL[G.mode] || '') + ' · ' + ({ easy: 'Easy', normal: 'Normal', hard: 'Hard' }[diff] || '') + ' AI');
    $('bcast').className = 'bcast ' + (G.phase === 'auto' ? 'is-auto' : 'is-tele');
  }
  function saveRecord(o) { records.unshift(o); records = records.slice(0, 30); try { localStorage.setItem('bb-rec3', JSON.stringify(records)); } catch (e) {} renderRecords(); }
  function renderRecords() {
    var el = $('rec-body'); if (!el) return; var n = records.length, w = records.filter(function (r) { return r.res === (r.side || 'red'); }).length, bs = records.reduce(function (m, r) { return Math.max(m, r[r.side || 'red']); }, 0), av = n ? Math.round(records.reduce(function (s, r) { return s + r[r.side || 'red']; }, 0) / n) : 0;
    $('rec-sum').innerHTML = [['Matches', n], ['Wins', w], ['Best score', bs], ['Average', av]].map(function (x) { return '<div><b>' + x[1] + '</b><span>' + x[0] + '</span></div>'; }).join('');
    el.innerHTML = n ? records.map(function (r) { return '<tr><td>' + new Date(r.t).toLocaleDateString() + '</td><td>' + r.mode + '</td><td>' + r.robot + '</td><td>' + r.diff + ' · ' + (r.side || 'red') + '</td><td class="c-red">' + r.red + '</td><td class="c-blue">' + r.blue + '</td><td>' + (r.res === 'tie' ? 'Tie' : r.res === (r.side || 'red') ? 'Win' : 'Loss') + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="muted">No matches yet. Play one to see it here.</td></tr>';
  }
  function finish() {
    if (G.over) return;
    G.over = true; draw(); hud();
    var r = tally('red'), b = tally('blue'), res = r.total > b.total ? 'red' : b.total > r.total ? 'blue' : 'tie';
    function row(l, a, c) { return '<tr><td>' + l + '</td><td>' + a + '</td><td>' + c + '</td></tr>'; }
    $('g-rtitle').textContent = res === 'red' ? 'Red Alliance Wins' : res === 'blue' ? 'Blue Alliance Wins' : 'Match Tied';
    var tblHtml = '<table class="bk"><thead><tr><th></th><th class="c-red">Red' + (side === 'red' ? ' (you)' : '') + '</th><th class="c-blue">Blue' + (side === 'blue' ? ' (you)' : '') + '</th></tr></thead><tbody>' + row('LEAVE (auto)', r.leave, b.leave) + row('PARK (auto)', r.parkA, b.parkA) + row('PARK (end)', r.parkE, b.parkE) + row('HIVE tips (' + r.tips + ' / ' + b.tips + ')', r.tipPts, b.tipPts) + row('Elements in upward CELL', r.cell, b.cell) + row('Owned FLOWERS', r.flowerOwn, b.flowerOwn) + row('Lowest-NECTAR bonus', r.nectarBonus, b.nectarBonus) + row('GARDEN', r.garden, b.garden) + row('Fouls committed (minor / major)', G.fouls.red.minor + ' / ' + G.fouls.red.major, G.fouls.blue.minor + ' / ' + G.fouls.blue.major) + row('Penalty points awarded', r.pen, b.pen) + '<tr class="tt"><td>Total</td><td>' + r.total + '</td><td>' + b.total + '</td></tr>' + '</tbody></table>';
    $('g-rbody').innerHTML = '<div class="mrv"><div class="mrv-lab" id="mrv-lab">MATCH COMPLETE</div><div class="mrv-cols"><div class="mrv-col red"><small>RED' + (side === 'red' ? ' · YOU' : '') + '</small><b id="mrv-r">0</b><ul id="mrv-rl"></ul></div><div class="mrv-col blue"><small>BLUE' + (side === 'blue' ? ' · YOU' : '') + '</small><b id="mrv-b">0</b><ul id="mrv-bl"></ul></div></div><div class="mrv-win" id="mrv-win"></div></div><div class="mrv-det" id="mrv-det">' + tblHtml + '</div>';
    runReveal(r, b, res);
    var mine = side === 'red' ? r : b, theirs = side === 'red' ? b : r, myRes = res === 'tie' ? 'tie' : res === side ? 'win' : 'loss';
    var xp = window.bbMy ? bbMy.matchDone({ mine: mine, theirs: theirs, res: myRes, comp: !!matchCfg, mode: G.mode }) : 0; var xe = $('g-xp'); if (xe) xe.textContent = xp ? '+' + xp + ' XP' : '';
    if (matchCfg && matchCfg.onFinish) setTimeout(function () { matchCfg.onFinish({ red: r, blue: b, res: res, side: side, mine: mine, theirs: theirs, myRes: myRes, batt: G.me.batt }); }, 0);
    saveRecord({ t: Date.now(), mode: modeLabel(), robot: build.name || 'Robot', diff: diff, red: r.total, blue: b.total, res: res, side: side });
    $('g-result').classList.add('show');
  }
  var revT = [];
  function revClear() { revT.forEach(clearTimeout); revT = []; }
  function runReveal(r, b, res) {
    revClear(); var box = $('g-result'); box.classList.add('revealing'); box.classList.remove('revdone');
    var sub = { red: r.total - r.pen, blue: b.total - b.pen }, cur = { red: sub.red, blue: sub.blue }, el = { red: $('mrv-r'), blue: $('mrv-b') }, lab = $('mrv-lab'), step = 0;
    function at(ms, fn) { revT.push(setTimeout(fn, ms)); }
    function count(tm, from, to, ms) { var t0 = performance.now(); (function f(now) { var p = Math.min(1, (now - t0) / ms); el[tm].textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); if (p < 1 && box.classList.contains('revealing')) requestAnimationFrame(f); })(t0); }
    function bump(tm) { el[tm].classList.remove('bump'); void el[tm].offsetWidth; el[tm].classList.add('bump'); }
    $('g-rtitle').textContent = 'Match Complete'; el.red.textContent = el.blue.textContent = 0;
    var t = 400; at(t, function () { lab.textContent = 'SCORES BEFORE PENALTIES'; count('red', 0, sub.red, 1500); count('blue', 0, sub.blue, 1500); });
    t += 2300;
    var items = []; ['red', 'blue'].forEach(function (tm) { var opp = tm === 'red' ? 'blue' : 'red'; G.fouls[opp].list.forEach(function (f) { items.push({ tm: tm, f: f, by: opp }); }); });
    items.sort(function (a, c) { return c.f.rem - a.f.rem; });
    if (!items.length) { at(t, function () { lab.textContent = 'NO PENALTIES'; }); t += 1300; }
    else {
      at(t, function () { lab.textContent = 'REFEREE PENALTIES'; }); t += 900;
      items.forEach(function (it) {
        at(t, function () {
          var pts = PEN[it.f.kind], li = document.createElement('li'); li.className = it.f.kind; li.innerHTML = '<b>+' + pts + '</b> ' + it.f.kind.toUpperCase() + ' · ' + NAME[it.by] + ' · ' + it.f.code;
          $(it.tm === 'red' ? 'mrv-rl' : 'mrv-bl').appendChild(li); var from = cur[it.tm]; cur[it.tm] += pts; count(it.tm, from, cur[it.tm], 380); bump(it.tm);
        }); t += 700;
      });
      t += 500;
    }
    at(t, function () { lab.textContent = 'FINAL SCORE'; box.classList.add('final'); });
    t += 1100;
    at(t, function () {
      var w = $('mrv-win'); w.textContent = res === 'red' ? 'RED ALLIANCE WINS' : res === 'blue' ? 'BLUE ALLIANCE WINS' : 'MATCH TIED'; w.className = 'mrv-win show ' + res;
      $('g-rtitle').textContent = res === 'red' ? 'Red Alliance Wins' : res === 'blue' ? 'Blue Alliance Wins' : 'Match Tied';
      if (res !== 'blue') el.red.classList.add('won'); if (res !== 'red') el.blue.classList.add('won'); el.red.textContent = r.total; el.blue.textContent = b.total;
    });
    t += 1300; at(t, function () { box.classList.remove('revealing'); box.classList.add('revdone'); });
  }
  function skipReveal() { var box = $('g-result'); if (!box.classList.contains('revealing')) return; revClear(); box.classList.remove('revealing'); box.classList.add('revdone', 'final'); var r = tally('red'), b = tally('blue'), res = r.total > b.total ? 'red' : b.total > r.total ? 'blue' : 'tie'; $('mrv-r').textContent = r.total; $('mrv-b').textContent = b.total; $('mrv-lab').textContent = 'FINAL SCORE'; ['red', 'blue'].forEach(function (tm) { var opp = tm === 'red' ? 'blue' : 'red', ul = $(tm === 'red' ? 'mrv-rl' : 'mrv-bl'); ul.innerHTML = G.fouls[opp].list.map(function (f) { return '<li class="' + f.kind + '"><b>+' + PEN[f.kind] + '</b> ' + f.kind.toUpperCase() + ' · ' + NAME[opp] + ' · ' + f.code + '</li>'; }).join(''); }); var w = $('mrv-win'); w.textContent = res === 'red' ? 'RED ALLIANCE WINS' : res === 'blue' ? 'BLUE ALLIANCE WINS' : 'MATCH TIED'; w.className = 'mrv-win show ' + res; $('g-rtitle').textContent = res === 'red' ? 'Red Alliance Wins' : res === 'blue' ? 'Blue Alliance Wins' : 'Match Tied'; }
  var lastHud = 0, frame = 0;
  function loop(now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now; frame++;
    if (!G.over) { update(dt); if (G.over) return; }
    if (T3 && opts.view3d) { draw3d(dt); if (frame % 3 === 0) draw(); } else draw();
    if (now - lastHud > 90) { hud(); lastHud = now; renderLog(); }
    raf = requestAnimationFrame(loop);
  }
  function start(m, cfg) {
    if (cfg !== undefined) lastCfg = cfg; matchCfg = lastCfg; if (matchCfg && matchCfg.side) side = matchCfg.side;
    if (window.bbMy && !bbMy.gate()) { toMenu(); return; }
    lastMode = m || lastMode; var wasP = playing; playing = true; $('app').classList.add('playing'); $('g-result').classList.remove('show', 'revealing', 'revdone', 'final'); revClear();
    opts.view3d = !!(T3 && $('g-3d').checked); $('app').classList.toggle('no3d', !opts.view3d);
    newMatch(lastMode); clear3dRobots(); if (T3) { resize3d(); T3.camPos.set(0, 170, 190); }
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
    $('d-game').scrollIntoView({ block: 'nearest', behavior: wasP ? 'auto' : 'smooth' });
  }
  function toMenu() { cancelAnimationFrame(raf); playing = false; $('app').classList.remove('playing'); $('g-result').classList.remove('show', 'revealing', 'revdone', 'final'); revClear(); }
  function showView(v) {
    document.querySelectorAll('[data-view]').forEach(function (b) { b.classList.toggle('on', b.dataset.view === v); });
    document.querySelectorAll('[data-pane]').forEach(function (p) { p.style.display = p.dataset.pane === v ? 'block' : 'none'; });
    if (v === 'records') renderRecords();
  }
  addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(); if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (playing && G && !G.over && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) > -1) e.preventDefault();
  });
  bbInput.on(function (name) {
    if (!(playing && G && !G.over)) return;
    if (name === 'target') cycleTarget(); else if (name === 't1' || name === 't2' || name === 't3') { G.me.tgt = +name[1] - 1; hud(); }
    else if (name === 'cam') { camMode = CAMS[(CAMS.indexOf(camMode) + 1) % 3]; hud(); } else if (name === 'reset') start(lastMode);
  });
  var PADMAP = { a: 'left', w: 'fwd', s: 'back', d: 'right', q: 'rotL', e: 'rotR', ' ': 'fire' };
  document.querySelectorAll('.pad button').forEach(function (b) {
    var k = b.dataset.k; b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (k === 'c') { if (G && !G.over) cycleTarget(); } else bbInput.virtual(PADMAP[k], true); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { b.addEventListener(ev, function () { if (PADMAP[k]) bbInput.virtual(PADMAP[k], false); }); });
  });
  document.querySelectorAll('[data-start]').forEach(function (b) { b.addEventListener('click', function () { start(b.dataset.start, null); }); });
  document.querySelectorAll('[data-side]').forEach(function (b) { b.classList.toggle('on', b.dataset.side === side); b.addEventListener('click', function () { side = b.dataset.side; try { localStorage.setItem('bb-side', side); } catch (e) {} document.querySelectorAll('[data-side]').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
  document.querySelectorAll('[data-diff]').forEach(function (b) { b.addEventListener('click', function () { diff = b.dataset.diff; document.querySelectorAll('[data-diff]').forEach(function (x) { x.classList.toggle('on', x === b); }); }); });
  document.querySelectorAll('[data-cam]').forEach(function (b) { b.addEventListener('click', function () { camMode = b.dataset.cam; $('g-cam').value = camMode; hud(); }); });
  document.querySelectorAll('[data-view]').forEach(function (b) { b.addEventListener('click', function () { showView(b.dataset.view); }); });
  $('g-cam').addEventListener('change', function () { camMode = this.value; });
  $('g-assist').addEventListener('change', function () { opts.assist = this.checked; if (G) hud(); });
  $('g-menu').addEventListener('click', toMenu); $('g-reset').addEventListener('click', function () { start(lastMode); });
  $('g-again').addEventListener('click', function () { start(lastMode); }); $('g-tomenu').addEventListener('click', toMenu);
  $('g-cfg').addEventListener('click', function () { toMenu(); showView('config'); $('app').scrollIntoView(); });
  $('rec-clear').addEventListener('click', function () { records = []; try { localStorage.removeItem('bb-rec3'); } catch (e) {} renderRecords(); });
  var ok3 = initThree(); if (!ok3) { var c3 = $('g-3d'); if (c3) { c3.checked = false; c3.disabled = true; c3.parentNode.title = '3D view needs WebGL and an internet connection for the graphics library.'; } }
/* ================= WORKSHOP ================= */
  var DECALS = ['none', 'bee', 'star', 'bolt', 'hex', 'flower', 'hive', 'gear', 'heart', 'crown', 'arrow', 'skull', 'flame', 'wave'];
  var SCHEMA = [
    ['Frame', [['frame', 'Frame shape', 'select', ['box', 'rounded', 'chamfer', 'hex']], ['frameMat', 'Frame material', 'select', ['aluminum', 'carbon', 'steel', 'polycarbonate']], ['skirts', 'Side skirts', 'toggle'], ['spoiler', 'Rear spoiler', 'toggle'], ['antenna', 'Antenna with flag', 'toggle'], ['flagColor', 'Flag colour', 'color'], ['guards', 'Side guards', 'toggle'], ['roller', 'Intake colour', 'color'], ['barrel', 'Barrel', 'select', ['short', 'std', 'long']], ['flyAuto', 'Flywheel matches accent', 'toggle'], ['flyCol', 'Flywheel colour', 'color'], ['cam', 'Show camera on robot', 'toggle'], ['camCol', 'Camera body colour', 'color'], ['ledRing', 'Camera LED ring', 'toggle']]],
    ['Electronics', [['hubCol', 'Control hub colour', 'color'], ['batCol', 'Battery colour', 'color'], ['wires', 'Show wiring', 'toggle'], ['wireCol', 'Wire colour', 'color']]],
    ['Ball light', [['light', 'Ball-count light', 'toggle'], ['lightMode', 'Mode', 'select', ['count', 'full', 'chase']], ['lightStyle', 'Style', 'select', ['bar', 'ring', 'tower', 'dots']], ['lightPos', 'Position', 'select', ['top', 'rear', 'front']], ['lightOn', 'Lit colour', 'color'], ['lightOff', 'Unlit colour', 'color'], ['lightFull', 'All-balls colour', 'color'], ['lightFlash', 'When full', 'select', ['blink', 'steady', 'off']], ['lightBright', 'Brightness', 'range', 1, 10, 1]]],
    ['Paint', [['name', 'Robot name', 'text'], ['num', 'Team number', 'text'], ['tagText', 'Floating tag shows', 'select', ['number', 'name', 'both']], ['body', 'Body colour', 'color'], ['body2', 'Inner panel colour', 'color'], ['accent', 'Accent colour', 'color'], ['wheel', 'Wheel colour', 'color'], ['pattern', 'Body pattern', 'select', ['none', 'stripes', 'racing', 'checker', 'chevron', 'dots', 'carbon']], ['patColor', 'Pattern colour', 'color'], ['bumperCol', 'Bumper colour', 'select', ['alliance', 'custom']], ['bumperColor', 'Custom bumper colour', 'color'], ['bumperH', 'Bumper height', 'select', ['low', 'std', 'tall']], ['stripes', 'Bumper stripes', 'toggle']]],
    ['Decals', [['decal', 'Decal', 'select', DECALS], ['decalPos', 'Decal position', 'select', ['rear', 'centre', 'front']], ['decalSize', 'Decal size', 'range', .6, 1.8, .1], ['decalAuto', 'Decal matches accent', 'toggle'], ['decalCol', 'Decal colour', 'color']]],
    ['Effects', [['glow', 'Underglow', 'select', ['none', 'gold', 'cyan', 'magenta', 'alliance', 'rainbow', 'custom']], ['glowColor', 'Custom glow colour', 'color'], ['trail', 'Trail effect', 'select', ['none', 'sparks', 'pollen', 'glow', 'flames', 'bubbles', 'stars', 'confetti', 'smoke']], ['trailAuto', 'Trail uses effect colour', 'toggle'], ['trailCol', 'Custom trail colour', 'color'], ['shotFx', 'Shot effect', 'select', ['none', 'streak', 'sparkle', 'bees']], ['shotCol', 'Shot effect colour', 'color'], ['celebrate', 'HIVE tip celebration', 'select', ['none', 'sparks', 'confetti', 'flowers', 'bees']]]]
  ];

  var shop = $('shop'), pv = $('pv'), pctx = pv ? pv.getContext('2d') : null, tab = 0, inputs = {};
  function buildShop() {
    if (!shop) return; shop.innerHTML = '';
    var tabs = document.createElement('div'); tabs.className = 'wk-tabs'; shop.appendChild(tabs);
    var body = document.createElement('div'); body.className = 'wk-body'; shop.appendChild(body);
    SCHEMA.forEach(function (g, gi) {
      var tb = document.createElement('button'); tb.type = 'button'; tb.textContent = g[0]; tb.className = gi === tab ? 'on' : ''; tb.addEventListener('click', function () { tab = gi; [].forEach.call(tabs.children, function (x, i) { x.classList.toggle('on', i === gi); }); [].forEach.call(body.children, function (x, i) { x.style.display = i === gi ? 'grid' : 'none'; }); }); tabs.appendChild(tb);
      var pane = document.createElement('div'); pane.className = 'wk-pane'; pane.style.display = gi === tab ? 'grid' : 'none'; body.appendChild(pane);
      g[1].forEach(function (f) {
        var id = f[0], lab = document.createElement('label'), inp, val = document.createElement('output');
        lab.innerHTML = '<span>' + f[1] + '</span>';
        if (f[2] === 'range') { inp = document.createElement('input'); inp.type = 'range'; inp.min = f[3]; inp.max = f[4]; inp.step = f[5]; }
        else if (f[2] === 'select') { inp = document.createElement('select'); f[3].forEach(function (o) { var op = document.createElement('option'); op.value = o; op.textContent = o.charAt(0).toUpperCase() + o.slice(1); inp.appendChild(op); }); }
        else if (f[2] === 'toggle') { inp = document.createElement('input'); inp.type = 'checkbox'; }
        else if (f[2] === 'color') { inp = document.createElement('input'); inp.type = 'color'; }
        else { inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 18; if (id === 'num') inp.maxLength = 5; }
        inputs[id] = { el: inp, out: val, type: f[2] }; lab.appendChild(inp); if (f[2] === 'range') lab.appendChild(val); pane.appendChild(lab);
        inp.addEventListener('input', function () { var v = f[2] === 'toggle' ? inp.checked : f[2] === 'range' ? parseFloat(inp.value) : inp.value; build[id] = v; if (id === 'w') build.iw = Math.min(build.iw, build.w - 1.5); syncShop(); saveBuild(); });
      });
    });
    var act = document.createElement('div'); act.className = 'wk-act'; act.innerHTML = '<button type="button" id="wk-rand">Randomize looks</button>'; shop.appendChild(act);
    $('wk-rand').addEventListener('click', function () { function hex() { var h = '#'; for (var i = 0; i < 3; i++) h += ('0' + Math.floor(rnd(40, 255)).toString(16)).slice(-2); return h; } function pk(a) { return a[Math.floor(rnd(0, a.length))]; }
      build.body = hex(); build.body2 = hex(); build.accent = hex(); build.roller = build.accent; build.patColor = hex(); build.pattern = pk(['none', 'stripes', 'racing', 'checker', 'chevron', 'dots', 'carbon']); build.frame = pk(['box', 'rounded', 'chamfer', 'hex']); build.decal = pk(DECALS); build.decalAuto = true; build.decalPos = pk(['rear', 'centre', 'front']);
      build.glow = pk(['none', 'gold', 'cyan', 'magenta', 'alliance', 'rainbow', 'custom']); build.glowColor = hex(); build.trail = pk(['none', 'sparks', 'pollen', 'glow', 'flames', 'bubbles', 'stars', 'confetti', 'smoke']); build.celebrate = pk(['none', 'sparks', 'confetti', 'flowers', 'bees']);
      build.lightStyle = pk(['bar', 'ring', 'tower', 'dots']); build.lightOn = hex(); build.lightFull = hex(); build.intakeType = pk(['roller', 'brush', 'flap', 'wheels']); build.spoiler = rnd(0, 1) > .6; build.antenna = rnd(0, 1) > .6; build.skirts = rnd(0, 1) > .6; build.hubCol = hex(); build.flagColor = hex(); build.camCol = hex(); syncShop(); saveBuild(); });
    syncShop();
  }
  function syncShop() {
    Object.keys(inputs).forEach(function (id) { var i = inputs[id], v = build[id]; if (i.type === 'toggle') i.el.checked = !!v; else i.el.value = v; if (i.type === 'range') i.out.textContent = String(v); });
    $('wk-name').textContent = build.name || 'Unnamed robot';
    var tn = $('wk-in-name'), tu = $('wk-in-num'); if (tn && document.activeElement !== tn) tn.value = build.name || ''; if (tu && document.activeElement !== tu) tu.value = build.num || '';
    if (window.bbMy) bbMy.refresh();
  }
  (function () {
    var tn = $('wk-in-name'), tu = $('wk-in-num'); if (!tn || !tu) return;
    tn.addEventListener('input', function () { build.name = tn.value.slice(0, 18); if (inputs.name) inputs.name.el.value = build.name; $('wk-name').textContent = build.name || 'Unnamed robot'; saveBuild(); });
    tu.addEventListener('input', function () { build.num = tu.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 5); tu.value = build.num; if (inputs.num) inputs.num.el.value = build.num; saveBuild(); });
  })();
  var pt = 0;
  function previewLoop(now) {
    pt = now / 1000; var w = pv.width; pctx.setTransform(1, 0, 0, 1, 0, 0); pctx.fillStyle = '#9a9ea2'; pctx.fillRect(0, 0, w, w);
    pctx.strokeStyle = 'rgba(0,0,0,.2)'; pctx.lineWidth = 1; for (var i = 1; i < 4; i++) { pctx.beginPath(); pctx.moveTo(i * w / 4, 0); pctx.lineTo(i * w / 4, w); pctx.moveTo(0, i * w / 4); pctx.lineTo(w, i * w / 4); pctx.stroke(); }
    var sc = w / 30; pctx.setTransform(sc, 0, 0, sc, w / 2, w / 2); pctx.rotate(pt * .5 - 0.6); var tur = Math.sin(pt * 1.3) * 1.2;
    paintRobot(pctx, build, { team: 'red', held: ['p', 'p', 'r', 'p'].slice(0, Math.floor(pt / 1.1) % (build.cap + 1)), t: pt, turret: tur });
    requestAnimationFrame(previewLoop);
  }
  if (shop && pv) { buildShop(); requestAnimationFrame(previewLoop); }
  showView('play'); renderRecords(); newMatch('full'); G.log = []; draw();
  $('g-result').addEventListener('click', function (e) { if (e.target.closest('button')) return; skipReveal(); });
  window.bbCore = { get build() { return build; }, stats: stats, save: saveBuild, mkBuild: mkBuild, DEF: DEF, paint: function () {}, start: start, toMenu: toMenu, showView: showView, syncLook: syncShop, get G() { return G; }, AIP: AIP, AI_PRE: AI_PRE, PRESETS: PRESETS };
  window.bb = { AIP: AIP, tick: function (s) { for (var i = 0; i < s * 30; i++) update(1 / 30); }, get G() { return G; }, tally: tally, start: start, build: function () { return build; }, stats: stats, get T3() { return T3; } };
})();
