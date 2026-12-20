/* Page transition: a wall of flame blows across the screen from right to left. Behind its leading edge
   the dark title card is revealed: the metallic Fear Of Bot logo and the page name. On the new page the
   same flame front burns the card away to reveal the page. The arriving page is covered from first paint. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var de = document.documentElement, KEY = 'fobpt', busy = false;
  if (reduce) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }

  var NAMES = {
    'index.html': 'Home', 'ftc.html': 'What is FTC?', 'events.html': 'Our Season', 'robot.html': 'Our Robot', 'team.html': 'Meet the Team',
    'outreach.html': 'Outreach', 'gallery.html': 'Gallery', 'sponsors.html': 'Sponsors', 'game.html': 'Games',
    'simulator.html': 'BioBuzz Simulator', 'catch.html': 'Parts Catch', 'slice.html': 'Zip Tie Slicer', 'socials.html': 'Socials'
  };
  function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
  function fileOf(path) { return path.split('/').pop() || 'index.html'; }

  function build(file, covered) {
    var name = NAMES[file] || '', root = el('div', 'pt');
    root.setAttribute('aria-hidden', 'true');
    var inn = el('div', 'pt-in');
    inn.innerHTML = '<i class="pt-bg"></i><div class="pt-stage"><div class="pt-wrap"><div class="pt-logo"><img src="FOB_Logo_Transparent_Background.png" alt=""></div><div class="pt-title"></div></div></div>';
    var t = inn.querySelector('.pt-title'); t.textContent = name; t.setAttribute('data-t', name);
    root.appendChild(inn); root.appendChild(el('canvas', 'pt-fire'));
    if (covered) root.className += ' on still arr';
    de.appendChild(root);
    return root;
  }

  // The flame front follows the clip edge of the card, so fire and reveal always stay in step.
  function frontOf(inn, w) {
    var m = getComputedStyle(inn).clipPath.match(/inset\(([^)]*)\)/); if (!m) return null;
    var v = m[1].trim().split(/\s+/).map(function (s) { return s.indexOf('%') > -1 ? parseFloat(s) / 100 * w : parseFloat(s); });
    if (v.length < 4) return null;
    return { l: v[3], r: v[1] };
  }
  function fire(root) {
    var cv = root.querySelector('.pt-fire'), inn = root.querySelector('.pt-in'), stg = root.querySelector('.pt-stage'); if (!cv) return;
    var g = cv.getContext('2d'), W = cv.width = Math.ceil(innerWidth / 2), H = cv.height = Math.ceil(innerHeight / 2), P = [], last = 0, prev = null, small = innerWidth < 700;
    function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }
    function ember(any) {
      P.push({ x: Math.random() * W, y: H / 2 + gauss() * H * .34, vx: -(.02 + Math.random() * .08), vy: -.01 - Math.random() * .05, r: .9 + Math.random() * 1.6, t: any ? Math.random() * 1200 : 0, life: 1400 + Math.random() * 1000, ph: Math.random() * 6.28, em: 1 });
    }
    for (var s = 0; s < 70; s++) ember(true);      // already drifting when the card appears, so nothing ever looks frozen
    function step(now) {
      if (!root.isConnected) return;
      var dt = Math.min(now - (last || now), 100); last = now;
      var isOut = root.classList.contains('out'), f = frontOf(isOut ? inn : stg, innerWidth), x = null;
      if (f) x = isOut ? innerWidth - f.r : f.l;
      if (x !== null && prev !== null && x > 1 && x < innerWidth - 1 && Math.abs(x - prev) > .01) {
        var n = Math.max(2, Math.round(dt / 16 * 16)), fx = x / 2;
        for (var e = 0; e < 5; e++) P.push({ x: fx + Math.random() * 120, y: H / 2 + gauss() * H * .3, vx: -(.04 + Math.random() * .3), vy: -.02 - Math.random() * .1, r: .9 + Math.random() * 1.8, t: 0, life: 700 + Math.random() * 700, ph: Math.random() * 6.28, em: 1 });
        while (n-- > 0) {
          var life = 320 + Math.random() * 300;
          P.push({ x: fx + Math.random() * 70, y: H / 2 + gauss() * H * .17, vx: -(.25 + Math.random() * .7), vy: -.03 - Math.random() * .08, r: (7 + Math.random() * 14) * (small ? .65 : 1), t: 0, life: life, ph: Math.random() * 6.28 });
        }
      }
      if (!isOut && Math.random() < dt / 16 * .8) ember(false);
      prev = x;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (var i = P.length - 1; i >= 0; i--) {
        var q = P[i]; q.t += dt; if (q.t >= q.life) { P.splice(i, 1); continue; }
        var k = q.t / q.life; q.x += q.vx * dt * (1 - k * .6); q.y += q.vy * dt + Math.sin(q.t / 90 + q.ph) * (q.em ? .15 : .35);
        if (q.em) { var ea = (1 - k) * (.6 + .4 * Math.sin(q.t / 40 + q.ph)); g.fillStyle = 'rgba(255,' + (150 + 80 * (1 - k) | 0) + ',60,' + Math.max(0, ea) + ')'; g.beginPath(); g.arc(q.x, q.y, q.r, 0, 6.2832); g.fill(); continue; }
        var r = q.r * (.7 + k * .6), col, a;
        if (k < .18) { col = '255,236,170'; a = .5 } else if (k < .5) { col = '255,150,36'; a = .4 } else if (k < .8) { col = '215,58,16'; a = .28 } else { col = '90,26,12'; a = .14 }
        a *= Math.min(1, (1 - k) * 2.4);
        var gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
        gr.addColorStop(0, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)');
        g.setTransform(2.6, 0, 0, 1, q.x - q.x * 2.6, 0); g.fillStyle = gr; g.beginPath(); g.arc(q.x, q.y, r, 0, 6.2832); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
      }
      requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var arrive = null;
  try { arrive = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  if (arrive) {
    var root = build(arrive, true), t0 = Date.now(), done = false; fire(root);
    de.className += ' pt-on';
    var lift = function () {
      if (done) return; done = true;
      setTimeout(function () {
        void root.offsetWidth;
        root.classList.remove('still', 'on'); root.classList.add('out');   // flames burn the card away
        setTimeout(function () { root.remove(); }, 1400);
      }, Math.max(0, 160 - (Date.now() - t0)));
    };
    var ready = function () { var f = document.fonts && document.fonts.ready; if (f) Promise.race([f, new Promise(function (r) { setTimeout(r, 400); })]).then(lift); else lift(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
    setTimeout(lift, 1500);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || busy || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return;
    e.preventDefault(); busy = true;
    var file = fileOf(u.pathname), r = build(file, false);
    void r.offsetWidth; r.classList.add('on'); fire(r);
    try { fetch(a.href, { credentials: 'same-origin' }).catch(function () {}); } catch (er) {}   // warm the cache so the next page is ready the moment the card finishes
    setTimeout(function () {
      try { sessionStorage.setItem(KEY, file); } catch (er) {}
      location.href = a.href;
    }, 1150);
  });
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) { busy = false; document.querySelectorAll('.pt').forEach(function (n) { n.remove(); }); }
  });
})();
