/* Scroll video, link previews, rising lines, curved footer line, logo menu, sticky titles and film grain. */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches, root = document.documentElement;
  function all(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function el(tag, cls) { var d = document.createElement(tag); if (cls) d.className = cls; return d; }
  function playing() { return !!document.querySelector('#app.playing'); }
  var grain = el('div', 'grain'); grain.setAttribute('aria-hidden', 'true'); document.body.appendChild(grain);

  /* ---------- a video that plays as you scroll: frames of a match in our simulator ---------- */
  var scrub = document.querySelector('.scrub');
  if (scrub) (function () {
    var cv = scrub.querySelector('canvas'), g = cv.getContext('2d'), N = 144, imgs = [], at = 0, goal = 0, shown = -1, raf = 0, then = 0, loading = false, bar = scrub.querySelector('.scrub-bar i');
    /* phones and data saver use every second frame */
    var skip = window.matchMedia('(max-width:700px)').matches || (navigator.connection && navigator.connection.saveData) ? 2 : 1;
    function src(i) { return 'img/sim/f' + ('00' + i).slice(-3) + '.jpg'; }
    function ready(i) { return imgs[i] && imgs[i].complete && imgs[i].naturalWidth; }
    /* draws the loaded frame nearest to the current position; never blends two, which would look doubled */
    function paint() {
      var want = Math.round(at), i = -1;
      for (var d = 0; d < N && i < 0; d++) { if (ready(want - d)) i = want - d; else if (ready(want + d)) i = want + d; }
      if (i >= 0 && i !== shown) { g.drawImage(imgs[i], 0, 0, cv.width, cv.height); shown = i; }
      if (bar) bar.style.transform = 'scaleX(' + at / (N - 1) + ')';
    }
    /* glides toward the scroll position, so a notchy mouse wheel does not make it jump */
    function glide(now) {
      var dt = Math.min(64, then ? now - then : 16); then = now; at += (goal - at) * (1 - Math.exp(-dt / 110));
      if (Math.abs(goal - at) < .2) at = goal;
      paint(); if (at !== goal) raf = requestAnimationFrame(glide); else { raf = 0; then = 0; }
    }
    function load(list) { list.forEach(function (i) { if (imgs[i]) return; imgs[i] = new Image(); imgs[i].onload = paint; imgs[i].src = src(i); if (imgs[i].decode) imgs[i].decode().catch(function () {}); }); }
    function onScroll() {
      var r = scrub.getBoundingClientRect(), span = r.height - window.innerHeight, k = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) : 0;
      goal = k * (N - 1); if (goal !== at && !raf) raf = requestAnimationFrame(glide);
    }
    if (calm) { scrub.classList.add('still'); at = goal = 90; load([90]); return; }
    new IntersectionObserver(function (e) {
      if (!e[0].isIntersecting || loading) return; loading = true;
      /* a rough pass first so scrolling works right away, then the frames in between */
      var rough = [], rest = []; for (var i = 0; i < N; i += skip) (i % 8 ? rest : rough).push(i);
      load(rough); setTimeout(function () { load(rest); }, 250); onScroll();
    }, { rootMargin: '1400px' }).observe(scrub);
    addEventListener('scroll', onScroll, { passive: true }); load([0]);
  })();

  /* ---------- hover a link to preview the page ---------- */
  if (fine) (function () {
    var card = el('div', 'peek'), img = new Image(), t = 0; img.alt = ''; card.setAttribute('aria-hidden', 'true'); card.appendChild(img); document.body.appendChild(card);
    var here = location.pathname.split('/').pop() || 'index.html';
    function hide() { clearTimeout(t); card.classList.remove('on'); }
    document.addEventListener('pointerover', function (e) {
      var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
      var m = /^(index|team|robot|events|outreach|gallery|sponsors|simulator|ftc|socials)\.html/.exec(a.getAttribute('href')); if (!m || m[1] + '.html' === here || a.classList.contains('mark')) return;
      hide(); t = setTimeout(function () {
        var r = a.getBoundingClientRect(), W = 300, H = 158; img.src = 'img/og/' + m[1] + '.jpg';
        card.style.left = Math.max(10, Math.min(window.innerWidth - W - 10, r.left + r.width / 2 - W / 2)) + 'px';
        card.style.top = (r.bottom + H + 16 < window.innerHeight ? r.bottom + 12 : r.top - H - 12) + 'px'; card.classList.add('on');
      }, 220);
      a.addEventListener('pointerleave', hide, { once: true }); a.addEventListener('click', hide, { once: true });
    });
    addEventListener('scroll', hide, { passive: true });
  })();

  /* ---------- paragraphs rise line by line, then go back to plain text ---------- */
  if (!calm && 'IntersectionObserver' in window) (function () {
    var ps = all('main p').filter(function (p) { return !p.children.length && p.textContent.trim().length > 60 && !p.closest('#app,.pk,.pbar,.ticker,[role=status]'); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io.unobserve(e.target); var p = e.target, text = p.textContent, frag = document.createDocumentFragment(), spans = [];
        text.split(/(\s+)/).forEach(function (w) { if (!w.trim()) return frag.appendChild(document.createTextNode(w)); var s = el('span', 'lw'); s.textContent = w; spans.push(s); frag.appendChild(s); });
        p.textContent = ''; p.appendChild(frag); p.classList.remove('wait');
        var line = -1, top = null; spans.forEach(function (s) { if (s.offsetTop !== top) { top = s.offsetTop; line++; } s.style.animationDelay = Math.min(line, 7) * .11 + 's'; });
        setTimeout(function () { p.textContent = text; }, 900 + Math.min(line, 7) * 110);
      });
    }, { threshold: .2 });
    ps.forEach(function (p) { p.classList.add('wait'); io.observe(p); });
  })();

  /* ---------- a line of text that bends along a curve above the footer ---------- */
  var foot = document.querySelector('.foot');
  if (foot) (function () {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'arc'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', 'Built different. Wired to win.'); all('p', foot).forEach(function (p) { if (p.textContent.trim() === 'Built different. Wired to win.') p.hidden = true; }); foot.insertBefore(s, foot.firstChild);
    function draw() {
      var w = Math.max(320, foot.clientWidth), h = 96, span = Math.min(w - 24, 560), x = (w - span) / 2;
      s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      s.innerHTML = '<path id="arcp" fill="none" d="M' + x + ' 92 Q' + w / 2 + ' -14 ' + (w - x) + ' 92"/><text><textPath href="#arcp" startOffset="50%" text-anchor="middle">Built different. Wired to win.</textPath></text>';
    }
    draw(); addEventListener('resize', draw);
  })();

  /* ---------- scroll down and the header tucks away; the logo becomes the menu ---------- */
  var top = document.querySelector('.top'), menu = document.querySelector('.menu');
  if (top && menu) (function () {
    var b = el('button', 'orb'), panel = el('nav', 'orb-menu'), last = window.scrollY;
    b.type = 'button'; b.setAttribute('aria-label', 'Open menu'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<img src="img/cursor.png" alt=""><i></i><i></i>';
    panel.setAttribute('aria-label', 'Quick menu'); panel.id = 'orb-menu'; b.setAttribute('aria-controls', 'orb-menu');
    var home = el('a'); home.href = 'index.html'; home.textContent = 'Home'; panel.appendChild(home);
    all('a', menu).forEach(function (a) { panel.appendChild(a.cloneNode(true)); });
    document.body.appendChild(panel); document.body.appendChild(b);
    function set(open) { b.classList.toggle('open', open); panel.classList.toggle('open', open); b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
    b.addEventListener('click', function () { set(!b.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!b.contains(e.target) && !panel.contains(e.target)) set(false); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('open')) { set(false); b.focus(); } });
    function onScroll() {
      var y = window.scrollY, away = y > 260 && !playing() && !top.querySelector('.menu.open');
      top.classList.toggle('tucked', away && (y > last || top.classList.contains('tucked'))); if (y < 260) top.classList.remove('tucked');
      b.classList.toggle('show', away); if (!away) set(false); last = y;
    }
    top.addEventListener('focusin', function () { top.classList.remove('tucked'); });
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  })();

  /* ---------- section titles stay at the top while their section scrolls by ---------- */
  var heads = all('main .sec:not(.dsim-sec) .wrap > .sec-h').filter(function (h) { return h.parentNode.children.length > 1; });
  if (heads.length) (function () {
    function solid(n) { for (; n && n !== root; n = n.parentElement) { var c = getComputedStyle(n).backgroundColor; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') return c; } return getComputedStyle(document.body).backgroundColor; }
    function colour() { heads.forEach(function (h) { h.style.setProperty('--stick-bg', solid(h.closest('.sec'))); }); }
    function onScroll() { heads.forEach(function (h) { var r = h.getBoundingClientRect(), box = h.parentNode.getBoundingClientRect(); h.classList.toggle('stuck', r.top <= 1 && box.bottom > r.height); }); }
    heads.forEach(function (h) { h.classList.add('stick'); }); colour();
    addEventListener('scroll', onScroll, { passive: true }); document.addEventListener('click', function (e) { if (e.target.closest('.theme-btn')) setTimeout(colour, 50); }); onScroll();
  })();
})();
