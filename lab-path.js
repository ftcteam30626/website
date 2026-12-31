/* Autonomous path planner: draw chains of Bezier curves on the field, drive them in the simulator, and export code. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var $ = Lab.$, F = 144;
  var DEF = { start: { x: 60, y: 135, h: 90 }, segs: [{ c: [[60, 110]], end: { x: 30, y: 100, h: 90 }, mode: 'linear' }] };
  var P = Lab.store('bb-path') || JSON.parse(JSON.stringify(DEF));
  function save() { Lab.store('bb-path', P); }
  /* stored in the simulator's frame (x right, y down); headings in degrees, counter-clockwise, 0 = +x */
  var F4 = window.bbFollow;
  function segPts(i) { return F4.segPts(P, i); }
  function sample() { return F4.sample(P); }
  Lab.path = { get data() { return P; }, sample: sample };

  var follower = F4.follower;
  Lab.path.follower = follower;
  Lab.path.run = function () {
    var pts = sample(); if (!pts.length) return;
    var build = X.mkBuild(window.bbCore.build), trace = [];
    Lab.start('free', { lab: true, build: build, label: 'Path test', side: P.start.x > 72 ? 'blue' : 'red' });
    var G = X.G, me = G.me, f = follower(pts); me.x = P.start.x; me.y = P.start.y; me.a = -P.start.h * Math.PI / 180; me.held = [];
    var worst = 0, bar = Lab.bar('<b id="lp-s">Following path</b><button type="button" data-lp="again">Run again</button>');
    bar.onclick = function (e) { if (e.target.dataset.lp === 'again') Lab.path.run(); };
    Lab.driver = f;
    Lab.path.tick = function () {
      var m = 1e9; pts.forEach(function (p) { var d = Math.hypot(p.x - me.x, p.y - me.y); if (d < m) m = d; }); worst = Math.max(worst, m);
      var end = pts[pts.length - 1], left = Math.hypot(end.x - me.x, end.y - me.y), el = $('lp-s');
      if (el) el.textContent = (left < 2 && Math.hypot(me.vx, me.vy) < 2 ? 'Arrived in ' + (Lab.path.done = Lab.path.done || X.G.t).toFixed(1) + ' s' : 'Following path, ' + X.G.t.toFixed(1) + ' s') + '. Furthest off the line: ' + worst.toFixed(1) + ' in';
    };
    Lab.path.done = 0;
  };
  Lab.steps.push(function () { if (Lab.path.tick) Lab.path.tick(); });
  Lab.stops.push(function () { Lab.path.tick = null; });
  Lab.on('draw2d', function (c) { if (!Lab.path.tick) return; var pts = sample(); c.strokeStyle = '#ffb000'; c.lineWidth = 1; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.stroke(); });
  /* the same line, painted on the 3D floor */
  var line = null;
  Lab.on('scene', function (T) {
    var want = !!Lab.path.tick;
    if (want && !line) { var V = window.THREE, g = new V.BufferGeometry().setFromPoints(sample().map(function (p) { return new V.Vector3(p.x - 72, .6, p.y - 72); })); line = new V.Line(g, new V.LineBasicMaterial({ color: 0xffb000 })); T.scene.add(line); }
    else if (!want && line) { T.scene.remove(line); line = null; }
  });
  Lab.stops.push(function () { if (line && X.T3) X.T3.scene.remove(line); line = null; });

  /* ---------- export ---------- */
  var f1 = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };
  /* Pedro Pathing: 0..144 in, origin bottom-left, y up, radians counter-clockwise */
  function pp(p) { return 'new Pose(' + f1(p[0]) + ', ' + f1(F - p[1]) + ')'; }
  function pedro() {
    var out = '// Written for Pedro Pathing 2.x. Check the imports and Constants against your own quickstart.\n// Field frame: origin bottom-left of the simulator\'s top-down map, inches. Confirm it matches your field before running.\n'
      + 'package org.firstinspires.ftc.teamcode;\n\nimport com.pedropathing.follower.Follower;\nimport com.pedropathing.geometry.BezierCurve;\nimport com.pedropathing.geometry.BezierLine;\nimport com.pedropathing.geometry.Pose;\nimport com.pedropathing.paths.PathChain;\nimport com.qualcomm.robotcore.eventloop.opmode.Autonomous;\nimport com.qualcomm.robotcore.eventloop.opmode.OpMode;\n\n@Autonomous(name = "SimPath")\npublic class SimPath extends OpMode {\n    private Follower follower;\n    private PathChain path;\n\n    @Override\n    public void init() {\n        follower = Constants.createFollower(hardwareMap);\n        follower.setStartingPose(new Pose(' + f1(P.start.x) + ', ' + f1(F - P.start.y) + ', Math.toRadians(' + f1(P.start.h) + ')));\n        path = follower.pathBuilder()\n';
    P.segs.forEach(function (s, i) {
      var pts = segPts(i), h0 = i ? P.segs[i - 1].end.h : P.start.h;
      out += '            .addPath(new ' + (s.c.length ? 'BezierCurve' : 'BezierLine') + '(' + pts.map(pp).join(', ') + '))\n            ' + (s.mode === 'tangent' ? '.setTangentHeadingInterpolation()' : '.setLinearHeadingInterpolation(Math.toRadians(' + f1(h0) + '), Math.toRadians(' + f1(s.end.h) + '))') + '\n';
    });
    return out + '            .build();\n    }\n\n    @Override\n    public void start() {\n        follower.followPath(path);\n    }\n\n    @Override\n    public void loop() {\n        follower.update();\n    }\n}\n';
  }
  /* Road Runner: origin at the field centre; splines through the segment ends (control points are approximated by end tangents) */
  function roadrunner() {
    var rr = function (x, y) { return f1(x - 72) + ', ' + f1(72 - y); }, rad = function (d) { return 'Math.toRadians(' + f1(d) + ')'; };
    var out = '// Road Runner 1.0 action. Splines pass through each segment end; inner control points only set the end directions,\n// so the shape differs slightly from the Bezier drawn. Origin is the field centre, inches.\nPose2d start = new Pose2d(' + rr(P.start.x, P.start.y) + ', ' + rad(P.start.h) + ');\nMecanumDrive drive = new MecanumDrive(hardwareMap, start);\nAction path = drive.actionBuilder(start)\n';
    P.segs.forEach(function (s, i) {
      var pts = segPts(i), a = pts[pts.length - 2], b = pts[pts.length - 1], tan = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI, p1 = pts[1], p0 = pts[0];
      out += '    .setTangent(' + rad(Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]) * 180 / Math.PI) + ')\n    .splineToLinearHeading(new Pose2d(' + rr(b[0], b[1]) + ', ' + rad(s.mode === 'tangent' ? tan : s.end.h) + '), ' + rad(tan) + ')\n';
    });
    return out + '    .build();\nActions.runBlocking(path);\n';
  }
  function simCode() {
    var pts = sample().filter(function (p, i) { return i % 6 === 5; }).map(function (p) { return '[' + f1(p.x) + ',' + f1(p.y) + ',' + Math.round(p.h) + ']'; });
    return '@Autonomous(name="Planned path")\nclass PlannedPath extends LinearOpMode {\n  async runOpMode() {\n    robot.setPose(' + f1(P.start.x) + ', ' + f1(P.start.y) + ', ' + Math.round(P.start.h) + ');\n    await waitForStart();\n    await robot.follow([' + pts.join(',') + ']);\n    telemetry.addData("Done", getRuntime().toFixed(1) + " s");\n    telemetry.update();\n  }\n}\n';
  }
  Lab.path.pedro = pedro; Lab.path.roadrunner = roadrunner; Lab.path.simCode = simCode;

  /* ---------- editor ---------- */
  var cv = $('pl-cv'), c = cv.getContext('2d'), S = cv.width / F, drag = null, sel = 0;
  function handles() { var h = [{ o: P.start, k: 'start' }]; P.segs.forEach(function (s, i) { s.c.forEach(function (q, j) { h.push({ o: q, k: 'c', i: i, j: j }); }); h.push({ o: s.end, k: 'end', i: i }); }); return h; }
  function xy(h) { return h.k === 'c' ? [h.o[0], h.o[1]] : [h.o.x, h.o.y]; }
  function draw() {
    c.setTransform(S, 0, 0, S, 0, 0); c.fillStyle = '#2a2a2e'; c.fillRect(0, 0, F, F);
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = .4; for (var k = 24; k < F; k += 24) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, F); c.moveTo(0, k); c.lineTo(F, k); c.stroke(); }
    c.fillStyle = 'rgba(200,200,200,.5)'; X.ai.rails.forEach(function (q) { c.fillRect(q[0], q[1], q[2], q[3]); });
    ['red', 'blue'].forEach(function (t) { var z = X.LZ[t], g = X.GD[t]; c.strokeStyle = X.COL[t]; c.lineWidth = 1; c.strokeRect(z.x, z.y, z.w, z.h); c.strokeRect(g.x, g.y, g.w, g.h); });
    c.fillStyle = '#c77ba0'; X.FL.forEach(function (f) { c.beginPath(); c.arc(f.x, f.y, 4, 0, 7); c.fill(); });
    var pts = sample(); c.strokeStyle = '#ffb000'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(P.start.x, P.start.y); pts.forEach(function (p) { c.lineTo(p.x, p.y); }); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .5; P.segs.forEach(function (s, i) { var q = segPts(i); c.beginPath(); q.forEach(function (p, j) { if (j) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); });
    var b = window.bbCore.build;
    [P.start].concat(P.segs.map(function (s) { return s.end; })).forEach(function (p, i) { c.save(); c.translate(p.x, p.y); c.rotate(-p.h * Math.PI / 180); c.strokeStyle = i ? 'rgba(232,193,75,.55)' : '#3cdc7a'; c.lineWidth = .7; c.strokeRect(-b.l / 2, -b.w / 2, b.l, b.w); c.beginPath(); c.moveTo(0, 0); c.lineTo(b.l / 2, 0); c.stroke(); c.restore(); });
    handles().forEach(function (h) { var p = xy(h); c.beginPath(); c.arc(p[0], p[1], h.k === 'c' ? 2.2 : 3, 0, 7); c.fillStyle = h.k === 'start' ? '#3cdc7a' : h.k === 'end' ? '#ffd23f' : '#9be4ff'; c.fill(); });
  }
  function list() {
    var opt = function (v, t, cur) { return '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + t + '</option>'; };
    $('pl-list').innerHTML = '<div class="pl-row"><b>Start</b><label>Heading <input type="number" data-h="s" value="' + P.start.h + '" step="15">°</label></div>' + P.segs.map(function (s, i) {
      return '<div class="pl-row"><b>Segment ' + (i + 1) + '</b><label>End heading <input type="number" data-h="' + i + '" value="' + s.end.h + '" step="15">°</label><select data-m="' + i + '" aria-label="Heading mode">' + opt('linear', 'Turn while driving', s.mode) + opt('tangent', 'Face the path', s.mode) + '</select><button type="button" data-p="cadd" data-i="' + i + '">Add control point</button><button type="button" data-p="crem" data-i="' + i + '">Remove control point</button></div>';
    }).join('');
  }
  function all() { list(); draw(); }
  function pos(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * F * 2) / 2, Math.round((e.clientY - r.top) / r.height * F * 2) / 2]; }
  cv.addEventListener('pointerdown', function (e) { var p = pos(e), best = null, bd = 9; handles().forEach(function (h) { var q = xy(h), d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = h; } }); drag = best; if (drag) cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) { if (!drag) return; var p = pos(e), x = Math.max(3, Math.min(141, p[0])), y = Math.max(3, Math.min(141, p[1])); if (drag.k === 'c') { drag.o[0] = x; drag.o[1] = y; } else { drag.o.x = x; drag.o.y = y; } draw(); });
  ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { if (drag) { drag = null; save(); } }); });
  var box = $('pl');
  box.addEventListener('change', function (e) { var d = e.target.dataset; if (d.h != null) { var v = Math.max(-360, Math.min(360, +e.target.value || 0)); if (d.h === 's') P.start.h = v; else P.segs[+d.h].end.h = v; } else if (d.m != null) P.segs[+d.m].mode = e.target.value; else return; save(); draw(); });
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-p]'); if (!b) return; var d = b.dataset.p, i = +b.dataset.i, last = P.segs.length ? P.segs[P.segs.length - 1].end : P.start;
    if (d === 'add' && P.segs.length < 8) { var ex = Math.max(10, Math.min(134, last.x + 24)), ey = Math.max(10, Math.min(134, last.y - 20)); P.segs.push({ c: [[(last.x + ex) / 2, last.y]], end: { x: ex, y: ey, h: last.h }, mode: 'linear' }); }
    else if (d === 'del' && P.segs.length > 1) P.segs.pop();
    else if (d === 'cadd' && P.segs[i].c.length < 4) { var q = segPts(i), a = q[q.length - 2], z = q[q.length - 1]; P.segs[i].c.push([(a[0] + z[0]) / 2 + 6, (a[1] + z[1]) / 2 + 6]); }
    else if (d === 'crem') P.segs[i].c.pop();
    else if (d === 'reset') P = JSON.parse(JSON.stringify(DEF));
    else if (d === 'run') { Lab.path.run(); return; }
    else if (d === 'code') { Lab.code.load(simCode()); document.querySelector('[data-lab="code"]').click(); return; }
    else if (d === 'pedro' || d === 'rr') { var out = $('pl-out'); out.hidden = false; out.value = d === 'pedro' ? pedro() : roadrunner(); out.select(); if (navigator.clipboard) navigator.clipboard.writeText(out.value).catch(function () {}); return; }
    save(); all();
  });
  addEventListener('lab-show', draw);
  all();
})();
