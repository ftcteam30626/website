/* Shared goBILDA-style part artwork for the Fear Of Bot mini games (drawn on canvas, no image files). */
(function () {
  'use strict';
  /* ================= PART ARTWORK ================= */
  var SIL = ['#f6f8fa', '#bcc1c9', '#6b717a'], GLD = ['#ffdc85', '#e2a826', '#85580a'], BLK = ['#51545b', '#26272b', '#0d0d0f'];
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cylV(c, x, y, w, h, m, r) { var g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, m[2]); g.addColorStop(.28, m[0]); g.addColorStop(.62, m[1]); g.addColorStop(1, m[2]); c.fillStyle = g; rr(c, x, y, w, h, r || 0); c.fill(); }
  function cylH(c, x, y, w, h, m, r) { var g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, m[2]); g.addColorStop(.3, m[0]); g.addColorStop(.65, m[1]); g.addColorStop(1, m[2]); c.fillStyle = g; rr(c, x, y, w, h, r || 0); c.fill(); }
  function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  function mk(fn) { var k = document.createElement('canvas'); k.width = k.height = 160; var c = k.getContext('2d'); c.translate(80, 80); c.scale(1.7, 1.7); c.lineCap = 'round'; c.lineJoin = 'round'; fn(c); return k; }
  function wire(c, col, pts, w) { c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = w + 1.4; c.beginPath(); c.moveTo(pts[0], pts[1]); c.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }

  function motor(c) {          /* goBILDA Yellow Jacket planetary gear motor */
    wire(c, '#c62828', [-2, 38, -6, 48, 8, 48, 14, 38], 2.6); wire(c, '#1b1b1d', [2, 38, 0, 46, 14, 46, 18, 36], 2.6);
    cylV(c, -3.5, -44, 7, 14, SIL, 1.5); c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(1.2, -44, 2.3, 13);                    /* D-shaft */
    cylV(c, -9, -31, 18, 5, GLD, 2);                                                                                         /* pilot */
    cylV(c, -17, -27, 34, 28, GLD, 3);                                                                                       /* gearbox */
    c.fillStyle = 'rgba(80,45,0,.35)'; c.fillRect(-17, -16, 34, 1.4); c.fillRect(-17, -9, 34, 1.4);
    [-11, -4, 4, 11].forEach(function (x) { dot(c, x, -23.5, 1.6, '#3d2a08'); dot(c, x - .4, -23.9, .7, '#fff3c4'); });
    cylV(c, -18.5, -2, 37, 4.5, SIL, 2);                                                                                     /* mounting collar */
    cylV(c, -15, 2, 30, 31, BLK, 2);                                                                                         /* motor can */
    c.fillStyle = '#e2a826'; c.fillRect(-15, 6, 30, 2.2); c.fillStyle = '#d7d9dd'; rr(c, -9, 14, 18, 8, 1.5); c.fill(); c.fillStyle = '#26272b'; c.fillRect(-6.5, 16, 13, 1.1); c.fillRect(-6.5, 18.6, 9, 1.1);
    cylV(c, -12, 33, 24, 5, ['#6a6d73', '#33353a', '#0d0d0f'], 1.5);                                                         /* encoder cap */
  }
  function servo(c) {          /* goBILDA dual-mode servo with torque horn */
    c.rotate(-.35);
    var gE = c.createLinearGradient(0, -5, 0, 5); gE.addColorStop(0, BLK[0]); gE.addColorStop(1, BLK[2]); c.fillStyle = gE; rr(c, -37, -4.5, 74, 9, 2); c.fill(); dot(c, -32, 0, 1.9, '#d7d9dd'); dot(c, 32, 0, 1.9, '#d7d9dd');
    cylH(c, -23, -15, 46, 30, BLK, 4);
    c.fillStyle = '#e2a826'; c.fillRect(-23, 3, 46, 2.4); rr(c, -17, 8, 20, 4.6, 1); c.fillStyle = '#d7d9dd'; c.fill();
    cylH(c, -23, -21, 22, 8, ['#5d6068', '#2f3136', '#0d0d0f'], 2.5);
    c.fillStyle = '#3a3c42'; c.beginPath(); c.arc(-9, -23, 9, 0, 7); c.fill();                                              /* horn */
    var g = c.createRadialGradient(-11, -26, 1, -9, -23, 9.5); g.addColorStop(0, GLD[0]); g.addColorStop(.7, GLD[1]); g.addColorStop(1, GLD[2]); c.fillStyle = g; c.beginPath(); c.arc(-9, -23, 8.6, 0, 7); c.fill();
    for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; dot(c, -9 + Math.cos(a) * 5.6, -23 + Math.sin(a) * 5.6, .9, '#5a3b06'); } dot(c, -9, -23, 2.6, '#c9ced6'); dot(c, -9, -23, 1, '#555');
    wire(c, '#f1f1f1', [23, 5, 31, 6, 31, 20, 36, 26], 2.2); wire(c, '#c62828', [23, 8, 33, 9, 33, 22, 38, 28], 2.2); wire(c, '#1b1b1d', [23, 11, 35, 12, 35, 23, 40, 30], 2.2);
    c.fillStyle = '#17181a'; rr(c, 34, 25, 9, 9, 1.5); c.fill(); c.fillStyle = '#e2a826'; c.fillRect(36, 33, 1.2, 2.5); c.fillRect(38.4, 33, 1.2, 2.5); c.fillRect(40.8, 33, 1.2, 2.5);
  }
  function screw(c) {          /* M4 socket-head cap screw */
    c.rotate(.5);
    cylV(c, -3.9, -22, 7.8, 54, SIL, 1.4);
    c.save(); rr(c, -3.9, -22, 7.8, 54, 1.4); c.clip(); c.strokeStyle = 'rgba(30,34,40,.55)'; c.lineWidth = 1.1; for (var y = -14; y < 34; y += 2.6) { c.beginPath(); c.moveTo(-5, y + 2.2); c.lineTo(5, y - 1.2); c.stroke(); } c.restore();
    cylV(c, -8.6, -33, 17.2, 11.5, ['#4b4f57', '#24262b', '#0d0d0f'], 2.8);
    c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(-7.5, -32, 3, 9.6); c.fillStyle = '#080808'; c.beginPath(); c.ellipse(0, -33, 4.6, 1.7, 0, 0, 7); c.fill();
    c.fillStyle = '#6b717a'; c.beginPath(); c.moveTo(-3.9, 32); c.lineTo(3.9, 32); c.lineTo(2.2, 35); c.lineTo(-2.2, 35); c.closePath(); c.fill();
  }
  function nut(c) {            /* M4 nylon-insert lock nut */
    var r = 24, ry = 11, h = 15, i, p = [];
    for (i = 0; i < 6; i++) { var a = Math.PI / 6 + i * Math.PI / 3; p.push([Math.cos(a) * r, Math.sin(a) * ry]); }
    c.translate(0, 6);
    [[0, 1], [1, 2], [2, 3]].forEach(function (s, q) { var A = p[s[0]], B = p[s[1]]; if ((A[1] + B[1]) / 2 < -1) return; var g = c.createLinearGradient(A[0], 0, B[0], 0); g.addColorStop(0, q === 1 ? '#fff' : '#cfd3d9'); g.addColorStop(1, q === 1 ? '#d9dde3' : '#7b818a'); c.fillStyle = g; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(B[0], B[1] + h); c.lineTo(A[0], A[1] + h); c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,44,50,.5)'; c.lineWidth = .8; c.stroke(); });
    var tg = c.createLinearGradient(-r, -ry, r, ry); tg.addColorStop(0, '#f4f6f8'); tg.addColorStop(1, '#a4aab2'); c.fillStyle = tg; c.beginPath(); p.forEach(function (q, k) { k ? c.lineTo(q[0], q[1] - 0) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.strokeStyle = 'rgba(40,44,50,.6)'; c.stroke();
    c.save(); c.translate(0, -h * .1);
    var cg = c.createLinearGradient(-14, 0, 14, 0); cg.addColorStop(0, '#12307f'); cg.addColorStop(.4, '#3d6cf0'); cg.addColorStop(1, '#0d2260'); c.fillStyle = cg; c.beginPath(); c.ellipse(0, -8, 14.5, 6.6, 0, 0, Math.PI); c.lineTo(-14.5, -8); c.fill(); c.fillRect(-14.5, -14, 29, 6); c.fillStyle = '#4d7bff'; c.beginPath(); c.ellipse(0, -14, 14.5, 6.6, 0, 0, 7); c.fill();
    c.fillStyle = '#06091a'; c.beginPath(); c.ellipse(0, -14, 7, 3.2, 0, 0, 7); c.fill(); c.restore();
  }
  function tools(c) {          /* hex driver and lock-nut driver, crossed */
    c.save(); c.rotate(-.78);                                                                                                /* hex driver */
    cylH(c, -42, -5.5, 34, 11, ['#59595f', '#232326', '#0a0a0b'], 5); c.fillStyle = '#e2a826'; [-37, -31, -25, -19].forEach(function (x) { c.fillRect(x, -5.5, 2.2, 11); });
    cylH(c, -9, -3.6, 8, 7.2, SIL, 1.5); cylH(c, -2, -1.6, 36, 3.2, SIL, 1.2); c.fillStyle = '#9aa0a8'; c.beginPath(); c.moveTo(34, -1.6); c.lineTo(41, -1); c.lineTo(41, 1); c.lineTo(34, 1.6); c.closePath(); c.fill(); c.restore();
    c.save(); c.rotate(.78);                                                                                                 /* nut driver */
    cylH(c, -42, -5.5, 34, 11, ['#ffdc85', '#e2a826', '#85580a'], 5); c.fillStyle = '#2a2b2f'; [-37, -31, -25, -19].forEach(function (x) { c.fillRect(x, -5.5, 2.2, 11); });
    cylH(c, -9, -3.6, 8, 7.2, SIL, 1.5); cylH(c, -2, -2.4, 26, 4.8, SIL, 1.5); cylH(c, 23, -5.6, 17, 11.2, ['#d8dce2', '#8d939c', '#4a4f57'], 2); c.fillStyle = '#1c1e22'; rr(c, 36.5, -3.4, 4.5, 6.8, 1); c.fill(); c.restore();
  }
  var LIGHTC = ['#ff3b30', '#3cdc7a', '#3b82ff'];
  function light(c, col) {     /* RGB indicator light */
    var g = c.createRadialGradient(0, -4, 2, 0, -4, 36); g.addColorStop(0, col + 'aa'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(-45, -45, 90, 90);
    cylH(c, -27, -17, 54, 34, ['#4a4d54', '#1f2023', '#0b0b0d'], 4); c.strokeStyle = '#e2a826'; c.lineWidth = 1.2; rr(c, -24.5, -14.5, 49, 29, 3); c.stroke();
    dot(c, -21, -11, 1.5, '#d7d9dd'); dot(c, 21, -11, 1.5, '#d7d9dd'); dot(c, -21, 11, 1.5, '#d7d9dd'); dot(c, 21, 11, 1.5, '#d7d9dd');
    var lg = c.createRadialGradient(-3, -7, 1, 0, -4, 12); lg.addColorStop(0, '#ffffff'); lg.addColorStop(.35, col); lg.addColorStop(1, '#00000088'); c.fillStyle = lg; c.beginPath(); c.arc(0, -3, 11, 0, 7); c.fill();
    c.fillStyle = '#d7d9dd'; rr(c, -9, 12, 18, 9, 1.2); c.fill(); c.fillStyle = '#17181a'; [-5, 0, 5].forEach(function (x) { c.fillRect(x - 1, 14, 2, 8); });
  }
  function cable(c) {          /* servo/encoder cable with JST connectors */
    c.rotate(-.18);
    wire(c, '#d7352d', [-30, 14, -36, -28, -6, -34, 0, -6], 3.6); wire(c, '#1b1b1d', [-30, 18, -33, -22, -10, -29, -4, -4], 3.6);
    wire(c, '#d7352d', [0, -6, 6, 18, 32, 26, 31, -12], 3.6); wire(c, '#1b1b1d', [-4, -4, 2, 20, 30, 29, 35, -10], 3.6);
    wire(c, '#f1f1f1', [-32, 14, -40, -30, -8, -38, -2, -8], 3);
    [[-31, 18, 0], [33, -14, Math.PI]].forEach(function (q) { c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); cylH(c, -8, -2, 16, 15, ['#ffffff', '#ececec', '#a9abb0'], 2); c.fillStyle = '#17181a'; [-4.8, -1.6, 1.6, 4.8].forEach(function (x) { c.fillRect(x - .9, 3, 1.8, 6); }); c.fillStyle = '#e2a826'; [-4.8, -1.6, 1.6, 4.8].forEach(function (x) { c.fillRect(x - .6, 12, 1.2, 4); }); c.restore(); });
  }
  function bomb(c) {
    var g = c.createRadialGradient(-8, -8, 2, 0, 2, 26); g.addColorStop(0, '#6a6d74'); g.addColorStop(.4, '#202226'); g.addColorStop(1, '#050506'); c.fillStyle = g; c.beginPath(); c.arc(0, 4, 24, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-10, -6, 6, 3.4, -.7, 0, 7); c.fill();
    cylV(c, -7, -27, 14, 9, ['#8d939c', '#50555d', '#22252a'], 2); c.strokeStyle = '#c8302a'; c.lineWidth = 3.4; c.beginPath(); c.arc(0, 4, 24, .35, Math.PI - .35); c.stroke();
    c.fillStyle = '#e8e8e8'; c.font = '700 13px sans-serif'; c.textAlign = 'center'; c.fillText('!', 0, 14);
    c.strokeStyle = '#b8935a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -27); c.bezierCurveTo(2, -38, 12, -36, 16, -44); c.stroke();
  }
  window.PartsArt = { SIL: SIL, GLD: GLD, BLK: BLK, rr: rr, cylV: cylV, cylH: cylH, dot: dot, mk: mk, wire: wire, motor: motor, servo: servo, screw: screw, nut: nut, tools: tools, light: light, cable: cable, bomb: bomb, LIGHTC: LIGHTC };
})();
