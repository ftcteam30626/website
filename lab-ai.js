/* Bot brains: path finding around the field and other robots, and three styles of play built as small behaviour trees. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var CELL = 6, W = 24;
  var STYLE = { mixed: ['auto', 'cycler', 'defender'], cycler: ['cycler', 'cycler', 'cycler'], defender: ['cycler', 'defender', 'defender'], auto: ['auto', 'auto', 'auto'], classic: [] };
  var pick = Lab.store('bb-arch'); if (!STYLE[pick]) pick = 'classic';
  var sel = document.getElementById('g-arch'); sel.value = pick; sel.addEventListener('change', function () { pick = sel.value; Lab.store('bb-arch', pick); });
  Lab.ai = { get style() { var c = X.cfg; return c && c.arch ? c.arch : pick; }, astar: function (c, f, t) { return window.bbRoute.astar(c, f, t); } };

  Lab.on('new', function (G) {
    var c = X.cfg; if (c && c.drill) return;
    G.arch = c && c.arch ? c.arch : c && (c.online || c.lab) ? 'classic' : pick;
    var list = STYLE[G.arch] || [], k = 0;
    G.robots.forEach(function (r) {
      if (r.human) return; r.arch = list[k++ % (list.length || 1)];
      if (r.arch === 'cycler') { r.skill = Math.min(1, r.skill * 1.18); r.doPark = true; }
      else if (r.arch === 'auto') { r.doLeave = true; r.doPark = true; r.prof = Object.assign({}, r.prof, { sig: r.prof.sig * .75 }); }
    });
  });

  /* ---------- behaviour tree: a selector tries each branch until one returns a plan ---------- */
  function selector() { var kids = arguments; return function (c) { for (var i = 0; i < kids.length; i++) { var p = kids[i](c); if (p) return p; } }; }
  function when(test, then) { return function (c) { return test(c) ? then(c) : undefined; }; }
  var defend = selector(
    when(function (c) { return c.opp && c.G.pin[c.opp.id] > 1.4; }, function (c) { c.r.letGo = c.G.t + 1.6; return undefined; }),
    when(function (c) { return c.opp && c.r.letGo > c.G.t; }, function (c) { var dx = c.r.x - c.opp.x, dy = c.r.y - c.opp.y, d = Math.hypot(dx, dy) || 1; return { goal: { x: X.clamp(c.r.x + dx / d * 30, 12, 132), y: X.clamp(c.r.y + dy / d * 30, 12, 132) }, face: c.opp }; }),
    when(function (c) { return c.opp && c.opp.held.length >= 2; }, function (c) { var h = c.G.hives[c.opp.team], cp = X.ai.cellPos(h, h.up), spot = { x: cp.x, y: cp.y + cp.ny * 34 }; return { goal: { x: c.opp.x + (spot.x - c.opp.x) * .4, y: c.opp.y + (spot.y - c.opp.y) * .4 }, face: c.opp }; })
  );
  var tree = selector(when(function (c) { return c.r.arch === 'defender' && c.G.phase === 'tele' && c.left > 12; }, defend));
  Lab.on('brain', function (r, left) {
    var G = X.G; if (!r.arch) return;
    var opp = null, best = 1e9; G.robots.forEach(function (o) { if (o.team === r.team) return; var d = X.dist(r.x, r.y, o.x, o.y) - o.held.length * 14 - (o.human ? 20 : 0); if (d < best) { best = d; opp = o; } });
    return tree({ G: G, r: r, left: left, opp: opp });
  });
})();
