/* Two saved replays side by side on one timeline. Reads the recorder's own saved matches. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab || !document.getElementById('cmp-a')) return;
  var $ = Lab.$, esc = Lab.esc, list = [], t = 0, raf = 0, last = 0;
  function load() {
    var q; try { q = indexedDB.open('bb-sim', 1); } catch (e) { return; }
    q.onupgradeneeded = function () { q.result.createObjectStore('rec', { keyPath: 'id' }); };
    q.onsuccess = function () {
      var d = q.result;
      d.transaction('rec').objectStore('rec').getAll().onsuccess = function (e) { d.close(); list = e.target.result.sort(function (a, b) { return b.id - a.id; }); menus(); };
    };
  }
  function menus() {
    ['a', 'b'].forEach(function (k, i) {
      var s = $('cmp-' + k), keep = s.value;
      s.innerHTML = list.length ? list.map(function (r) { var m = r.meta; return '<option value="' + (+r.id) + '">' + esc(m.label) + ', ' + new Date(m.date).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) + ' (' + (+m.red || 0) + '–' + (+m.blue || 0) + ')</option>'; }).join('') : '<option value="">No saved replays yet</option>';
      if (list.some(function (r) { return String(r.id) === keep; })) s.value = keep; else if (list.length) s.selectedIndex = Math.min(i, list.length - 1);
    });
    length(); draw();
  }
  var pick = function (k) { var v = $('cmp-' + k).value, f = list.filter(function (r) { return String(r.id) === v; })[0]; return f && f.rec; };
  var secs = function (r) { return r ? (r.bo.length - 2) / r.hz : 0; };
  function length() { var s = $('cmp-t'); s.max = Math.max(1, secs(pick('a')), secs(pick('b'))).toFixed(2); if (t > +s.max) t = 0; s.value = t; }
  function me(r) { for (var i = 0; i < r.bots.length; i++) if (r.bots[i].human && !r.bots[i].slot) return i; return 0; }
  function one(k) {
    var r = pick(k), cv = $('cmp-c' + k), c = cv.getContext('2d'), S = cv.width / 144, info = $('cmp-t' + k);
    c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#1e2530'; c.fillRect(0, 0, 144, 144);
    c.fillStyle = 'rgba(148,163,184,.4)'; X.ai.rails.forEach(function (q) { c.fillRect(q[0], q[1], q[2], q[3]); });
    ['red', 'blue'].forEach(function (tm) { var z = X.LZ[tm]; c.strokeStyle = X.COL[tm]; c.lineWidth = .8; c.strokeRect(z.x, z.y, z.w, z.h); });
    if (!r) { info.textContent = ''; return; }
    var n = r.bots.length, frames = r.bo.length - 1, at = Math.max(0, Math.min(frames - 1, Math.floor(t * r.hz))), m = me(r), far = 0, f, px, py;
    c.strokeStyle = '#22d3ee'; c.lineWidth = .7; c.beginPath();
    for (f = 0; f <= at; f++) { var o = (f * n + m) * 4, x = r.rob[o] / 50, y = r.rob[o + 1] / 50; if (f) { c.lineTo(x, y); far += Math.hypot(x - px, y - py); } else c.moveTo(x, y); px = x; py = y; }
    c.stroke();
    for (f = r.bo[at]; f < r.bo[at + 1]; f += 5) { c.fillStyle = r.ba[f + 1] === 0 ? '#fbbf24' : r.ba[f + 1] === 1 ? '#f87171' : '#60a5fa'; c.beginPath(); c.arc(r.ba[f + 2] / 50, r.ba[f + 3] / 50, 1.6, 0, 7); c.fill(); }
    r.bots.forEach(function (b, i) {
      var o = (at * n + i) * 4, w = +b.b.w || 17, l = +b.b.l || 17;
      c.save(); c.translate(r.rob[o] / 50, r.rob[o + 1] / 50); c.rotate(r.rob[o + 2] / 5000); c.strokeStyle = X.COL[b.team] || '#fff'; c.lineWidth = i === m ? 1.8 : 1; c.strokeRect(-l / 2, -w / 2, l, w); c.beginPath(); c.moveTo(0, 0); c.lineTo(l / 2, 0); c.stroke(); c.restore();
    });
    var sc = r.sc[Math.min(r.sc.length - 1, Math.floor(at / 10))] || [0, 0];
    info.textContent = 'Red ' + (+sc[0]) + ', blue ' + (+sc[1]) + '. Robot ' + r.bots[m].num + ' has driven ' + (far / 12).toFixed(0) + ' ft.';
  }
  function draw() { one('a'); one('b'); $('cmp-clock').textContent = t.toFixed(1) + ' s'; }
  function stop() { cancelAnimationFrame(raf); raf = 0; $('cmp-play').textContent = 'Play'; }
  function tick(now) {
    t += Math.min(.1, (now - last) / 1000) * 2; last = now;
    if (t >= +$('cmp-t').max) { t = +$('cmp-t').max; $('cmp-t').value = t; draw(); stop(); return; }
    $('cmp-t').value = t; draw(); raf = document.querySelector('[data-pane="records"]').style.display === 'none' ? (stop(), 0) : requestAnimationFrame(tick);
  }
  $('cmp-play').addEventListener('click', function () { if (raf) return stop(); if (!list.length) return; if (t >= +$('cmp-t').max) t = 0; this.textContent = 'Pause'; last = performance.now(); raf = requestAnimationFrame(tick); });
  $('cmp-t').addEventListener('input', function () { t = +this.value; draw(); });
  ['a', 'b'].forEach(function (k) { $('cmp-' + k).addEventListener('change', function () { length(); draw(); }); });
  Lab.compare = { load: load };
  load();
})();
