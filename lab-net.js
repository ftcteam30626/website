/* Online play, computer to computer over WebRTC. There is no game server: players swap invite codes by any chat app.
   Every computer runs the same simulation, guesses other players' inputs, and rewinds to fix a wrong guess (rollback). */
(function () {
  'use strict';
  var Lab = window.bbLab, X = window.bbX; if (!Lab) return;
  var $ = Lab.$, STEP = X.STEP, DELAY = 3, AHEAD = 45, PEN = ['', 'target', 't1', 't2', 't3'], CHAT = { def: 'Defending', cyc: 'Cycling', end: 'Endgame' };
  var peers = [], hostLink = null, hosting = false, joined = null, S = null, pendingPeer = null;
  function say(t, bad) { var e = $('on-msg'); e.textContent = t; e.className = bad ? 'bad' : ''; }
  function me() {
    var b = JSON.parse(JSON.stringify(window.bbCore.build)); b.num = String($('on-num').value || b.num || '0').replace(/\W/g, '').slice(0, 5) || '0';
    return { build: b, num: b.num, watch: $('on-watch').checked, rating: Lab.store('bb-elo') || 1000 };
  }
  function ok() { if (window.bbMy && window.bbMy.inspect && !window.bbMy.inspect().pass) { say('Your robot does not pass inspection. Fix it under Build robot first.', true); return false; } if (!window.RTCPeerConnection || !window.CompressionStream) { say('This browser cannot do online play. Use a current Chrome, Edge, Firefox or Safari.', true); return false; } return true; }

  /* ---------- connecting ---------- */
  function connection() { return new RTCPeerConnection({ iceServers: $('on-stun').checked ? [{ urls: 'stun:stun.l.google.com:19302' }] : [] }); }
  function gathered(pc) { return new Promise(function (res) { if (pc.iceGatheringState === 'complete') return res(); var t = setTimeout(res, 4000); pc.addEventListener('icegatheringstatechange', function () { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); }); }
  function wire(p) {
    p.dc.onmessage = function (e) { if (typeof e.data !== 'string' || e.data.length > 2e5) return; var m; try { m = JSON.parse(e.data); } catch (er) { return; } if (hosting) fromGuest(p, m); else fromHost(m); };
    p.dc.onclose = function () { lost(p); };
    p.pc.onconnectionstatechange = function () { if (/failed|closed/.test(p.pc.connectionState)) lost(p); };
  }
  function send(p, m) { if (p && p.dc && p.dc.readyState === 'open') p.dc.send(JSON.stringify(m)); }
  function broadcast(m, but) { peers.forEach(function (p) { if (p !== but) send(p, m); }); }
  function invite() {
    if (!ok()) return; hosting = true; hostLink = null;
    var p = { pc: connection(), info: null, slot: -1 }; p.dc = p.pc.createDataChannel('match'); wire(p); pendingPeer = p;
    say('Making an invite code…');
    p.pc.createOffer().then(function (o) { return p.pc.setLocalDescription(o); }).then(function () { return gathered(p.pc); }).then(function () { return Lab.pack(p.pc.localDescription); }).then(function (c) {
      $('on-out').value = c; $('on-out').hidden = false; say('Send this invite code to one player. Then paste the reply code they send back and press Connect.');
    }).catch(function (e) { say('Could not make an invite: ' + e.message, true); });
  }
  function connect() {
    var code = $('on-in').value.trim(); if (!code) { say('Paste a code first.', true); return; }
    if (hosting && pendingPeer) {
      var p = pendingPeer; Lab.unpack(code).then(function (d) { if (d.type !== 'answer') throw new Error('that is not a reply code'); return p.pc.setRemoteDescription(d); }).then(function () { pendingPeer = null; peers.push(p); $('on-in').value = ''; say('Connecting…'); }).catch(function (e) { say('That code did not work: ' + e.message, true); });
    } else {
      if (!ok()) return; hosting = false; var h = { pc: connection() };
      h.pc.ondatachannel = function (e) { h.dc = e.channel; wire(h); h.dc.onopen = function () { hostLink = h; send(h, { type: 'hello', info: me() }); say('Connected. Waiting for the host to start.'); }; };
      Lab.unpack(code).then(function (d) { if (d.type !== 'offer') throw new Error('that is not an invite code'); return h.pc.setRemoteDescription(d); }).then(function () { return h.pc.createAnswer(); }).then(function (a) { return h.pc.setLocalDescription(a); }).then(function () { return gathered(h.pc); }).then(function () { return Lab.pack(h.pc.localDescription); }).then(function (c) {
        $('on-out').value = c; $('on-out').hidden = false; $('on-in').value = ''; say('Send this reply code back to the host.');
      }).catch(function (e) { say('That code did not work: ' + e.message, true); });
    }
  }
  function cleanInfo(i) { i = i || {}; return { build: Lab.cleanBuild(i.build), num: String(i.num || '0').replace(/\W/g, '').slice(0, 5), watch: !!i.watch, rating: Math.max(100, Math.min(3000, +i.rating || 1000)) }; }
  function roster() {
    var l = peers.filter(function (p) { return p.info; }), k = 0;
    $('on-list').innerHTML = hosting ? '<li>You (host)' + ($('on-watch').checked ? ', coaching' : '') + '</li>' + l.map(function (p) { return '<li>Team ' + Lab.esc(p.info.num) + (p.info.watch ? ', watching' : ', driver ' + (++k + 1)) + '</li>'; }).join('') : '';
    $('on-start').hidden = !(hosting && l.length);
  }
  function lost(p) {
    if (p.gone) return; p.gone = true;
    var i = peers.indexOf(p); if (i > -1) peers.splice(i, 1); roster();
    if (S && hosting && p.slot > 0) { var from = S.last[p.slot] + 1; S.gone[p.slot] = from; broadcast({ type: 'gone', s: p.slot, f: from }); toast('Team ' + p.info.num + ' left'); }
    else if (S && !hosting) { toast('The host left. The match has ended.'); S.dead = true; }
    else say('A player disconnected.', true);
  }

  /* ---------- messages ---------- */
  function fromGuest(p, m) {
    if (m.type === 'hello' && !p.info) { p.info = cleanInfo(m.info); roster(); say('Team ' + p.info.num + ' joined.'); }
    else if (m.type === 'in' && S && p.slot > 0) { m.s = p.slot; if (input(m)) broadcast(m, p); }
    else if (m.type === 'chat' && CHAT[m.t] && p.info) { var c = { type: 'chat', who: p.info.num, t: m.t }; broadcast(c, p); toast(c.who + ': ' + CHAT[c.t]); }
  }
  function fromHost(m) {
    if (m.type === 'start' && m.cfg) begin(m.cfg, m.slot);
    else if (m.type === 'in' && S) input(m);
    else if (m.type === 'chat' && CHAT[m.t]) toast(String(m.who).slice(0, 5) + ': ' + CHAT[m.t]);
    else if (m.type === 'gone' && S) S.gone[m.s | 0] = m.f | 0;
    else if (m.type === 'hash' && S) S.theirs[m.f | 0] = m.h | 0;
  }
  function startHost() {
    var drivers = peers.filter(function (p) { return p.info && !p.info.watch; }).slice(0, 3), humans = [me()].concat(drivers.map(function (p) { return p.info; })), n = humans.length;
    if ($('on-watch').checked) { say('The host drives. Untick coaching to start.', true); return; }
    if (n < 2) { say('A match needs at least one other driver.', true); return; }
    var fmt = $('on-fmt').value, vs = fmt === '1v1' && n === 2;
    var cfg = { mode: $('on-len').value === 'full' ? 'full' : 'quick', seed: (Math.random() * 4294967296) | 0, n: n, vs: vs, builds: humans.map(function (h) { return h.build; }), nums: humans.map(function (h) { return h.num; }), ratings: humans.map(function (h) { return h.rating; }) };
    drivers.forEach(function (p, i) { p.slot = i + 1; });
    peers.forEach(function (p) { if (drivers.indexOf(p) < 0) p.slot = -1; if (p.info) send(p, { type: 'start', cfg: cfg, slot: p.slot }); });
    begin(cfg, 0);
  }

  /* ---------- the match ---------- */
  function begin(c, slot) {
    var n = Math.max(2, Math.min(4, c.n | 0)), vs = !!c.vs && n === 2, builds = c.builds.slice(0, n).map(Lab.cleanBuild), mode = c.mode === 'full' ? 'full' : 'quick';
    Lab.stop();
    var slots = [0, 1, 2, 3].slice(0, n);   // the game numbers human drivers 0, 1, 2… whichever alliance they are on
    Lab.assistWas = X.opts.assist; X.opts.assist = true;
    X.start(mode, { lab: true, online: true, seed: c.seed | 0, diff: 'normal', side: 'red', build: builds[0], players: { n: n, vs: vs, builds: builds }, label: 'Online ' + (vs ? '1v1' : n + ' drivers') });
    var G = X.G, mine = slot < 0 ? 0 : slot, robot = G.robots.filter(function (r) { return r.human && r.slot === mine; })[0] || G.robots[0]; G.me = robot;
    S = { slot: slot, mine: slot < 0 ? -1 : mine, frame: 0, seats: slots, in: {}, used: [], snaps: [], last: {}, gone: {}, redo: null, acc: 0, pendingAct: 0, theirs: {}, hashes: {}, ease: 0, drop: false, stalled: 0, c: c, rolled: 0 };
    slots.forEach(function (s) { S.in[s] = []; for (var f = 0; f < DELAY; f++) S.in[s][f] = [0, 0, 0, 0, 0]; S.last[s] = DELAY - 1; });
    Lab.net = session; $('app').classList.add('online');
    if (slot < 0) X.cam = 'overview';
    var bar = Lab.bar('<b id="ln-s">Connected</b><button type="button" data-chat="def">Defending</button><button type="button" data-chat="cyc">Cycling</button><button type="button" data-chat="end">Endgame</button>');
    bar.onclick = function (e) { var t = e.target.dataset.chat; if (!t) return; var who = slot < 0 ? 'Coach' : robot.num; var m = { type: 'chat', t: t, who: who }; if (hosting) broadcast(m); else send(hostLink, m); toast(who + ': ' + CHAT[t]); };
  }
  function toast(t) { var e = $('g-chat'), d = document.createElement('div'); d.textContent = t; e.appendChild(d); setTimeout(function () { d.remove(); }, 4000); }
  function input(m) {
    var s = m.s | 0, f = m.f | 0, a = m.a; if (!S.in[s] || s === S.mine || f !== S.last[s] + 1 || f > S.frame + 600 || !Array.isArray(a) || a.length !== 5) return false;
    a = a.map(function (v) { v = v | 0; return Math.max(-100, Math.min(100, v)); });
    S.in[s][f] = a; S.last[s] = f;
    if (f < S.frame && S.used[f] && String(S.used[f][s]) !== String(a)) S.redo = S.redo === null ? f : Math.min(S.redo, f);
    return true;
  }
  function get(s, f) {
    if (S.gone[s] != null && f >= S.gone[s]) return [0, 0, 0, 0, 0];
    var a = S.in[s][f]; if (a) return a;
    var l = S.in[s][S.last[s]]; return l ? [l[0], l[1], l[2], l[3], 0] : [0, 0, 0, 0, 0];   // guess: they keep doing what they were doing
  }
  /* a copy of the match that keeps every reference pointing inside the copy; build data never changes, so it is shared */
  var SHARE = { b: 1, s: 1, ph: 1, prof: 1, wheels: 1, T: 1, build: 1 };
  function copy(G) {
    var seen = new Map();
    function c(v) {
      if (v === null || typeof v !== 'object') return v;
      var o = seen.get(v); if (o) return o;
      if (v.isQuaternion) return v;   // ball rotation is only for drawing
      o = Array.isArray(v) ? [] : {}; seen.set(v, o);
      for (var k in v) { if (k === 'el') continue; o[k] = SHARE[k] ? v[k] : k === 'ev' || k === 'log' ? v[k].slice() : c(v[k]); }
      return o;
    }
    return c(G);
  }
  function hash() { var h = 0; X.G.robots.forEach(function (r) { h = (h * 31 + Math.round(r.x * 100) + Math.round(r.y * 100) * 7 + Math.round(r.a * 100) * 13) | 0; }); return (h * 31 + X.G.balls.length) | 0; }
  function one() {
    var f = S.frame, used = {}; S.seats.forEach(function (s) { used[s] = get(s, f); }); S.used[f] = used;
    S.snaps[f] = copy(X.G); delete S.snaps[f - 120];
    X.G.robots.forEach(function (r) { if (r.human) { var a = used[r.slot]; if (a && a[4]) Lab.apply(r, PEN[a[4]]); } });
    X.update(STEP); S.frame++;
    if (S.frame % 60 === 0) S.hashes[S.frame] = hash();
  }
  var session = {
    input: function (r) { var u = S.used[S.frame], a = u && u[r.slot]; return Lab.decode(a || Lab.ZERO); },
    action: function (name) { var i = PEN.indexOf(name); if (i > 0) S.pendingAct = i; return true; },
    drive: function (dt) {
      var G = X.G; if (!S || S.dead || G.over) return;
      if (S.redo !== null) {   // a guess was wrong: go back and run the frames again with what really happened
        var from = S.redo, to = S.frame, snap = S.snaps[from]; S.redo = null;
        if (snap) { document.getElementById('g-pops').innerHTML = ''; X.G = copy(snap); S.frame = from; S.rolled += to - from; while (S.frame < to && !X.G.over) { X.G.resim = true; one(); X.G.resim = false; } G = X.G; }
      }
      S.acc = Math.min(S.acc + dt, STEP * 8);
      while (S.acc >= STEP && !X.G.over) {
        var behind = null; S.seats.forEach(function (s) { if (s !== S.mine && S.gone[s] == null) behind = behind === null ? S.last[s] : Math.min(behind, S.last[s]); });
        if (behind !== null && S.frame - behind > AHEAD) { S.stalled += dt; S.acc = 0; break; }
        S.stalled = 0;
        if (S.mine >= 0) {
          while (S.last[S.mine] < S.frame + DELAY) {
            var f = S.last[S.mine] + 1, a = Lab.encode(window.bbInput.read(0)).concat(S.pendingAct); S.pendingAct = 0; S.in[S.mine][f] = a; S.last[S.mine] = f;
            var m = { type: 'in', s: S.mine, f: f, a: a }; if (hosting) broadcast(m); else send(hostLink, m);
          }
        }
        S.acc -= STEP;
        if (behind !== null && S.frame - behind > 14 && ++S.ease % 8 === 0) continue;   // running ahead of the others: ease off
        one();
      }
      /* the host's state every second, once every input before it has arrived, so drift would be noticed */
      for (var k in S.hashes) {
        var fr = +k, sure = S.seats.every(function (s) { return S.gone[s] != null || S.last[s] >= fr - 1; }); if (!sure) continue;
        if (hosting) { broadcast({ type: 'hash', f: fr, h: S.hashes[fr] }); delete S.hashes[fr]; } else if (S.theirs[fr] != null) { if (S.theirs[fr] !== S.hashes[fr]) S.drop = true; delete S.hashes[fr]; delete S.theirs[fr]; }
      }
      var el = $('ln-s'); if (el) el.textContent = S.drop ? 'Out of step with the host. Scores may differ.' : S.stalled > .5 ? 'Waiting for another player…' : S.slot < 0 ? 'Coaching' : 'Online';
    }
  };
  Lab.on('finish', function (o) {
    if (!Lab.net || !S || S.slot < 0) return;
    var team = X.G.me.team, red = o.red.total, blue = o.blue.total, red_ = [], blue_ = [];
    S.seats.forEach(function (s, i) { var r = X.G.robots.filter(function (q) { return q.human && q.slot === s; })[0]; if (r) (r.team === 'red' ? red_ : blue_).push(S.c.ratings[i] || 1000); });
    if (!red_.length || !blue_.length) return;   // ratings only move when people play against people
    var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }, mineR = team === 'red' ? avg(red_) : avg(blue_), theirR = team === 'red' ? avg(blue_) : avg(red_);
    var score = red === blue ? .5 : (red > blue) === (team === 'red') ? 1 : 0, was = Lab.store('bb-elo') || 1000, now = Math.round(was + 32 * (score - 1 / (1 + Math.pow(10, (theirR - mineR) / 400))));
    Lab.store('bb-elo', now); toast('Your rating: ' + now + ' (' + (now >= was ? '+' : '') + (now - was) + ')'); rating();
  });
  Lab.stops.push(function () { if (Lab.net) { Lab.net = null; S = null; close(); } $('app').classList.remove('online'); $('g-chat').innerHTML = ''; });
  function close() { peers.concat(hostLink ? [hostLink] : []).forEach(function (p) { p.gone = true; p.pc.close(); }); peers = []; hostLink = null; pendingPeer = null; hosting = false; $('on-out').hidden = true; roster(); say(''); }
  function rating() { $('on-elo').textContent = 'Your rating in this browser: ' + (Lab.store('bb-elo') || 1000); }
  rating();
  $('on-num').value = window.bbCore.build.num || '';
  $('on-host').addEventListener('click', invite); $('on-connect').addEventListener('click', connect); $('on-start').addEventListener('click', startHost);
  $('on-leave').addEventListener('click', function () { close(); say('Left the lobby.'); });
  Lab.online = { get state() { return S; }, hash: hash };
})();
