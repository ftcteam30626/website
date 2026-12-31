/* Draws the flywheel chart on the Software page from the logger samples in window.RPM. */
(function () {
  'use strict';
  var box = document.getElementById('rpm'), tip = document.getElementById('rpm-tip'), d = window.RPM; if (!box || !d) return;
  var NS = 'http://www.w3.org/2000/svg';
  function el(parent, tag, attrs, text) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; parent.appendChild(e); return e; }
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, drawn = false;
  function seen(node, fn) { if (!window.IntersectionObserver) return fn(); var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { o.disconnect(); fn(); } }, { threshold: .3 }); o.observe(node); }
  function draw() {
    var W = Math.max(280, box.clientWidth), H = W < 520 ? 220 : 300, L = 44, R = 8, T = 8, B = 34;
    var t0 = d.p[0][0], t1 = d.p[d.p.length - 1][0];
    var lo = Math.floor(Math.min.apply(null, d.p.map(function (p) { return p[1]; })) / 100) * 100, hi = Math.ceil(Math.max.apply(null, d.p.map(function (p) { return Math.max(p[1], p[2]); })) / 100) * 100;
    var x = function (t) { return L + (t - t0) / (t1 - t0) * (W - L - R); }, y = function (v) { return T + (hi - v) / (hi - lo) * (H - T - B); };
    box.textContent = '';
    var svg = el(box, 'svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H });
    d.g.forEach(function (g) { el(svg, 'rect', { x: x(g[0]), y: T, width: Math.max(2, x(g[1]) - x(g[0])), height: H - T - B, fill: 'currentColor', opacity: .12 }); });
    var step = (hi - lo) > 600 ? 200 : 100;
    for (var v = lo; v <= hi; v += step) { el(svg, 'line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: 'currentColor', opacity: .12 }); el(svg, 'text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v); }
    for (var s = 0; s <= t1; s += 30) if (s >= t0) el(svg, 'text', { x: x(s), y: H - 16, 'text-anchor': 'middle' }, s + ' s');
    el(svg, 'text', { x: L, y: H - 1 }, 'RPM against seconds since start');
    var path = function (i) { return d.p.map(function (p, n) { return (n ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[i]).toFixed(1); }).join(''); };
    el(svg, 'path', { d: path(2), fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-dasharray': '5 4', opacity: .65 });
    var line = el(svg, 'path', { d: path(1), fill: 'none', stroke: 'var(--actual)', 'stroke-width': 2, 'stroke-linejoin': 'round' });
    if (!drawn && !calm) { var len = line.getTotalLength(); line.style.strokeDasharray = len; line.style.strokeDashoffset = len; seen(box, function () { drawn = true; line.getBoundingClientRect(); line.style.transition = 'stroke-dashoffset 2.4s ease-out'; line.style.strokeDashoffset = 0; }); }
    var rule = el(svg, 'line', { y1: T, y2: H - B, stroke: 'currentColor', opacity: 0 }), dot = el(svg, 'circle', { r: 4, fill: 'var(--actual)', opacity: 0 });
    svg.addEventListener('pointermove', function (ev) {
      var r = svg.getBoundingClientRect(), t = t0 + ((ev.clientX - r.left) * W / r.width - L) / (W - L - R) * (t1 - t0), best = d.p[0];
      d.p.forEach(function (p) { if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p; });
      rule.setAttribute('x1', x(best[0])); rule.setAttribute('x2', x(best[0])); rule.setAttribute('opacity', .35); dot.setAttribute('cx', x(best[0])); dot.setAttribute('cy', y(best[1])); dot.setAttribute('opacity', 1);
      tip.textContent = best[0].toFixed(1) + ' s: ' + best[1] + ' RPM (target ' + best[2] + ')'; tip.hidden = false;
      var fig = box.parentNode.getBoundingClientRect(); tip.style.left = Math.min(Math.max(0, ev.clientX - fig.left + 10), fig.width - tip.offsetWidth - 4) + 'px'; tip.style.top = (ev.clientY - fig.top - 34) + 'px';
    });
    svg.addEventListener('pointerleave', function () { tip.hidden = true; rule.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); });
  }
  draw(); var last = box.clientWidth; window.addEventListener('resize', function () { if (box.clientWidth !== last) { last = box.clientWidth; draw(); } });
})();

/* the hands-on parts of the Software page */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); }, $ = function (i) { return document.getElementById(i); };
  if (!$('stack')) return;

  /* a line of code typing itself under the title */
  var typed = $('typed');
  if (typed && !calm) {
    var lines = typed.getAttribute('data-lines').split('|'), li = 0, n = 0, back = false;
    (function tick() {
      var t = lines[li]; n += back ? -1 : 1; typed.textContent = t.slice(0, n);
      var wait = back ? 25 : 55; if (!back && n === t.length) { back = true; wait = 1600; } else if (back && !n) { back = false; li = (li + 1) % lines.length; wait = 300; }
      setTimeout(tick, wait);
    })();
  }

  all('.parts button').forEach(function (b) { b.addEventListener('click', function () { all('.parts button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); }); var say = $('say'); say.textContent = b.getAttribute('data-say'); say.classList.remove('in'); void say.offsetWidth; say.classList.add('in'); }); });

  /* fire a shot: walk the four stages and light up their lines */
  var fire = $('fire'), stages = all('#stages li'), pre = $('shotcode'), ln = all('#shotcode .ln');
  fire.addEventListener('click', function () {
    fire.disabled = true; stages.forEach(function (s) { s.className = ''; }); var i = 0;
    (function next() {
      stages.forEach(function (s, k) { s.className = k < i ? 'done' : k === i ? 'on' : ''; });
      var s = stages[i], from = s ? +s.getAttribute('data-from') : -1, to = s ? +s.getAttribute('data-to') : -1;
      while (to > from + 1 && /^\s*(\/\/.*)?\s*$/.test(ln[to - 1].textContent)) to--;   // not the next step's comments
      ln.forEach(function (l, k) { l.classList.toggle('lit', k >= from && k < to); });
      if (!s) { fire.disabled = false; fire.textContent = 'Fire again'; return; }
      pre.scrollTo({ top: Math.max(0, ln[from].offsetTop - ln[0].offsetTop - 40), behavior: calm ? 'auto' : 'smooth' });
      i++; setTimeout(next, i === 2 ? 2200 : 1200);
    })();
  });

  /* build an autonomous: blocks on the left, our robot and the code on the right */
  var BOT = window.FOB_BOT, NS = 'http://www.w3.org/2000/svg';
  var STEPS = { drive: ['Drive a path', '.followPath'], turn: ['Turn', '.turnTo(90)'], intake: ['Intake', '.intakePollen()'], launch: ['Launch', '.launchPollen(myRpm)'] };
  var SPOTS = [[200, 225], [215, 110], [100, 75], [75, 190]], START = [55, 245, -45];
  var list = [], stack = $('stack'), built = $('built'), run = $('run'), field = $('autofield'), timer = 0, job = 0;
  var botG = $('auto-bot'); botG.innerHTML = BOT.art();
  var bot = BOT.mover(botG, START[0], START[1], START[2]);
  function spot() { return SPOTS[list.filter(function (s) { return s.k === 'drive'; }).length % SPOTS.length]; }
  function paint() {
    stack.textContent = ''; built.textContent = ''; $('dots').textContent = '';
    var pts = [START.slice(0, 2)], n = 0;
    var code = list.map(function (s) {
      if (s.k !== 'drive') return '        ' + STEPS[s.k][1];
      pts.push(s.p); n++;
      var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'dot'); c.setAttribute('cx', s.p[0]); c.setAttribute('cy', s.p[1]); c.setAttribute('r', 5); $('dots').appendChild(c);
      return '        .followPath(path' + n + ')';
    });
    $('way').setAttribute('points', pts.join(' '));
    list.forEach(function (s) { var item = document.createElement('li'); item.textContent = STEPS[s.k][0]; item.className = s.k; stack.appendChild(item); });
    if (!list.length) { var hint = document.createElement('li'); hint.textContent = 'No steps yet. Add one above.'; hint.className = 'hint'; stack.appendChild(hint); }
    ['sequence()'].concat(code, ['        .build();']).forEach(function (t) { var s = document.createElement('span'); s.className = 'ln'; s.textContent = t; built.appendChild(s); });
    run.disabled = !list.length;
  }
  function stop() { job++; clearTimeout(timer); botG.classList.remove('spin'); [].slice.call(field.querySelectorAll('.ball')).forEach(function (b) { field.removeChild(b); }); bot.place(START[0], START[1], START[2]); }
  function add(k, p) { if (list.length >= 8) return; stop(); list.push({ k: k, p: k === 'drive' ? p || spot() : null }); paint(); }
  all('[data-add]').forEach(function (b) { b.addEventListener('click', function () { add(b.getAttribute('data-add')); }); });
  field.addEventListener('pointerdown', function (e) { var r = field.getBoundingClientRect(), f = function (v) { return Math.max(36, Math.min(264, Math.round(v))); }; add('drive', [f((e.clientX - r.left) * 300 / r.width), f((e.clientY - r.top) * 300 / r.height)]); });
  $('clear').addEventListener('click', function () { stop(); list = []; paint(); });
  function launch(done) {
    var d = ((Math.atan2(36 - bot.y, 264 - bot.x) * 180 / Math.PI - bot.a) % 360 + 540) % 360 - 180, mine = job;
    bot.turn(d, function () {
      var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'ball'); c.setAttribute('r', 7); field.appendChild(c);
      var fx = bot.x, fy = bot.y, t0 = performance.now();
      requestAnimationFrame(function f(now) {
        if (mine !== job) return;
        var k = calm ? 1 : Math.min(1, Math.max(0, (now - t0) / 500)); c.setAttribute('cx', fx + (264 - fx) * k); c.setAttribute('cy', fy + (36 - fy) * k);
        if (k < 1) return requestAnimationFrame(f);
        field.removeChild(c); done();
      });
    });
  }
  run.addEventListener('click', function () {
    stop(); paint(); var i = 0, mine = job;
    (function next() {
      if (mine !== job) return;
      var items = [].slice.call(stack.children), code = [].slice.call(built.children);
      items.forEach(function (it, k) { it.classList.toggle('on', k === i); it.classList.toggle('done', k < i); });
      code.forEach(function (l, k) { l.classList.toggle('lit', k === i + 1); });
      var s = list[i++]; if (!s) return;
      var after = function () { timer = setTimeout(next, 300); };
      if (s.k === 'drive') bot.to(s.p[0], s.p[1], after);
      else if (s.k === 'turn') bot.turn(90, after);
      else if (s.k === 'intake') { botG.classList.add('spin'); timer = setTimeout(function () { botG.classList.remove('spin'); next(); }, 900); }
      else launch(after);
    })();
  });
  list = [{ k: 'drive', p: SPOTS[0] }, { k: 'intake', p: null }]; paint();

  /* file tabs, with the arrow keys */
  var tabs = all('[role="tab"]');
  function pick(t) { tabs.forEach(function (o) { var on = o === t; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $(o.getAttribute('aria-controls')).hidden = !on; }); }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pick(t); });
    t.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); var o = tabs[(i + d + tabs.length) % tabs.length]; pick(o); o.focus(); });
  });

  /* the logger window replays real samples from one of our runs */
  var term = $('term'), data = window.RPM;
  if (term && data) {
    var row = function (i) { var p = data.p[i]; var open = data.g.some(function (g) { return p[0] >= g[0] && p[0] <= g[1]; }); return 't=' + p[0].toFixed(2) + 's  rpm=' + p[1] + '  target=' + p[2] + (open ? '  gate open' : ''); };
    var head = '> replay: 7 December run', rows = [], at = 0, beat = 0;
    var show = function () { term.textContent = [head].concat(rows).join('\n'); };
    var step = function () { rows.push(row(at)); at = (at + 1) % data.p.length; if (rows.length > 5) rows.shift(); show(); };
    if (calm || !window.IntersectionObserver) { while (rows.length < 5) step(); }
    else { show(); new IntersectionObserver(function (es) { clearInterval(beat); if (es[es.length - 1].isIntersecting) beat = setInterval(step, 700); }).observe(term); }
  }

  /* numbers count up the first time they are seen */
  if (!calm && window.IntersectionObserver) all('.counts dd').forEach(function (d) {
    var to = +d.getAttribute('data-to'), o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect(); var t0 = performance.now();
      requestAnimationFrame(function f(now) { var k = Math.min(1, (now - t0) / 1100); d.textContent = Math.round(to * k); if (k < 1) requestAnimationFrame(f); });
    }, { threshold: .6 });
    o.observe(d);
  });
})();
