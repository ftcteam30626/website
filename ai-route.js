/* Bot path planning: A* on a 6 inch grid around the HIVE frame and FLOWER posts, shared by the page,
   the background threads and the tests. */
(function (root) {
  'use strict';
  var CELL = 6, W = 24, X = null;
  /* ---------- A* on a 6 inch grid ---------- */
  function grid(G, me) {
    var cost = new Float32Array(W * W), m = me.rad + 1.5, i, j;   // room for the robot's corners
    for (i = 0; i < W; i++) for (j = 0; j < W; j++) {
      var x = i * CELL + 3, y = j * CELL + 3, k = j * W + i, v = 1;
      X.ai.rails.forEach(function (q) { if (x > q[0] - m && x < q[0] + q[2] + m && y > q[1] - m && y < q[1] + q[3] + m) v = 1e3; });
      X.FL.forEach(function (f) { var b = X.ai.flowerBase(f); if (Math.hypot(x - b.x, y - b.y) < m + 4) v = 1e3; });
      G.robots.forEach(function (o) { if (o !== me && Math.hypot(x - o.x, y - o.y) < me.rad + o.rad) v += 12; });
      cost[k] = v;
    }
    return cost;
  }
  function astar(cost, from, to) {
    var cell = function (p) { return Math.max(0, Math.min(W - 1, Math.floor(p.y / CELL))) * W + Math.max(0, Math.min(W - 1, Math.floor(p.x / CELL))); };
    var s = cell(from), t = cell(to), g = new Float32Array(W * W).fill(1e9), back = new Int16Array(W * W).fill(-1), done = new Uint8Array(W * W), open = [s], f = []; g[s] = 0; f[s] = 0;
    var h = function (k) { var dx = Math.abs(k % W - t % W), dy = Math.abs((k / W | 0) - (t / W | 0)); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    while (open.length) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      var k = open[bi]; open[bi] = open[open.length - 1]; open.pop(); if (done[k]) continue; done[k] = 1; if (k === t) break;
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
        var x = k % W + dx, y = (k / W | 0) + dy; if ((!dx && !dy) || x < 0 || y < 0 || x >= W || y >= W) continue;
        var n = y * W + x, c = cost[n]; if (n !== t && c >= 1e3) continue;
        var ng = g[k] + (dx && dy ? 1.414 : 1) * Math.min(c, 50); if (ng < g[n]) { g[n] = ng; back[n] = k; f[n] = ng + h(n); done[n] = 0; open.push(n); }
      }
    }
    if (back[t] < 0 && t !== s) return null;
    var out = []; for (var q = t; q !== s && q >= 0; q = back[q]) out.push({ x: q % W * CELL + 3, y: (q / W | 0) * CELL + 3 });
    return out.reverse();
  }
  function clear(cost, a, b) { var d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / 4), i; for (i = 1; i < n; i++) { var x = a.x + (b.x - a.x) * i / n, y = a.y + (b.y - a.y) * i / n; if (cost[(y / CELL | 0) * W + (x / CELL | 0)] > 1) return false; } return true; }
  /* the direction to drive now, or undefined when the straight line to the goal is open */
  function steer(bbx, r, goal) {
    X = bbx; var G = X.G;
    if (!r.way || G.tick >= r.way.until) {
      var cost = grid(G, r), p = clear(cost, r, goal) ? null : astar(cost, r, goal), next = null;
      if (p) for (var i = 0; i < p.length && i < 8; i++) { if (i && !clear(cost, r, p[i])) break; next = p[i]; }
      r.way = { until: G.tick + 12 + r.id, p: next };
    }
    var w = r.way.p; if (!w) return; var dx = w.x - r.x, dy = w.y - r.y, d = Math.hypot(dx, dy); if (d < 4) { r.way.until = 0; return; }
    return [dx / d, dy / d];
  }
  root.bbRoute = { steer: steer, astar: astar };
})(typeof window !== 'undefined' ? window : this);
