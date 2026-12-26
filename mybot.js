/* BioBuzz Simulator robot builder.
   Every setting is a real engineering choice in real units: drive motor and gearing, wheel diameter, traction, chassis size and
   mass, flywheel diameter and speed, hood angle, battery wiring. There are no preset robots and no archetypes. A short virtual
   test drive on the same physics engine used in matches reports what the choices add up to, and the inspector checks the result
   against the 2026-27 robot rules (R102 size, R105 expansion, R503 motors and servos, R701 controllers, G407 capacity). */
(function () {
  'use strict';
  var core = window.bbCore, root = document.getElementById('mybot'); if (!core || !root) return;
  var B = core.build, $ = function (i) { return document.getElementById(i); };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var DTS = {
    mecanum: { name: 'Mecanum', m: 4, s: 0, note: 'Strafes in any direction. Rollers push at 45 degrees, so each wheel gives up some traction and sideways speed.' },
    tank: { name: 'Tank (6 wheel)', m: 4, s: 0, note: 'Highest traction and the best shoving power. It cannot strafe and turns by skidding.' },
    swerve: { name: 'Swerve', m: 4, s: 4, note: 'Four steering servos. Full traction in any direction, most parts, hardest to build.' }
  };
  var MOTORS = [[117, '50.9:1', 'Torque'], [223, '26.9:1', 'Strong'], [312, '19.2:1', 'All-round'], [435, '13.7:1', 'Fast']];
  var INTAKES = { roller: { name: 'Roller', m: 1, s: 0 }, brush: { name: 'Brush', m: 1, s: 0 }, wheels: { name: 'Compliant wheels', m: 1, s: 0 }, flap: { name: 'Servo flap', m: 0, s: 1 } };
  var WIRES = { std: { name: 'Standard wiring', endure: .4, mass: 0 }, tidy: { name: 'Tidy 16 AWG', endure: .55, mass: .15 }, heavy: { name: 'Low resistance 14 AWG', endure: .72, mass: .4 } };
  var tab = 0, notice = '', shopEl = $('shop'), wkr = document.querySelector('.wk-r');
  var TABS = ['Chassis', 'Drivetrain', 'Intake', 'Launcher', 'Electronics', 'Look'];
  if (!B.wire) B.wire = 'std';
  if (B.feed == null) B.feed = .35;
  B.my = null;

  /* ---------------- rules ---------------- */
  function counts() {
    var m = [], s = [], d = DTS[B.dt], it = INTAKES[B.intakeType];
    m.push(['Drivetrain (' + d.name + ')', d.m]); if (d.s) s.push(['Swerve steering', d.s]);
    if (it.m) m.push(['Intake', it.m]); if (it.s) s.push(['Intake flap', it.s]);
    m.push(['Flywheel', 1]); if (B.dual) m.push(['Second flywheel', 1]); if (B.turret) m.push(['Turret', 1]);
    s.push(['Feeder', 1]); if (B.hoodAuto) s.push(['Hood', 1]); if (B.lh > B.hgt) m.push(['Launcher lift', 1]);
    var mt = 0, st = 0; m.forEach(function (x) { mt += x[1]; }); s.forEach(function (x) { st += x[1]; });
    return { m: m, s: s, motors: mt, servos: st };
  }
  function inspect() {
    var c = counts(), exp = B.l + B.ext, items = [], hubs = (c.motors > 4 || c.servos > 6) ? 2 : 1;
    function it(rule, label, ok, detail) { items.push({ rule: rule, label: label, ok: ok, detail: detail }); }
    it('R102', 'Starting size inside an 18 in cube', B.w <= 18 && B.l <= 18 && B.hgt <= 18, B.w + ' × ' + B.l + ' × ' + B.hgt + ' in');
    it('R105.A', 'Expanded size inside 18 × 24 × 29 in', B.w <= 18 && exp <= 24 && B.lh <= 29, B.w + ' × ' + exp + ' × ' + Math.max(B.hgt, B.lh) + ' in');
    it('R503', 'No more than 8 motors', c.motors <= 8, c.motors + ' motors');
    it('R503', 'No more than 8 servos', c.servos <= 8, c.servos + ' servos');
    it('R701', 'One Control Hub, at most one Expansion Hub', hubs <= 2, hubs === 1 ? 'Control Hub only' : 'Control Hub + Expansion Hub');
    it('G407', 'Holds no more than 4 elements', B.cap <= 4, B.cap + ' at once');
    it('R601', 'One 12 V NiMH battery', true, 'Fits in the battery bay');
    return { pass: items.every(function (x) { return x.ok; }), items: items, counts: c, hubs: hubs };
  }

  /* ---------------- numbers the match code reads ---------------- */
  function derive() {
    B.iw = Math.min(B.iw, B.w - 1); B.ispd = clamp(B.ispd, 1, 3);
    B.endure = WIRES[B.wire].endure; B.my = null;
    B.rate = clamp((.95 - B.feed) / .07, 1, 10);
    B.accMul = 1; B.turnMul = 1; B.push = 1;
    core.save();
  }

  /* ---------------- controls ---------------- */
  var FMT = {
    wheelSize: function (v) { return v.toFixed(2) + ' in (' + Math.round(v * 25.4) + ' mm)'; }, gear: function (v) { return v.toFixed(2) + ' : 1'; }, ballast: function (v) { return v + ' lb'; },
    flyRpm: function (v) { return v + ' rpm'; }, feed: function (v) { return v.toFixed(2) + ' s'; }, flyDia: function (v) { return v.toFixed(1) + ' in'; }, hood: function (v) { return v + '°'; },
    flySet: function (v) { return Math.round(v * 100) + '%'; }, acc: function (v) { return v.toFixed(1) + ' / 10'; }, ispd: function (v) { return v.toFixed(1); }
  };
  function slider(k, label, min, max, step, unit, rule, lim) {
    var v = B[k], bad = lim != null && v > lim, shown = FMT[k] ? FMT[k](v) : v + unit;
    return '<label class="mb-sl' + (bad ? ' bad' : '') + '"><span>' + label + (rule ? ' <i>' + rule + '</i>' : '') + '</span><input type="range" data-s="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '"><output>' + shown + '</output></label>';
  }
  function opt(field, value, title, sub, on) { return '<button type="button" class="mb-op ' + (on ? 'on' : '') + '" data-o="' + field + '" data-v="' + value + '"><b>' + title + '</b><span>' + sub + '</span></button>'; }
  function toggle(field, title, sub) { var on = field === 'idleSpinOn' ? B.idleSpin > .45 : B[field]; return '<button type="button" class="mb-op ' + (on ? 'on' : '') + '" data-tg="' + field + '"><b>' + title + '</b><span>' + sub + '</span></button>'; }
  function chip(t, bad) { return '<span class="mb-chip' + (bad ? ' bad' : '') + '">' + t + '</span>'; }

  function paneChassis() {
    var W = 200, sc = 5.6, ox = 30, oy = 8, ex = B.l + B.ext;
    var svg = '<svg class="mb-fp" viewBox="0 0 ' + W + ' 150" role="img" aria-label="Footprint against the 18 inch cube"><rect x="' + ox + '" y="' + oy + '" width="' + 18 * sc + '" height="' + 18 * sc + '" fill="none" stroke="#6bd48a" stroke-dasharray="4 3"/>' +
      '<rect x="' + ox + '" y="' + (oy + 24 * sc - ex * sc) + '" width="' + B.w * sc + '" height="' + ex * sc + '" fill="rgba(243,185,74,.18)" stroke="' + (ex > 24 || B.w > 18 ? '#ff6b5e' : '#f3b94a') + '"/>' +
      '<rect x="' + ox + '" y="' + (oy + 24 * sc - B.l * sc) + '" width="' + B.w * sc + '" height="' + B.l * sc + '" fill="rgba(255,255,255,.12)" stroke="' + (B.w > 18 || B.l > 18 ? '#ff6b5e' : '#fff') + '"/>' +
      '<text x="' + (ox + 18 * sc + 6) + '" y="' + (oy + 12) + '" fill="#6bd48a" font-size="9">18 in start</text><text x="' + (ox + 18 * sc + 6) + '" y="' + (oy + 24) + '" fill="#f3b94a" font-size="9">24 in expanded</text></svg>';
    return '<p class="d-sub">Size is limited by the rules, not by points. Anything outside them fails inspection (shown in red). Weight has no limit (R104), but mass costs acceleration.</p><div class="mb-size"><div class="mb-sliders">' +
      slider('w', 'Width', 12, 20, .25, ' in', 'R102 ≤ 18', 18) + slider('l', 'Length', 12, 20, .25, ' in', 'R102 ≤ 18', 18) + slider('hgt', 'Starting height', 8, 24, 1, ' in', 'R102 ≤ 18', 18) +
      slider('ext', 'Intake extension', 0, 12, 1, ' in', 'length + ext ≤ 24', 24 - B.l) + slider('ballast', 'Ballast', 0, 15, .5, ' lb', 'no weight limit (R104)') + '</div>' + svg + '</div>';
  }
  function paneDrive() {
    var h = '<h4>Drivetrain</h4><div class="mb-opts">' + Object.keys(DTS).map(function (k) { var d = DTS[k]; return opt('dt', k, d.name, d.m + ' motors' + (d.s ? ' + ' + d.s + ' servos' : ''), B.dt === k); }).join('') + '</div><p class="d-note">' + DTS[B.dt].note + '</p>';
    h += '<h4>Drive motors (goBILDA 5203 series)</h4><div class="mb-opts">' + MOTORS.map(function (m) { return opt('drpm', m[0], m[0] + ' rpm', m[1] + ' · ' + m[2], B.drpm === m[0]); }).join('') + '</div>';
    h += '<div class="mb-sliders">' + slider('gear', 'External gearing', .7, 1.5, .05, '', 'higher = faster, weaker') + slider('wheelSize', 'Wheel diameter', 2.8, 4.5, .01, ' in', 'bigger = faster, less pushing force') + '</div>';
    h += '<h4>Traction</h4><div class="mb-opts two">' + opt('tread', 1, 'Standard tread', 'Normal grip', B.tread === 1) + opt('tread', 1.12, 'Soft tread', '+12% grip', B.tread === 1.12) + '</div>';
    h += '<p class="d-note">Motors follow a real torque-speed line and share one battery that sags under load. Traction is limited by friction at each wheel, so a heavy robot with weak wheels spins them instead of pushing. Mecanum wheels give less grip than rubber because their rollers act at 45 degrees.</p>';
    return h;
  }
  function paneIntake() {
    var h = '<h4>Intake</h4><div class="mb-opts">' + Object.keys(INTAKES).map(function (k) { var d = INTAKES[k]; return opt('intakeType', k, d.name, d.m ? d.m + ' motor' : d.s + ' servo', B.intakeType === k); }).join('') + '</div>';
    h += '<div class="mb-sliders">' + slider('iw', 'Intake width', 6, 18, .5, ' in', 'must fit the chassis', B.w - 1) + slider('ispd', 'Reach', 1, 3, .1, '', 'how far the intake grabs past the bumper') + slider('cap', 'Elements held', 1, 6, 1, '', 'G407 ≤ 4', 4) + '</div>';
    return h;
  }
  function paneLauncher() {
    var h = '<h4>Flywheel</h4><div class="mb-sliders">' + slider('flyDia', 'Wheel diameter', 2.5, 4.5, .1, ' in', 'more rim speed, more spin-up energy') + slider('flyRpm', 'Top flywheel speed', 2000, 5400, 50, ' rpm', 'sets the fastest shot') + slider('flySet', 'Manual shot speed', .3, 1, .01, '', 'used when you shoot without aim assist') + '</div>';
    h += '<h4>Hood and feeder</h4><div class="mb-sliders">' + slider('hood', 'Hood angle', 20, 70, 1, '°', 'steeper arc works closer to the HIVE') + slider('feed', 'Feeder cycle', .15, .9, .01, ' s', 'time between shots') + slider('lh', 'Launcher height', 10, 32, 1, ' in', 'R105 ≤ 29', 29) + '</div>';
    h += '<div class="mb-opts">' + toggle('hoodAuto', 'Servo hood', 'Retunes the angle for each shot (+1 servo)') + toggle('dual', 'Dual flywheel', 'Faster, steadier launch, less speed drop per shot (+1 motor)') + toggle('turret', 'Turret', 'Aim without turning the chassis (+1 motor)') + toggle('back', 'Launcher at the rear', 'Shoot backwards while you drive forwards') + toggle('idleSpinOn', 'Idle spin', 'Keeps the flywheel warm between shots') + '</div>';
    return h;
  }
  function paneElec(ins) {
    var c = ins.counts, h = '<div class="mb-gauge"><div><b class="' + (c.motors > 8 ? 'bad' : '') + '">' + c.motors + ' / 8</b> motors<div class="mb-g"><i class="' + (c.motors > 8 ? 'bad' : '') + '" style="width:' + clamp(c.motors / 8 * 100, 0, 100) + '%"></i></div>' + c.m.map(function (x) { return chip(x[0] + ' ' + x[1]); }).join('') + '</div>' +
      '<div><b class="' + (c.servos > 8 ? 'bad' : '') + '">' + c.servos + ' / 8</b> servos<div class="mb-g"><i class="' + (c.servos > 8 ? 'bad' : '') + '" style="width:' + clamp(c.servos / 8 * 100, 0, 100) + '%"></i></div>' + c.s.map(function (x) { return chip(x[0] + ' ' + x[1]); }).join('') + '</div></div>';
    h += '<h4>Sensors</h4><div class="mb-opts">' + toggle('lime', 'Limelight vision', 'A smart camera tracks the target so aim assist can line up shots') + toggle('odo', 'Odometry pods', 'Dead wheels give accurate position, so shots stay steady') + toggle('sensor', 'Distance sensors', 'Detect elements early so the intake reaches further') + '</div>';
    h += '<div class="mb-sliders">' + slider('acc', 'Flywheel and aim tuning', 1, 10, .5, '', 'better tuning shrinks shot scatter') + '</div>';
    h += '<h4>Wiring and power</h4><div class="mb-opts">' + Object.keys(WIRES).map(function (k) { var w = WIRES[k]; return opt('wire', k, w.name, w.mass ? '+' + w.mass + ' lb, less voltage sag' : 'Typical voltage sag', B.wire === k); }).join('') + '</div>';
    h += '<p class="d-note">Rules not modelled as options because they are simply banned: pneumatics and vacuum (R801), solenoids and electromagnets (R506), and grabbing the floor (R204). Mecanum and omni wheels are allowed (R303).</p>';
    return h;
  }

  /* ---------------- render ---------------- */
  function render() {
    if (shopEl && wkr) { shopEl.style.display = 'none'; wkr.appendChild(shopEl); }
    derive(); var ins = inspect(), h = '<div class="mb-tabs" role="tablist">' + TABS.map(function (t, i) { return '<button type="button" role="tab" data-t="' + i + '" class="' + (i === tab ? 'on' : '') + '">' + t + '</button>'; }).join('') + '</div>';
    if (notice) h += '<p class="mb-note">' + esc(notice) + '</p>';
    h += '<div class="mb-pane">' + [paneChassis, paneDrive, paneIntake, paneLauncher, paneElec, function () { return '<div id="mb-look"></div>'; }][tab](ins) + '</div>';
    root.innerHTML = h;
    var look = $('mb-look'); if (look && shopEl) { shopEl.style.display = 'block'; look.appendChild(shopEl); }
    bind(); side(ins);
  }
  function bar(label, frac, text) { return '<div class="st"><span>' + label + '</span><div><i style="width:' + clamp(frac * 100, 4, 100) + '%"></i></div><em>' + text + '</em></div>'; }
  function side(ins) {
    var s = core.stats(B), sd = core.simDrive(B), sw = core.shotWindow(B), ft = function (inch) { return Math.round(inch / 12 * 10) / 10 + ' ft'; };
    $('mb-ovr').innerHTML = '<div class="mb-o"><div><strong>Spec sheet</strong><em>' + esc(DTS[B.dt].name) + ' · ' + B.drpm + ' rpm · ' + B.wheelSize.toFixed(2) + ' in wheels</em><small>Real units, measured on the match physics engine.</small></div></div>';
    var shot = sw.lo === null ? 'cannot reach' : ft(sw.lo) + ' to ' + ft(sw.hi), strafeP = Math.round(sd.strafe / Math.max(1, sd.vtop) * 100);
    $('wk-stats').innerHTML =
      bar('Mass', s.mass / 45, s.mass.toFixed(1) + ' lb') +
      bar('Top speed', sd.vtop / 85, Math.round(sd.vtop) + ' in/s') +
      bar('0 to 90%', 1 - Math.min(1, (sd.t90 || 1.5) / 1.5), (sd.t90 || 0).toFixed(2) + ' s') +
      bar('Strafe', sd.strafe / Math.max(1, sd.vtop), B.dt === 'tank' ? 'none' : strafeP + '% of fwd') +
      bar('Turn rate', sd.spin / 7, Math.round(sd.spin * 57.3) + '°/s') +
      bar('Push force', sd.push / 35, sd.push.toFixed(1) + ' lbf') +
      bar('Peak current', sd.amps / 46, sd.amps.toFixed(0) + ' A') +
      bar('Lowest volts', (sd.minV - 7) / 7, sd.minV.toFixed(1) + ' V') +
      bar('Exit speed', s.vel / 520, (s.vel * .0254).toFixed(1) + ' m/s') +
      bar('Shot window', sw.lo === null ? .04 : (sw.hi - sw.lo) / 140, shot) +
      '<p class="wk-w">FTC has no weight limit (R104). Heavier robots push harder but accelerate slower and sag the battery more. Shot window is the distance range from which the HIVE opening can be reached at your hood angle.</p>';
    $('mb-insp').innerHTML = '<div class="mb-in ' + (ins.pass ? 'ok' : 'no') + '"><h4>' + (ins.pass ? 'Inspection: PASSED' : 'Inspection: FAILED') + '</h4><ul>' + ins.items.map(function (x) { return '<li class="' + (x.ok ? 'ok' : 'no') + '"><b>' + (x.ok ? '✔' : '✖') + '</b><span>' + x.rule + ' · ' + x.label + '<em>' + x.detail + '</em></span></li>'; }).join('') + '</ul></div>';
    $('wk-name').textContent = B.name || 'Unnamed robot';
  }

  /* ---------------- events ---------------- */
  function bind() {
    root.querySelectorAll('[data-t]').forEach(function (b) { b.addEventListener('click', function () { tab = +b.dataset.t; notice = ''; render(); }); });
    root.querySelectorAll('[data-s]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var k = inp.dataset.s, v = parseFloat(inp.value); B[k] = v; inp.nextElementSibling.textContent = FMT[k] ? FMT[k](v) : v + (k === 'cap' ? '' : ' in'); derive(); side(inspect());
      });
      inp.addEventListener('change', function () { render(); });
    });
    root.querySelectorAll('[data-o]').forEach(function (b) { b.addEventListener('click', function () { var v = b.dataset.v; B[b.dataset.o] = isNaN(+v) ? v : +v; notice = ''; render(); }); });
    root.querySelectorAll('[data-tg]').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.tg; if (k === 'idleSpinOn') B.idleSpin = B.idleSpin > .45 ? .2 : .7; else B[k] = !B[k]; notice = ''; render(); }); });
  }

  /* ---------------- public ---------------- */
  window.bbMy = {
    refresh: function () { if (document.querySelector('[data-pane="config"]').style.display !== 'none') side(inspect()); },
    inspect: inspect,
    gate: function () {
      var r = inspect(); if (r.pass) return true;
      core.showView('config'); tab = 0; notice = 'Inspection failed: ' + r.items.filter(function (x) { return !x.ok; }).map(function (x) { return x.rule + ' ' + x.label.toLowerCase(); }).join('; ') + '. Fix these to play.'; render();
      var app = $('app'); app.scrollIntoView({ block: 'start', behavior: 'smooth' }); return false;
    },
    matchDone: function () { return 0; }
  };
  render();
  var tn = $('wk-in-name'); if (tn) tn.addEventListener('input', function () { $('wk-name').textContent = tn.value || 'Unnamed robot'; });
})();
