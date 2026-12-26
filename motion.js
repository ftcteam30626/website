/* Visual layer: honeycomb that lights under the pointer, rising headlines, tilting cards, photo reveals,
   parallax, a drawing timeline and a sliding menu highlight. Skipped for people who ask for reduced motion. */
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches, root = document.documentElement;
  function all(s) { return [].slice.call(document.querySelectorAll(s)); }
  function el(tag, cls) { var d = document.createElement(tag); d.className = cls; d.setAttribute('aria-hidden', 'true'); return d; }
  function playing() { return !!document.querySelector('#app.playing'); }
  root.classList.add('mo');

  /* ---------- honeycomb in the banners ---------- */
  all('.hero,.head,.dsim-sec,.phead').forEach(function (host) {
    var cv = el('canvas', 'hive-bg'), g = cv.getContext('2d'), R = 30, cells = [], W = 0, H = 0, on = false, raf = 0, mx = -999, my = -999, next = 0;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.insertBefore(cv, host.firstChild);
    function size() {
      var d = Math.min(2, window.devicePixelRatio || 1); W = host.clientWidth; H = Math.min(host.clientHeight, 1100); cv.width = W * d; cv.height = H * d; cv.style.height = H + 'px'; g.setTransform(d, 0, 0, d, 0, 0);
      cells = []; var w = Math.sqrt(3) * R; for (var row = 0; row * R * 1.5 < H + R; row++) for (var col = 0; col * w < W + w; col++) cells.push({ x: col * w + (row % 2 ? w / 2 : 0), y: row * R * 1.5, a: 0 });
    }
    function hex(c, r) { g.beginPath(); for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i + Math.PI / 6; g[i ? 'lineTo' : 'moveTo'](c.x + r * Math.cos(a), c.y + r * Math.sin(a)); } g.closePath(); }
    function frame(t) {
      raf = 0; if (!on || document.hidden || playing()) { g.clearRect(0, 0, W, H); return; }
      g.clearRect(0, 0, W, H);
      if (t > next && cells.length) { next = t + 260; cells[Math.floor(Math.random() * cells.length)].a = 1; }
      cells.forEach(function (c) {
        var near = Math.max(0, 1 - Math.hypot(c.x - mx, c.y - my) / 130); if (near > c.a) c.a = near; else c.a *= .955;
        if (c.a < .03) return;
        hex(c, R - 2); g.lineWidth = 1.5; g.strokeStyle = 'rgba(245,185,46,' + c.a * .55 + ')'; g.stroke(); g.fillStyle = 'rgba(245,185,46,' + c.a * .2 + ')'; g.fill();
      });
      raf = requestAnimationFrame(frame);
    }
    function go() { if (on && !raf) raf = requestAnimationFrame(frame); }
    size(); if (window.ResizeObserver) new ResizeObserver(function () { if (host.clientWidth !== W || Math.min(host.clientHeight, 1100) !== H) size(); }).observe(host);
    new IntersectionObserver(function (e) { on = e[0].isIntersecting; go(); }).observe(host);
    document.addEventListener('visibilitychange', go); host.addEventListener('click', function () { setTimeout(go, 400); });
    if (fine) { host.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; go(); }, { passive: true }); host.addEventListener('pointerleave', function () { mx = my = -999; }); }
  });

  /* ---------- headlines rise word by word ---------- */
  function split(h) {
    if (h.querySelector(':not(br):not(span):not(em):not(strong)')) return;
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim()); var n = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) return walk(c); if (c.nodeType !== 3 || !c.textContent.trim()) return;
        var f = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(function (w) {
          if (!w.trim()) return f.appendChild(document.createTextNode(w));
          var o = el('span', 'wd'), i = document.createElement('span'); i.textContent = w; i.style.transitionDelay = n++ * .07 + 's'; o.appendChild(i); f.appendChild(o);
        });
        node.replaceChild(f, c);
      });
    })(h);
    h.classList.add('rise');
  }
  var heads = all('.hero h1,.head h1,.phead h1,.sec-h h2,.dsim-sec h1'); heads.forEach(split);

  /* ---------- reveal on scroll ---------- */
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('seen'); io.unobserve(e.target); } }); }, { threshold: .12 });
  heads.forEach(function (h) { io.observe(h); });
  all('.sec figure,.hero-pic,.wall figure,.pics figure').forEach(function (f) { if (f.querySelector('img')) { f.classList.add('wipe'); io.observe(f); } });

  /* ---------- cards: gold spotlight, and a tilt on the compact ones ---------- */
  if (fine) {
    var TILT = '.figs>div,.names>li,.cols>div,.run .game,.d-card,.sec figure';
    document.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest(TILT + ',.list>li,.row,.time>li,.panel,.garage li'); if (!c || playing()) return;
      if (!c.classList.contains('lit')) {
        c.classList.add('lit'); if (getComputedStyle(c).position === 'static') c.style.position = 'relative'; c.appendChild(el('i', 'glow'));
        c.addEventListener('pointerleave', function () { c.style.transform = ''; });
      }
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
      if (c.matches(TILT)) c.style.transform = 'perspective(900px) rotateX(' + (.5 - y) * 7 + 'deg) rotateY(' + (x - .5) * 9 + 'deg) translateY(-6px)';
    }, { passive: true });
  }

  /* ---------- menu highlight that slides between links ---------- */
  var menu = document.querySelector('.menu');
  if (menu && fine) {
    var pill = el('i', 'pill'); menu.appendChild(pill);
    all('.menu a').forEach(function (a) { a.addEventListener('pointerenter', function () { if (a.offsetWidth) { pill.style.width = a.offsetWidth + 20 + 'px'; pill.style.height = a.offsetHeight + 8 + 'px'; pill.style.transform = 'translate(' + (a.offsetLeft - 10) + 'px,' + (a.offsetTop - 4) + 'px)'; pill.classList.add('on'); } }); });
    menu.addEventListener('pointerleave', function () { pill.classList.remove('on'); });
  }

  /* ---------- ripple on buttons ---------- */
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest && e.target.closest('.btn,.d-btn,.d-card'); if (!b || playing()) return;
    var r = b.getBoundingClientRect(), d = el('i', 'ripple'), s = Math.max(r.width, r.height) * 2; if (getComputedStyle(b).position === 'static') b.style.position = 'relative'; b.style.overflow = 'hidden';
    d.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px'; b.appendChild(d); setTimeout(function () { d.remove(); }, 700);
  });

  /* ---------- scroll: parallax, timeline and a header that tightens ---------- */
  var pics = all('.hero-pic,.phead-mark,.hero-photo'), lines = all('.time'), tick = 0;
  function onScroll() {
    tick = 0; var vh = window.innerHeight; root.classList.toggle('scrolled', window.scrollY > 40);
    pics.forEach(function (p) { var r = p.getBoundingClientRect(); if (r.bottom > 0 && r.top < vh) p.style.translate = '0 ' + ((r.top + r.height / 2 - vh / 2) * -.06).toFixed(1) + 'px'; });
    lines.forEach(function (t) { var r = t.getBoundingClientRect(); t.style.setProperty('--fill', Math.max(0, Math.min(1, (vh * .75 - r.top) / r.height))); });
  }
  addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(onScroll); }, { passive: true }); onScroll();
})();
