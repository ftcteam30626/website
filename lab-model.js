/* Your own robot model: a top-down outline from an STL or GLB file, plus weight placement and intake feel. */
(function () {
  'use strict';
  var C = window.bbCore, Lab = window.bbLab; if (!C || !Lab) return;
  var $ = Lab.$, V3 = 'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/loaders/', pts = null, span = null;
  var SL = { comX: ['Weight forward or back', -4, 4, .5, 'in'], comY: ['Weight left or right', -4, 4, .5, 'in'], comH: ['Weight height', 2, 12, .5, 'in'], comp: ['Intake and launcher squeeze', 0, 1, .05, ''] };
  var ui = { scale: 'auto', turn: 0, up: 'z' };
  function card() {
    var b = C.build;
    $('mdl-sl').innerHTML = Object.keys(SL).map(function (k) { var s = SL[k]; return '<label>' + s[0] + '<input type="range" data-s="' + k + '" min="' + s[1] + '" max="' + s[2] + '" step="' + s[3] + '" value="' + b[k] + '"><output>' + b[k] + ' ' + s[4] + '</output></label>'; }).join('');
    $('mdl-state').textContent = b.hull ? 'Using an imported outline, ' + b.l.toFixed(1) + ' by ' + b.w.toFixed(1) + ' in.' : 'Using a plain rectangle from your frame size.';
    $('mdl-clear').hidden = !b.hull; plan();
  }
  function plan() {
    var cv = $('mdl-cv'), c = cv.getContext('2d'), b = C.build, S = cv.width / 22; c.clearRect(0, 0, cv.width, cv.height); c.save(); c.translate(cv.width / 2, cv.height / 2); c.scale(S, S);
    var h = b.hull || [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    c.beginPath(); h.forEach(function (p, i) { var x = p[0] * b.l / 2, y = p[1] * b.w / 2; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.lineWidth = .3; c.strokeStyle = '#e3ac45'; c.stroke();
    c.beginPath(); c.arc(b.comX, b.comY, .8, 0, 7); c.fillStyle = '#e25563'; c.fill(); c.beginPath(); c.moveTo(b.l / 2 - 1.5, -1.2); c.lineTo(b.l / 2, 0); c.lineTo(b.l / 2 - 1.5, 1.2); c.stroke(); c.restore();
  }
  function hull2d(p) {
    p.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var cross = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); };
    var half = function (l) { var h = []; l.forEach(function (q) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); }); h.pop(); return h; };
    var h = half(p).concat(half(p.slice().reverse()));
    /* keep it small: drop the corner that changes the area least until 16 remain */
    while (h.length > 16) { var bi = 0, ba = 1e18, i; for (i = 0; i < h.length; i++) { var a = Math.abs(cross(h[(i + h.length - 1) % h.length], h[i], h[(i + 1) % h.length])); if (a < ba) { ba = a; bi = i; } } h.splice(bi, 1); }
    return h;
  }
  function apply() {
    if (!pts) return; var a = ui.turn * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), flat = pts.map(function (p) { var x = p[0], y = ui.up === 'z' ? p[1] : -p[2]; return [x * c - y * s, x * s + y * c]; });
    var mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; flat.forEach(function (p) { mnx = Math.min(mnx, p[0]); mxx = Math.max(mxx, p[0]); mny = Math.min(mny, p[1]); mxy = Math.max(mxy, p[1]); });
    var w = mxx - mnx, h = mxy - mny, big = Math.max(w, h); if (!(w > 0 && h > 0)) { $('mdl-err').textContent = 'That model is flat in this direction. Try the other up axis.'; return; }
    /* guess the file's units from its size: metres, inches or millimetres */
    var k = ui.scale === 'auto' ? (big < 2 ? 39.3701 : big < 40 ? 1 : 1 / 25.4) : +ui.scale;
    var L = w * k, W = h * k; span = [L, W];
    var outline = hull2d(flat.map(function (p) { return [Math.round(((p[0] - mnx) / w * 2 - 1) * 1000) / 1000, Math.round((-((p[1] - mny) / h * 2 - 1)) * 1000) / 1000]; }));
    var b = C.build; b.l = Math.round(Math.max(6, Math.min(20, L)) * 10) / 10; b.w = Math.round(Math.max(6, Math.min(20, W)) * 10) / 10; b.iw = Math.min(b.iw, b.w - 2); b.hull = outline; C.save(); C.syncLook(); if (window.bbMy) window.bbMy.refresh(); card();
    $('mdl-err').textContent = L > 20 || W > 20 || L < 6 || W < 6 ? 'The model measures ' + L.toFixed(1) + ' by ' + W.toFixed(1) + ' in, so it was limited to 6 to 20 in. Check the units.' : '';
  }
  function script(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { s.remove(); rej(new Error('could not download the model reader')); }; document.head.appendChild(s); }); }
  function sample(list) { var step = Math.max(1, Math.floor(list.length / 6000)); return list.filter(function (_, i) { return i % step === 0; }); }
  function load(file) {
    $('mdl-err').textContent = ''; var glb = /\.(glb|gltf)$/i.test(file.name), name = glb ? 'GLTFLoader' : 'STLLoader';
    if (!glb && !/\.stl$/i.test(file.name)) { $('mdl-err').textContent = 'Choose an .stl, .glb or .gltf file.'; return; }
    if (file.size > 40e6) { $('mdl-err').textContent = 'That file is over 40 MB. Export a simpler mesh.'; return; }
    var T = window.THREE; if (!T) { $('mdl-err').textContent = 'The 3D library did not load, so models cannot be read.'; return; }
    (T[name] ? Promise.resolve() : script(V3 + name + '.js')).then(function () { return file.arrayBuffer(); }).then(function (buf) {
      return new Promise(function (res, rej) {
        var out = [], v = new T.Vector3();
        var add = function (g, m) { var p = g.attributes.position; for (var i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); out.push([v.x, v.y, v.z]); } };
        if (glb) new T.GLTFLoader().parse(buf, '', function (g) { g.scene.updateMatrixWorld(true); g.scene.traverse(function (o) { if (o.isMesh) add(o.geometry, o.matrixWorld); }); res(out); }, rej);
        else { add(new T.STLLoader().parse(buf)); res(out); }
      });
    }).then(function (all) { if (all.length < 3) throw new Error('no shape in the file'); ui.up = glb ? 'y' : 'z'; $('mdl-up').value = ui.up; pts = sample(all); apply(); }).catch(function (e) { $('mdl-err').textContent = 'Could not read that model: ' + (e.message || 'unknown format') + (glb ? '. A .gltf must have its data built in; .glb is safest.' : ''); });
  }
  $('mdl-file').addEventListener('change', function () { if (this.files[0]) load(this.files[0]); this.value = ''; });
  ['scale', 'up'].forEach(function (k) { $('mdl-' + k).addEventListener('change', function () { ui[k] = this.value; apply(); }); });
  $('mdl-turn').addEventListener('click', function () { ui.turn = (ui.turn + 1) % 4; if (pts) apply(); else { var b = C.build; if (!b.hull) return; b.hull = b.hull.map(function (p) { return [-p[1], p[0]]; }); var t = b.w; b.w = b.l; b.l = t; C.save(); card(); } });
  $('mdl-clear').addEventListener('click', function () { pts = null; C.build.hull = null; C.save(); card(); });
  $('mdl-sl').addEventListener('input', function (e) { var k = e.target.dataset.s; if (!k) return; C.build[k] = +e.target.value; e.target.nextElementSibling.textContent = e.target.value + ' ' + SL[k][4]; C.save(); plan(); });
  document.querySelector('[data-view="config"]').addEventListener('click', card);
  Lab.model = { hull2d: hull2d, load: load };
  card();
})();
