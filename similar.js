/* "Your robot is similar to": compares your build with real BIOBUZZ robots, using only what each team has published
   about the robot it runs now. Plans and prototypes are left out. Gathered 30 December 2026. */
(function (root) {
  'use strict';
  /* [their value, the words on their page] per feature; anything they have not said is simply absent */
  var TEAMS = [
    { n: 12303, name: 'Shumate Sith', url: 'https://github.com/craigmichaelmartin/ftc-12303', opr: [37, 7, 37], f: { fly: [true, 'a fixed shooting wheel at the top of the back'], dt: ['mecanum', 'on a SWYFT mecanum drive'], back: [true, 'Intake at the front, shooter at the back'], odo: [true, 'goBILDA Pinpoint odometry with X/Y pods'], lime: [true, 'Limelight 3A AprilTags looking out of the back'] } },
    { n: 38063, name: 'Mercy Bears', url: 'https://github.com/XrxcGH/FTC_2026_2027_Team38063', opr: [52, 21, 30], f: { fly: [true, 'a flywheel, a feeder servo and a gate arm'], dt: ['mecanum', 'StarterBot (converted to mecanum wheels)'], back: [true, 'and the camera face the back'], lime: [true, 'a Limelight 3A camera'] } },
    { n: 30686, name: 'Electrolights', url: 'https://electrolightsftc.org/robot', opr: [66, 20, 46], f: { dt: ['mecanum', 'A mecanum drivetrain moves Spark in any direction'], fly: [true, 'A flywheel launcher sits on a turret'], turret: [true, 'A flywheel launcher sits on a turret'], odo: [true, 'An odometry computer tracks where the robot is'] } },
    { n: 14343, name: 'Escape Velocity', url: 'https://www.chiefdelphi.com/t/ftc-14343-escape-velocity-biobuzz-build-thread/524080', opr: [67, 17, 57], f: { turret: [true, 'Our turret fell off in teleop'], odo: [true, "everyone's been saying the pinpoint has issues"] } },
    { n: 38977, name: 'Geminii', url: 'https://geminii.browning.edu/robot/', opr: [38, 16, 22], f: { fly: [false, 'without a complex flywheel'], dt: ['mecanum', 'Mecanum wheels move the robot in any direction'], odo: [false, "We don't have odometry yet"] }, note: 'Launches with a catapult, which this simulator does not model.' }
  ];
  var LABEL = { fly: function (v) { return v ? 'flywheel launcher' : 'catapult launcher'; }, dt: function (v) { return v + ' drive'; }, turret: function (v) { return v ? 'turret' : 'no turret'; }, back: function (v) { return v ? 'launcher facing the back' : 'launcher facing forward'; }, odo: function (v) { return v ? 'odometry' : 'no odometry'; }, lime: function (v) { return v ? 'Limelight camera' : 'no Limelight'; } };
  var mine = function (b, k) { return k === 'dt' ? b.dt : k === 'fly' ? true : !!b[k]; /* every launcher you can build here is a flywheel */ };
  /* share of their published features that your build matches; more published features wins a tie */
  function rank(build) {
    return TEAMS.map(function (t) {
      var rows = Object.keys(t.f).map(function (k) { return { key: k, theirs: t.f[k][0], quote: t.f[k][1], same: t.f[k][0] === mine(build, k) }; });
      var same = rows.filter(function (r) { return r.same; }).length;
      return { team: t, rows: rows, same: same, of: rows.length, score: (same + .5) / (rows.length + 1) };
    }).sort(function (a, b) { return b.score - a.score || b.of - a.of || a.team.n - b.team.n; });
  }
  var api = { TEAMS: TEAMS, rank: rank };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.bbSimilar = api;

  var C = root.bbCore, after = document.getElementById('mb-insp'); if (!C || !after) return;
  var box = document.createElement('section'); box.id = 'mb-like'; box.className = 'review'; box.setAttribute('aria-label', 'Real robots like yours'); after.parentNode.insertBefore(box, after.nextSibling);
  var seen = '';
  var el = function (tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  function paint() {
    var b = C.build, key = [b.dt, !!b.turret, !!b.back, !!b.odo, !!b.lime].join(); if (key === seen) return; seen = key;
    box.textContent = ''; box.appendChild(el('h3', 'Real robots like yours'));
    rank(b).slice(0, 2).forEach(function (m, i) {
      var t = m.team, head = el('p', (i ? 'Next closest: ' : 'Closest: '), 'verdict'), a = el('a', 'Team ' + t.n + ', ' + t.name); a.href = t.url; a.target = '_blank'; a.rel = 'noopener';
      head.appendChild(a); head.appendChild(document.createTextNode(' (' + m.same + ' of ' + m.of + ' published features match)')); box.appendChild(head);
      var list = el('ul', '', 'like'); m.rows.forEach(function (r) { var li = el('li', (r.same ? '✔ ' : '✘ ') + LABEL[r.key](r.theirs), r.same ? 'ok' : 'no'); li.title = 'Their words: ' + r.quote; list.appendChild(li); }); box.appendChild(list);
      box.appendChild(el('p', 'Their 2026 season OPR on FTCScout: ' + t.opr[0] + ' total, ' + t.opr[1] + ' auto, ' + t.opr[2] + ' TeleOp.' + (t.note ? ' ' + t.note : ''), 'muted'));
    });
    box.appendChild(el('p', 'Compared with ' + TEAMS.length + ' teams that have published details of their current robot, so it is a small sample. It compares parts, not how well you will play. Checked 30 December 2026.', 'muted'));
  }
  paint(); setInterval(function () { if (box.offsetParent) paint(); }, 500);
})(typeof window !== 'undefined' ? window : this);
