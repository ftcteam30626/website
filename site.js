(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mobile nav
  var l = document.getElementById('nav-links'), b = document.getElementById('nav-toggle');
  if (l && b) {
    var set = function (o) {
      l.classList.toggle('open', o); b.classList.toggle('open', o);
      b.setAttribute('aria-expanded', o ? 'true' : 'false');
      b.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
    };
    b.addEventListener('click', function () { set(!l.classList.contains('open')); });
    l.addEventListener('click', function (e) { if (e.target.closest('.nav-link')) set(false); });
    window.addEventListener('resize', function () { if (window.innerWidth >= 1000) set(false); });
  }

  // Scroll progress bar + nav shadow
  var bar = document.querySelector('.progress'), nav = document.querySelector('.site-nav');
  function onScroll() {
    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
    if (bar) bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
    if (nav) nav.classList.toggle('scrolled', h.scrollTop > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Motion layer: animates existing elements only, no markup or text is changed.
  document.documentElement.classList.add('js');
  var groups = [
    ['.hero-grid > div:first-child', 'left'], ['.hero-grid > .hero-photo', 'right'],
    ['.sec-h, .phead h1, .phead .lead', ''], ['.keyrow > div', 'up'], ['.scorecard', 'zoom'],
    ['.ev', 'up'], ['.spec', 'up'], ['.pk', 'up'], ['.pbar', 'up'], ['.info', 'up'], ['.person', 'up'], ['.face', 'zoom'],
    ['.polaroid', 'zoom'], ['.frame', 'zoom'], ['.soc', 'up'], ['.thanks > div', 'zoom'],
    ['.tl-item', 'left'], ['.cd > div', 'zoom'], ['.two > div > p, .wrap > p, .grid-2 > div > p', 'up'], ['table.t', 'up'], ['.sec .btn-row', 'up']
  ];
  var seen = new Set(), pending = [];
  groups.forEach(function (g) {
    document.querySelectorAll('main ' + g[0]).forEach(function (el) {
      if (seen.has(el) || el.closest('.lightbox') || (el.matches('.frame') && el.closest('.hero-photo'))) return;
      seen.add(el);
      var sibs = el.parentElement ? Array.prototype.filter.call(el.parentElement.children, function (c) { return c.matches(g[0].split(',')[0].replace('main ', '').trim()) || c.className === el.className; }) : [el];
      var i = Math.max(0, sibs.indexOf(el));
      el.classList.add('rv'); if (g[1]) el.classList.add('rv-' + g[1]);
      el.style.setProperty('--d', Math.min(i * 0.07, 0.42) + 's');
      pending.push(el);
    });
  });
  function reveal(el) {
    el.classList.add('in');
    // Hand transitions back to the element's own hover styles once the entrance has played.
    setTimeout(function () { el.classList.remove('rv', 'in', 'rv-left', 'rv-right', 'rv-up', 'rv-zoom'); el.style.removeProperty('--d'); }, 1500);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    pending.forEach(function (el) { io.observe(el); });
  } else pending.forEach(function (el) { el.classList.remove('rv'); });

  // Timeline line draws itself
  document.querySelectorAll('.tl').forEach(function (t) {
    if (reduce || !('IntersectionObserver' in window)) return;
    t.classList.add('draw');
    var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { t.classList.add('drawn'); o.disconnect(); } }, { threshold: 0.15 });
    o.observe(t);
  });

  // Photos fade in as they load
  document.querySelectorAll('main img').forEach(function (im) {
    if (im.closest('.lightbox') || im.complete) return;
    im.classList.add('fade');
    im.addEventListener('load', function () { im.classList.add('loaded'); });
    im.addEventListener('error', function () { im.classList.add('loaded'); });
  });

  // Numbers count up to the value already printed on the page
  function countUp(el) {
    var txt = el.textContent.trim(), m = txt.match(/^(\d+(?:\.\d+)?)(\+?)$/);
    if (!m || reduce) return;
    var end = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length, suf = m[2], t0 = performance.now(), dur = 1200;
    (function step(t) {
      var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (end * e).toFixed(dec) + suf;
      if (p < 1) requestAnimationFrame(step); else el.textContent = txt;
    })(t0);
  }
  if ('IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { countUp(e.target); co.unobserve(e.target); } });
    }, { threshold: 0.8 });
    document.querySelectorAll('.keyrow b, .facts b').forEach(function (el) { co.observe(el); });
  }


  // Highlights slider
  document.querySelectorAll('[data-slider]').forEach(function (s) {
    var track = s.querySelector('.slides'), slides = s.querySelectorAll('.slide'), dots = s.querySelector('.dots'), cur = 0, timer, x0 = null;
    slides.forEach(function (_, i) {
      var d = document.createElement('button'); d.type = 'button'; d.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      d.addEventListener('click', function () { go(i); play(); }); dots.appendChild(d);
    });
    function go(i) {
      cur = (i + slides.length) % slides.length;
      track.style.transform = 'translateX(' + (-100 * cur) + '%)';
      slides.forEach(function (sl, k) { sl.classList.toggle('on', k === cur); sl.setAttribute('aria-hidden', k !== cur); });
      Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle('on', k === cur); });
    }
    function play() { clearInterval(timer); if (!reduce) timer = setInterval(function () { go(cur + 1); }, 6000); }
    s.querySelector('.prev').addEventListener('click', function () { go(cur - 1); play(); });
    s.querySelector('.next').addEventListener('click', function () { go(cur + 1); play(); });
    s.addEventListener('mouseenter', function () { clearInterval(timer); }); s.addEventListener('mouseleave', play);
    s.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; clearInterval(timer); }, { passive: true });
    s.addEventListener('touchend', function (e) { if (x0 !== null) { var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); x0 = null; } play(); });
    go(0); play();
  });

  // Countdown
  var cd = document.querySelector('[data-countdown]');
  if (cd) {
    var target = new Date(cd.getAttribute('data-countdown')), pad = function (n) { return String(n).padStart(2, '0'); };
    var tick = function () {
      var d = Math.max(0, target - new Date());
      var v = { d: Math.floor(d / 864e5), h: Math.floor(d % 864e5 / 36e5), m: Math.floor(d % 36e5 / 6e4), s: Math.floor(d % 6e4 / 1e3) };
      for (var k in v) cd.querySelector('[data-u="' + k + '"]').textContent = pad(v[k]);
    };
    setInterval(tick, 1000); tick();
  }

  // Gallery lightbox
  var grid = document.querySelector('[data-lightbox]'), box = document.getElementById('lightbox');
  if (grid && box) {
    var img = box.querySelector('img');
    var close = function () { box.style.display = 'none'; img.src = ''; document.body.style.overflow = ''; };
    grid.addEventListener('click', function (e) {
      var f = e.target.closest('.polaroid'); if (!f) return;
      var s = f.querySelector('img'); img.src = s.src; img.alt = s.alt;
      box.style.display = 'flex'; document.body.style.overflow = 'hidden';
    });
    box.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  // Page transitions between our own pages
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (!a || reduce || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return;
    e.preventDefault(); document.body.classList.add('leaving');
    setTimeout(function () { location.href = a.href; }, 220);
  });
  window.addEventListener('pageshow', function () { document.body.classList.remove('leaving'); });
})();

// Team cards and mentor bars flip to show facts
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.pk-in, .pbar-in'); if (!b) return;
  var card = b.parentElement, on = card.classList.toggle('flipped'); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  var nm = b.dataset.name || b.querySelector('.pk-name').textContent;
  b.setAttribute('aria-label', nm + (on ? '. Select to flip back.' : '. Select to show facts.'));
});
if (location.hash) { var t = document.querySelector('.pk' + location.hash + ', .pbar' + location.hash); if (t) setTimeout(function () { t.classList.add('flipped'); }, 400); }
