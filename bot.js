/* A top-down drawing of our robot and the few moves it needs on a small field. Shared by the Robot and Software pages. */
window.FOB_BOT = (function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function wheel(x, y, d) {
    var s = '<rect x="' + x + '" y="' + y + '" width="22" height="11" rx="3" fill="#17191e" stroke="#5a606c"/>';
    for (var i = 0; i < 3; i++) s += '<path d="M' + (x + 3 + i * 7) + ' ' + (y + (d > 0 ? 1 : 10)) + 'l5 ' + (d > 0 ? 9 : -9) + '" stroke="#8b93a1" stroke-width="2"/>';
    return s;
  }
  /* front of the robot points right; the drawing is 66 by 66 around 0,0 */
  function art() {
    var intake = '<rect x="23" y="-24" width="6" height="48" rx="2" fill="#c3202f"/>', i;
    for (i = 0; i < 5; i++) intake += '<rect class="roll" x="28" y="' + (-22 + i * 9.5) + '" width="8" height="7" rx="2" fill="#f3f1ea" stroke="#9b978c" stroke-width=".8"/>';
    return '<g data-part="Drivetrain">' + wheel(-30, -33, 1) + wheel(6, -33, -1) + wheel(-30, 22, -1) + wheel(6, 22, 1) +
      '<path d="M-31-22h58v6h-52v32h52v6h-58z" fill="#c3202f"/></g>' +
      '<g data-part="Transfer"><rect x="-14" y="-15" width="38" height="30" rx="2" fill="#2a2e36"/><path d="M-10-9h32M-10 0h32M-10 9h32" stroke="#c9a227" stroke-width="2" stroke-dasharray="3 3"/></g>' +
      '<g data-part="Intake">' + intake + '</g>' +
      '<g data-part="Outtake"><circle cx="-18" cy="0" r="12" fill="#14161a" stroke="#9aa2b1" stroke-width="3"/><circle cx="-18" cy="0" r="4" fill="#c9a227"/></g>' +
      '<g data-part="Limelight vision"><rect x="-32" y="-7" width="8" height="14" rx="2" fill="#3a3f49"/><circle cx="-28" cy="0" r="2.6" fill="#8ee59a"/></g>' +
      '<g class="plate"><rect x="-6" y="-19" width="14" height="38" rx="2" fill="#111318" stroke="#454b57"/><text transform="rotate(90) translate(0 1.5)" text-anchor="middle" font-size="5.4" font-weight="800" fill="#ff4d5e">FEAR OF BOT</text></g>';
  }
  /* moves a <g> around: turn to face the point, then drive to it */
  function mover(g, x, y, a) {
    var me = { x: x, y: y, a: a }, raf = 0;
    function paint() { g.setAttribute('transform', 'translate(' + me.x.toFixed(1) + ' ' + me.y.toFixed(1) + ') rotate(' + me.a.toFixed(1) + ')'); }
    function tween(ms, f, done) {
      cancelAnimationFrame(raf);
      if (calm || ms <= 0) { f(1); paint(); if (done) done(); return; }
      var t0 = performance.now();
      raf = requestAnimationFrame(function step(now) { var k = Math.min(1, Math.max(0, (now - t0) / ms)); f(k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)); paint(); if (k < 1) raf = requestAnimationFrame(step); else if (done) done(); });
    }
    me.turn = function (deg, done) { var from = me.a; tween(Math.abs(deg) * 4, function (k) { me.a = from + deg * k; }, done); };
    me.to = function (tx, ty, done) {
      var dx = tx - me.x, dy = ty - me.y, dist = Math.hypot(dx, dy);
      if (dist < 2) { if (done) done(); return; }
      var d = ((Math.atan2(dy, dx) * 180 / Math.PI - me.a) % 360 + 540) % 360 - 180;
      me.turn(d, function () { var fx = me.x, fy = me.y; tween(dist * 6, function (k) { me.x = fx + dx * k; me.y = fy + dy * k; }, done); });
    };
    me.place = function (px, py, pa) { cancelAnimationFrame(raf); me.x = px; me.y = py; me.a = pa; paint(); };
    paint(); return me;
  }
  return { art: art, mover: mover, calm: calm };
})();
