/* Robot garage: save designs and switch between them. */
(function () {
  'use strict';
  var C = window.bbCore; if (!C) return;
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html) d.innerHTML = html; return d; }
  var config = document.querySelector('[data-pane="config"]');

  /* ---------- robot garage ---------- */
  var garage = el('div', 'garage'); config.appendChild(garage);
  function drawGarage() {
    var list = store('bb-garage') || [];
    garage.innerHTML = '<h3>Garage</h3><p class="d-sub">Keep up to eight designs and switch between them to compare.</p><button type="button" class="d-btn main" data-g="save">Save current robot</button><ul>' +
      list.map(function (r, i) { var s = C.stats(C.mkBuild(r.b)); return '<li><div><b>' + esc(r.name) + '</b><span>' + esc(r.b.dt) + ', ' + r.b.w + ' × ' + r.b.l + ' in' + (s && s.vel ? ', launches at ' + (s.vel * .0254).toFixed(1) + ' m/s' : '') + '</span></div><button type="button" class="d-btn" data-g="load" data-i="' + i + '">Use</button><button type="button" class="d-btn" data-g="del" data-i="' + i + '">Delete</button></li>'; }).join('') + '</ul>';
  }
  garage.addEventListener('click', function (e) {
    var b = e.target.closest('[data-g]'); if (!b) return; var list = store('bb-garage') || [], i = +b.dataset.i;
    if (b.dataset.g === 'save') { var cur = JSON.parse(JSON.stringify(C.build)); list.unshift({ name: (cur.name || 'Robot') + ' ' + (list.length + 1), b: cur }); store('bb-garage', list.slice(0, 8)); drawGarage(); }
    else if (b.dataset.g === 'del') { list.splice(i, 1); store('bb-garage', list); drawGarage(); }
    else if (list[i]) { store('bb-build4', C.mkBuild(list[i].b)); try { sessionStorage.setItem('bb-open', 'config'); } catch (er) {} location.reload(); }
  });
  drawGarage();
  try { if (sessionStorage.getItem('bb-open') === 'config') { sessionStorage.removeItem('bb-open'); C.showView('config'); } } catch (e) {}

})();
