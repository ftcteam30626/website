/* Fear Of Bot motion: bees on the banners, honeycomb drift, pop-in cards, counting numbers, result bars and
   picture icons on the simulator's mode cards. All of it is skipped for people who ask for reduced motion. */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var BEE = '<svg viewBox="0 0 64 48"><g class="wing"><ellipse cx="27" cy="13" rx="9" ry="13" transform="rotate(-25 27 13)"/><ellipse cx="40" cy="13" rx="8" ry="12" transform="rotate(20 40 13)"/></g><ellipse cx="34" cy="29" rx="19" ry="14" fill="#f5b92e"/><path d="M29 16q-6 13 0 26M39 16q6 13 0 26" stroke="#33201c" stroke-width="5" fill="none"/><circle cx="14" cy="27" r="9" fill="#33201c"/><circle cx="11" cy="25" r="2.4" fill="#fff"/><path d="M12 19q-3-9-9-9M17 19q1-9-4-13" stroke="#33201c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M52 29l9 1-9 4z" fill="#33201c"/></svg>';

  /* match results as bars, our score against theirs */
  document.querySelectorAll('.run .game').forEach(function (g, i) {
    var m = (g.querySelector('b') || {}).textContent, p = m && m.match(/(\d+)\D+(\d+)/); if (!p) return;
    var d = document.createElement('div'), hi = Math.max(+p[1], +p[2]); d.className = 'vs'; d.setAttribute('aria-hidden', 'true'); d.style.setProperty('--d', i * .15 + 's');
    d.innerHTML = '<i style="height:' + p[1] / hi * 100 + '%"></i><i style="height:' + p[2] / hi * 100 + '%"></i>'; g.insertBefore(d, g.firstChild);
  });

  /* picture for each way to play */
  var P = function (d) { return '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; };
  var ICON = {
    full: P('<path d="M15 8h18v10a9 9 0 0 1-18 0zM15 12H7q0 10 9 11M33 12h8q0 10-9 11M24 27v8M16 40h16l-3-5H19z"/>'),
    quick: P('<path class="ic-zap" d="M27 4L11 27h10l-2 17 18-25H26z"/>'),
    free: P('<circle cx="24" cy="24" r="18"/><g class="ic-spin"><circle cx="24" cy="24" r="4"/><path d="M24 6v14M9 33l11-7M39 33l-11-7"/></g>'),
    config: P('<path d="M31 8a10 10 0 0 0-12 13L8 32a4.2 4.2 0 0 0 6 6l11-11a10 10 0 0 0 13-12l-7 7-6-6z"/>'),
    watch: P('<path d="M4 24q20-24 40 0-20 24-40 0z"/><circle class="ic-eye" cx="24" cy="24" r="6"/>')
  };
  function icons() {
    document.querySelectorAll('.d-card').forEach(function (c) {
      var k = c.dataset.start || c.dataset.go || (c.dataset.act === 'watch' && 'watch'); if (!ICON[k] || c.querySelector('.d-ic')) return;
      var s = document.createElement('span'); s.className = 'd-ic'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = ICON[k]; c.insertBefore(s, c.firstChild);
    });
  }
  icons();

  document.querySelectorAll('.hero,.head,.dsim-sec').forEach(function (host) {
    for (var i = 0; i < (host.classList.contains('hero') ? 2 : 1); i++) {
      var b = document.createElement('span'); b.className = 'bee b' + i; b.setAttribute('aria-hidden', 'true'); b.innerHTML = '<span>' + BEE + '</span>'; host.appendChild(b);
    }
  });
  /* how far down the page you are */
  var bar = document.createElement('div'); bar.className = 'progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar);
  function scrolled() { var h = document.documentElement, max = h.scrollHeight - h.clientHeight; bar.style.width = (max > 0 ? h.scrollTop / max * 100 : 0) + '%'; }
  addEventListener('scroll', scrolled, { passive: true }); scrolled();

  /* the pointer is the team logo on mouse and trackpad devices; text boxes keep the normal one */
  if (window.matchMedia('(pointer:fine)').matches && window.matchMedia('(hover:hover)').matches) {
    var img = new Image(); img.src = 'img/cursor.png'; img.alt = '';
    img.onload = function () { /* only hide the real pointer once the logo can be shown */
      var cur = document.createElement('div'), de = document.documentElement; cur.className = 'fobc'; cur.setAttribute('aria-hidden', 'true'); cur.appendChild(img); de.appendChild(cur);
      var HOT = 'a,button,[role=button],summary,label,select', TXT = 'input:not([type=checkbox]):not([type=range]):not([type=color]),textarea,select';
      addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return; cur.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)'; de.classList.add('fobc-on');
        var t = e.target.closest ? e.target : null; de.classList.toggle('fobc-native', !!(t && t.closest(TXT))); cur.classList.toggle('hot', !!(t && t.closest(HOT)));
      }, { passive: true });
      addEventListener('pointerdown', function () { cur.classList.add('down'); }); addEventListener('pointerup', function () { cur.classList.remove('down'); });
      de.addEventListener('mouseleave', function () { de.classList.remove('fobc-on'); });
    };
  }

  if (calm || !('IntersectionObserver' in window)) return;

  var io = new IntersectionObserver(function (es) {
    var n = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return; io.unobserve(e.target); var el = e.target; el.style.animationDelay = Math.min(n++, 7) * .08 + 's'; el.classList.add('pop-in');
      el.addEventListener('animationend', function done(ev) { if (ev.target === el && ev.animationName === 'popIn') { el.classList.remove('pop-in'); el.style.animationDelay = ''; el.removeEventListener('animationend', done); } });
      el.querySelectorAll('dd,b').forEach(count);
    });
  }, { threshold: .15 });
  document.querySelectorAll('.figs>div,.list>li,.time>li,.names>li,.run .game,.cols>div,.scroll').forEach(function (el) { io.observe(el); });

  /* plain numbers count up; anything else is left alone */
  function count(el) {
    var m = el.children.length === 0 && el.textContent.match(/^(\D{0,8}?)(\d+)(\+?)$/); if (!m) return;
    var whole = el.textContent, to = +m[2], t0 = performance.now();
    (function f(now) { var p = Math.min(1, ((now || t0) - t0) / 1100); el.textContent = m[1] + Math.round(to * (1 - Math.pow(1 - p, 3))) + m[3]; if (p < 1) requestAnimationFrame(f); })();
    setTimeout(function () { el.textContent = whole; }, 1300);
  }
})();
