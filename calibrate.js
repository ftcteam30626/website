/* Calibration: compare the virtual robot with measurements taken from the real one, and adjust it to match.
   Every "measured" number comes from the person using it; nothing is filled in. */
(function () {
  'use strict';
  /* key, label, unit, how to measure it, which adjustment it mainly drives */
  var TESTS = [
    ['vtop', 'Top speed', 'in/s', 'Drive straight at full power and time the fastest stretch.', 'calSpeed'],
    ['t90', 'Time to 90% of top speed', 's', 'From a standstill, using encoder logs or slow-motion video.', 'calAccel'],
    ['stop', 'Stopping distance', 'in', 'At full speed, let go of the sticks and measure how far it rolls (brake mode on).', null],
    ['turn', 'Turn rate', '°/s', 'Spin on the spot at full power, using the IMU.', 'calTurn'],
    ['exit', 'Shot speed at full power', 'm/s', 'From slow-motion video against a tape measure.', 'calExit']
  ];
  var KEYS = ['calSpeed', 'calAccel', 'calTurn', 'calExit'];
  function simulate(C, b) {
    var d = C.simDrive(b), s = C.stats(C.mkBuild(b));
    return { vtop: d.vtop, t90: d.t90, stop: d.stop, turn: d.spin * 180 / Math.PI, exit: s.vel * .0254 };
  }
  /* nudge each adjustment until the virtual number meets the measured one, or the limit of half to one and a half */
  function fit(C, build, measured) {
    var b = C.mkBuild(build), i, lim = function (v) { return Math.max(.5, Math.min(1.5, v)); };
    KEYS.forEach(function (k) { b[k] = 1; });
    for (i = 0; i < 14; i++) {
      var s = simulate(C, b);
      if (measured.vtop > 0) b.calSpeed = lim(b.calSpeed * Math.pow(measured.vtop / s.vtop, .9));
      if (measured.t90 > 0 && s.t90 > 0) b.calAccel = lim(b.calAccel * Math.pow(s.t90 / measured.t90, .6));
      if (measured.turn > 0) b.calTurn = lim(b.calTurn * Math.pow(measured.turn / s.turn, .9));
      if (measured.exit > 0) b.calExit = lim(b.calExit * measured.exit / s.exit);
    }
    var out = {}; KEYS.forEach(function (k) { out[k] = Math.round(b[k] * 1000) / 1000; }); return out;
  }
  var api = { TESTS: TESTS, KEYS: KEYS, simulate: simulate, fit: fit };
  window.bbCal = api;

  var Lab = window.bbLab, C = window.bbCore; if (!Lab || !C || !document.getElementById('cal-body')) return;
  var $ = Lab.$, esc = Lab.esc;
  var all = function () { return Lab.store('bb-cal') || {}; };
  var id = function () { return C.build.name || 'Robot'; };
  function measured() { var m = {}; TESTS.forEach(function (t) { var v = parseFloat($('cal-' + t[0]).value); if (v > 0 && isFinite(v)) m[t[0]] = v; }); return m; }
  function compare() {
    var s = simulate(C, C.build), m = measured(), rows = TESTS.map(function (t) {
      var k = t[0], sim = s[k], diff = m[k] ? (sim - m[k]) / m[k] * 100 : null;
      return '<tr><th scope="row">' + t[1] + ' <small>' + t[2] + '</small><span class="cal-how">' + t[3] + '</span></th><td><input type="number" id="cal-' + k + '" min="0" step="any" inputmode="decimal" aria-label="Measured ' + t[1] + '" value="' + (m[k] || '') + '"></td><td>' + (sim == null ? '–' : sim.toFixed(k === 't90' || k === 'exit' ? 2 : 1)) + '</td><td class="' + (diff == null ? '' : Math.abs(diff) <= 5 ? 'good' : 'off') + '">' + (diff == null ? '–' : (diff >= .05 ? '+' : '') + (Math.abs(diff) < .05 ? '0.0' : diff.toFixed(1)) + '%') + '</td></tr>';
    });
    $('cal-body').innerHTML = rows.join('');
    var used = KEYS.filter(function (k) { return C.build[k] !== 1; });
    $('cal-adj').textContent = used.length ? 'Adjustments in use: ' + [['calSpeed', 'speed'], ['calAccel', 'motor force'], ['calTurn', 'turning'], ['calExit', 'shot speed']].map(function (q) { return q[1] + ' ×' + C.build[q[0]].toFixed(2); }).join(', ') + '.' : 'No adjustments: the virtual robot comes straight from its parts.';
    $('cal-who').textContent = id();
  }
  function fill() { var m = all()[id()] || {}; $('cal-body').innerHTML = TESTS.map(function (t) { return '<tr><td><input id="cal-' + t[0] + '" value="' + (+m[t[0]] || '') + '"></td></tr>'; }).join(''); compare(); }
  function remember() { var a = all(); a[id()] = measured(); Lab.store('bb-cal', a); }
  $('cal-body').addEventListener('change', function (e) { remember(); var f = e.target.id; compare(); var n = $(f); if (n) n.focus(); });
  function apply(v, msg) { KEYS.forEach(function (k) { C.build[k] = v[k]; }); C.save(); compare(); $('cal-msg').textContent = msg; }
  $('cal-fit').addEventListener('click', function () {
    var m = measured(); if (!Object.keys(m).length) { $('cal-msg').textContent = 'Enter at least one measurement first.'; return; }
    remember(); var v = fit(C, C.build, m), edge = KEYS.some(function (k) { return v[k] <= .5 || v[k] >= 1.5; });
    apply(v, edge ? 'Adjusted, but one value hit its limit. Check that measurement and the parts in the robot builder.' : 'The virtual robot is adjusted. Matches and Match Lab now use these values.');
  });
  $('cal-reset').addEventListener('click', function () { apply({ calSpeed: 1, calAccel: 1, calTurn: 1, calExit: 1 }, 'Adjustments removed.'); });
  $('cal-csv').addEventListener('click', function () {
    var s = simulate(C, C.build), m = measured(), safe = String(id()).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""');
    var text = ['robot,measurement,unit,measured,simulated,difference_percent'].concat(TESTS.map(function (t) { var k = t[0]; return ['"' + safe + '"', t[1], t[2], m[k] || '', s[k] == null ? '' : s[k].toFixed(3), m[k] ? ((s[k] - m[k]) / m[k] * 100).toFixed(1) : ''].join(','); })).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })); a.download = 'calibration.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  addEventListener('lab-show', function () { if (document.querySelector('[data-pane="calibrate"]').style.display !== 'none') fill(); });
  api.fill = fill; fill();
})();
