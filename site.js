(function () {
  // Light or dark, remembered on this device
  var bar = document.querySelector('.top-in');
  if (bar) {
    var root = document.documentElement, tb = document.createElement('button');
    var SUN = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>';
    var MOON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
    var paint = function () { var d = root.getAttribute('data-theme') === 'dark', l = d ? 'Switch to light mode' : 'Switch to dark mode'; tb.innerHTML = d ? SUN : MOON; tb.setAttribute('aria-label', l); tb.title = l; };
    tb.type = 'button'; tb.className = 'theme-btn'; paint();
    var flip = function () {
      var d = root.getAttribute('data-theme') !== 'dark'; if (d) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
      try { localStorage.setItem('fob-theme', d ? 'dark' : 'light'); } catch (e) {} paint();
    };
    tb.addEventListener('click', function () {
      if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return flip();
      var r = tb.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add('theme-wipe');
      var t = document.startViewTransition(flip), done = function () { root.classList.remove('theme-wipe'); };
      t.ready.then(function () { root.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] }, { duration: 550, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }); }, function () {});
      t.finished.then(done, done);
    });
    bar.appendChild(tb);
  }

  // Small-screen menu
  var menu = document.getElementById('menu'), btn = document.getElementById('menu-btn');
  function set(open) {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? 'Close' : 'Menu';
  }
  if (menu && btn) {
    btn.addEventListener('click', function () { set(!menu.classList.contains('open')); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { set(false); btn.focus(); }
    });
  }

  // "In 16 days" beside each upcoming event; past events show nothing
  var now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  document.querySelectorAll('[data-until]').forEach(function (el) {
    var p = el.getAttribute('data-until').split('-');
    var n = Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - today) / 864e5);
    if (n >= 0) el.textContent = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : 'In ' + n + ' days';
  });
})();
