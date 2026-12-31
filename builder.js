/* Robot builder layout: parts on the left, a 3D view in the middle, settings and inspection on the right. */
(function () {
  'use strict';
  var X = window.bbX, C = window.bbCore, pv = document.getElementById('pv'), wk = pv && pv.closest('.wk');
  if (!X || !C || !wk) return;
  wk.classList.add('wk3'); var insp = document.getElementById('mb-insp'); if (insp) wk.appendChild(insp);
  if (typeof THREE === 'undefined') return;   // the flat top view stays
  var cv = document.createElement('canvas'); cv.id = 'pv3'; cv.width = cv.height = 640; cv.tabIndex = 0;
  cv.setAttribute('aria-label', '3D view of your robot. Drag or use the arrow keys to turn it.');
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); } catch (e) { return; }
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.setSize(640, 640, false);
  var bar = document.createElement('div'); bar.className = 'pv-bar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Preview');
  bar.innerHTML = '<button type="button" data-v="3d" aria-pressed="true">3D</button><button type="button" data-v="top" aria-pressed="false">Top</button>';
  pv.parentNode.insertBefore(bar, pv); pv.parentNode.insertBefore(cv, pv); pv.hidden = true;
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('[data-v]'); if (!b) return;
    var three = b.dataset.v === '3d'; cv.hidden = !three; pv.hidden = three;
    [].forEach.call(bar.children, function (q) { q.setAttribute('aria-pressed', String(q === b)); });
  });
  var scene = new THREE.Scene(); scene.background = new THREE.Color(0x1e2530);
  var cam = new THREE.PerspectiveCamera(34, 1, 1, 400), grid = new THREE.GridHelper(72, 6, 0x475569, 0x334155);
  scene.add(grid, new THREE.HemisphereLight(0xffffff, 0x1e2530, .85));
  var sun = new THREE.DirectionalLight(0xffffff, .75); sun.position.set(30, 50, 20); scene.add(sun);
  var robot = null, built = '', yaw = .8, pitch = .55, zoom = 52, held = null, visible = false, raf = 0, frames = 0, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function rebuild() {
    var b = C.build, key = JSON.stringify(b); if (key === built) return; built = key;
    if (robot) { scene.remove(robot.g); robot.g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); }); }
    robot = X.mkRobot3d({ b: b, hl: b.l / 2, hw: b.w / 2, team: X.side, human: true, num: b.num, held: [] });
    scene.add(robot.g); robot.held.forEach(function (m) { m.visible = false; }); if (robot.pinR) robot.pinR.material.opacity = 0;
  }
  function frame() {
    if (!visible || cv.hidden) { raf = 0; return; }
    if (frames++ % 15 === 0) rebuild();
    if (!still && !held && document.activeElement !== cv) yaw += .004;
    cam.position.set(Math.cos(yaw) * Math.cos(pitch) * zoom, Math.sin(pitch) * zoom + 5, Math.sin(yaw) * Math.cos(pitch) * zoom); cam.lookAt(0, 6, 0);
    renderer.render(scene, cam); raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; wake(); }).observe(pv.parentNode);
  bar.addEventListener('click', wake);
  var turn = function (dx, dy) { yaw += dx; pitch = Math.max(.1, Math.min(1.45, pitch + dy)); };
  cv.addEventListener('pointerdown', function (e) { held = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (!held) return; turn((e.clientX - held.x) * .01, (e.clientY - held.y) * .008); held = { x: e.clientX, y: e.clientY }; });
  cv.addEventListener('pointerup', function () { held = null; }); cv.addEventListener('pointercancel', function () { held = null; });
  cv.addEventListener('keydown', function (e) {
    var k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (k) { e.preventDefault(); e.stopPropagation(); turn(k[0], k[1]); }
    if (e.key === '+' || e.key === '=') zoom = Math.max(30, zoom - 4); if (e.key === '-') zoom = Math.min(90, zoom + 4);
  });
})();
