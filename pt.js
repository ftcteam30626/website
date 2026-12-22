/* Page transition: a maroon curtain rises over the page with a gold edge, the logo and page name settle in
   at its centre, and on the new page the curtain keeps rising and lifts away. About 0.9 s in total.
   The arriving page is covered from first paint, so there is no flash between pages. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var de = document.documentElement, KEY = 'fobpt', busy = false;
  if (reduce) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }

  var NAMES = {
    'index.html': 'Home', 'ftc.html': 'What is FTC?', 'events.html': 'Our Season', 'robot.html': 'Our Robot', 'team.html': 'Meet the Team',
    'outreach.html': 'Outreach', 'gallery.html': 'Gallery', 'sponsors.html': 'Sponsors',
    'simulator.html': 'Simulator', 'socials.html': 'Socials'
  };
  function fileOf(path) { return path.split('/').pop() || 'index.html'; }

  function build(file, covered) {
    var root = document.createElement('div');
    root.className = 'pt' + (covered ? ' on still' : '');
    root.setAttribute('aria-hidden', 'true');
    var bands = '';
    for (var i = 0; i < 5; i++) bands += '<i style="--n:' + i + '"></i>';
    root.innerHTML = '<div class="pt-bands">' + bands + '</div><div class="pt-hex"></div>' +
      '<div class="pt-mark"><img src="FOB_Logo_Transparent_Background.png" alt=""><span></span><u></u></div>';
    root.querySelector('span').textContent = NAMES[file] || '';
    de.appendChild(root);
    return root;
  }

  var arrive = null;
  try { arrive = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  if (arrive) {
    var root = build(arrive, true), t0 = Date.now(), done = false;
    de.className += ' pt-on';
    var lift = function () {
      if (done) return; done = true;
      setTimeout(function () {
        void root.offsetWidth;
        root.classList.remove('still'); root.classList.add('out');
        setTimeout(function () { root.remove(); de.classList.remove('pt-on'); }, 620);
      }, Math.max(0, 120 - (Date.now() - t0)));
    };
    var ready = function () { requestAnimationFrame(function () { requestAnimationFrame(function () { t0 = Date.now(); lift(); }); }); };
    if (document.readyState === 'complete') ready(); else addEventListener('load', ready);
    setTimeout(lift, 2000);
  }

  // Warm the next page the moment someone points at (or touches) a link, so the card never waits on the network.
  var warmed = {};
  function warm(a) {
    if (!a || !a.href) return null;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return null;
    if (warmed[u.pathname]) return warmed[u.pathname];
    return warmed[u.pathname] = fetch(u.href, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).catch(function () {});
  }
  ['pointerover', 'touchstart', 'focusin'].forEach(function (ev) {
    document.addEventListener(ev, function (e) { warm(e.target.closest && e.target.closest('a')); }, { passive: true });
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || busy || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return;
    e.preventDefault(); busy = true;
    var file = fileOf(u.pathname), r = build(file, false), ready = warm(a) || Promise.resolve();
    de.classList.add('pt-busy');
    void r.offsetWidth; r.classList.add('on');
    var anim = new Promise(function (res) { setTimeout(res, 430); }), cap = new Promise(function (res) { setTimeout(res, 1200); });
    Promise.all([anim, Promise.race([ready, cap])]).then(function () {
      try { sessionStorage.setItem(KEY, file); } catch (er) {}
      location.href = a.href;
    });
  });
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) { busy = false; document.querySelectorAll('.pt').forEach(function (n) { n.remove(); }); }
  });
})();
