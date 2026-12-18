// Mobile nav
(function () {
  var l = document.getElementById('nav-links'), b = document.getElementById('nav-toggle');
  if (l && b) {
    var set = function (o) {
      l.classList.toggle('open', o); b.classList.toggle('open', o);
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
      b.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
    };
    b.addEventListener('click', function () { set(!l.classList.contains('open')); });
    l.addEventListener('click', function (e) { if (e.target.closest('.nav-link')) set(false); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 900) set(false); });
  }
})();

// Countdown (any element with data-countdown="ISO date")
(function () {
  var el = document.querySelector('[data-countdown]');
  if (!el) return;
  var target = new Date(el.getAttribute('data-countdown'));
  var pad = function (n) { return String(n).padStart(2, '0'); };
  function tick() {
    var d = Math.max(0, target - new Date());
    var v = { d: Math.floor(d / 864e5), h: Math.floor(d % 864e5 / 36e5), m: Math.floor(d % 36e5 / 6e4), s: Math.floor(d % 6e4 / 1e3) };
    for (var k in v) el.querySelector('[data-u="' + k + '"]').textContent = pad(v[k]);
  }
  setInterval(tick, 1000); tick();
})();

// Gallery lightbox
(function () {
  var grid = document.getElementById('gallery-grid'), box = document.getElementById('lightbox');
  if (!grid || !box) return;
  var img = document.getElementById('lightbox-img');
  var close = function () { box.style.display = 'none'; img.src = ''; document.body.style.overflow = ''; };
  grid.addEventListener('click', function (e) {
    var i = e.target.closest('.gallery-item'); if (!i) return;
    var s = i.querySelector('img'); img.src = s.src; img.alt = s.alt;
    box.style.display = 'flex'; document.body.style.overflow = 'hidden';
  });
  box.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
