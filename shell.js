/* The app frame: side menu, dashboard and robot library. Shows only what this browser has actually recorded. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX, C = window.bbCore; if (!Lab || !C) return;
  var $ = Lab.$, esc = Lab.esc, app = $('app'), side = app.querySelector('.app-side');
  var panes = [].slice.call(app.querySelectorAll('[data-pane]'));
  function current() {
    var p = panes.filter(function (q) { return q.style.display !== 'none'; })[0], v = p ? p.dataset.pane : 'dashboard';
    var t = app.querySelector('[data-lab].on'), sub = v === 'lab' && t ? (/drills|online/.test(t.dataset.lab) ? t.dataset.lab : 'path') : '';
    return { v: v, sub: sub };
  }
  function highlight() {
    var c = current();
    side.querySelectorAll('[data-view]').forEach(function (b) {
      var on = b.dataset.view === c.v && (b.dataset.sub || '') === c.sub; b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function go(to) {
    var a = to.split(':'); C.showView(a[0]); if (a[1]) app.querySelector('[data-lab="' + a[1] + '"]').click();
    if (a[0] === 'matchlab') Lab.match.refresh(); if (a[0] === 'calibrate') window.bbCal.fill(); if (a[0] === 'records' && Lab.compare) Lab.compare.load(); if (a[0] === 'library') library(); if (a[0] === 'dashboard') dashboard();
    highlight();
  }
  app.addEventListener('click', function (e) {
    var j = e.target.closest('[data-jump]'); if (j) { go(j.dataset.jump); return; }
    var b = e.target.closest('[data-view]'); if (b) go(b.dataset.view + (b.dataset.sub ? ':' + b.dataset.sub : ''));
    else if (e.target.closest('[data-lab],[data-go]')) highlight();
  });
  new MutationObserver(function () { highlight(); name(); if (current().v === 'dashboard' && !app.classList.contains('playing')) dashboard(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
  var toggle = $('side-toggle');
  function collapse(on) { app.classList.toggle('slim', on); toggle.setAttribute('aria-expanded', !on); toggle.setAttribute('aria-label', on ? 'Expand the menu' : 'Collapse the menu'); Lab.store('bb-slim', on); }
  toggle.addEventListener('click', function () { collapse(!app.classList.contains('slim')); });
  collapse(!!Lab.store('bb-slim'));
  function name() { $('app-robot').textContent = C.build.name || 'Unnamed'; }

  /* ---------- dashboard ---------- */
  var when = function (t) { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  var none = function (t) { return '<li class="muted">' + t + '</li>'; };
  function mechanisms(b) {
    var l = ['Intake ' + (+b.iw).toFixed(0) + ' in', 'Launcher ' + b.flyRpm + ' RPM' + (b.dual ? ', dual' : ''), 'Holds ' + b.cap];
    if (b.turret) l.push('Turret'); if (b.lime) l.push('Vision aim'); if (b.odo) l.push('Dead wheels'); if (b.hull) l.push('Imported outline');
    return l.join(' · ');
  }
  function dashboard() {
    name();
    var b = C.build, s = C.stats(X.mkBuild(b)), t = +localStorage.getItem('bb-build-t'), pass = window.bbMy ? window.bbMy.inspect().pass : null;
    var kv = [['Drivetrain', b.dt.charAt(0).toUpperCase() + b.dt.slice(1)], ['Weight', s.mass.toFixed(1) + ' lb'], ['Free speed', s.ph.vfree.toFixed(0) + ' in/s'], ['Size', (+b.w).toFixed(1) + ' × ' + (+b.l).toFixed(1) + ' in']];
    $('db-robot').innerHTML = '<div class="box-h"><h3>' + esc(b.name || 'Unnamed robot') + ' <small>#' + esc(b.num || '') + '</small></h3>' + (pass == null ? '' : '<span class="tag ' + (pass ? 'ok' : 'bad') + '">' + (pass ? 'Passes inspection' : 'Fails inspection') + '</span>') + '</div>'
      + '<dl class="kv">' + kv.map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>'; }).join('') + '</dl><p>' + mechanisms(b) + '</p>' + (t ? '<p class="muted">Last changed ' + new Date(t).toLocaleString() + '</p>' : '');
    var rec = Lab.store('bb-rec3') || [], hist = Lab.store('bb-hist') || [];
    var avg = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
    var col = function (k) { return hist.map(function (h) { return h[k]; }).filter(function (v) { return v != null; }); };
    var perf = [['Average alliance score', avg(rec.map(function (r) { return r[r.side || 'red']; })), 0, ''], ['Points you created', avg(col('pts')), 0, ''], ['Shot accuracy', avg(col('acc')) == null ? null : avg(col('acc')) * 100, 0, '%'], ['Cycle time', avg(col('cyc')), 1, ' s']].filter(function (p) { return p[1] != null; });
    $('db-perf').innerHTML = perf.length ? '<dl class="kv">' + perf.map(function (p) { return '<div><dt>' + p[0] + '</dt><dd>' + p[1].toFixed(p[2]) + p[3] + '</dd></div>'; }).join('') + '</dl><p class="muted">From your ' + rec.length + ' most recent finished matches in this browser.</p>' : '<p class="muted">Finish a match and your averages appear here.</p>';
    $('db-matches').innerHTML = rec.length ? rec.slice(0, 5).map(function (r) { return '<li><span>' + esc(r.mode) + '</span><b>' + (+r.red) + ' – ' + (+r.blue) + '</b><small>' + when(r.t) + '</small></li>'; }).join('') : none('No matches yet.');
    var lib = Lab.store('bb-library') || [];
    $('db-robots').innerHTML = lib.length ? lib.slice(0, 5).map(function (r) { return '<li><span>' + esc(r.name) + '</span><small>' + when(r.t) + '</small></li>'; }).join('') : none('Nothing saved yet. Use Robot library.');
    var ex = Lab.match.experiments();
    $('db-exp').innerHTML = ex.length ? ex.slice(0, 5).map(function (e) { return '<li><span>' + e.p.sets.map(function (c) { return esc(c.name); }).join(' vs ') + '</span><b>' + e.avg.map(function (v) { return (+v).toFixed(1); }).join(' / ') + '</b><small>' + when(e.t) + '</small></li>'; }).join('') : none('No experiments yet.');
  }

  /* ---------- robot library ---------- */
  function list() { return Lab.store('bb-library') || []; }
  function library() {
    var l = list();
    if (!$('lib-name').value) $('lib-name').value = C.build.name || 'My robot';
    $('lib-list').innerHTML = l.length ? l.map(function (r, i) { var b = X.mkBuild(r.build); return '<li class="box"><div><h3>' + esc(r.name) + '</h3><p>' + esc(b.dt) + ' · ' + C.stats(b).mass.toFixed(1) + ' lb · ' + esc(mechanisms(b)) + '</p><small class="muted">Saved ' + new Date(r.t).toLocaleString() + '</small></div><div class="lab-row"><button type="button" class="d-btn" data-use="' + i + '">Use this robot</button><button type="button" class="d-btn" data-del="' + i + '">Delete</button></div></li>'; }).join('') : '<li class="muted">No saved robots yet.</li>';
  }
  $('lib-save').addEventListener('click', function () {
    var n = $('lib-name').value.trim().slice(0, 28) || 'My robot', l = list().filter(function (r) { return r.name !== n; });
    l.unshift({ name: n, t: Date.now(), build: JSON.parse(JSON.stringify(C.build)) }); Lab.store('bb-library', l.slice(0, 20)); $('lib-msg').textContent = 'Saved ' + n + '.'; library();
  });
  $('lib-list').addEventListener('click', function (e) {
    var u = e.target.closest('[data-use]'), d = e.target.closest('[data-del]'), l = list();
    if (d) { var gone = l[+d.dataset.del]; if (gone && window.confirm('Delete "' + gone.name + '" from your library?')) { l.splice(+d.dataset.del, 1); Lab.store('bb-library', l); library(); } }
    if (u) {
      var r = l[+u.dataset.use]; if (!r) return;
      var clash = JSON.stringify(C.build) !== JSON.stringify(X.mkBuild(r.build)) && !l.some(function (q) { return JSON.stringify(X.mkBuild(q.build)) === JSON.stringify(C.build); });
      if (clash && !window.confirm('The active robot is not saved in your library. Replace it with "' + r.name + '"?')) return;
      Object.assign(C.build, X.mkBuild(r.build)); C.save(); try { sessionStorage.setItem('bb-view', 'library'); } catch (er) {} location.reload();   // the builder reads the robot when the page loads
    }
  });
  var back = null; try { back = sessionStorage.getItem('bb-view'); sessionStorage.removeItem('bb-view'); } catch (e) {}
  go(back === 'library' ? 'library' : 'dashboard');
})();
