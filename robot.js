/* the hands-on parts of the Robot page */
(function () {
  'use strict';
  var BOT = window.FOB_BOT, NS = 'http://www.w3.org/2000/svg';
  var $ = function (i) { return document.getElementById(i); };
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  if (!BOT || !$('blueprint')) return;

  /* tap a part: it lights up and its photo and description appear (both taken from the list below) */
  var print = $('blueprint'), chips = $('chips'), card = $('card');
  $('print-bot').innerHTML = BOT.art();
  var parts = {};
  all('.list li.part').forEach(function (li) { parts[li.querySelector('h3') ? li.querySelector('h3').textContent : ''] = li; });
  var names = ['Drivetrain', 'Intake', 'Transfer', 'Outtake', 'Hand-cast silicone wheels', 'Limelight vision'];
  var lights = { 'Hand-cast silicone wheels': 'Intake' };   // the wheels live on the intake
  function show(name) {
    var li = parts[name]; if (!li) return;
    print.classList.add('pick');
    [].slice.call(print.querySelectorAll('[data-part]')).forEach(function (g) { g.classList.toggle('on', g.getAttribute('data-part') === (lights[name] || name)); });
    [].slice.call(chips.children).forEach(function (b) { b.setAttribute('aria-pressed', b.textContent === name); });
    card.textContent = '';
    var img = li.querySelector('img'); if (img) { var c = img.cloneNode(); c.removeAttribute('loading'); card.appendChild(c); }
    card.appendChild(li.querySelector('h3').cloneNode(true)); card.appendChild(li.querySelector('p').cloneNode(true));
    card.lastChild.removeAttribute('style'); card.lastChild.className = '';
  }
  names.forEach(function (n) { var b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.addEventListener('click', function () { show(n); }); chips.appendChild(b); });
  print.addEventListener('click', function (e) { var g = e.target.closest('[data-part]'); if (g) show(g.getAttribute('data-part')); });
  show('Intake');
  $('subsystems').hidden = true;   // the explorer shows the same list; it stays for visitors without JavaScript

  /* drive it around, pick up to four pollen, launch them at the hive */
  var field = $('play'), g = $('play-bot'); g.innerHTML = BOT.art();
  var bot = BOT.mover(g, 80, 220, -45), held = 0, scored = 0, balls = [];
  var spots = [[150, 150], [60, 80], [230, 230], [150, 250], [60, 150], [240, 150], [150, 60], [100, 110]];
  function counts() { $('held').textContent = held; $('scored').textContent = scored; $('shoot').disabled = !held; }
  function ball(p) { var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'ball'); c.setAttribute('r', 7); c.setAttribute('cx', p[0]); c.setAttribute('cy', p[1]); field.insertBefore(c, g); balls.push(c); }
  function refill() { spots.forEach(ball); }
  function gather() {
    balls.slice().forEach(function (c) {
      if (held < 4 && Math.hypot(c.getAttribute('cx') - bot.x, c.getAttribute('cy') - bot.y) < 34) { held++; field.removeChild(c); balls.splice(balls.indexOf(c), 1); counts(); }
    });
    if (!balls.length && !held) refill();
  }
  var watch = 0;
  function moving() { g.classList.add('spin'); clearInterval(watch); watch = setInterval(gather, 40); }
  function stopped() { gather(); clearInterval(watch); g.classList.remove('spin'); }
  var clamp = function (v) { return Math.max(36, Math.min(264, v)); };
  function go(x, y) { moving(); bot.to(clamp(x), clamp(y), stopped); }
  field.addEventListener('pointerdown', function (e) { var r = field.getBoundingClientRect(); go((e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 300 / r.height); });
  function forward() { var t = bot.a * Math.PI / 180; var x = clamp(bot.x + Math.cos(t) * 40), y = clamp(bot.y + Math.sin(t) * 40); if (Math.hypot(x - bot.x, y - bot.y) < 2) return; go(x, y); }
  function turn(d) { moving(); bot.turn(d, stopped); }
  function shoot() {
    if (!held) return;
    var d = ((Math.atan2(36 - bot.y, 264 - bot.x) * 180 / Math.PI - bot.a) % 360 + 540) % 360 - 180;
    bot.turn(d, function () {
      var n = held; held = 0; counts();
      for (var i = 0; i < n; i++) (function (i) {
        setTimeout(function () {
          var c = document.createElementNS(NS, 'circle'); c.setAttribute('class', 'ball'); c.setAttribute('r', 7); field.appendChild(c);
          var fx = bot.x, fy = bot.y, t0 = performance.now();
          requestAnimationFrame(function f(now) { var k = BOT.calm ? 1 : Math.min(1, Math.max(0, (now - t0) / 450)); c.setAttribute('cx', fx + (264 - fx) * k); c.setAttribute('cy', fy + (36 - fy) * k); if (k < 1) return requestAnimationFrame(f); field.removeChild(c); scored++; counts(); if (!balls.length && !held) refill(); });
        }, BOT.calm ? 0 : i * 180);
      })(i);
    });
  }
  $('left').addEventListener('click', function () { turn(-45); });
  $('right').addEventListener('click', function () { turn(45); });
  $('fwd').addEventListener('click', forward);
  $('shoot').addEventListener('click', shoot);
  field.addEventListener('keydown', function (e) {
    var f = { ArrowUp: forward, ArrowLeft: function () { turn(-45); }, ArrowRight: function () { turn(45); }, ' ': shoot }[e.key];
    if (f) { e.preventDefault(); f(); }
  });
  refill(); counts();

  /* numbers count up the first time they are seen */
  if (!BOT.calm && window.IntersectionObserver) all('.figs dd').forEach(function (d) {
    var text = d.textContent, to = parseInt(text, 10), tail = text.replace(/^\d+/, ''), o = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; o.disconnect(); var t0 = performance.now();
      requestAnimationFrame(function f(now) { var k = Math.min(1, Math.max(0, (now - t0) / 900)); d.textContent = Math.round(to * k) + tail; if (k < 1) requestAnimationFrame(f); });
    }, { threshold: .6 });
    o.observe(d);
  });
})();
