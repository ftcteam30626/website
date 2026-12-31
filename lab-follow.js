/* Path geometry and the follower, shared by the planner, the Match Lab and the background threads. */
(function (root) {
  'use strict';
  function bez(pts, t) { var p = pts.map(function (q) { return q.slice(); }), k, i; for (k = p.length - 1; k > 0; k--) for (i = 0; i < k; i++) { p[i][0] += (p[i + 1][0] - p[i][0]) * t; p[i][1] += (p[i + 1][1] - p[i][1]) * t; } return p[0]; }
  function segPts(P, i) { var a = i ? P.segs[i - 1].end : P.start, s = P.segs[i]; return [[a.x, a.y]].concat(s.c, [[s.end.x, s.end.y]]); }
  function sample(P) {
    var out = [];
    P.segs.forEach(function (s, i) {
      var pts = segPts(P, i), h0 = i ? P.segs[i - 1].end.h : P.start.h, n = 60, k, prev = bez(pts, 0);
      for (k = 1; k <= n; k++) {
        var p = bez(pts, k / n), tan = Math.atan2(-(p[1] - prev[1]), p[0] - prev[0]) * 180 / Math.PI, dh = ((s.end.h - h0) % 360 + 540) % 360 - 180;
        out.push({ x: p[0], y: p[1], h: s.mode === 'tangent' ? tan : h0 + dh * k / n, seg: i }); prev = p;
      }
    });
    return out;
  }
  /* aim a little ahead on the path and drive toward it, slowing at the end */
  function follower(pts) {
    var at = 0, done = false;
    return function (r) {
      var k, best = at, bd = 1e9;
      for (k = at; k < Math.min(pts.length, at + 30); k++) { var d = Math.hypot(pts[k].x - r.x, pts[k].y - r.y); if (d < bd) { bd = d; best = k; } }
      at = best; var goal = pts[Math.min(pts.length - 1, at + 8)], end = pts[pts.length - 1], left = Math.hypot(end.x - r.x, end.y - r.y);
      var dx = goal.x - r.x, dy = goal.y - r.y, dl = Math.hypot(dx, dy) || 1, sp = Math.min(.75, at > pts.length - 20 ? left / 14 : .75);
      var wx = dx / dl * sp - r.vx * .002, wy = dy / dl * sp - r.vy * .002, c = Math.cos(r.a), s = Math.sin(r.a);
      var want = -goal.h * Math.PI / 180, err = Math.atan2(Math.sin(want - r.a), Math.cos(want - r.a));
      if (done || (at >= pts.length - 2 && left < 1.5 && Math.abs(err) < .06)) { done = true; return { fw: 0, st: 0, rt: 0 }; }
      return { fw: wx * c + wy * s, st: -wx * s + wy * c, rt: Math.max(-1, Math.min(1, err * 2 - r.w * .2)) };
    };
  }
  var api = { sample: sample, follower: follower, segPts: segPts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.bbFollow = api;
})(typeof window !== 'undefined' ? window : this);
