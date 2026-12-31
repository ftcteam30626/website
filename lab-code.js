/* OpMode runner: FTC-style programs, written in JavaScript or a plain subset of Java, drive the simulated robot.
   The program runs in its own worker thread, so a runaway loop cannot freeze the page. */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var $ = Lab.$;

  /* ---------- the worker: the FTC-like API the program sees ---------- */
  function workerMain() {
    var send = self.postMessage.bind(self);
    ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'Worker'].forEach(function (n) { try { self[n] = undefined; } catch (e) {} });
    var S = { t: 0, enc: [0, 0, 0, 0], vel: {}, busy: {}, yaw: 0, color: { d: 10, r: 0, g: 0, b: 0 }, tags: [], pad: {}, held: 0, pose: { x: 0, y: 0, h: 0 } };
    var out = { m: {}, pose: null, follow: null, tel: [] }, wake = null, started = false, stopped = false, followDone = null, yaw0 = 0, tel = [];
    function nextTick() { return new Promise(function (res) { wake = res; }); }
    var en = function (l) { var o = {}; l.split(' ').forEach(function (k) { o[k] = k; }); return o; };
    function Motor(name) { this.name = name; this.c = out.m[name] = out.m[name] || { p: 0, mode: 'RUN_WITHOUT_ENCODER', dir: 1, tgt: 0, vel: null, kp: null, kf: null, zero: 0 }; }
    var i4 = { leftFront: 0, rightFront: 1, leftBack: 2, rightBack: 3 };
    Motor.prototype = {
      setPower: function (p) { this.c.p = Math.max(-1, Math.min(1, +p || 0)); this.c.vel = null; }, getPower: function () { return this.c.p; },
      setDirection: function (d) { this.c.dir = d === 'REVERSE' ? -1 : 1; },
      setMode: function (m) { if (m === 'STOP_AND_RESET_ENCODER') { this.c.zero = this.raw(); this.c.p = 0; this.c.vel = null; } this.c.mode = m; }, getMode: function () { return this.c.mode; },
      setZeroPowerBehavior: function () {}, setTargetPosition: function (t) { this.c.tgt = Math.round(t); }, getTargetPosition: function () { return this.c.tgt; },
      raw: function () { return this.name in i4 ? S.enc[i4[this.name]] : 0; },
      getCurrentPosition: function () { return Math.round((this.raw() - this.c.zero) * this.sign()); },
      sign: function () { return this.c.dir * (/^left/.test(this.name) ? -1 : 1); },
      getVelocity: function () { return (S.vel[this.name] || 0) * (this.name in i4 ? this.sign() : 1); },
      setVelocity: function (v) { this.c.vel = +v || 0; },
      isBusy: function () { return this.c.mode === 'RUN_TO_POSITION' && Math.abs(this.c.tgt - this.getCurrentPosition()) > 12; },
      setVelocityPIDFCoefficients: function (p, i, d, f) { this.c.kp = +p; this.c.kf = +f; }, setPositionPIDFCoefficients: function (p) { this.c.pkp = +p; }, setPIDFCoefficients: function (mode, c) { if (c) { this.c.kp = +c.p; this.c.kf = +c.f; } }
    };
    var imu = { initialize: function () {}, resetYaw: function () { yaw0 = S.yaw; }, getRobotYawPitchRollAngles: function () { return { getYaw: function (u) { var y = ((S.yaw - yaw0) % 360 + 540) % 360 - 180; return u === 'RADIANS' ? y * Math.PI / 180 : y; }, getPitch: function () { return 0; }, getRoll: function () { return 0; } }; } };
    var color = { getDistance: function (u) { return u === 'CM' ? S.color.d * 2.54 : u === 'MM' ? S.color.d * 25.4 : S.color.d; }, red: function () { return S.color.r; }, green: function () { return S.color.g; }, blue: function () { return S.color.b; }, alpha: function () { return S.color.r + S.color.g + S.color.b; } };
    var vision = { getDetections: function () { var l = S.tags.slice(); l.size = function () { return this.length; }; l.get = function (i) { return this[i]; }; return l; } };
    var hardwareMap = { get: function (type, name) {
      if (name === undefined) name = type;
      if (name === 'imu') return imu; if (/color|range/i.test(name)) return color; if (/vision|webcam|camera|april/i.test(name)) return vision;
      if (/^(leftFront|rightFront|leftBack|rightBack|shooter|intake|feeder)$/.test(name)) return new Motor(name);
      throw new Error('No hardware named "' + name + '". Names: leftFront, rightFront, leftBack, rightBack, shooter, intake, feeder, imu, color, webcam.');
    } };
    var telemetry = { addData: function (k, v) { tel.push(k + ': ' + (v === undefined ? '' : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)); return this; }, addLine: function (l) { tel.push(String(l || '')); return this; }, update: function () { out.tel = tel; tel = []; } };
    var gamepad1 = S.pad;
    async function sleep(ms) { var end = S.t + ms / 1000; do { await nextTick(); } while (S.t < end && !stopped); }
    async function idle() { await nextTick(); }
    async function waitForStart() { while (!started) await nextTick(); }
    function opModeIsActive() { return started && !stopped; }
    function getRuntime() { return S.t; }
    function ElapsedTime() { var t0 = S.t; return { reset: function () { t0 = S.t; }, seconds: function () { return S.t - t0; }, milliseconds: function () { return (S.t - t0) * 1000; } }; }
    var robot = {
      setPose: function (x, y, h) { out.pose = [x, y, h]; }, getPose: function () { return S.pose; }, getPieces: function () { return S.held; },
      follow: async function (pts) { out.follow = pts; followDone = false; while (!followDone && !stopped) await nextTick(); }
    };
    class LinearOpMode {}
    class OpMode {}
    var api = { LinearOpMode: LinearOpMode, OpMode: OpMode, hardwareMap: hardwareMap, telemetry: telemetry, gamepad1: gamepad1, sleep: sleep, idle: idle, waitForStart: waitForStart, opModeIsActive: opModeIsActive, getRuntime: getRuntime, ElapsedTime: ElapsedTime, robot: robot,
      DcMotor: Object.assign(function () {}, { RunMode: en('RUN_WITHOUT_ENCODER RUN_USING_ENCODER RUN_TO_POSITION STOP_AND_RESET_ENCODER'), ZeroPowerBehavior: en('BRAKE FLOAT'), RunType: {} }), DcMotorEx: function () {}, CRServo: function () {}, Servo: function () {}, IMU: function () {}, ColorRangeSensor: function () {}, AprilTagProcessor: function () {},
      DcMotorSimple: { Direction: en('FORWARD REVERSE') }, AngleUnit: en('DEGREES RADIANS'), DistanceUnit: en('INCH CM MM'), Range: { clip: function (v, a, b) { return Math.max(a, Math.min(b, v)); } },
      PIDFCoefficients: function (p, i, d, f) { this.p = p; this.i = i; this.d = d; this.f = f; } };
    String.format = function (f) { var a = [].slice.call(arguments, 1); return f.replace(/%(\.(\d+))?([dfs])/g, function (m, _, d, t) { var v = a.shift(); return t === 'f' ? (+v).toFixed(d === undefined ? 6 : +d) : String(v); }); };
    function fail(e) { send({ type: 'error', text: String(e && e.message || e) }); }
    self.onmessage = function (ev) {
      var d = ev.data;
      if (d.type === 'load') {
        try {
          var names = Object.keys(api), Cls = new Function(names.join(','), '"use strict";\n' + d.code + '\nreturn ' + d.name + ';').apply(null, names.map(function (n) { return api[n]; }));
          var op = new Cls();
          (async function () {
            if (typeof op.runOpMode === 'function') await op.runOpMode();
            else { if (op.init) await op.init(); while (!started) await nextTick(); if (op.start) await op.start(); while (!stopped) { await op.loop(); await nextTick(); } }
            setTimeout(function () { send({ type: 'out', o: out }); send({ type: 'done' }); }, 0);
          })().catch(fail);
          setTimeout(function () { send({ type: 'ready' }); }, 0);
        } catch (e) { fail(e); }
      } else if (d.type === 'tick') {
        var pad = d.s.pad; Object.assign(S, d.s); if (!started) yaw0 = out.pose ? +out.pose[2] : S.yaw;   // the IMU reads zero where the robot starts
        S.pad = gamepad1; Object.assign(gamepad1, pad); started = true; if (d.s.followed) followDone = true;
        var w = wake; wake = null; if (w) w();
        setTimeout(function () { send({ type: 'out', o: out }); out.pose = null; out.follow = null; }, 0);
      }
    };
  }

  /* ---------- Java subset to JavaScript ---------- */
  var TYPES = '(?:double|float|int|long|boolean|String|var|DcMotorEx|DcMotorSimple|DcMotor|CRServo|Servo|IMU|ColorRangeSensor|ColorSensor|DistanceSensor|AprilTagProcessor|AprilTagDetection|ElapsedTime|YawPitchRollAngles|PIDFCoefficients|List<[\\w<>]+>)';
  function matchBrace(s, i, open, close) { var d = 0; for (; i < s.length; i++) { if (s[i] === open) d++; else if (s[i] === close && !--d) return i; } return -1; }
  function translate(src) {
    var s = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"])\/\/.*$/gm, '$1');
    var m = s.match(/\bclass\s+([A-Za-z_]\w*)/); if (!m) throw new Error('Write a class that extends LinearOpMode or OpMode.');
    var name = m[1], java = /\bvoid\b|\b(double|int|boolean)\s+\w/.test(s);
    var auto = /@Autonomous\b/.test(s);
    s = s.replace(/^\s*(package|import)\s.*$/gm, '').replace(/@\w+(\s*\([^)]*\))?/g, '');
    if (java) {
      s = s.replace(/\b(public|private|protected|final|static)\s+/g, '').replace(/\)\s*throws\s+[\w, ]+\{/g, ') {').replace(/(\d)[fFL]\b/g, '$1').replace(/\.class\b/g, '');
      s = s.replace(/\(\s*(?:int|long)\s*\)\s*\(/g, 'Math.trunc(').replace(/\(\s*(?:int|long)\s*\)\s*([\w.]+(\([^()]*\))?)/g, 'Math.trunc($1)').replace(/\(\s*(?:double|float)\s*\)/g, '');
      /* methods */
      var methods = [], mre = new RegExp('(?:\\bvoid|\\b' + TYPES + ')\\s+(\\w+)\\s*\\(([^()]*)\\)\\s*\\{', 'g');
      s = s.replace(mre, function (all, fn, args) { methods.push(fn); return 'async ' + fn + '(' + args.split(',').map(function (a) { return a.trim().split(/\s+/).pop(); }).join(', ') + ') {'; });
      /* fields live outside the class, so methods can use them by bare name */
      var at = s.indexOf('{', s.indexOf('class ' + name)), end = matchBrace(s, at, '{', '}'), body = s.slice(at + 1, end), fields = [], depth = 0, keep = '', line = '';
      for (var i = 0; i < body.length; i++) {
        var ch = body[i]; if (ch === '{') depth++; line += ch;
        if (ch === '}') depth--;
        if (!depth && (ch === ';' || ch === '}')) { if (ch === ';') fields.push(line.trim()); else keep += line; line = ''; }
      }
      s = s.slice(0, at + 1) + keep + line + s.slice(end);
      var decl = new RegExp('(^|[;{}(]\\s*)' + TYPES + '(?:\\s*\\[\\])?\\s+(?=[A-Za-z_]\\w*\\s*[=;,:])', 'gm');
      s = s.replace(decl, '$1let '); s = fields.map(function (f) { return f.replace(decl, '$1let '); }).join('\n') + '\n' + s;
      s = s.replace(/\bfor\s*\(\s*let\s+(\w+)\s*:/g, 'for (let $1 of');
      methods.forEach(function (fn) { if (fn === 'runOpMode' || fn === 'init' || fn === 'loop' || fn === 'start' || fn === 'stop') return; s = s.replace(new RegExp('(^|[^.\\w])(?<!async )' + fn + '\\s*\\(', 'g'), '$1(await this.' + fn + ')(').replace(new RegExp('\\(await this\\.' + fn + '\\)\\(([^;]*)\\)\\s*;', 'g'), 'await this.' + fn + '($1);'); });
    }
    s = s.replace(/(^|[^.\w])(?<!await )(?<!function )(sleep|waitForStart|idle)\s*\(/g, '$1await $2(').replace(/(?<!await )\brobot\.follow\s*\(/g, 'await robot.follow(').replace(/async (await )/g, 'async ');
    /* every waiting loop gives the simulator a turn */
    var re = /\bwhile\s*\(/g, hit;
    while ((hit = re.exec(s))) {
      var p = s.indexOf('(', hit.index), pe = matchBrace(s, p, '(', ')'); if (pe < 0) break;
      var cond = s.slice(p, pe); if (!/opModeIsActive|opModeInInit|isBusy|getRuntime|seconds|milliseconds|isStarted|isStopRequested|gamepad/.test(cond)) continue;
      var j = pe + 1; while (/\s/.test(s[j])) j++;
      if (s[j] === ';') s = s.slice(0, j) + '{ await idle(); }' + s.slice(j + 1);
      else if (s[j] === '{') { var e = matchBrace(s, j, '{', '}'); s = s.slice(0, e) + ' await idle(); ' + s.slice(e); }
      else { var sc = s.indexOf(';', j); s = s.slice(0, j) + '{ ' + s.slice(j, sc + 1) + ' await idle(); }' + s.slice(sc + 1); }
    }
    return { code: s, name: name, auto: auto };
  }

  /* ---------- running a program against the match ---------- */
  var W = null, run = null;
  function status(t, bad) { var e = $('cd-msg'); e.textContent = t; e.className = bad ? 'bad' : ''; var b = $('lc-s'); if (b) b.textContent = t; }
  function kill() { if (W) { W.terminate(); W = null; } if (run) { clearInterval(run.dog); run = null; } Lab.driver = null; }
  Lab.stops.push(kill);
  function tags(G, r) {
    var cam = r.b.back ? r.a + Math.PI : r.a, out = [], list = [];
    ['red', 'blue'].forEach(function (t, i) { var h = G.hives[t], p = X.ai.cellPos(h, h.up); list.push({ id: i + 1, x: p.x, y: p.y, name: t + ' HIVE cell' }); });
    X.FL.forEach(function (f, i) { list.push({ id: i + 3, x: f.x, y: f.y, name: 'FLOWER ' + (i + 1) }); });
    list.forEach(function (t) {
      var dx = t.x - r.x, dy = t.y - r.y, d = Math.hypot(dx, dy), br = Math.atan2(Math.sin(Math.atan2(dy, dx) - cam), Math.cos(Math.atan2(dy, dx) - cam)); if (d > 100 || Math.abs(br) > .61) return;
      var n = function (k) { return (Math.random() - .5) * k; };
      out.push({ id: t.id, metadata: { name: t.name }, ftcPose: { range: d + n(d * .03), bearing: -br * 180 / Math.PI + n(1.5), x: -Math.sin(br) * d, y: Math.cos(br) * d, yaw: 0 } });
    });
    return out;
  }
  function sensors(G, r) {
    var tpi = 537.7 * 312 / (r.b.drpm || 312) / (Math.PI * (r.b.wheelSize || 3.5)) / (r.b.gear || 1), enc = (r.encPos || [0, 0, 0, 0]).map(function (v) { return v * tpi; });
    var vel = {}; ['leftFront', 'rightFront', 'leftBack', 'rightBack'].forEach(function (n, i) { vel[n] = (r.enc ? r.enc[i] : 0) * tpi; }); vel.shooter = r.fv / r.s.vel * 2800;
    var c = Math.cos(r.a), s = Math.sin(r.a), near = 10, type = null;
    G.balls.forEach(function (b) { var dx = b.x - r.x, dy = b.y - r.y, lx = dx * c + dy * s - r.hl, ly = -dx * s + dy * c; if (Math.abs(ly) < r.b.iw / 2 && lx > -1 && lx < near && (b.z || 0) < 5) { near = Math.max(0, lx); type = b.t; } });
    var col = type || r.held[r.held.length - 1], rgb = col === 'r' ? [900, 180, 160] : col === 'b' ? [150, 280, 900] : col === 'p' ? [900, 800, 150] : [60, 60, 60];
    run.tags.push(tags(G, r)); if (run.tags.length > 7) run.tags.shift();   // about 100 ms of camera delay
    var I = run.pad, followed = run.followed; run.followed = false;
    return { t: G.t, enc: enc, vel: vel, yaw: -r.a * 180 / Math.PI, color: { d: near, r: rgb[0], g: rgb[1], b: rgb[2] }, tags: run.tags[0], held: r.held.length, followed: followed,
      pose: { x: r.x, y: r.y, h: -r.a * 180 / Math.PI },
      pad: { left_stick_x: I.st, left_stick_y: -I.fw, right_stick_x: I.rt, right_trigger: I.fire ? 1 : 0, right_bumper: !!I.fire, left_bumper: !!I.slow, a: !!I.fire, b: !!I.slow, x: false, y: false } };
  }
  /* motor commands become the drive inputs the physics understands */
  function drive(r) {
    var I = window.bbInput.read(0); run.pad = I;
    if (run.follow) { var o = run.follow(r); if (!o.fw && !o.st && !o.rt) { run.follow = null; run.followed = true; } return o; }
    var m = run.out.m || {}, names = ['leftFront', 'rightFront', 'leftBack', 'rightBack'], tpi = 537.7 * 312 / (r.b.drpm || 312) / (Math.PI * (r.b.wheelSize || 3.5)) / (r.b.gear || 1), maxT = r.s.vfree * tpi;
    var p = names.map(function (n, i) {
      var k = m[n]; if (!k) return 0;
      var sign = k.dir * (i % 2 ? 1 : -1), pos = ((r.encPos ? r.encPos[i] * tpi : 0) - k.zero) * sign, vel = (r.enc ? r.enc[i] * tpi : 0) * sign, out = k.p;
      if (k.mode === 'STOP_AND_RESET_ENCODER') out = 0;
      else if (k.mode === 'RUN_TO_POSITION') { var lim = Math.abs(k.p); out = Math.max(-lim, Math.min(lim, (k.tgt - pos) * (k.pkp ? k.pkp / 1000 : .005))); }
      else if (k.vel != null) out = k.vel / maxT + (k.vel - vel) / maxT * (k.kp != null ? k.kp / 10 : .6);
      else if (k.mode === 'RUN_USING_ENCODER') out = k.p + (k.p * maxT * .9 - vel) / maxT * .3;
      return Math.max(-1, Math.min(1, out)) * sign;
    });
    var sh = m.shooter; if (sh) r.b.flySet = Math.max(0, Math.min(1, sh.vel != null ? sh.vel / 2800 : sh.p * sh.dir));
    if (sh && !(m.feeder && m.feeder.p > 0)) { r.vT = r.s.vel * r.b.flySet; r.vTT = X.G.t + .1; }
    r.intakeOff = !!m.intake && !(m.intake.p * m.intake.dir > 0);
    return { fw: (p[0] + p[1] + p[2] + p[3]) / 4, st: (p[0] - p[1] - p[2] + p[3]) / 4, rt: (p[0] - p[1] + p[2] - p[3]) / 4, fire: !!(m.feeder && m.feeder.p > 0) };
  }
  Lab.code = {
    translate: translate,
    load: function (t) { $('cd-src').value = t; Lab.store('bb-code', t); },
    stop: kill,
    run: function () {
      var src = $('cd-src').value, t; Lab.store('bb-code', src);
      try { t = translate(src); } catch (e) { status(e.message, true); return; }
      var build = X.mkBuild(window.bbCore.build); build.dt = 'mecanum'; build.strafe = build.strafe || .82;
      Lab.start('free', { lab: true, build: build, assist: false, label: 'OpMode: ' + t.name });
      var bar = Lab.bar('<b id="lc-s">Starting</b><pre id="lc-tel" aria-live="polite"></pre><button type="button" data-lc="stop">Stop OpMode</button><button type="button" data-lc="edit">Edit code</button>');
      bar.onclick = function (e) { var k = e.target.dataset.lc; if (k === 'stop') { kill(); status('Stopped'); } else if (k === 'edit') { X.toMenu(); X.showView('lab'); $('app').scrollIntoView(); } };
      var url = URL.createObjectURL(new Blob(['(' + workerMain + ')()'], { type: 'text/javascript' }));
      W = new Worker(url); URL.revokeObjectURL(url);
      run = { out: { m: {} }, ready: false, waiting: 0, tags: [], pad: {}, follow: null, followed: false, auto: t.auto, t0: 0 };
      run.dog = setInterval(function () { if (run && run.waiting && performance.now() - run.waiting > 2500) { kill(); status('The program stopped responding. A loop without opModeIsActive(), sleep() or idle() in it never lets the robot move.', true); } }, 500);
      W.onerror = function (e) { e.preventDefault(); var x = e.message; kill(); status(x, true); };
      W.onmessage = function (ev) {
        var d = ev.data; if (!run) return;
        if (d.type === 'ready') { run.ready = true; status('Running ' + t.name); }
        else if (d.type === 'error') { kill(); status(d.text, true); }
        else if (d.type === 'done') { kill(); status(t.name + ' finished'); }
        else if (d.type === 'out') {
          run.waiting = 0; run.out = d.o; var r = X.G.me;
          if (d.o.pose) { r.x = Math.max(9, Math.min(135, +d.o.pose[0] || 72)); r.y = Math.max(9, Math.min(135, +d.o.pose[1] || 72)); r.a = -(+d.o.pose[2] || 0) * Math.PI / 180; r.vx = r.vy = r.w = 0; }
          if (d.o.follow) run.follow = Lab.path.follower(d.o.follow.slice(0, 2000).map(function (p) { return { x: +p[0], y: +p[1], h: +p[2] || 0 }; }));
          var el = $('lc-tel'); if (el) el.textContent = (d.o.tel || []).slice(0, 12).join('\n');
        }
      };
      W.postMessage({ type: 'load', code: t.code, name: t.name });
      Lab.driver = drive;
    }
  };
  Lab.steps.push(function () {
    if (!W || !run || !run.ready || run.waiting) return;
    var G = X.G; if (run.auto && G.t > 30) { kill(); status('Autonomous period over (30 s)'); return; }
    run.waiting = performance.now(); W.postMessage({ type: 'tick', s: sensors(G, G.me) });
  });

  var HEAD = 'DcMotorEx lf, rf, lb, rb;\n\n    void setup() {\n        lf = hardwareMap.get(DcMotorEx.class, "leftFront");\n        rf = hardwareMap.get(DcMotorEx.class, "rightFront");\n        lb = hardwareMap.get(DcMotorEx.class, "leftBack");\n        rb = hardwareMap.get(DcMotorEx.class, "rightBack");\n        lf.setDirection(DcMotorSimple.Direction.REVERSE); // left side faces the other way\n        lb.setDirection(DcMotorSimple.Direction.REVERSE);\n    }\n\n    void drive(double y, double x, double turn) {\n        lf.setPower(y + x + turn);\n        rf.setPower(y - x - turn);\n        lb.setPower(y - x + turn);\n        rb.setPower(y + x - turn);\n    }';
  var SAMPLES = {
    teleop: '@TeleOp(name = "Mecanum drive")\npublic class MecanumTeleOp extends LinearOpMode {\n    ' + HEAD + '\n\n    public void runOpMode() {\n        setup();\n        DcMotorEx shooter = hardwareMap.get(DcMotorEx.class, "shooter");\n        CRServo feeder = hardwareMap.get(CRServo.class, "feeder");\n        waitForStart();\n        while (opModeIsActive()) {\n            drive(-gamepad1.left_stick_y, gamepad1.left_stick_x, gamepad1.right_stick_x);\n            shooter.setPower(0.62);\n            feeder.setPower(gamepad1.right_bumper ? 1 : 0); // Space or right trigger\n            telemetry.addData("Flywheel", shooter.getVelocity());\n            telemetry.update();\n        }\n    }\n}\n',
    auto: '@Autonomous(name = "Encoder drive")\npublic class EncoderAuto extends LinearOpMode {\n    ' + HEAD + '\n\n    public void runOpMode() {\n        setup();\n        lf.setMode(DcMotor.RunMode.STOP_AND_RESET_ENCODER);\n        waitForStart();\n        lf.setMode(DcMotor.RunMode.RUN_USING_ENCODER);\n        while (opModeIsActive() && lf.getCurrentPosition() < 1500) {\n            drive(0.5, 0, 0);\n        }\n        drive(0, 0, 0);\n        sleep(500);\n        drive(0, 0, 0.3);\n        sleep(900);\n        drive(0, 0, 0);\n        IMU imu = hardwareMap.get(IMU.class, "imu");\n        telemetry.addData("Heading", imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES));\n        telemetry.update();\n    }\n}\n',
    tag: '@TeleOp(name = "Turn to tag")\nclass TagAim extends LinearOpMode {\n  async runOpMode() {\n    const m = n => hardwareMap.get(DcMotorEx, n);\n    const lf = m("leftFront"), rf = m("rightFront"), lb = m("leftBack"), rb = m("rightBack");\n    lf.setDirection("REVERSE"); lb.setDirection("REVERSE");\n    const cam = hardwareMap.get(AprilTagProcessor, "webcam");\n    await waitForStart();\n    while (opModeIsActive()) {\n      const tag = cam.getDetections()[0];\n      const turn = tag ? Range.clip(-tag.ftcPose.bearing * 0.02, -0.4, 0.4) : 0.25;\n      lf.setPower(turn); lb.setPower(turn); rf.setPower(-turn); rb.setPower(-turn);\n      telemetry.addData("Tag", tag ? tag.metadata.name + " " + tag.ftcPose.range.toFixed(0) + " in" : "searching");\n      telemetry.update();\n    }\n  }\n}\n'
  };
  Lab.code.samples = SAMPLES;
  $('cd-src').value = Lab.store('bb-code') || SAMPLES.teleop;
  $('cd-sample').addEventListener('change', function () { if (SAMPLES[this.value]) Lab.code.load(SAMPLES[this.value]); this.value = ''; });
  $('cd-run').addEventListener('click', function () { Lab.code.run(); });
  $('cd-src').addEventListener('keydown', function (e) { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); this.setRangeText('    ', this.selectionStart, this.selectionEnd, 'end'); } else if (e.key === 'Escape') this.blur(); });
})();
