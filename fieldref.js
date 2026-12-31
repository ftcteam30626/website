/* Field reference: a top-down drawing and table made from the same numbers the physics uses. */
(function () {
  'use strict';
  var X = window.bbX, cv = document.getElementById('fr-cv'); if (!X || !cv) return;
  var c = cv.getContext('2d'), S = cv.width / 144, rails = X.ai.rails;
  var box = function (q, col, label) { c.strokeStyle = col; c.lineWidth = .8; c.strokeRect(q.x + .4, q.y + .4, q.w - .8, q.h - .8); text(label, q.x + q.w / 2, q.y + q.h / 2, col, q.h > q.w); };
  function text(t, x, y, col, turned) { c.save(); c.translate(x, y); if (turned) c.rotate(-Math.PI / 2); c.fillStyle = col || '#f1f5f9'; c.font = '600 3.4px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0); c.restore(); }
  c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#1e2530'; c.fillRect(0, 0, 144, 144);
  c.strokeStyle = 'rgba(148,163,184,.22)'; c.lineWidth = .25;
  for (var i = 24; i < 144; i += 24) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 144); c.moveTo(0, i); c.lineTo(144, i); c.stroke(); }
  ['red', 'blue'].forEach(function (t) { box(X.LZ[t], X.COL[t], 'LOADING'); box(X.GD[t], X.COL[t], 'GARDEN'); });
  rails.forEach(function (q) { c.fillStyle = '#94a3b8'; c.fillRect(q[0], q[1], q[2], q[3]); }); text('HIVE frame', 72, 96);
  X.FL.forEach(function (f, n) { var b = X.ai.flowerBase(f); c.fillStyle = '#a855f7'; c.beginPath(); c.arc(b.x, b.y, 4.4, 0, 7); c.fill(); text(String(n + 1), b.x, b.y); });
  var at = function (x, y) { return x.toFixed(0) + ', ' + y.toFixed(0); };
  var size = function (q) { return q.w + ' × ' + q.h; };
  var rows = [['Field', '0, 0', '144 × 144']];
  ['red', 'blue'].forEach(function (t) { var T = t === 'red' ? 'Red' : 'Blue'; rows.push([T + ' loading zone', at(X.LZ[t].x, X.LZ[t].y), size(X.LZ[t])], [T + ' garden', at(X.GD[t].x, X.GD[t].y), size(X.GD[t])]); });
  X.FL.forEach(function (f, n) { var b = X.ai.flowerBase(f); rows.push(['Flower ' + (n + 1) + ' (post)', at(b.x, b.y), '8.8 across']); });
  rails.forEach(function (q, n) { rows.push(['HIVE frame rail ' + (n + 1), at(q[0], q[1]), q[2] + ' × ' + q[3]]); });
  document.getElementById('fr-rows').innerHTML = rows.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }).join('');
  var out = document.getElementById('fr-at');
  cv.addEventListener('pointermove', function (e) { var q = cv.getBoundingClientRect(); out.textContent = 'x ' + Math.round((e.clientX - q.left) / q.width * 144) + ', y ' + Math.round((e.clientY - q.top) / q.height * 144); });
  cv.addEventListener('pointerdown', function (e) { var q = cv.getBoundingClientRect(); out.textContent = 'x ' + Math.round((e.clientX - q.left) / q.width * 144) + ', y ' + Math.round((e.clientY - q.top) / q.height * 144); });
})();
