/* One experiment match: the same code runs in the page, in a background thread and in tests. */
(function (root) {
  'use strict';
  /* drive commands are rounded the same way as live and replayed matches round them */
  function round(o) { var q = function (v) { return Math.round(Math.max(-1, Math.min(1, v || 0)) * 100) / 100; }; return { fw: q(o.fw), st: q(o.st), rt: q(o.rt), fire: !!o.fire, slow: false, fieldCentric: false }; }
  /* what drives your robot in autonomous; null leaves it to the AI */
  function driver(p, kind, follow) {
    if (kind === 'ai') return null;
    if (kind === 'still') return function () { return { fw: 0, st: 0, rt: 0 }; };
    var D = p.path, flip = (D.start.x > 72 ? 'blue' : 'red') !== p.side;   // the field is the same turned half way round
    var pts = follow.sample(D);
    if (flip) pts = pts.map(function (q) { return { x: 144 - q.x, y: 144 - q.y, h: q.h + 180 }; });
    var st = flip ? { x: 144 - D.start.x, y: 144 - D.start.y, h: D.start.h + 180 } : D.start, f = follow.follower(pts), placed = false;
    return function (r) {
      if (!placed) { placed = true; r.x = st.x; r.y = st.y; r.a = -st.h * Math.PI / 180; }
      var o = f(r); o.fire = !o.fw && !o.st && !o.rt; return o;   // shoot once it has arrived
    };
  }
  /* sets[k] = { build, auto }; match i of every set uses the same seed */
  function match(env, p, k, i) {
    var X = env.bbX, c = p.sets[k], seed = (p.seed + i * 7919) | 0, drive = driver(p, c.auto, env.bbFollow), H = env.bbHook, was = H.input, assist = X.opts.assist;
    var bots = p.field ? [0, 1, 2].map(function (n) { return { build: p.field, diff: p.diff, num: String(n + 2) }; }) : null;
    if (drive) H.input = function (r) { return round(drive(r)); };
    X.opts.assist = true;
    try { return env.bbStats.summarise(X.headless(p.mode, { lab: true, watch: true, seed: seed, side: p.side, diff: p.diff, build: c.build, bots: bots, auto: !!drive, assist: true })); }
    finally { H.input = was; X.opts.assist = assist; }
  }
  var api = { match: match, driver: driver };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.bbEngine = api;
})(typeof window !== 'undefined' ? window : this);
