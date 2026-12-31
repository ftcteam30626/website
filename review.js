/* "Do you want to challenge anything?" after a match you drove: records positions and stick input while you play,
   then checks your claim against the rules in judge.js and shows the moment. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX, J = window.bbJudge, xp = document.getElementById('g-xp');
  if (!Lab || !J || !xp) return;
  var log = [], next = 0, done = false;
  var box = document.createElement('section'); box.id = 'g-review'; box.className = 'review'; box.hidden = true; box.setAttribute('aria-label', 'Challenge a call');
  xp.parentNode.insertBefore(box, xp);
  var clock = function (t) { var G = X.G, T = G.T, left = t < T.auto ? T.auto - t : G.total - t; return (t < T.auto ? 'AUTO ' : 'TELEOP ') + Math.floor(left / 60) + ':' + ('0' + Math.floor(left % 60)).slice(-2); };
  Lab.on('new', function () { log = []; next = 0; done = false; box.hidden = true; });
  Lab.steps.push(function () {
    var G = X.G; if (!G || !G.me || !G.me.human || G.resim || G.over || G.t < next || G.mode === 'free') return; next = G.t + .1;
    log.push({ t: G.t, phase: G.phase, bots: G.robots.map(function (r) { return { x: r.x, y: r.y, a: r.a, hl: r.hl, hw: r.hw, vx: r.vx, vy: r.vy, team: r.team, num: r.num, cmd: Math.min(1, Math.hypot(r.cmd.fw, r.cmd.st) + Math.abs(r.cmd.rt) * .5) }; }) });
  });
  var field = function () { return { rails: X.ai.rails, posts: X.FL.map(function (f) { var b = X.ai.flowerBase(f); return { x: b.x, y: b.y, r: 4.4 }; }) }; };
  var el = function (tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  var button = function (text, fn, cls) { var b = el('button', text, 'd-btn' + (cls ? ' ' + cls : '')); b.type = 'button'; b.addEventListener('click', fn); return b; };
  var row = function (kids) { var d = el('div', '', 'lab-row'); kids.forEach(function (k) { d.appendChild(k); }); return d; };
  function show(title, kids) { box.textContent = ''; box.appendChild(el('h3', title)); kids.forEach(function (k) { box.appendChild(k); }); box.hidden = false; }
  function ask() {
    done = false;
    show('Do you want to challenge anything?', [row([button('Yes', choose, 'main'), button('No', function () { box.hidden = true; })])]);
  }
  function choose() {
    show('What happened?', [row([button('We were pinned', function () { verdict('pin'); }), button('Our AUTO was interfered with', function () { verdict('auto'); }), button('A foul on us was wrong', fouls)])]);
  }
  /* a small top-down picture of the moment, with where both robots went around it */
  function picture(at, me) {
    var cv = el('canvas'); cv.width = cv.height = 360; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Top view of the moment: your robot in cyan, the opponent in amber');
    var c = cv.getContext('2d'), S = 360 / 144, mid = (at.start + at.end) / 2;
    c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#1e2530'; c.fillRect(0, 0, 144, 144); c.fillStyle = '#64748b'; X.ai.rails.forEach(function (q) { c.fillRect(q[0], q[1], q[2], q[3]); });
    field().posts.forEach(function (p) { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); });
    var now = log[0]; log.forEach(function (s) { if (Math.abs(s.t - mid) < Math.abs(now.t - mid)) now = s; });
    [[me, '#22d3ee'], [at.by, '#fbbf24']].forEach(function (p) {
      c.strokeStyle = p[1]; c.lineWidth = .6; c.beginPath(); var first = true;
      log.forEach(function (s) { if (s.t < at.start - 2 || s.t > at.end + 2) return; var q = s.bots[p[0]]; if (first) c.moveTo(q.x, q.y); else c.lineTo(q.x, q.y); first = false; }); c.stroke();
      var C = J.corners(now.bots[p[0]]); c.lineWidth = 1.2; c.beginPath(); C.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); c.stroke();
    });
    return cv;
  }
  function calls(code, team) { return X.G.ev.filter(function (e) { return e.k === 'foul' && e.code === code && e.team === team; }); }
  function verdict(kind, meIndex) {
    var G = X.G, me = G.me.id, v = J[kind](log, me, field()), other = G.me.team === 'red' ? 'blue' : 'red', code = kind === 'pin' ? 'G421' : 'G402';
    var called = calls(code, other).length, kids = [], ref = code + (kind === 'pin' ? ', pinning' : ', AUTO opponent interference');
    var head = v.yes ? (kind === 'pin' ? 'Yes, you were pinned.' : 'Yes, your AUTO was interfered with.') : (kind === 'pin' ? 'No, this does not meet the pinning rule.' : 'No, this does not meet the AUTO interference rule.');
    if (v.at) head += ' ' + clock(v.at.start) + (v.yes && kind === 'pin' ? ', counted ' + v.at.count.toFixed(1) + ' s' : '') + '.';
    kids.push(el('p', head, 'verdict' + (v.yes ? ' yes' : '')));
    if (v.yes) {
      kids.push(el('p', 'Robot ' + log[0].bots[v.at.by].num + (kind === 'pin' ? ' held you' + (v.at.against ? ' against ' + v.at.against : '') + '. That is a MAJOR FOUL, plus one more for every further 3 seconds (' + v.fouls + ' in total).' : ' contacted you on your side of the field. That is a MAJOR FOUL.')));
      kids.push(el('p', called ? 'The referee called it during the match.' : 'The referee did not call it during the match, so the score does not include it.'));
    } else {
      v.reasons.forEach(function (t) { kids.push(el('p', t)); });
      if (v.tips.length) { kids.push(el('h4', 'Why it may have felt like one')); v.tips.forEach(function (t) { kids.push(el('p', t)); }); }
      if (called) kids.push(el('p', 'The referee did call ' + code + ' on an opponent during the match. This review reads the recording more strictly.'));
    }
    if (v.at) kids.push(picture(v.at, me), el('p', 'Cyan is you, amber is the opponent. The lines show 2 s before and after.', 'muted'));
    kids.push(el('p', 'Checked against ' + ref + ', Competition Manual version TU15. This is the simulator reading the recording, not an official ruling.', 'muted'), row([button('Challenge something else', choose), button('Done', function () { box.hidden = true; })]));
    show('Review', kids);
  }
  function fouls() {
    var G = X.G, mine = G.ev.filter(function (e) { return e.k === 'foul' && e.team === G.me.team && e.id === G.me.id; }), kids = [];
    if (!mine.length) kids.push(el('p', 'No foul was called on your robot in this match.'));
    mine.forEach(function (e) {
      var note = '';
      if (e.code === 'G421') {
        var held = log[0].bots.map(function (b, i) { return i; }).filter(function (i) { return log[0].bots[i].team !== G.me.team; }).map(function (i) { return J.pin(log, i, field()); }).filter(function (v) { return v.yes; });
        note = held.length ? 'The recording agrees: an opponent was held for more than 3 s.' : 'The recording does not show a hold longer than 3 s, so you have a good case. The live referee uses a simpler test than the manual.';
      }
      kids.push(el('p', clock(e.t) + ', ' + e.code + ': ' + e.text + ' (' + e.pts + ' points to the other alliance).' + (note ? ' ' + note : ''), 'verdict'));
    });
    kids.push(row([button('Challenge something else', choose), button('Done', function () { box.hidden = true; })]));
    show('Fouls on your robot', kids);
  }
  Lab.on('finish', function () { if (X.G && X.G.me && X.G.me.human && log.length > 20 && !done) { done = true; ask(); } else if (!done) box.hidden = true; });
})();
