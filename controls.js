/* BioBuzz Simulator input layer: rebindable keyboard, gamepad support (Gamepad API) and touch buttons.
   game.js asks bbInput.read() each frame and subscribes to one-shot actions with bbInput.on(). */
(function () {
  'use strict';
  var ACTIONS = [
    ['fwd', 'Drive forward', 'move'], ['back', 'Drive backward', 'move'], ['left', 'Strafe left', 'move'], ['right', 'Strafe right', 'move'],
    ['rotL', 'Rotate left', 'move'], ['rotR', 'Rotate right', 'move'], ['fire', 'Shoot (hold)', 'act'], ['slow', 'Precision mode (hold)', 'act'],
    ['target', 'Cycle target', 'act'], ['t1', 'Target the HIVE', 'act'], ['t2', 'Target a FLOWER', 'act'], ['t3', 'Target the GARDEN', 'act'],
    ['cam', 'Change camera', 'act'], ['reset', 'Restart match', 'act'], ['pause', 'Pause', 'act']
  ];
  var DEF_KEYS = { fwd: ['w', 'ArrowUp'], back: ['s', 'ArrowDown'], left: ['a'], right: ['d'], rotL: ['q', 'ArrowLeft'], rotR: ['e', 'ArrowRight'], fire: [' '], slow: ['Shift'], target: ['c'], t1: ['1'], t2: ['2', 'f'], t3: ['3'], cam: ['v'], reset: ['r'], pause: ['p', 'Escape'] };
  var DEF_PAD = { fire: [7, 5], slow: [6], target: [0], t1: [12], t2: [15], t3: [13], cam: [3], reset: [8], pause: [9] };
  var DEF_SET = { layout: 'standard', dead: .14, curve: 'smooth', invertY: false, fieldCentric: false, rumble: true, device: 'auto' };
  var PAD_NAMES = ['A / Cross', 'B / Circle', 'X / Square', 'Y / Triangle', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'Back / Share', 'Start / Options', 'Left stick press', 'Right stick press', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'];

  var cfg = load(), down = {}, virt = {}, listeners = [], prevPad = {}, pad = null, listening = null, lastRead = { fw: 0, st: 0, rt: 0, fire: false, slow: false };

  function copy(o) { return JSON.parse(JSON.stringify(o)); }
  function load() {
    var c = { keys: copy(DEF_KEYS), pad: copy(DEF_PAD), set: copy(DEF_SET) };
    try { var s = JSON.parse(localStorage.getItem('bb-ctl1')); if (s) { if (s.keys) for (var k in s.keys) c.keys[k] = s.keys[k]; if (s.pad) for (var p in s.pad) c.pad[p] = s.pad[p]; if (s.set) for (var q in s.set) c.set[q] = s.set[q]; } } catch (e) {}
    return c;
  }
  function save() { try { localStorage.setItem('bb-ctl1', JSON.stringify(cfg)); } catch (e) {} }
  function norm(e) { return e.key.length === 1 ? e.key.toLowerCase() : e.key; }
  function nice(k) {
    if (k === ' ') return 'Space'; var m = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Enter: 'Enter', Tab: 'Tab' };
    return m[k] || (k.length === 1 ? k.toUpperCase() : k);
  }
  function emit(name, slot) { listeners.forEach(function (fn) { fn(name, slot || 0); }); }
  /* Local multiplayer: seats[i] is 'keys', 'keys2' or 'pad0'..'pad3'. null means one player using everything. */
  var seats = null, padPrev = {}, axes = null;
  var KEYS2 = { fwd: 'ArrowUp', back: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', rotL: ',', rotR: '.', fire: 'Enter', target: '/' };
  function pads() { return [].filter.call(navigator.getGamepads ? navigator.getGamepads() : [], function (p) { return p && p.connected; }); }
  function editing(t) { var tag = ((t && t.tagName) || '').toLowerCase(); return tag === 'input' || tag === 'select' || tag === 'textarea'; }

  /* ---------- keyboard ---------- */
  addEventListener('keydown', function (e) {
    if (listening && listening.type === 'key') {
      e.preventDefault(); e.stopPropagation(); var k = norm(e);
      if (k === 'Escape') { endListen(); return; }
      if (k === 'Backspace' || k === 'Delete') { assignKey(listening.action, listening.slot, null); endListen(); return; }
      assignKey(listening.action, listening.slot, k); endListen(); return;
    }
    if (editing(e.target)) return;
    var k2 = norm(e); if (down[k2]) return; if (cfg.set.device === 'pad' && !seats && k2 !== 'Escape') return; down[k2] = true; down.Shift = e.shiftKey;
    if (seats) {
      if (k2 === 'p' || k2 === 'Escape') { emit('pause'); return; }
      var s2 = seats.indexOf('keys2'), s1 = seats.indexOf('keys');
      if (s2 > -1 && k2 === KEYS2.target) { emit('target', s2); return; }
      if (s1 > -1) ['target', 't1', 't2', 't3'].forEach(function (n) { if ((cfg.keys[n] || []).indexOf(k2) > -1) emit(n, s1); });
      return;
    }
    ACTIONS.forEach(function (a) { if (a[2] === 'act' && cfg.keys[a[0]] && cfg.keys[a[0]].indexOf(k2) > -1 && a[0] !== 'fire' && a[0] !== 'slow') emit(a[0]); });
  }, true);
  addEventListener('keyup', function (e) { var k = norm(e); down[k] = false; if (k === 'Shift') down.Shift = false; });
  addEventListener('blur', function () { down = {}; });
  function keyHeld(a) { if (virt[a]) return true; if (cfg.set.device === 'pad') return false; var l = cfg.keys[a] || [], i; for (i = 0; i < l.length; i++) if (down[l[i]]) return true; return false; }

  /* ---------- gamepad ---------- */
  function getPad() {
    var list = navigator.getGamepads ? navigator.getGamepads() : [], i, best = null;
    for (i = 0; i < list.length; i++) if (list[i] && list[i].connected) { best = list[i]; if (list[i].mapping === 'standard') break; }
    return best;
  }
  addEventListener('gamepadconnected', function () { render(); });
  addEventListener('gamepaddisconnected', function () { render(); });
  function dz(v) { var d = cfg.set.dead; if (Math.abs(v) < d) return 0; var s = (Math.abs(v) - d) / (1 - d); if (cfg.set.curve === 'smooth') s = s * s; else if (cfg.set.curve === 'sharp') s = Math.sqrt(s); return v < 0 ? -s : s; }
  function padHeld(a) { if (!pad || cfg.set.device === 'keys') return false; var l = cfg.pad[a] || [], i; for (i = 0; i < l.length; i++) { var b = pad.buttons[l[i]]; if (b && (b.pressed || b.value > .5)) return true; } return false; }
  function pollPad() {
    pad = getPad(); if (!pad) { prevPad = {}; return; }
    ACTIONS.forEach(function (a) {
      if (a[2] !== 'act' || a[0] === 'fire' || a[0] === 'slow') return;
      var h = padHeld(a[0]); if (h && !prevPad[a[0]]) emit(a[0]); prevPad[a[0]] = h;
    });
    if (listening && listening.type === 'pad') {
      for (var i = 0; i < pad.buttons.length; i++) { if (pad.buttons[i].pressed && !listening.seen) { assignPad(listening.action, listening.slot, i); endListen(); return; } }
      var any = false; for (var j = 0; j < pad.buttons.length; j++) if (pad.buttons[j].pressed) any = true; if (!any) listening.seen = false;
    }
  }

  /* ---------- reading the controls each frame ---------- */
  function readSeat(slot) {
    var d = seats[slot], o = { fw: 0, st: 0, rt: 0, fire: false, slow: false, fieldCentric: cfg.set.fieldCentric };
    if (d === 'keys' || d === 'keys2') {
      var H = function (a) { return d === 'keys2' ? !!down[KEYS2[a]] : !!down[(cfg.keys[a] || [])[0]]; };
      o.fw = H('fwd') - H('back'); o.st = H('right') - H('left'); o.rt = H('rotR') - H('rotL'); o.fire = H('fire'); o.slow = d === 'keys' && H('slow');
    } else {
      var p = pads()[+String(d).slice(3)]; if (!p) return o;
      var B = function (a) { return (cfg.pad[a] || []).some(function (i) { var b = p.buttons[i]; return b && (b.pressed || b.value > .5); }); };
      o.fw = -dz(p.axes[1] || 0) * (cfg.set.invertY ? -1 : 1); o.st = dz(p.axes[0] || 0); o.rt = dz(p.axes[2] || 0); if (cfg.set.layout === 'arcade') { var q = o.st; o.st = o.rt; o.rt = q; }
      o.fire = B('fire'); o.slow = B('slow'); var pv = padPrev[slot] = padPrev[slot] || {};
      ['target', 't1', 't2', 't3', 'pause'].forEach(function (n) { var h = B(n); if (h && !pv[n]) emit(n, slot); pv[n] = h; });
    }
    return o;
  }
  function read(slot) {
    if (seats) return readSeat(slot || 0);
    pollPad();
    var fw = (keyHeld('fwd') ? 1 : 0) - (keyHeld('back') ? 1 : 0), st = (keyHeld('right') ? 1 : 0) - (keyHeld('left') ? 1 : 0), rt = (keyHeld('rotR') ? 1 : 0) - (keyHeld('rotL') ? 1 : 0);
    var fire = keyHeld('fire') || padHeld('fire'), slow = keyHeld('slow') || padHeld('slow'), usedPad = false;
    if (pad && !(listening) && cfg.set.device !== 'keys') {
      var lx = dz(pad.axes[0] || 0), ly = dz(pad.axes[1] || 0), rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0), pf, ps, pr;
      if (cfg.set.layout === 'arcade') { pf = -ly; pr = lx; ps = rx; } else { pf = -ly; ps = lx; pr = rx; }
      if (cfg.set.invertY) pf = -pf;
      var lt = pad.buttons[6] ? pad.buttons[6].value : 0; if (lt > .3 && !cfg.pad.slow) slow = true;
      if (Math.abs(pf) > Math.abs(fw)) { fw = pf; usedPad = true; } if (Math.abs(ps) > Math.abs(st)) { st = ps; usedPad = true; } if (Math.abs(pr) > Math.abs(rt)) { rt = pr; usedPad = true; }
    }
    if (axes) { if (Math.abs(axes.fw) > Math.abs(fw)) fw = axes.fw; if (Math.abs(axes.st) > Math.abs(st)) st = axes.st; if (Math.abs(axes.rt) > Math.abs(rt)) rt = axes.rt; }
    lastRead = { fw: fw, st: st, rt: rt, fire: !!fire, slow: !!slow, pad: usedPad, fieldCentric: cfg.set.fieldCentric };
    return lastRead;
  }
  function rumble(strength, ms, slot) {
    if (!cfg.set.rumble) return; var p = seats ? pads()[+String(seats[slot || 0]).slice(3)] : getPad(); if (!p || !p.vibrationActuator || !p.vibrationActuator.playEffect) return;
    try { p.vibrationActuator.playEffect('dual-rumble', { duration: ms || 120, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * .7) }); } catch (e) {}
  }

  /* ---------- rebinding ---------- */
  function assignKey(action, slot, key) {
    if (key) ACTIONS.forEach(function (a) { var l = cfg.keys[a[0]]; if (l) cfg.keys[a[0]] = l.map(function (x) { return x === key ? null : x; }); });
    var cur = (cfg.keys[action] || []).slice(); while (cur.length < 2) cur.push(null); cur[slot] = key; cfg.keys[action] = cur;
    save(); render();
  }
  function assignPad(action, slot, btn) {
    ACTIONS.forEach(function (a) { var l = cfg.pad[a[0]]; if (l) { var i = l.indexOf(btn); if (i > -1) l.splice(i, 1); } });
    var cur = (cfg.pad[action] || []).slice(); cur[slot] = btn; cfg.pad[action] = cur.filter(function (x) { return x !== undefined && x !== null; }); save(); render();
  }
  function endListen() { listening = null; render(); }

  /* ---------- UI ---------- */
  var root = document.getElementById('ctl'), vis = null;
  function render() {
    if (!root) return; var gp = getPad();
    var h = '<h1 class="d-h">Controls</h1><p class="d-sub">Rebind any keyboard key or gamepad button. Plug in a controller (Logitech F310, Xbox or PlayStation) and press any button to use it.</p>';
    h += '<div class="ct-pad ' + (gp ? 'on' : '') + '"><b>' + (gp ? 'Gamepad connected' : 'No gamepad detected') + '</b><span>' + (gp ? gp.id.replace(/\(.*?\)/g, '').slice(0, 60) : 'Connect a controller and press any button.') + '</span><canvas id="ct-vis" width="240" height="96" aria-label="Live stick positions"></canvas></div>';
    h += '<div class="ct-grid"><div class="ct-set"><h3>Gamepad options</h3>';
    h += '<label>Stick layout<select data-set="layout"><option value="standard"' + (cfg.set.layout === 'standard' ? ' selected' : '') + '>Left stick drives and strafes, right stick turns</option><option value="arcade"' + (cfg.set.layout === 'arcade' ? ' selected' : '') + '>Left stick drives and turns, right stick strafes</option></select></label>';
    h += '<label>Stick response<select data-set="curve"><option value="smooth"' + (cfg.set.curve === 'smooth' ? ' selected' : '') + '>Smooth (finer control)</option><option value="linear"' + (cfg.set.curve === 'linear' ? ' selected' : '') + '>Linear</option><option value="sharp"' + (cfg.set.curve === 'sharp' ? ' selected' : '') + '>Sharp (quicker)</option></select></label>';
    h += '<label>Dead zone <output>' + Math.round(cfg.set.dead * 100) + '%</output><input type="range" min="0" max="35" step="1" value="' + Math.round(cfg.set.dead * 100) + '" data-dead></label>';
    h += '<label class="ct-chk"><input type="checkbox" data-set="invertY"' + (cfg.set.invertY ? ' checked' : '') + '> Invert forward / back</label>';
    h += '<label class="ct-chk"><input type="checkbox" data-set="rumble"' + (cfg.set.rumble ? ' checked' : '') + '> Rumble on impacts and shots</label>';
    h += '<h3 style="margin-top:1rem">Driving style</h3><label class="ct-chk"><input type="checkbox" data-set="fieldCentric"' + (cfg.set.fieldCentric ? ' checked' : '') + '> Field-centric drive (forward is always up the field, like a gyro-corrected robot)</label>';
    h += '<p class="d-note" style="margin-top:.6rem">Robot-centric is how a basic mecanum robot drives. Field-centric needs an IMU. Tank robots always drive robot-centric.</p>';
    h += '<button type="button" class="d-btn" id="ct-reset">Reset to defaults</button></div>';
    h += '<div class="ct-tbl"><h3>Bindings</h3><table><thead><tr><th>Action</th><th colspan="2">Keyboard</th><th colspan="2">Gamepad</th></tr></thead><tbody>';
    ACTIONS.forEach(function (a) {
      var k = cfg.keys[a[0]] || [], p = cfg.pad[a[0]] || [], isMove = a[2] === 'move';
      h += '<tr><td>' + a[1] + '</td>';
      [0, 1].forEach(function (s) { var on = listening && listening.type === 'key' && listening.action === a[0] && listening.slot === s; h += '<td><button type="button" class="ct-key' + (on ? ' on' : '') + '" data-k="' + a[0] + '" data-s="' + s + '">' + (on ? 'Press a key…' : k[s] ? nice(k[s]) : '—') + '</button></td>'; });
      if (isMove) h += '<td colspan="2" class="ct-axis">' + ({ fwd: 'Left stick up', back: 'Left stick down', left: 'Left stick left', right: 'Left stick right', rotL: 'Right stick left', rotR: 'Right stick right' }[a[0]]) + '</td>';
      else [0, 1].forEach(function (s) { var on = listening && listening.type === 'pad' && listening.action === a[0] && listening.slot === s; h += '<td><button type="button" class="ct-key pad' + (on ? ' on' : '') + '" data-p="' + a[0] + '" data-s="' + s + '">' + (on ? 'Press a button…' : p[s] !== undefined ? PAD_NAMES[p[s]] || 'Button ' + p[s] : '—') + '</button></td>'; });
      h += '</tr>';
    });
    h += '</tbody></table><p class="d-note">Click a slot, then press the key or button. Backspace clears a slot, Escape cancels. A key used twice moves to the new action.</p></div></div>';
    root.innerHTML = h; vis = document.getElementById('ct-vis');
    root.querySelectorAll('[data-k]').forEach(function (b) { b.addEventListener('click', function () { listening = { type: 'key', action: b.dataset.k, slot: +b.dataset.s }; render(); }); });
    root.querySelectorAll('[data-p]').forEach(function (b) { b.addEventListener('click', function () { listening = { type: 'pad', action: b.dataset.p, slot: +b.dataset.s, seen: true }; render(); }); });
    root.querySelectorAll('[data-set]').forEach(function (el) { el.addEventListener('change', function () { cfg.set[el.dataset.set] = el.type === 'checkbox' ? el.checked : el.value; save(); }); });
    var dd = root.querySelector('[data-dead]'); if (dd) dd.addEventListener('input', function () { cfg.set.dead = dd.value / 100; dd.previousElementSibling.textContent = dd.value + '%'; save(); });
    var rs = document.getElementById('ct-reset'); if (rs) rs.addEventListener('click', function () { cfg = { keys: copy(DEF_KEYS), pad: copy(DEF_PAD), set: copy(DEF_SET) }; save(); render(); });
  }
  function drawVis() {
    if (!vis || !vis.offsetParent) return; var c = vis.getContext('2d'), p = getPad(); c.clearRect(0, 0, 240, 96);
    [[60, 'L'], [180, 'R']].forEach(function (s, i) {
      c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2; c.beginPath(); c.arc(s[0], 48, 36, 0, 6.283); c.stroke(); c.beginPath(); c.moveTo(s[0] - 36, 48); c.lineTo(s[0] + 36, 48); c.moveTo(s[0], 12); c.lineTo(s[0], 84); c.stroke();
      var ax = p ? (p.axes[i * 2] || 0) : 0, ay = p ? (p.axes[i * 2 + 1] || 0) : 0; c.fillStyle = p ? '#f3b94a' : '#555'; c.beginPath(); c.arc(s[0] + ax * 30, 48 + ay * 30, 8, 0, 6.283); c.fill();
    });
  }
  setInterval(function () { if (root && root.offsetParent) { if (listening && listening.type === 'pad') pollPad(); drawVis(); } }, 60);
  /* Controls selector on the Play tab: Auto, Keyboard or Gamepad, with live connection status */
  function devUI() {
    var box = document.getElementById('g-dev'), st = document.getElementById('g-devst'); if (!box) return;
    var gp = getPad(), d = cfg.set.device || 'auto';
    box.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.dev === d); });
    if (st) st.textContent = gp ? 'Gamepad connected: ' + gp.id.replace(/\(.*?\)/g, '').trim().slice(0, 40) : (d === 'pad' ? 'No gamepad found. Plug one in and press any button.' : 'No gamepad detected. Plug one in and press any button.');
  }
  var devBox = document.getElementById('g-dev');
  if (devBox) { devBox.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; cfg.set.device = b.dataset.dev; save(); devUI(); render(); }); devUI(); setInterval(devUI, 800); }
  addEventListener('gamepadconnected', devUI); addEventListener('gamepaddisconnected', devUI);

  if (root) render();

  window.bbInput = {
    seats: function (l) { seats = l; padPrev = {}; down = {}; }, pads: pads, axes: function (a) { axes = a; }, poll: function () { if (seats) seats.forEach(function (d, i) { if (d.indexOf('pad') === 0) readSeat(i); }); else pollPad(); },
    read: read, on: function (fn) { listeners.push(fn); }, rumble: rumble, virtual: function (a, v) { virt[a] = v; }, fire: emit,
    get settings() { return cfg.set; }, get connected() { return !!getPad(); }, label: function (a) { var k = (cfg.keys[a] || [])[0]; return k ? nice(k) : '—'; },
    setDevice: function (d) { cfg.set.device = d; save(); render(); }, get device() { return cfg.set.device || 'auto'; },
    padName: function () { var p = getPad(); return p ? p.id : ''; }
  };
})();
