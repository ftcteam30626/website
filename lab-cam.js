/* Broadcast camera: a sideline operator that pans with the play, and cuts to short highlights for shots and HIVE tips.
   It only reads the match state, so it works in live matches, watched bot matches and replays. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cap = document.getElementById('g-cut'), V, pos, look, fov = 40, shot = null, seen = null, wait = 0, intro = 0, lastG = null, on = false, stamp = 0;
  var wx = function (x, y, h) { return new V.Vector3(x - 72, h, y - 72); };
  function cut(s) { shot = s; shot.age = 0; shot.fresh = true; cap.textContent = s.text || ''; cap.hidden = !s.text; }
  /* what happened since the last frame */
  function watch(G) {
    var now = { up: [G.hives.red.up, G.hives.blue.up], held: G.robots.map(function (r) { return r.held.length; }) }, was = seen; seen = now; if (!was || calm) return;
    ['red', 'blue'].forEach(function (tm, i) {
      if (was.up[i] === now.up[i]) return; var h = G.hives[tm], c = X.ai.cellPos(h, h.up);
      cut({ kind: 'tip', len: 3, h: h, at: c, text: X.NAME[tm] + ' tips the HIVE', dir: tm === 'red' ? 1 : -1 });
    });
    if (shot || wait > 0) return;
    var best = null; G.robots.forEach(function (r, i) { if (now.held[i] < was.held[i] && (!best || r === G.me || (r.human && best !== G.me))) best = r; });
    if (best) { var t = X.targetPos(best); cut({ kind: 'shot', len: 1.7, r: best, tx: t.x, ty: t.y, th: best.tgt === 1 ? 36 : best.tgt === 2 ? 4 : 50, text: (best.num || '') + ' shoots' }); }
  }
  function frame(T, dt) {
    V = window.THREE; var G = X.G, p, l, f, speed = 2.6;
    if (G !== lastG && (!lastG || G.robots !== lastG.robots)) { if (!lastG || G.t < 1) { shot = null; seen = null; wait = 2; intro = G.cdown > 0 && !calm ? 0 : 9; cap.hidden = true; } }
    lastG = G; watch(G); wait -= dt;
    if (shot) { shot.age += dt; if (shot.age > shot.len) { wait = shot.kind === 'shot' ? 5 : 2; shot = null; cap.hidden = true; speed = 40; } }
    if (G.cdown > 0 && !calm) {   // opening sweep round the field
      intro += dt; var a0 = -1.1 + intro * .32; p = new V.Vector3(Math.sin(a0) * 165, 92, Math.cos(a0) * 165); l = new V.Vector3(0, 8, 0); f = 40; speed = 8;
    } else if (shot && shot.kind === 'tip') {
      var a = -.7 * shot.dir + shot.age * .28 * shot.dir, c = shot.at; p = wx(shot.h.x, c.y, 0).add(new V.Vector3(Math.sin(a) * (78 - shot.age * 5), 66 - shot.age * 3, Math.cos(a) * (78 - shot.age * 5))); l = wx(shot.h.x, c.y, 34); f = 38; speed = 6;
    } else if (shot) {   // low, behind the shooter, pushing in
      var r = shot.r, dx = shot.tx - r.x, dy = shot.ty - r.y, d = Math.hypot(dx, dy) || 1, back = 40 - shot.age * 7; dx /= d; dy /= d;
      p = wx(r.x - dx * back - dy * 14, r.y - dy * back + dx * 14, 30 - shot.age * 2); l = wx(r.x + dx * d * .6, r.y + dy * d * .6, shot.th * .55); f = 46; speed = 7;
    } else {   // the main sideline camera: follow where the play is, zoom to fit it
      var list = [], sx = 0, sy = 0, sw = 0, spread = 0;
      G.robots.forEach(function (r) { list.push([r.x, r.y, r === G.me ? 2.2 : 1]); });
      G.balls.forEach(function (b) { if ((b.z || 0) > 12) list.push([b.x, b.y, 1.4]); });
      list.forEach(function (q) { sx += q[0] * q[2]; sy += q[1] * q[2]; sw += q[2]; }); sx /= sw || 1; sy /= sw || 1;
      list.forEach(function (q) { spread += Math.hypot(q[0] - sx, q[1] - sy) * q[2]; }); spread /= sw || 1;
      p = new V.Vector3((sx - 72) * .45, 88, 158); l = new V.Vector3((sx - 72) * .7, 6, (sy - 72) * .45); f = X.clamp(26 + spread * .34, 28, 46);
    }
    if (!pos || !on) { pos = p.clone(); look = l.clone(); fov = f; } else if (shot && shot.fresh) { pos.copy(p); look.copy(l); fov = f; shot.fresh = false; }
    else { var k = 1 - Math.exp(-dt * speed), k2 = 1 - Math.exp(-dt * 1.8); pos.lerp(p, k); look.lerp(l, k); fov += (f - fov) * (shot ? k : k2); }
    on = true;
    /* narrow screens need a wider lens to hold the same picture */
    var asp = T.camera.aspect, half = Math.tan(fov * Math.PI / 360) * Math.max(1, 1.5 / asp), v = Math.min(95, Math.atan(half) * 360 / Math.PI);
    if (Math.abs(T.camera.fov - v) > .05) { T.camera.fov = v; T.camera.updateProjectionMatrix(); }
    return { p: pos.clone(), l: look.clone(), snap: true };
  }
  Lab.on('camera', function (T, dt) {
    var t = performance.now(); if (t - stamp > 400) { on = false; seen = null; shot = null; if (cap) cap.hidden = true; } stamp = t;
    if (X.cam !== 'broadcast') { on = false; seen = null; shot = null; cap.hidden = true; return; }
    return frame(T, Math.min(.1, dt || .016));
  });
  Lab.stops.push(function () { shot = null; seen = null; on = false; lastG = null; cap.hidden = true; });
  Lab.cam = { get shot() { return shot; } };
})();
