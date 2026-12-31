/* Strategy lab, the shared part: input pipeline, match recording for share links, and the Lab tab.
   The other lab-*.js files plug in here. Everything runs in the browser; nothing is sent anywhere unless you start online play. */
(function () {
  'use strict';
  var X = window.bbX, H = window.bbHook, I = window.bbInput, C = window.bbCore; if (!X || !H || !I) return;
  var $ = function (i) { return document.getElementById(i); }, app = $('app'), STEP = X.STEP;
  var Lab = window.bbLab = { driver: null, net: null, replay: null, steps: [], stops: [] };
  Lab.$ = $;
  Lab.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  Lab.store = function (k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  /* add to a hook without replacing what other files already put there */
  Lab.on = function (name, fn) { var was = H[name]; H[name] = was ? function (a, b, c) { var r = was(a, b, c), q = fn(a, b, c); return q !== undefined ? q : r; } : fn; };

  /* ---------- compressed text for links and invite codes ---------- */
  function b64u(u) { var s = '', i; for (i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64u(s) { var b = atob(s.replace(/-/g, '+').replace(/_/g, '/')), u = new Uint8Array(b.length), i; for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  Lab.pack = function (o) { return new Response(new Blob([JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer().then(function (a) { return b64u(new Uint8Array(a)); }); };
  Lab.unpack = function (s) {
    var rd = new Blob([unb64u(s.trim())]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [], n = 0;
    function next() { return rd.read().then(function (q) { if (q.done) return new Blob(parts).text().then(JSON.parse); n += q.value.length; if (n > 4e6) throw new Error('too large'); parts.push(q.value); return next(); }); }
    return next();
  };

  /* ---------- inputs: whole numbers, so a replay or another computer gets exactly the same ones ---------- */
  function q(v) { return Math.round(Math.max(-1, Math.min(1, v || 0)) * 100); }
  Lab.encode = function (o) { return [q(o.fw), q(o.st), q(o.rt), (o.fire ? 1 : 0) | (o.slow ? 2 : 0) | (o.fieldCentric ? 4 : 0)]; };
  Lab.decode = function (a) { return { fw: a[0] / 100, st: a[1] / 100, rt: a[2] / 100, fire: !!(a[3] & 1), slow: !!(a[3] & 2), fieldCentric: !!(a[3] & 4) }; };
  Lab.ZERO = [0, 0, 0, 0];
  var rec = null;
  H.input = function (r) {
    if (Lab.net) return Lab.net.input(r);
    var G = X.G, a;
    if (Lab.replay) return Lab.decode(Lab.replay.at(G.tick));
    a = Lab.encode(Lab.driver ? Lab.driver(r) : I.read(r.slot || 0));
    if (rec && !r.slot) { var last = rec.inputs[rec.inputs.length - 1]; if (!last || String(last.slice(1)) !== String(a)) rec.inputs.push([G.tick].concat(a)); rec.end = G.tick; }
    return Lab.decode(a);
  };
  /* target changes happen between steps; note which step they came before */
  H.action = function (name, slot) {
    if (Lab.net) return Lab.net.action(name, slot);
    if (Lab.replay) return true;
    if (name === 'reset') return;
    if (rec) rec.actions.push([X.G.tick, name]);
  };
  Lab.apply = function (r, name) { if (name === 'target') r.tgt = (r.tgt + 1) % 3; else if (/^t[123]$/.test(name)) r.tgt = +name[1] - 1; };

  Lab.on('new', function (G) {
    rec = null;
    var c = X.cfg;
    if (X.playing && !c && G.mode !== 'free') rec = { v: 1, mode: G.mode, seed: G.seed, side: X.side, diff: G.df, prac: G.pr, assist: X.opts.assist, build: G.build, inputs: [], actions: [], end: 0 };
  });
  H.drive = function (dt) {
    if (Lab.net) { Lab.net.drive(dt); return true; }
    if (Lab.replay) { Lab.replay.drive(dt); return true; }
  };
  Lab.on('step', function (dt) { Lab.steps.forEach(function (f) { f(dt); }); });
  Lab.stop = function () { Lab.driver = null; Lab.replay = null; Lab.stops.forEach(function (f) { f(); }); var b = $('lab-bar'); b.hidden = true; b.innerHTML = ''; };
  Lab.on('menu', function () { Lab.stop(); if (Lab.assistWas != null) { X.opts.assist = Lab.assistWas; Lab.assistWas = null; } });
  Lab.bar = function (html) { var b = $('lab-bar'); b.hidden = false; b.innerHTML = html; return b; };
  Lab.start = function (mode, cfg) { Lab.stop(); if (cfg.assist != null) { Lab.assistWas = X.opts.assist; X.opts.assist = cfg.assist; } X.start(mode, cfg); };

  /* ---------- share links: the seed and your inputs are enough to play a match again ---------- */
  var shareBtn = document.createElement('button'); shareBtn.type = 'button'; shareBtn.className = 'd-btn'; shareBtn.textContent = 'Copy share link';
  document.querySelector('.g-result .an-tabs').appendChild(shareBtn);
  var lastRec = null;
  Lab.on('finish', function () { lastRec = rec; rec = null; if (lastRec) lastRec.arch = X.G.arch; shareBtn.hidden = !lastRec; });
  Lab.link = function () { return Lab.pack(lastRec).then(function (s) { return location.origin + location.pathname + '#r=' + s; }); };
  shareBtn.addEventListener('click', function () {
    if (!lastRec) return;
    Lab.link().then(function (u) {
      var done = function (t) { shareBtn.textContent = t; setTimeout(function () { shareBtn.textContent = 'Copy share link'; }, 2500); };
      navigator.clipboard.writeText(u).then(function () { done('Link copied'); }, function () { window.prompt('Copy this link', u); });
    });
  });

  /* A link can come from anyone: keep only the types and ranges a real match can have. */
  function clean(o) {
    var num = function (v, a, b) { v = +v; if (!isFinite(v)) throw new Error('bad number'); return Math.max(a, Math.min(b, v)); };
    if (!o || o.v !== 1 || !Array.isArray(o.inputs) || !Array.isArray(o.actions) || o.inputs.length > 30000) throw new Error('not a match');
    return { v: 1, arch: /^(mixed|cycler|defender|auto)$/.test(o.arch) ? o.arch : 'classic', mode: o.mode === 'quick' ? 'quick' : 'full', seed: num(o.seed, -2147483648, 4294967295) | 0, side: o.side === 'blue' ? 'blue' : 'red', diff: /^(easy|normal|hard)$/.test(o.diff) ? o.diff : 'normal', assist: !!o.assist,
      prac: { opp: num((o.prac || {}).opp, 0, 2) | 0, mate: !!(o.prac || {}).mate }, build: Lab.cleanBuild(o.build), end: num(o.end, 0, 20000),
      inputs: o.inputs.map(function (a) { return [num(a[0], 0, 20000), num(a[1], -100, 100), num(a[2], -100, 100), num(a[3], -100, 100), num(a[4], 0, 7) | 0]; }),
      actions: o.actions.slice(0, 2000).map(function (a) { return [num(a[0], 0, 20000), /^(target|t[123])$/.test(a[1]) ? a[1] : 'target']; }) };
  }
  Lab.cleanBuild = function (s) {
    var def = X.mkBuild(), b = {}, k, v;
    for (k in def) { v = (s || {})[k]; b[k] = def[k]; if (typeof def[k] === 'number' && typeof v === 'number' && isFinite(v)) b[k] = Math.max(-2e4, Math.min(2e4, v)); else if (typeof def[k] === 'boolean' && typeof v === 'boolean') b[k] = v; else if (typeof def[k] === 'string' && typeof v === 'string') b[k] = v.replace(/[^\w #.\-]/g, '').slice(0, 18); }
    b.w = Math.max(6, Math.min(20, b.w)); b.l = Math.max(6, Math.min(20, b.l)); b.cap = Math.max(1, Math.min(4, b.cap | 0)); b.comX = Math.max(-5, Math.min(5, b.comX)); b.comY = Math.max(-5, Math.min(5, b.comY)); b.comH = Math.max(1, Math.min(14, b.comH));
    if (Array.isArray((s || {}).hull) && s.hull.length > 2 && s.hull.length <= 24) b.hull = s.hull.map(function (p) { return [Math.max(-1, Math.min(1, +p[0] || 0)), Math.max(-1, Math.min(1, +p[1] || 0))]; });
    return b;
  };
  function player(m) {
    var ii = 0, ai = 0, cur = Lab.ZERO, acc = 0, self = {
      speed: 1, paused: false,
      at: function (tick) { while (ii < m.inputs.length && m.inputs[ii][0] <= tick) cur = m.inputs[ii++].slice(1); return cur; },
      one: function () { var G = X.G; while (ai < m.actions.length && m.actions[ai][0] <= G.tick) Lab.apply(G.me, m.actions[ai++][1]); X.update(STEP); },
      drive: function (dt) {
        var G = X.G; if (!G.over && !self.paused) { acc = Math.min(acc + dt * self.speed, STEP * 16); while (acc >= STEP && !G.over && Lab.replay === self) { acc -= STEP; self.one(); } }
        var s = $('rl-seek'); if (s && document.activeElement !== s) s.value = G.t;
      }
    };
    return self;
  }
  Lab.watch = function (m, t) {
    Lab.start(m.mode, { lab: true, watch: false, seed: m.seed, side: m.side, diff: m.diff, prac: m.prac, assist: m.assist, build: m.build, arch: m.arch, label: 'Shared replay' });
    Lab.replay = player(m);
    var total = X.G.total;
    if (t) while (!X.G.over && X.G.t < t) Lab.replay.one();
    var b = Lab.bar('<button type="button" data-rl="pause">Pause</button><select data-rl="speed" aria-label="Speed"><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="2">2x</option><option value="4">4x</option></select><input id="rl-seek" type="range" min="0" max="' + total + '" step="0.5" value="' + (t || 0) + '" aria-label="Seek"><button type="button" data-rl="cam">Free camera</button>');
    b.onclick = function (e) { var k = e.target.dataset.rl; if (k === 'pause') { Lab.replay.paused = !Lab.replay.paused; e.target.textContent = Lab.replay.paused ? 'Play' : 'Pause'; } else if (k === 'cam') X.cam = X.cam === 'free' ? 'overview' : 'free'; };
    b.onchange = function (e) { if (e.target.dataset.rl === 'speed') Lab.replay.speed = +e.target.value; else if (e.target.id === 'rl-seek') Lab.watch(m, +e.target.value); };
  };
  Lab.open = function (code) { return Lab.unpack(code).then(clean).then(function (m) { Lab.watch(m); }); };
  addEventListener('load', function () {
    var h = location.hash.match(/^#r=([\w-]+)$/); if (!h) return;
    Lab.open(h[1]).catch(function () { window.alert('That replay link is damaged or from an older version of the simulator.'); });
    history.replaceState(null, '', location.pathname);
  });

  /* ---------- the Lab tab ---------- */
  var pane = document.querySelector('[data-pane="lab"]');
  pane.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lab]'); if (!b) return;
    pane.querySelectorAll('[data-lab]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
    pane.querySelectorAll('[data-labp]').forEach(function (p) { p.hidden = p.dataset.labp !== b.dataset.lab; });
    window.dispatchEvent(new Event('lab-show'));
  });
  document.querySelector('[data-view="lab"]').addEventListener('click', function () { setTimeout(function () { window.dispatchEvent(new Event('lab-show')); }, 0); });
  $('lab-open').addEventListener('click', function () { var v = $('lab-link').value.trim().replace(/^.*#r=/, ''); $('lab-link-err').textContent = ''; Lab.open(v).catch(function () { $('lab-link-err').textContent = 'That is not a replay link from this simulator.'; }); });
  /* keys typed into the code editor or a text box are not driving keys */
  ['keydown', 'keyup'].forEach(function (n) { pane.addEventListener(n, function (e) { if (/^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName)) e.stopPropagation(); }); });
})();
