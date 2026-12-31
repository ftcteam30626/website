/* BioBuzz Simulator physics core.
   Rigid bodies in a 2D plan view (inches, seconds, pounds-force), integrated at 240 Hz.
   - Drivetrains are modelled wheel by wheel: a DC-motor torque-speed line, a battery that sags under load,
     and a friction-circle traction limit per wheel (mecanum wheels push along their 45 degree roller axle).
   - Robots are oriented boxes with mass and rotational inertia. Contacts are found with the separating axis
     test, clipped to a two-point manifold and solved with sequential impulses (restitution and Coulomb friction).
   - Static scenery (field walls, FLOWER bases, HIVE rails) is part of the same solver, so pushing, pinning,
     spinning out and wall slams all come from the same equations.
   Motor numbers: goBILDA 5203 series, 24.3 kg-cm stall torque and 9.2 A stall current at 312 rpm, 12 V. */
(function (root) {
  'use strict';
  var G_ACC = 386.09, SQ2 = Math.SQRT2;
  var SUB = 1 / 240;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- drivetrain ---------- */
  /* local frame: x forward, y to the robot's right, positive spin turns x toward y (clockwise on screen) */
  function wheelLayout(r) {
    var t = r.ph.turn || 1, hl = r.hl * .78 / t, hw = r.hw * .9 / t;   // a calibrated turn rate moves the effective wheel positions
    if (r.ph.kind === 'mecanum') return [{ x: hl, y: -hw, s: 1, m: [1, 1, 1] }, { x: hl, y: hw, s: -1, m: [1, -1, -1] }, { x: -hl, y: -hw, s: -1, m: [1, -1, 1] }, { x: -hl, y: hw, s: 1, m: [1, 1, -1] }];
    if (r.ph.kind === 'tank') return [{ x: hl, y: -hw, side: -1 }, { x: hl, y: hw, side: 1 }, { x: -hl, y: -hw, side: -1 }, { x: -hl, y: hw, side: 1 }, { x: 0, y: -hw, side: -1 }, { x: 0, y: hw, side: 1 }];
    return [{ x: hl, y: -hw }, { x: hl, y: hw }, { x: -hl, y: -hw }, { x: -hl, y: hw }];
  }

  function initRobot(r, spec) {
    /* spec: { mass (lb), kind, vfree (in/s rim speed at 12 V), fstall (lbf per wheel, along the wheel), mu, istall, wheelR } */
    r.ph = spec; r.m = spec.mass / G_ACC; r.I = r.m * (r.hl * r.hl * 4 + r.hw * r.hw * 4) / 12 * 1.12;
    r.w = r.w || 0; r.vx = r.vx || 0; r.vy = r.vy || 0; r.cmd = { fw: 0, st: 0, rt: 0, k: 1 }; r.wheels = wheelLayout(r);
    r.steer = [0, 0, 0, 0]; r.amps = 0; r.contact = 0; r.slip = 0; r.wheelV = [0, 0, 0, 0];
    return r;
  }

  /* apply the drive forces for one sub-step; returns nothing, changes r.vx r.vy r.w and r.amps */
  function drive(r, dt, volt) {
    var ph = r.ph, c = Math.cos(r.a), s = Math.sin(r.a), k = r.cmd.k;
    var fw = r.cmd.fw * k, st = r.cmd.st * k, rt = r.cmd.rt * k;
    var vlx = r.vx * c + r.vy * s, vly = -r.vx * s + r.vy * c;          // world -> local velocity
    var Vs = clamp(volt / 12, .25, 1.1), N = r.m * G_ACC / r.wheels.length * (ph.nShare || 1), muN = ph.mu * N;
    var Fx = 0, Fy = 0, T = 0, amps = 0, i, wh, n = r.wheels.length, cm, fa, fl, vcx, vcy, cap, mag;
    var Vf = ph.vfree, Fs = ph.fstall * ph.eta;
    /* weight transfer: each wheel carries more or less than a quarter as the robot accelerates, brakes or turns, and as the centre of mass moves */
    var cx = r.comX || 0, cy = r.comY || 0, hgt = r.comH || 6;
    function load(w) { var hx = Math.max(4, r.hl * .78), hy = Math.max(4, r.hw * .9); return clamp(1 + (w.x / hx) * (cx / hx - (r.ax || 0) * hgt / (G_ACC * hx)) + (w.y / hy) * (cy / hy - (r.ay || 0) * hgt / (G_ACC * hy)), .15, 1.85); }
    if (!r.enc) { r.enc = [0, 0, 0, 0]; r.encPos = [0, 0, 0, 0]; }
    if (ph.kind === 'mecanum') {
      st *= (ph.strafeEff || 1); var raw = [fw + st + rt, fw - st - rt, fw - st + rt, fw + st - rt], mx = Math.max(1, Math.abs(raw[0]), Math.abs(raw[1]), Math.abs(raw[2]), Math.abs(raw[3]));
      for (i = 0; i < 4; i++) {
        wh = r.wheels[i]; cm = raw[i] / mx;
        vcx = vlx - r.w * wh.y; vcy = vly + r.w * wh.x;
        var ux = 1 / SQ2, uy = wh.s / SQ2, vax = vcx * ux + vcy * uy, wr = SQ2 * vax;            // rim speed implied by the robot's motion
        var err = cm * Vs - wr / Vf, fd = Fs * err;                                                // force along the wheel, from the motor line
        var f = SQ2 * fd; cap = muN * load(wh); if (Math.abs(f) > cap) { r.slip = Math.max(r.slip, Math.abs(f) / cap - 1); f = (f > 0 ? cap : -cap) * .9; }   // a sliding wheel grips less than a gripping one
        r.enc[i] = wr + (fd - f / SQ2) / Fs * Vf; r.encPos[i] += r.enc[i] * dt;   // the encoder reads wheel spin, including slip
        amps += clamp(Math.abs(err), 0, 1.2) * ph.istall;
        var gx = f * ux, gy = f * uy; Fx += gx; Fy += gy; T += (wh.x - cx) * gy - (wh.y - cy) * gx;
        r.wheelV[i] = wr;
        /* rollers are not frictionless: a little drag across the roller axle */
        var ox = -uy, oy = ux, vo = vcx * ox + vcy * oy, fo = -clamp(vo * ph.rollerDrag * N, -muN * .12, muN * .12);
        Fx += fo * ox; Fy += fo * oy; T += wh.x * fo * oy - wh.y * fo * ox;
      }
    } else if (ph.kind === 'tank') {
      var L = clamp(fw + rt, -1, 1), Rr = clamp(fw - rt, -1, 1), sx = Math.max(1, Math.abs(fw + rt), Math.abs(fw - rt));
      L = (fw + rt) / sx; Rr = (fw - rt) / sx;
      for (i = 0; i < n; i++) {
        wh = r.wheels[i]; cm = wh.side < 0 ? L : Rr;
        vcx = vlx - r.w * wh.y; vcy = vly + r.w * wh.x;
        var errT = cm * Vs - vcx / Vf, fdT = Fs * errT * (4 / n);                                   // six small wheels share the same motors
        cap = muN * load(wh); var fT = clamp(fdT, -cap, cap); if (i < 4) { r.enc[i] = vcx + (fdT - fT) / Fs * Vf; r.encPos[i] += r.enc[i] * dt; }
        var latMax = Math.sqrt(Math.max(0, cap * cap - fT * fT)), fL = -clamp(vcy * muN * .5, -latMax, latMax);
        amps += clamp(Math.abs(errT), 0, 1.2) * ph.istall * 2 / n;
        if (Math.abs(fdT) > cap) r.slip = Math.max(r.slip, Math.abs(fdT) / cap - 1);
        Fx += fT; Fy += fL; T += wh.x * fL - wh.y * fT; r.wheelV[i % 4] = vcx;
      }
    } else { /* swerve */
      for (i = 0; i < 4; i++) {
        wh = r.wheels[i]; var vdx = fw * Vf * Vs - rt * Vf * Vs * (wh.y) / Math.max(4, r.hw), vdy = st * Vf * Vs + rt * Vf * Vs * (wh.x) / Math.max(4, r.hl);
        var tgt = Math.hypot(vdx, vdy) > .5 ? Math.atan2(vdy, vdx) : r.steer[i], dphi = Math.atan2(Math.sin(tgt - r.steer[i]), Math.cos(tgt - r.steer[i]));
        if (Math.abs(dphi) > Math.PI / 2 + .05) { tgt += Math.PI; dphi = Math.atan2(Math.sin(tgt - r.steer[i]), Math.cos(tgt - r.steer[i])); }
        r.steer[i] += clamp(dphi, -ph.steerRate * dt, ph.steerRate * dt);
        var dx = Math.cos(r.steer[i]), dy = Math.sin(r.steer[i]), mis = Math.max(0, Math.cos(dphi));
        vcx = vlx - r.w * wh.y; vcy = vly + r.w * wh.x;
        var along = vcx * dx + vcy * dy, lat = -vcx * dy + vcy * dx, want = (vdx * dx + vdy * dy) * mis, errS = want / Vf - along / Vf;
        var fdS = Fs * errS, fS = clamp(fdS, -muN, muN), latM = Math.sqrt(Math.max(0, muN * muN - fS * fS)), fLs = -clamp(lat * muN * .6, -latM, latM);
        amps += clamp(Math.abs(errS), 0, 1.2) * ph.istall * 1.05;
        var gx2 = fS * dx - fLs * dy, gy2 = fS * dy + fLs * dx; Fx += gx2; Fy += gy2; T += wh.x * gy2 - wh.y * gx2; r.wheelV[i] = along;
      }
    }
    /* rolling resistance and wheel scrub */
    var rr = ph.crr * r.m * G_ACC; mag = Math.hypot(vlx, vly);
    if (mag > .05) { var rf = Math.min(rr, mag * r.m / dt * .5); Fx -= rf * vlx / mag; Fy -= rf * vly / mag; }
    T -= clamp(r.w, -9, 9) * ph.scrub * r.I;
    /* local force -> world */
    var wx = Fx * c - Fy * s, wy = Fx * s + Fy * c;
    r.ax = (r.ax || 0) * .9 + Fx / r.m * .1; r.ay = (r.ay || 0) * .9 + Fy / r.m * .1;
    r.vx += wx / r.m * dt; r.vy += wy / r.m * dt; r.w += T / r.I * dt; r.amps = amps;
  }

  /* ---------- geometry ---------- */
  function verts(r) {
    var c = Math.cos(r.a), s = Math.sin(r.a), hl = r.hl, hw = r.hw;
    if (r.shape) return r.shape.map(function (p) { return [r.x + c * p[0] - s * p[1], r.y + s * p[0] + c * p[1]]; });
    return [[r.x + c * hl - s * -hw, r.y + s * hl + c * -hw], [r.x + c * hl - s * hw, r.y + s * hl + c * hw], [r.x + c * -hl - s * hw, r.y + s * -hl + c * hw], [r.x + c * -hl - s * -hw, r.y + s * -hl + c * -hw]];
  }
  function polyBody(pts, kind) { var cx = 0, cy = 0, bb = [1e9, 1e9, -1e9, -1e9]; pts.forEach(function (p) { cx += p[0]; cy += p[1]; bb[0] = Math.min(bb[0], p[0]); bb[1] = Math.min(bb[1], p[1]); bb[2] = Math.max(bb[2], p[0]); bb[3] = Math.max(bb[3], p[1]); }); return { st: true, poly: pts, x: cx / pts.length, y: cy / pts.length, vx: 0, vy: 0, w: 0, m: 0, I: 0, kind: kind || 'wall', bb: bb, pts: pts }; }
  function circleBody(x, y, rad) { return { st: true, circ: rad, x: x, y: y, vx: 0, vy: 0, w: 0, m: 0, I: 0, kind: 'post' }; }
  function rectBody(x0, y0, x1, y1, kind) { return polyBody([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], kind || 'rail'); }

  function axes(P) { var out = [], i, a, b, ex, ey, l; for (i = 0; i < P.length; i++) { a = P[i]; b = P[(i + 1) % P.length]; ex = b[0] - a[0]; ey = b[1] - a[1]; l = Math.hypot(ex, ey) || 1; out.push([ey / l, -ex / l]); } return out; }
  function project(P, n) { var mn = 1e9, mx = -1e9, i, d; for (i = 0; i < P.length; i++) { d = P[i][0] * n[0] + P[i][1] * n[1]; if (d < mn) mn = d; if (d > mx) mx = d; } return [mn, mx]; }

  /* returns contacts [{x,y,d}] and a normal pointing from A to B, or null */
  function polyPoly(A, B) {
    var pa = A.pts, pb = B.pts, best = 1e9, bn = null, bref = 0, i, n, ra, rb, ov, ax = axes(pa), bx = axes(pb), swap = false;
    for (i = 0; i < ax.length + bx.length; i++) {
      n = i < ax.length ? ax[i] : bx[i - ax.length]; ra = project(pa, n); rb = project(pb, n);
      ov = Math.min(ra[1], rb[1]) - Math.max(ra[0], rb[0]); if (ov <= 0) return null;
      if (ov < best) { best = ov; bn = n; bref = i < ax.length ? 0 : 1; }
    }
    var dx = B.x - A.x, dy = B.y - A.y; if (bn[0] * dx + bn[1] * dy < 0) bn = [-bn[0], -bn[1]];
    /* reference polygon owns the axis; the other is incident */
    var ref = bref ? pb : pa, inc = bref ? pa : pb, nref = bref ? [-bn[0], -bn[1]] : bn;     // nref points out of the reference polygon
    var bi = -1, bd = -1e9; for (i = 0; i < ref.length; i++) { var a0 = ref[i], a1 = ref[(i + 1) % ref.length], ex = a1[1] - a0[1], ey = -(a1[0] - a0[0]), el = Math.hypot(ex, ey) || 1, dd = (ex * nref[0] + ey * nref[1]) / el; if (dd > bd) { bd = dd; bi = i; } }
    var r0 = ref[bi], r1 = ref[(bi + 1) % ref.length], tx = r1[0] - r0[0], ty = r1[1] - r0[1], tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    var ii = -1, id = 1e9; for (i = 0; i < inc.length; i++) { var b0 = inc[i], b1 = inc[(i + 1) % inc.length], fx = b1[1] - b0[1], fy = -(b1[0] - b0[0]), fl = Math.hypot(fx, fy) || 1, ds = (fx * nref[0] + fy * nref[1]) / fl; if (ds < id) { id = ds; ii = i; } }
    var p0 = inc[ii], p1 = inc[(ii + 1) % inc.length], seg = [[p0[0], p0[1]], [p1[0], p1[1]]];
    function clipSeg(sg, nx, ny, off) { var d0 = sg[0][0] * nx + sg[0][1] * ny - off, d1 = sg[1][0] * nx + sg[1][1] * ny - off, o = []; if (d0 <= 0) o.push(sg[0]); if (d1 <= 0) o.push(sg[1]); if (d0 * d1 < 0) { var t = d0 / (d0 - d1); o.push([sg[0][0] + t * (sg[1][0] - sg[0][0]), sg[0][1] + t * (sg[1][1] - sg[0][1])]); } return o.length >= 2 ? [o[0], o[1]] : null; }
    seg = clipSeg(seg, -tx, -ty, -(r0[0] * tx + r0[1] * ty)); if (!seg) return null;
    seg = clipSeg(seg, tx, ty, r1[0] * tx + r1[1] * ty); if (!seg) return null;
    var refOff = r0[0] * nref[0] + r0[1] * nref[1], cs = [];
    for (i = 0; i < 2; i++) { var dep = refOff - (seg[i][0] * nref[0] + seg[i][1] * nref[1]); if (dep >= -.02) cs.push({ x: seg[i][0], y: seg[i][1], d: Math.max(0, dep) }); }
    if (!cs.length) { cs.push({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, d: best }); }
    return { n: bn, c: cs, depth: best };
  }
  function polyCircle(A, Cc) {        // A polygon, Cc circle: normal points A -> circle
    var P = A.pts, best = 1e9, bi = 0, i, ax = axes(P), cx = Cc.x, cy = Cc.y, inside = true, n;
    for (i = 0; i < P.length; i++) { var d = (cx - P[i][0]) * ax[i][0] + (cy - P[i][1]) * ax[i][1]; if (d > 0) inside = false; var sep = -d; if (sep < best) { best = sep; bi = i; } }
    var a = P[bi], b = P[(bi + 1) % P.length], ex = b[0] - a[0], ey = b[1] - a[1], t = clamp(((cx - a[0]) * ex + (cy - a[1]) * ey) / (ex * ex + ey * ey), 0, 1), qx = a[0] + ex * t, qy = a[1] + ey * t;
    var dx = cx - qx, dy = cy - qy, dl = Math.hypot(dx, dy);
    if (inside) return { n: ax[bi], c: [{ x: qx, y: qy, d: best + Cc.circ }], depth: best + Cc.circ };
    if (dl >= Cc.circ) return null;
    n = dl > 1e-6 ? [dx / dl, dy / dl] : ax[bi];
    return { n: n, c: [{ x: qx, y: qy, d: Cc.circ - dl }], depth: Cc.circ - dl };
  }

  /* ---------- solver ---------- */
  function invM(b) { return b.st ? 0 : 1 / b.m; }
  function invI(b) { return b.st ? 0 : 1 / b.I; }
  function velAt(b, px, py) { var rx = px - b.x, ry = py - b.y; return [b.vx - b.w * ry, b.vy + b.w * rx]; }

  function solve(manifolds, dt, iters) {
    var k, it, m, j, c, A, B, n, rax, ray, rbx, rby, vr, vn, rna, rnb, kn, lam, old, tx, ty, vt, rta, rtb, kt, mu, bias, rest;
    for (k = 0; k < manifolds.length; k++) {
      m = manifolds[k]; A = m.a; B = m.b; n = m.n;
      for (j = 0; j < m.c.length; j++) {
        c = m.c[j]; c.jn = 0; c.jt = 0; rax = c.x - A.x; ray = c.y - A.y; rbx = c.x - B.x; rby = c.y - B.y;
        rna = rax * n[1] - ray * n[0]; rnb = rbx * n[1] - rby * n[0]; c.kn = invM(A) + invM(B) + rna * rna * invI(A) + rnb * rnb * invI(B);
        var tx0 = -n[1], ty0 = n[0], rta0 = rax * ty0 - ray * tx0, rtb0 = rbx * ty0 - rby * tx0; c.kt = invM(A) + invM(B) + rta0 * rta0 * invI(A) + rtb0 * rtb0 * invI(B);
        vr = velAt(B, c.x, c.y); var va = velAt(A, c.x, c.y); vn = (vr[0] - va[0]) * n[0] + (vr[1] - va[1]) * n[1];
        c.rest = vn < -6 ? m.e : 0; c.vn0 = vn; c.bias = .22 / dt * Math.max(0, c.d - .03);
        if (c.bias > 25) c.bias = 25;
      }
    }
    for (it = 0; it < iters; it++) {
      for (k = 0; k < manifolds.length; k++) {
        m = manifolds[k]; A = m.a; B = m.b; n = m.n; tx = -n[1]; ty = n[0]; mu = m.mu;
        for (j = 0; j < m.c.length; j++) {
          c = m.c[j]; rax = c.x - A.x; ray = c.y - A.y; rbx = c.x - B.x; rby = c.y - B.y;
          var vb = velAt(B, c.x, c.y), va2 = velAt(A, c.x, c.y), rvx = vb[0] - va2[0], rvy = vb[1] - va2[1];
          /* friction first */
          vt = rvx * tx + rvy * ty; lam = -vt / c.kt; old = c.jt; c.jt = clamp(old + lam, -mu * c.jn, mu * c.jn); lam = c.jt - old;
          var px = tx * lam, py = ty * lam; A.vx -= px * invM(A); A.vy -= py * invM(A); A.w -= (rax * py - ray * px) * invI(A); B.vx += px * invM(B); B.vy += py * invM(B); B.w += (rbx * py - rby * px) * invI(B);
          vb = velAt(B, c.x, c.y); va2 = velAt(A, c.x, c.y); rvx = vb[0] - va2[0]; rvy = vb[1] - va2[1]; vn = rvx * n[0] + rvy * n[1];
          lam = -(vn + c.rest * c.vn0 - c.bias * 0) / c.kn; /* bias applied as a velocity push below */
          var tgt = -(c.rest * c.vn0) + c.bias; lam = (tgt - vn) / c.kn; old = c.jn; c.jn = Math.max(0, old + lam); lam = c.jn - old;
          px = n[0] * lam; py = n[1] * lam; A.vx -= px * invM(A); A.vy -= py * invM(A); A.w -= (rax * py - ray * px) * invI(A); B.vx += px * invM(B); B.vy += py * invM(B); B.w += (rbx * py - rby * px) * invI(B);
        }
      }
    }
    for (k = 0; k < manifolds.length; k++) { m = manifolds[k]; m.imp = 0; m.vimp = 0; for (j = 0; j < m.c.length; j++) { m.imp += m.c[j].jn; if (-m.c[j].vn0 > m.vimp) m.vimp = -m.c[j].vn0; } }
  }

  /* ---------- world step ---------- */
  function statics(env) {
    var F = env.F, big = 400, out = [];
    out.push(rectBody(-big, -big, 0, F + big, 'wall'), rectBody(F, -big, F + big, F + big, 'wall'), rectBody(-big, -big, F + big, 0, 'wall'), rectBody(-big, F, F + big, F + big, 'wall'));
    (env.posts || []).forEach(function (p) { out.push(circleBody(p.x, p.y, p.r)); });
    (env.rails || []).forEach(function (q) { out.push(rectBody(q[0], q[1], q[0] + q[2], q[1] + q[3], 'rail')); });
    return out;
  }

  function step(robots, dt, env) {
    var n = Math.max(1, Math.min(10, Math.ceil(dt / SUB))), h = dt / n, st, i, j, a, b, evs = [], stat = env._st || (env._st = statics(env)), man, mm;
    robots.forEach(function (r) { r.slip = 0; r.contact = 0; });
    var ampSum = {};
    for (st = 0; st < n; st++) {
      for (i = 0; i < robots.length; i++) {
        a = robots[i]; if (a.frozen) { a.vx = a.vy = a.w = 0; continue; }
        drive(a, h, a.volt || 12.6);
      }
      for (i = 0; i < robots.length; i++) { a = robots[i]; if (a.frozen) continue; a.x += a.vx * h; a.y += a.vy * h; a.a += a.w * h; }
      /* contacts */
      man = [];
      for (i = 0; i < robots.length; i++) { robots[i].pts = verts(robots[i]); robots[i].st = false; }
            for (i = 0; i < robots.length; i++) {
        a = robots[i];
        for (j = 0; j < stat.length; j++) {
          b = stat[j]; if (b.circ ? (Math.hypot(a.x - b.x, a.y - b.y) > a.rad + b.circ + 2) : (a.x + a.rad < b.bb[0] - 1 || a.x - a.rad > b.bb[2] + 1 || a.y + a.rad < b.bb[1] - 1 || a.y - a.rad > b.bb[3] + 1)) continue;
          mm = b.circ ? polyCircle(a, b) : polyPoly(a, b);
          if (mm) man.push({ a: a, b: b, n: mm.n, c: mm.c, e: env.eWall, mu: env.muWall, depth: mm.depth });
        }
        /* optional keep-out half field in autonomous */
        if (a.bx) { var vx = a.pts.map(function (p) { return p[0]; }), lo = Math.min.apply(null, vx), hi = Math.max.apply(null, vx);
          if (a.bx[0] != null && lo < a.bx[0]) { var wl = rectBody(a.bx[0] - 400, -400, a.bx[0], env.F + 400, 'wall'); wl.pts = wl.poly; mm = polyPoly(a, wl); if (mm) man.push({ a: a, b: wl, n: mm.n, c: mm.c, e: env.eWall, mu: env.muWall, depth: mm.depth }); }
          if (a.bx[1] != null && hi > a.bx[1]) { var wr = rectBody(a.bx[1], -400, a.bx[1] + 400, env.F + 400, 'wall'); wr.pts = wr.poly; mm = polyPoly(a, wr); if (mm) man.push({ a: a, b: wr, n: mm.n, c: mm.c, e: env.eWall, mu: env.muWall, depth: mm.depth }); } }
        for (j = i + 1; j < robots.length; j++) {
          b = robots[j]; if (Math.hypot(a.x - b.x, a.y - b.y) > a.rad + b.rad + 2) continue;
          mm = polyPoly(a, b); if (mm) man.push({ a: a, b: b, n: mm.n, c: mm.c, e: env.eBot, mu: env.muBot, depth: mm.depth });
        }
      }
      if (man.length) {
        solve(man, h, 9);
        man.forEach(function (m2) {
          /* positional correction that does not add energy */
          var d = Math.max(0, m2.depth - .04), tot = invM(m2.a) + invM(m2.b); if (d > 0 && tot > 0) { var cx = m2.n[0] * d * .55 / tot, cy = m2.n[1] * d * .55 / tot; if (!m2.a.st) { m2.a.x -= cx * invM(m2.a); m2.a.y -= cy * invM(m2.a); } if (!m2.b.st) { m2.b.x += cx * invM(m2.b); m2.b.y += cy * invM(m2.b); } }
          if (m2.imp > 0) { if (m2.a.ph) { m2.a.contact += m2.imp; } if (m2.b.ph) { m2.b.contact += m2.imp; } if (env.onImpact && m2.vimp > 9) evs.push({ a: m2.a, b: m2.b, speed: m2.vimp, imp: m2.imp, wall: !m2.b.ph }); }
        });
      }
      /* battery: every motor on a robot draws from one 12 V pack with internal resistance */
      robots.forEach(function (r) { var target = (r.vOpen || 13.2) - (r.amps + (r.extraAmps || 0)) * (r.rInt || env.rInt || .11), k = 1 - Math.exp(-h / .05); r.volt = (r.volt || target) + (target - (r.volt || target)) * k; if (r.volt < 6.5) r.volt = 6.5; });
    }
    if (env.onImpact) evs.forEach(function (e) { env.onImpact(e); });
    return evs;
  }

  var api = { step: step, initRobot: initRobot, verts: verts, G: G_ACC, polyPoly: polyPoly, drive: drive };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Phys = api;
})(typeof window !== 'undefined' ? window : this);
