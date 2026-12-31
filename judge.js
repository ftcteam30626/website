/* Judges a recorded match against the Competition Manual (version TU15): G421 pinning and G402 AUTO interference.
   Pure functions over position samples, so they can be tested. It is the simulator's reading, not a referee's. */
(function (root) {
  'use strict';
  var TOUCH = 1.2, FEET2 = 24, F = 144;
  function corners(r) { var c = Math.cos(r.a), s = Math.sin(r.a); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(function (k) { return [r.x + c * r.hl * k[0] - s * r.hw * k[1], r.y + s * r.hl * k[0] + c * r.hw * k[1]]; }); }
  function box(q) { return [[q[0], q[1]], [q[0] + q[2], q[1]], [q[0] + q[2], q[1] + q[3]], [q[0], q[1] + q[3]]]; }
  function toSeg(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k); }
  /* space between two convex shapes, 0 when they overlap */
  function gap(P, Q) {
    var apart = [P, Q].some(function (S) { return S.some(function (a, i) { var b = S[(i + 1) % S.length], nx = b[1] - a[1], ny = a[0] - b[0], span = function (T) { var v = T.map(function (p) { return p[0] * nx + p[1] * ny; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; }, u = span(P), w = span(Q); return u[1] < w[0] || w[1] < u[0]; }); });
    if (!apart) return 0;
    var best = 1e9; [[P, Q], [Q, P]].forEach(function (pair) { pair[0].forEach(function (p) { pair[1].forEach(function (a, i) { best = Math.min(best, toSeg(p, a, pair[1][(i + 1) % pair[1].length])); }); }); });
    return best;
  }
  /* is the robot up against something that does not move: the wall, the HIVE frame or a FLOWER post */
  function onField(r, field) {
    var C = corners(r);
    if (C.some(function (p) { return p[0] < TOUCH || p[1] < TOUCH || p[0] > F - TOUCH || p[1] > F - TOUCH; })) return 'the wall';
    if ((field.rails || []).some(function (q) { return gap(C, box(q)) < TOUCH; })) return 'the HIVE frame';
    if ((field.posts || []).some(function (p) { return gap(C, box([p.x - p.r * .7, p.y - p.r * .7, p.r * 1.4, p.r * 1.4])) < TOUCH; })) return 'a FLOWER';
    return null;
  }
  var speed = function (r) { return Math.hypot(r.vx, r.vy); };
  var playing = function (s) { return s.phase === 'auto' || s.phase === 'tele'; };

  /* Every time opponent a held robot v: the G421 count, with its pause and end conditions. */
  function incidents(samples, v, a, field) {
    var out = [], cur = null, seed = 0, prev = null;
    function close() { if (cur) { out.push(cur); cur = null; } seed = 0; }
    samples.forEach(function (s) {
      var dt = prev ? Math.min(.25, s.t - prev.t) : 0; prev = s;
      if (!playing(s)) { close(); return; }
      var V = s.bots[v], A = s.bots[a], g = gap(corners(V), corners(A)), touching = g < TOUCH, against = touching ? onField(V, field) : null;
      var held = touching && V.cmd > .25 && speed(V) < 8 && (against || A.cmd > .25);
      if (!cur) {
        seed = held ? seed + dt : 0;
        if (seed >= .3) cur = { by: a, start: s.t - seed, end: s.t, count: seed, at: { x: V.x, y: V.y }, atA: { x: A.x, y: A.y }, away: 0, moved: 0, against: against, over: null };
        return;
      }
      var far = g >= FEET2, gone = Math.hypot(V.x - cur.at.x, V.y - cur.at.y) >= FEET2 || Math.hypot(A.x - cur.atA.x, A.y - cur.atA.y) >= FEET2;
      cur.away = far ? cur.away + dt : 0; cur.moved = gone ? cur.moved + dt : 0;
      if (cur.away > 3) { cur.over = 'the robots stayed 2 ft apart for 3 seconds'; close(); return; }
      if (cur.moved > 3) { cur.over = 'one robot moved 2 ft from where it started for 3 seconds'; close(); return; }
      if (touching && !far && !gone) { cur.count += dt; cur.end = s.t; if (against) cur.against = against; }
    });
    close(); return out;
  }
  /* the longest stretch of touching an opponent, and what you were doing in it */
  function contacts(samples, v, a, field) {
    var best = null, cur = null, prev = null;
    samples.forEach(function (s) {
      var dt = prev ? Math.min(.25, s.t - prev.t) : 0; prev = s; var V = s.bots[v];
      if (!playing(s) || gap(corners(V), corners(s.bots[a])) >= TOUCH) { cur = null; return; }
      if (!cur) cur = { by: a, start: s.t, end: s.t, length: 0, push: 0, speed: 0, solid: 0, n: 0 };
      cur.end = s.t; cur.length += dt; cur.push += V.cmd > .25 ? 1 : 0; cur.speed += speed(V); cur.solid += onField(V, field) || s.bots[a].cmd > .25 ? 1 : 0; cur.n++;
      if (!best || cur.length > best.length) best = cur;
    });
    if (best) { best.push /= best.n; best.speed /= best.n; best.solid /= best.n; }
    return best;
  }
  var opponents = function (samples, me) { var b = samples[0].bots; return b.map(function (_, i) { return i; }).filter(function (i) { return b[i].team !== b[me].team; }); };

  function pin(samples, me, field) {
    if (!samples.length) return { yes: false, reasons: ['Nothing was recorded.'], tips: [] };
    var all = [], touch = null;
    opponents(samples, me).forEach(function (a) { all = all.concat(incidents(samples, me, a, field)); var c = contacts(samples, me, a, field); if (c && (!touch || c.length > touch.length)) touch = c; });
    all.sort(function (p, q) { return q.count - p.count; });
    var top = all[0];
    if (top && top.count > 3) return { yes: true, incidents: all.filter(function (i) { return i.count > 3; }), at: top, fouls: all.reduce(function (n, i) { return n + Math.floor(i.count / 3); }, 0), reasons: [], tips: [] };
    var reasons = [], tips = [];
    if (top) {
      reasons.push('The longest hold counted ' + top.count.toFixed(1) + ' s' + (top.against ? ', with you against ' + top.against : '') + '. A pin foul needs more than 3 s.');
      if (top.over) reasons.push('The count then ended because ' + top.over + '.');
      tips.push('It was close to a pin. In a real match, keep trying to drive out so the referee can see you are being held, and do not move 2 ft away if you want the count to continue.');
    } else if (touch) {
      reasons.push('The longest contact with an opponent lasted ' + touch.length.toFixed(1) + ' s.');
      if (touch.push < .5) reasons.push('For most of it you were not pushing the sticks, so nothing shows you were trying to move and could not.');
      if (touch.speed >= 8) reasons.push('You were still moving at about ' + touch.speed.toFixed(0) + ' in/s, so your movement was not prevented.');
      else if (touch.push >= .5) reasons.push(touch.solid < .5 ? 'The opponent was not pushing and you were not against the wall, the HIVE frame or a FLOWER, so nothing shows they were what stopped you.' : 'You were held only briefly, never long enough to start a count.');
      tips.push('Contact and pushing are legal defence. It becomes a pin only when you are trying to move, cannot, and it lasts more than 3 s.');
    } else reasons.push('No opponent touched your robot while the match was running.');
    return { yes: false, at: top || touch, reasons: reasons, tips: tips };
  }

  /* G402: during AUTO, an opponent may not disrupt you on your side of the field */
  function auto(samples, me, field) {
    var hit = null, near = null;
    samples.forEach(function (s) {
      if (s.phase !== 'auto') return; var V = s.bots[me], mine = V.team === 'red' ? V.x < 72 : V.x > 72;
      opponents(samples, me).forEach(function (a) {
        var g = gap(corners(V), corners(s.bots[a])); if (!near || g < near.gap) near = { gap: g, start: s.t, end: s.t, by: a, mine: mine };
        if (!hit && g < TOUCH && mine) hit = { by: a, start: s.t, end: s.t };
      });
    });
    if (hit) return { yes: true, at: hit, reasons: [], tips: [] };
    var reasons = [], tips = [];
    if (!near) reasons.push('There was no opponent in AUTO.');
    else if (near.gap < TOUCH && !near.mine) { reasons.push('You were touched in AUTO, but on the opposing side of the field. There the other ALLIANCE has priority.'); tips.push('Stay on your own half in AUTO. Crossing over puts you at risk of the foul, not them.'); }
    else reasons.push('The closest an opponent came in AUTO was ' + near.gap.toFixed(0) + ' in. No contact was recorded on your side.');
    return { yes: false, at: near, reasons: reasons, tips: tips };
  }
  var api = { pin: pin, auto: auto, gap: gap, corners: corners };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.bbJudge = api;
})(typeof window !== 'undefined' ? window : this);
