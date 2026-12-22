/* BioBuzz Simulator: MyBOT builder, in the style of a basketball-game MyPLAYER.
   Pick an archetype, spend attribute points inside the caps your size sets, choose hardware and badges.
   The inspector checks the result against the 2026-27 robot rules (R102 size, R105 expansion, R503 motors and servos, R701 controllers, G407 capacity).
   Attributes and badges are turned into the physics numbers game.js already uses. */
(function () {
  'use strict';
  var core = window.bbCore, root = document.getElementById('mybot'); if (!core || !root) return;
  var B = core.build, $ = function (i) { return document.getElementById(i); };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------------- data ---------------- */
  var ATTRS = [
    ['spd', 'Speed', 'Top speed on the tiles.'], ['acc', 'Acceleration', 'How fast you reach top speed and stop.'], ['hnd', 'Handling', 'Turning rate and how well you strafe.'],
    ['str', 'Strength', 'Pushing power and holding your ground in a pin.'], ['int', 'Intake', 'Intake reach and how quickly it grabs elements.'], ['pwr', 'Shot power', 'Flywheel power: range and how fast you spin up.'],
    ['aim', 'Accuracy', 'How tight your shots land, and how steady they stay on the move.'], ['rof', 'Fire rate', 'Time between shots.'], ['end', 'Endurance', 'Battery life and resistance to voltage sag late in a match.']
  ];
  var W_OVR = { spd: .12, acc: .10, hnd: .10, str: .08, int: .14, pwr: .12, aim: .18, rof: .10, end: .06 };
  var ARCH = {
    cycler: { name: 'Cycler', tag: 'All-round scorer', desc: 'Grabs and shoots all day. Strong intake, good rate, no real weakness.', dt: 'mecanum', size: [17, 17.5, 16],
      base: { spd: 55, acc: 55, hnd: 55, str: 42, int: 62, pwr: 52, aim: 54, rof: 58, end: 55 }, caps: { spd: 82, acc: 82, hnd: 82, str: 66, int: 99, pwr: 82, aim: 85, rof: 95, end: 88 } },
    sniper: { name: 'Sharpshooter', tag: 'Long range, tight groups', desc: 'Few shots, every one counts. Needs a Limelight and a steady position.', dt: 'mecanum', size: [15, 16, 16],
      base: { spd: 42, acc: 42, hnd: 52, str: 34, int: 46, pwr: 66, aim: 72, rof: 44, end: 52 }, caps: { spd: 70, acc: 72, hnd: 84, str: 58, int: 76, pwr: 96, aim: 99, rof: 76, end: 82 } },
    speed: { name: 'Speedster', tag: 'Fastest on the field', desc: 'A swerve rocket. Wins the race to the elements, loses a shoving match.', dt: 'swerve', size: [14.5, 16, 14],
      base: { spd: 72, acc: 72, hnd: 66, str: 28, int: 56, pwr: 44, aim: 46, rof: 54, end: 48 }, caps: { spd: 99, acc: 99, hnd: 96, str: 52, int: 86, pwr: 76, aim: 80, rof: 86, end: 74 } },
    enforcer: { name: 'Enforcer', tag: 'Heavy defender', desc: 'Big and grippy. Pushes robots off their lines and never browns out.', dt: 'tank', size: [18, 18, 16],
      base: { spd: 40, acc: 38, hnd: 40, str: 78, int: 50, pwr: 50, aim: 44, rof: 44, end: 70 }, caps: { spd: 70, acc: 68, hnd: 66, str: 99, int: 82, pwr: 86, aim: 76, rof: 80, end: 99 } },
    twoway: { name: 'Two-Way', tag: 'Balanced', desc: 'Competent at everything. A safe pick for your first competition.', dt: 'mecanum', size: [16.5, 17, 16],
      base: { spd: 54, acc: 52, hnd: 54, str: 52, int: 54, pwr: 54, aim: 54, rof: 52, end: 58 }, caps: { spd: 88, acc: 86, hnd: 88, str: 86, int: 88, pwr: 88, aim: 90, rof: 88, end: 92 } }
  };
  var BADGES = [
    { id: 'lime', name: 'Limelight Vision', desc: 'A smart camera tracks the target so aim assist can line you up.', hw: 'USB camera', req: ['aim', 40, 60, 80], fx: ['Wider aim error', 'Good lock', 'Pinpoint lock'] },
    { id: 'turret', name: 'Turret', desc: 'Aim without turning the chassis. Shoot while strafing.', hw: '+1 motor', req: ['pwr', 40, 55, 70], motors: 1, fx: ['Slow tracking', 'Fast tracking', 'Locked tracking'] },
    { id: 'odo', name: 'Odometry Pods', desc: 'Dead wheels track position, so shots stay accurate and the robot drives straight.', hw: 'Encoder ports', req: ['hnd', 35, 55, 75], fx: ['Slight help', 'Solid help', 'Excellent'] },
    { id: 'sens', name: 'Distance Sensors', desc: 'Detect elements early so the intake reaches further.', hw: 'Sensors', req: ['int', 35, 55, 75], fx: ['Short reach', 'Medium reach', 'Long reach'] },
    { id: 'dual', name: 'Dual Flywheel', desc: 'Two wheels give a faster, steadier launch.', hw: '+1 motor', req: ['rof', 50, 65, 80], motors: 1, fx: ['Faster', 'Faster still', 'Fastest'] },
    { id: 'hood', name: 'Adjustable Hood', desc: 'A servo retunes the hood angle, removing the penalty for a poor fixed angle.', hw: '+1 servo', req: ['pwr', 40, 60, 80], servos: 1, fx: ['Half tuned', 'Mostly tuned', 'Always tuned'] },
    { id: 'grip', name: 'Traction Pads', desc: 'Sticky tread. Harder to push, slightly slower to turn.', hw: 'Parts only', req: ['str', 40, 60, 80], fx: ['+10% push', '+20% push', '+30% push'] },
    { id: 'batt', name: 'Battery Management', desc: 'Tidy wiring and a good main-power switch keep voltage up.', hw: 'Parts only', req: ['end', 40, 60, 80], fx: ['Less sag', 'Much less sag', 'Barely any sag'] },
    { id: 'idle', name: 'Idle Spin', desc: 'Keeps the flywheel turning between shots so the first shot comes sooner.', hw: 'Software', req: ['pwr', 30, 50, 70], fx: ['Warm', 'Hot', 'Ready'] }
  ];
  var DTS = { mecanum: { name: 'Mecanum', m: 4, s: 0, note: 'Strafes in any direction, loses some speed sideways.' }, tank: { name: 'Tank (6 wheel)', m: 4, s: 0, note: 'Grippy and tough. Cannot strafe.' }, swerve: { name: 'Swerve', m: 4, s: 4, note: 'Four steering servos. Best handling, most parts.' } };
  var INTAKES = { roller: { name: 'Roller', m: 1, s: 0 }, brush: { name: 'Brush', m: 1, s: 0 }, wheels: { name: 'Compliant wheels', m: 1, s: 0 }, flap: { name: 'Servo flap', m: 0, s: 1 } };
  var TIERS = [[90, 'Hall of Fame', 'hof'], [80, 'Gold', 'gold'], [70, 'Silver', 'silver'], [0, 'Bronze', 'bronze']];

  /* ---------------- state ---------------- */
  var P = (function () { try { return JSON.parse(localStorage.getItem('bb-prog1')) || { xp: 0, matches: 0, comps: 0 }; } catch (e) { return { xp: 0, matches: 0, comps: 0 }; } })();
  function saveP() { try { localStorage.setItem('bb-prog1', JSON.stringify(P)); } catch (e) {} }
  function level() { return Math.floor(P.xp / 150); }
  function attrBudget() { return 24 + 3 * level(); }
  function badgeBudget() { return Math.min(12, 3 + level()); }

  function newMy(arch) {
    var A = ARCH[arch], a = {}; for (var k in A.base) a[k] = A.base[k];
    return { arch: arch, a: a, w: A.size[0], l: A.size[1], h: A.size[2], ext: 4, lh: 14, ballast: 0, wheel: 3.5, dt: A.dt, intake: 'roller', cap: 4, mount: 'front', hood: 45, badges: {} };
  }
  var my = B.my;
  if (!my || !ARCH[my.arch]) { my = newMy('cycler'); my.badges = { lime: 2, odo: 1 }; my.a.aim = 60; my.a.int = 66; B.my = my; }
  var tab = 0, notice = '', shopEl = $('shop'), wkr = document.querySelector('.wk-r');

  /* ---------------- rules ---------------- */
  function pointCost(v) { return v < 70 ? 1 : v < 85 ? 2 : 3; }
  function costBetween(from, to) { var c = 0, v; for (v = from; v < to; v++) c += pointCost(v); return c; }
  function spent() { var c = 0, A = ARCH[my.arch]; ATTRS.forEach(function (x) { c += costBetween(A.base[x[0]], my.a[x[0]]); }); return c; }
  function badgeSpent() { var c = 0; for (var k in my.badges) c += my.badges[k] || 0; return c; }
  function cap(k) {
    var A = ARCH[my.arch], size = (my.w * my.l - 225) / 100, bal = my.ballast, adj = { str: 14 * size + .8 * bal, spd: -12 * size - .6 * bal, acc: -12 * size - bal, hnd: -8 * size, int: 6 * size, end: 4 * size, pwr: 0, aim: 0, rof: 0 }[k] || 0;
    return clamp(Math.round(A.caps[k] + adj), A.base[k], 99);
  }
  function counts() {
    var m = [], s = [], d = DTS[my.dt], it = INTAKES[my.intake];
    m.push(['Drivetrain (' + d.name + ')', d.m]); if (d.s) s.push(['Swerve steering', d.s]);
    if (it.m) m.push(['Intake', it.m]); if (it.s) s.push(['Intake flap', it.s]);
    m.push(['Flywheel', 1]); if (my.badges.dual) m.push(['Second flywheel', 1]); if (my.badges.turret) m.push(['Turret', 1]);
    s.push(['Feeder', 1]); if (my.badges.hood) s.push(['Hood', 1]); if (my.lh > my.h) m.push(['Launcher lift', 1]);
    var mt = 0, st = 0; m.forEach(function (x) { mt += x[1]; }); s.forEach(function (x) { st += x[1]; });
    return { m: m, s: s, motors: mt, servos: st };
  }
  function inspect() {
    var c = counts(), exp = my.l + my.ext, items = [], hubs = (c.motors > 4 || c.servos > 6) ? 2 : 1;
    function it(rule, label, ok, detail) { items.push({ rule: rule, label: label, ok: ok, detail: detail }); }
    it('R102', 'Starting size inside an 18 in cube', my.w <= 18 && my.l <= 18 && my.h <= 18, my.w + ' × ' + my.l + ' × ' + my.h + ' in');
    it('R105.A', 'Expanded size inside 18 × 24 × 29 in', my.w <= 18 && exp <= 24 && my.lh <= 29, my.w + ' × ' + exp + ' × ' + Math.max(my.h, my.lh) + ' in');
    it('R503', 'No more than 8 motors', c.motors <= 8, c.motors + ' motors');
    it('R503', 'No more than 8 servos', c.servos <= 8, c.servos + ' servos');
    it('R701', 'One Control Hub, at most one Expansion Hub', hubs <= 2, hubs === 1 ? 'Control Hub only' : 'Control Hub + Expansion Hub');
    it('G407', 'Holds no more than 4 elements', my.cap <= 4, my.cap + ' at once');
    it('R601', 'One 12 V NiMH battery', true, 'Fits in the battery bay');
    var pass = items.every(function (x) { return x.ok; });
    return { pass: pass, items: items, counts: c, hubs: hubs };
  }

  /* ---------------- derive the physics numbers ---------------- */
  function lv(id) { return my.badges[id] || 0; }
  function derive() {
    var a = my.a, o = B;
    o.w = my.w; o.l = my.l; o.hgt = my.h; o.ext = my.ext; o.lh = my.lh; o.ballast = my.ballast; o.wheelSize = my.wheel; o.dt = my.dt; o.cap = my.cap; o.intakeType = my.intake; o.back = my.mount === 'rear'; o.hood = my.hood;
    o.gear = +(.7 + .72 * a.spd / 99).toFixed(3); o.accMul = .7 + .75 * a.acc / 99; o.turnMul = (.75 + .55 * a.hnd / 99) * [1, .98, .95, .92][lv('grip')];
    o.strafe = .7 + .26 * a.hnd / 99; o.push = (1 + .55 * a.str / 99) * [1, 1.1, 1.2, 1.3][lv('grip')];
    o.ispd = 1 + 2 * a.int / 99; o.iw = Math.max(6, o.w - 2 - (1 - a.int / 99) * 4);
    o.power = 1 + 9 * a.pwr / 99; o.acc = 1 + 9 * a.aim / 99; o.rate = Math.min(10, 1 + 9 * a.rof / 99 + lv('dual') * .4);
    o.endure = Math.min(1, a.end / 99 + [0, .08, .16, .25][lv('batt')]);
    o.hoodAuto = [0, .5, .75, 1][lv('hood')]; o.idleSpin = [.45, .6, .75, .9][lv('idle')];
    o.lime = lv('lime') > 0; o.limeSig = [.65, .86, .75, .62][lv('lime')]; o.turret = lv('turret') > 0; o.odo = lv('odo') > 0; o.odoSig = [1, .96, .92, .88][lv('odo')];
    o.sensor = lv('sens') > 0; o.dual = lv('dual') > 0; o.spoiler = o.spoiler; o.my = my;
    core.save();
  }

  /* ---------------- OVR ---------------- */
  function ovr() { var t = 0; ATTRS.forEach(function (x) { t += my.a[x[0]] * W_OVR[x[0]]; }); return clamp(Math.round(34 + t * .66), 40, 99); }
  function tier(v) { for (var i = 0; i < TIERS.length; i++) if (v >= TIERS[i][0]) return TIERS[i]; return TIERS[3]; }

  /* ---------------- render ---------------- */
  var TABS = ['Archetype', 'Attributes', 'Size', 'Hardware', 'Badges', 'Look'];
  function render() {
    if (shopEl && wkr) { shopEl.style.display = 'none'; wkr.appendChild(shopEl); }
    derive(); var ins = inspect(), h = '<div class="mb-tabs" role="tablist">' + TABS.map(function (t, i) { return '<button type="button" role="tab" data-t="' + i + '" class="' + (i === tab ? 'on' : '') + '">' + t + '</button>'; }).join('') + '</div>';
    if (notice) h += '<p class="mb-note">' + esc(notice) + '</p>';
    h += '<div class="mb-pane">' + [paneArch, paneAttr, paneSize, paneHw, paneBadge, function () { return '<div id="mb-look"></div>'; }][tab](ins) + '</div>';
    root.innerHTML = h;
    var look = $('mb-look'); if (look && shopEl) { shopEl.style.display = 'block'; look.appendChild(shopEl); }
    bind(); side(ins);
  }
  function paneArch() {
    return '<p class="d-sub">Your archetype sets your starting attributes and how high each one can go. Switching resets your attribute points.</p><div class="mb-arch">' + Object.keys(ARCH).map(function (k) {
      var A = ARCH[k], best = ATTRS.slice().sort(function (x, y) { return A.caps[y[0]] - A.caps[x[0]]; }).slice(0, 3), low = ATTRS.slice().sort(function (x, y) { return A.caps[x[0]] - A.caps[y[0]]; })[0];
      return '<button type="button" class="mb-ac ' + (my.arch === k ? 'on' : '') + '" data-arch="' + k + '"><b>' + A.name + '</b><em>' + A.tag + '</em><span>' + A.desc + '</span><i>Top caps: ' + best.map(function (x) { return x[1]; }).join(', ') + '</i><i class="lo">Weakness: ' + low[1] + '</i></button>';
    }).join('') + '</div>';
  }
  function paneAttr() {
    var left = attrBudget() - spent();
    var h = '<div class="mb-pts"><b>' + left + '</b> attribute points left <span>Level ' + level() + ' · earn more by playing matches</span></div><div class="mb-attrs">';
    ATTRS.forEach(function (x) {
      var k = x[0], v = my.a[k], c = cap(k), base = ARCH[my.arch].base[k], nc = v < 99 ? pointCost(v) : 0;
      h += '<div class="mb-at"><div class="mb-ah"><b>' + x[1] + '</b><span>' + x[2] + '</span></div><div class="mb-bar"><i style="width:' + v + '%"></i><u style="left:' + base + '%"></u><s style="left:' + c + '%"></s></div><div class="mb-av"><button type="button" data-a="' + k + '" data-d="-1" aria-label="Lower ' + x[1] + '"' + (v <= base ? ' disabled' : '') + '>−</button><b>' + v + '</b><button type="button" data-a="' + k + '" data-d="1" aria-label="Raise ' + x[1] + '"' + (v >= c || left < nc ? ' disabled' : '') + '>+</button><em>' + (v >= c ? 'Capped' : nc + ' pt') + '</em></div></div>';
    });
    return h + '</div><p class="d-note">The white tick is your archetype\'s starting value and the gold line is your current cap. A bigger footprint raises Strength and Intake caps but lowers Speed and Acceleration caps. Ballast does the same.</p><button type="button" class="d-btn" id="mb-reset-a">Reset attributes</button>';
  }
  function slider(id, label, min, max, step, val, unit, rule, lim) {
    var bad = lim != null && val > lim;
    return '<label class="mb-sl' + (bad ? ' bad' : '') + '"><span>' + label + (rule ? ' <i>' + rule + '</i>' : '') + '</span><input type="range" data-s="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output>' + val + unit + '</output></label>';
  }
  function paneSize(ins) {
    var W = 200, sc = 5.6, ox = 30, oy = 8, ex = my.l + my.ext;
    var svg = '<svg class="mb-fp" viewBox="0 0 ' + W + ' 150" role="img" aria-label="Footprint against the 18 inch cube"><rect x="' + ox + '" y="' + oy + '" width="' + 18 * sc + '" height="' + 18 * sc + '" fill="none" stroke="#6bd48a" stroke-dasharray="4 3"/><rect x="' + ox + '" y="' + oy + '" width="' + 18 * sc + '" height="' + 24 * sc + '" fill="none" stroke="#f3b94a" stroke-dasharray="2 4"/>' +
      '<rect x="' + ox + '" y="' + (oy + 24 * sc - ex * sc) + '" width="' + my.w * sc + '" height="' + ex * sc + '" fill="rgba(243,185,74,.18)" stroke="' + (ex > 24 || my.w > 18 ? '#ff6b5e' : '#f3b94a') + '"/>' +
      '<rect x="' + ox + '" y="' + (oy + 24 * sc - my.l * sc) + '" width="' + my.w * sc + '" height="' + my.l * sc + '" fill="rgba(255,255,255,.12)" stroke="' + (my.w > 18 || my.l > 18 ? '#ff6b5e' : '#fff') + '"/>' +
      '<text x="' + (ox + 18 * sc + 6) + '" y="' + (oy + 12) + '" fill="#6bd48a" font-size="9">18 in start</text><text x="' + (ox + 18 * sc + 6) + '" y="' + (oy + 24) + '" fill="#f3b94a" font-size="9">24 in expanded</text></svg>';
    return '<p class="d-sub">Size sets your caps. Anything outside the rules fails inspection (shown in red).</p><div class="mb-size"><div class="mb-sliders">' +
      slider('w', 'Width', 12, 20, .5, my.w, ' in', 'R102 ≤ 18', 18) + slider('l', 'Length', 12, 20, .5, my.l, ' in', 'R102 ≤ 18', 18) + slider('h', 'Starting height', 8, 24, 1, my.h, ' in', 'R102 ≤ 18', 18) +
      slider('ext', 'Intake extension', 0, 12, 1, my.ext, ' in', 'length + ext ≤ 24', 24 - my.l) + slider('lh', 'Launcher height', 10, 32, 1, my.lh, ' in', 'R105 ≤ 29', 29) + slider('ballast', 'Ballast', 0, 15, .5, my.ballast, ' lb', 'no weight limit (R104)') + slider('wheel', 'Wheel diameter', 2.5, 4.5, .25, my.wheel, ' in', '') +
      '</div>' + svg + '</div>';
  }
  function chip(t, bad) { return '<span class="mb-chip' + (bad ? ' bad' : '') + '">' + t + '</span>'; }
  function paneHw(ins) {
    var c = ins.counts, h = '<div class="mb-gauge"><div><b class="' + (c.motors > 8 ? 'bad' : '') + '">' + c.motors + ' / 8</b> motors<div class="mb-g"><i class="' + (c.motors > 8 ? 'bad' : '') + '" style="width:' + clamp(c.motors / 8 * 100, 0, 100) + '%"></i></div>' + c.m.map(function (x) { return chip(x[0] + ' ' + x[1]); }).join('') + '</div><div><b class="' + (c.servos > 8 ? 'bad' : '') + '">' + c.servos + ' / 8</b> servos<div class="mb-g"><i class="' + (c.servos > 8 ? 'bad' : '') + '" style="width:' + clamp(c.servos / 8 * 100, 0, 100) + '%"></i></div>' + c.s.map(function (x) { return chip(x[0] + ' ' + x[1]); }).join('') + '</div></div>';
    h += '<h4>Drivetrain</h4><div class="mb-opts">' + Object.keys(DTS).map(function (k) { var d = DTS[k]; return '<button type="button" class="mb-op ' + (my.dt === k ? 'on' : '') + '" data-dt="' + k + '"><b>' + d.name + '</b><span>' + d.m + ' motors' + (d.s ? ' + ' + d.s + ' servos' : '') + '</span><em>' + d.note + '</em></button>'; }).join('') + '</div>';
    h += '<h4>Intake</h4><div class="mb-opts">' + Object.keys(INTAKES).map(function (k) { var d = INTAKES[k]; return '<button type="button" class="mb-op ' + (my.intake === k ? 'on' : '') + '" data-in="' + k + '"><b>' + d.name + '</b><span>' + (d.m ? d.m + ' motor' : d.s + ' servo') + '</span></button>'; }).join('') + '</div>';
    h += '<h4>Storage and launcher</h4><div class="mb-sliders">' + slider('cap', 'Elements held', 1, 6, 1, my.cap, '', 'G407 ≤ 4', 4) + slider('hood', 'Hood angle', 20, 70, 1, my.hood, '°', 'steeper = shorter range') + '</div>';
    h += '<div class="mb-opts two"><button type="button" class="mb-op ' + (my.mount === 'front' ? 'on' : '') + '" data-mt="front"><b>Launcher at the front</b><span>Shoot where you drive</span></button><button type="button" class="mb-op ' + (my.mount === 'rear' ? 'on' : '') + '" data-mt="rear"><b>Launcher at the back</b><span>Intake forward, shoot backward</span></button></div>';
    return h + '<p class="d-note">Rules not modelled as options because they are simply banned: pneumatics and vacuum (R801), solenoids and electromagnets (R506), and grabbing the floor (R204). Mecanum and omni wheels are allowed (R303).</p>';
  }
  function paneBadge() {
    var left = badgeBudget() - badgeSpent();
    var h = '<div class="mb-pts"><b>' + left + '</b> badge points left <span>Bronze 1 · Silver 2 · Gold 3 points. Each level needs a higher attribute.</span></div><div class="mb-badges">';
    BADGES.forEach(function (b) {
      var L = lv(b.id), k = b.req[0], lab = ATTRS.filter(function (x) { return x[0] === k; })[0][1];
      h += '<div class="mb-bd ' + (L ? 'on' : '') + '"><div class="mb-bh"><b>' + b.name + '</b><span>' + b.hw + '</span></div><p>' + b.desc + '</p><div class="mb-lv">';
      for (var i = 1; i <= 3; i++) { var ok = my.a[k] >= b.req[i], cost = i - L, can = ok && (i <= L || cost <= left); h += '<button type="button" data-b="' + b.id + '" data-l="' + (i === L ? i - 1 : i) + '" class="L' + i + (L >= i ? ' on' : '') + '"' + (ok ? '' : ' disabled') + (!can && ok && i > L ? ' disabled' : '') + ' title="' + ['Bronze', 'Silver', 'Gold'][i - 1] + (ok ? '' : ' needs ' + lab + ' ' + b.req[i]) + '"><i></i>' + ['Bronze', 'Silver', 'Gold'][i - 1] + '<small>' + (ok ? b.fx[i - 1] : lab + ' ' + b.req[i]) + '</small></button>'; }
      h += '</div></div>';
    });
    return h + '</div>';
  }
  function side(ins) {
    var v = ovr(), t = tier(v), xpIn = P.xp % 150;
    $('mb-ovr').innerHTML = '<div class="mb-o ' + t[2] + '"><div class="mb-n"><b>' + v + '</b><span>OVR</span></div><div><strong>' + esc(ARCH[my.arch].name) + '</strong><em>' + t[1] + ' · Level ' + level() + '</em><div class="mb-xp"><i style="width:' + xpIn / 150 * 100 + '%"></i></div><small>' + xpIn + ' / 150 XP to Level ' + (level() + 1) + '</small></div></div>' +
      '<div class="mb-left"><span>' + (attrBudget() - spent()) + ' attribute points</span><span>' + (badgeBudget() - badgeSpent()) + ' badge points</span></div>';
    var s = core.stats(B), bars = [['Top speed', s.speed / 75, Math.round(s.speed) + ' in/s'], ['Acceleration', s.accel / 14, s.accel.toFixed(1)], ['Turn rate', s.turn / 5, (s.turn * 57.3).toFixed(0) + '°/s'], ['Push mass', s.pm / 60, s.pm.toFixed(0) + ' lb'], ['Shot range', s.range / 150, (Math.round(s.range / 12 * 10) / 10) + ' ft'], ['Shot spread', 1 - Math.min(1, s.sig / 2), (s.sig * 100).toFixed(0) + ' mrad'], ['Cycle time', 1 - Math.min(1, s.cd / 1), s.cd.toFixed(2) + ' s'], ['Intake reach', s.reach / 16, s.reach.toFixed(1) + ' in']];
    $('wk-stats').innerHTML = bars.map(function (b) { return '<div class="st"><span>' + b[0] + '</span><div><i style="width:' + clamp(b[1] * 100, 4, 100) + '%"></i></div><em>' + b[2] + '</em></div>'; }).join('') + '<p class="wk-w">Robot weight ' + s.raw.toFixed(1) + ' lb. FTC has no weight limit (R104), but heavy robots accelerate slowly.</p>';
    $('mb-insp').innerHTML = '<div class="mb-in ' + (ins.pass ? 'ok' : 'no') + '"><h4>' + (ins.pass ? 'Inspection: PASSED' : 'Inspection: FAILED') + '</h4><ul>' + ins.items.map(function (x) { return '<li class="' + (x.ok ? 'ok' : 'no') + '"><b>' + (x.ok ? '✔' : '✖') + '</b><span>' + x.rule + ' · ' + x.label + '<small>' + x.detail + '</small></span></li>'; }).join('') + '</ul></div>';
    $('wk-name').textContent = B.name || 'Unnamed robot';
  }

  /* ---------------- events ---------------- */
  function enforce() { // lower attributes that now exceed a cap (size changed)
    var lost = 0; ATTRS.forEach(function (x) { var c = cap(x[0]); if (my.a[x[0]] > c) { my.a[x[0]] = c; lost++; } });
    BADGES.forEach(function (b) { var k = b.req[0]; for (var L = lv(b.id); L > 0 && my.a[k] < b.req[L]; L--) my.badges[b.id] = L - 1; });
    notice = lost ? 'Some attributes were lowered to fit your new size caps.' : '';
  }
  function bind() {
    root.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { tab = +b.dataset.t; notice = ''; render(); }); });
    root.querySelectorAll('[data-arch]').forEach(function (b) { b.addEventListener('click', function () { var keep = { w: my.w, l: my.l }; var nm = newMy(b.dataset.arch); my = nm; B.my = my; notice = 'Archetype changed to ' + ARCH[my.arch].name + '. Attributes reset.'; render(); }); });
    root.querySelectorAll('[data-a]').forEach(function (b) { b.addEventListener('click', function (e) {
      var k = b.dataset.a, d = +b.dataset.d * (e.shiftKey ? 5 : 1), A = ARCH[my.arch], v = my.a[k];
      for (var i = 0; i < Math.abs(d); i++) { var nv = my.a[k] + (d > 0 ? 1 : -1); if (nv < A.base[k] || nv > cap(k)) break; if (d > 0 && attrBudget() - spent() < pointCost(my.a[k])) break; my.a[k] = nv; }
      enforce(); notice = ''; render();
    }); });
    var ra = $('mb-reset-a'); if (ra) ra.addEventListener('click', function () { var A = ARCH[my.arch]; for (var k in A.base) my.a[k] = A.base[k]; enforce(); render(); });
    root.querySelectorAll('[data-s]').forEach(function (inp) { inp.addEventListener('input', function () {
      var k = inp.dataset.s, v = parseFloat(inp.value); my[k] = v; if (k === 'w' || k === 'l' || k === 'ballast') enforce(); inp.nextElementSibling.textContent = v + (k === 'hood' ? '°' : k === 'cap' ? '' : k === 'ballast' ? ' lb' : ' in'); derive(); side(inspect());
    }); inp.addEventListener('change', function () { render(); }); });
    root.querySelectorAll('[data-dt]').forEach(function (b) { b.addEventListener('click', function () { my.dt = b.dataset.dt; render(); }); });
    root.querySelectorAll('[data-in]').forEach(function (b) { b.addEventListener('click', function () { my.intake = b.dataset.in; render(); }); });
    root.querySelectorAll('[data-mt]').forEach(function (b) { b.addEventListener('click', function () { my.mount = b.dataset.mt; render(); }); });
    root.querySelectorAll('[data-b]').forEach(function (b) { b.addEventListener('click', function () {
      var id = b.dataset.b, L = +b.dataset.l, bd = BADGES.filter(function (x) { return x.id === id; })[0], cur = lv(id);
      var want = L; if (want > cur && badgeBudget() - badgeSpent() < want - cur) return; my.badges[id] = want; notice = ''; render();
    }); });
  }

  /* ---------------- public ---------------- */
  var gateEl = null;
  window.bbMy = {
    refresh: function () { if (document.querySelector('[data-pane="config"]').style.display !== 'none') side(inspect()); },
    inspect: inspect,
    gate: function () {
      var r = inspect(); if (r.pass) return true;
      core.showView('config'); tab = tab === 5 ? 3 : tab; notice = 'Inspection failed: ' + r.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.rule + ' ' + x.label.toLowerCase(); }).join('; ') + '. Fix these to play.'; render();
      var app = $('app'); app.scrollIntoView({ block: 'start', behavior: 'smooth' }); return false;
    },
    ovr: ovr, level: level, get my() { return my; }, get progress() { return P; },
    matchDone: function (r) {
      var xp = r.comp ? (r.res === 'win' ? 45 : r.res === 'tie' ? 30 : 22) : (r.mode === 'free' ? 0 : r.res === 'win' ? 36 : r.res === 'tie' ? 24 : 16);
      xp += r.mode === 'free' ? 0 : Math.round(Math.min(60, r.mine.total) * .3); var lvOld = level(); P.xp += xp; P.matches++; saveP();
      if (level() > lvOld) notice = 'Level up! You have more attribute and badge points to spend.'; return xp;
    },
    addXp: function (n) { P.xp += n; saveP(); return n; }, saveP: saveP,
    rating: function () { return ovr(); }
  };
  render();
  var tn = $('wk-in-name'); if (tn) tn.addEventListener('input', function () { $('wk-name').textContent = tn.value || 'Unnamed robot'; });
})();
