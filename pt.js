/* Page transition: a cinematic title card. The screen dims, letterbox bars close, a light streak
   crosses, the logo blooms and the page name drops in with an impact. On arrival the finished card
   is already in place before first paint (seamless hand-off), slowly pushes in, then flies past camera. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var de = document.documentElement, KEY = 'fobpt', busy = false;
  if (reduce) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }

  // [page name, one-word reel stops]; the reel always lands on the page name
  var DATA = {
    'index.html': ['Home', ['Welcome', 'Robots', 'Team', 'Frederick', 'Students', 'Builders', 'Dreamers']],
    'ftc.html': ['What is FTC?', ['Compete', 'Reveal', 'Design', 'Build', 'Program', 'Judges', 'Inspire']],
    'events.html': ['Our Season', ['Qualifier', 'Alliance', 'Playoffs', 'Awards', 'Matches', 'Rankings', 'Victory']],
    'robot.html': ['Our Robot', ['Mecanum', 'Intake', 'Flywheel', 'Camera', 'CAD', 'Wiring', 'Code']],
    'team.html': ['Meet the Team', ['Students', 'Captains', 'Leads', 'Mentors', 'Coaches', 'Builders', 'Friends']],
    'outreach.html': ['Outreach', ['Scratch', 'Tinkercad', 'Library', 'Classes', 'Mentoring', 'Volunteer', 'Share']],
    'gallery.html': ['Gallery', ['Events', 'Workshops', 'Builds', 'Matches', 'Robots', 'Smiles', 'Photos']],
    'sponsors.html': ['Sponsors', ['Support', 'Partners', 'Families', 'Friends', 'Neighbours', 'Community', 'Thanks']],
    'game.html': ['Games', ['Simulator', 'Catch', 'Slice', 'Score', 'Combo', 'Streak', 'Play']],
    'simulator.html': ['BioBuzz Simulator', ['Field', 'Pollen', 'Hives', 'Flowers', 'Referee', 'Match', 'Drive']],
    'catch.html': ['Parts Catch', ['Motors', 'Servos', 'Screws', 'Wires', 'Lights', 'Bolts', 'Catch']],
    'slice.html': ['Zip Tie Slicer', ['Zip ties', 'Cables', 'Tape', 'Golden', 'Combo', 'Careful', 'Slice']],
    'socials.html': ['Socials', ['Instagram', 'YouTube', 'Email', 'Follow', 'Watch', 'Share', 'Hello']]
  };
  function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
  function fileOf(path) { return path.split('/').pop() || 'index.html'; }

  function build(file, covered) {
    var d = DATA[file] || ['', []], items = d[1].concat([d[0]]), root = el('div', 'pt');
    root.setAttribute('aria-hidden', 'true');
    root.appendChild(el('i', 'pt-bg')); root.appendChild(el('i', 'pt-grain'));
    var st = el('div', 'pt-stage');
    st.innerHTML = '<div class="pt-glow"></div><div class="pt-wrap">' +
      '<i class="pt-gh"></i><i class="pt-gh g2"></i><div class="pt-logo"><img src="FOB_Logo_Transparent_Background.png" alt=""></div>' +
      '<div class="pt-reel"><span class="pt-sizer"></span><div class="pt-col"></div></div></div><i class="pt-shock"></i>';
    st.querySelector('.pt-sizer').textContent = d[0];
    var col = st.querySelector('.pt-col');
    items.forEach(function (w) { var s = el('span', 'pt-it'); s.textContent = w; s.setAttribute('data-t', w); col.appendChild(s); });
    col.style.setProperty('--y', '-' + ((items.length - 1) / items.length * 100) + '%');
    if (!covered) for (var i = 0; i < 28; i++) {
      var sp = el('i', 'pt-sp'); sp.style.setProperty('--a', (i * 12.86 + (i % 2) * 6) + 'deg'); sp.style.setProperty('--d', (90 + (i * 37 % 120)) + 'px'); st.appendChild(sp);
    }
    root.appendChild(st);
    root.appendChild(el('i', 'pt-prog'));  root.appendChild(el('i', 'pt-vig'));
    root.appendChild(el('i', 'pt-lb pt-top')); root.appendChild(el('i', 'pt-lb pt-bot')); root.appendChild(el('i', 'pt-flash'));
    if (covered) root.className += ' on spin stop lg land still glint push arr';
    de.appendChild(root);
    return root;
  }

  // Arriving: the finished card is already in place, it pushes in slowly, then flies past the camera.
  var arrive = null;
  try { arrive = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch (e) {}
  if (arrive) {
    var root = build(arrive, true), t0 = Date.now(), done = false;
    de.className += ' pt-on';
    var lift = function () {
      if (done) return; done = true;
      setTimeout(function () {
        void root.offsetWidth;
        root.classList.remove('still');                       // shine sweeps through the title
        setTimeout(function () {
          void root.offsetWidth;
          root.classList.remove('on', 'spin', 'stop', 'lg', 'land', 'glint'); root.classList.add('out');
          setTimeout(function () { root.remove(); }, 1800);
        }, 1000);
      }, Math.max(0, 700 - (Date.now() - t0)));
    };
    var ready = function () { var f = document.fonts && document.fonts.ready; if (f) Promise.race([f, new Promise(function (r) { setTimeout(r, 500); })]).then(lift); else lift(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
    setTimeout(lift, 3200);
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || busy || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    var u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$|\/$/.test(u.pathname)) return;
    e.preventDefault(); busy = true;
    var file = fileOf(u.pathname), r = build(file, false);
    void r.offsetWidth; r.classList.add('on');
    setTimeout(function () { r.classList.add('spin'); }, 800);      // reel spins like a slot machine
    setTimeout(function () { r.classList.add('stop'); }, 2300);     // lands on the page name
    setTimeout(function () { r.classList.add('lg'); }, 2450);       // logo rolls in from the left
    setTimeout(function () { r.classList.add('land', 'hit'); }, 3500); // parks beside the name: impact
    setTimeout(function () {
      try { sessionStorage.setItem(KEY, file); } catch (er) {}
      location.href = a.href;
    }, 4300);
  });
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted) { busy = false; document.querySelectorAll('.pt').forEach(function (n) { n.remove(); }); }
  });
})();
