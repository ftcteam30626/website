/* Runs the real game engine and robot inspector in Node: node --test tests/ */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm'), path = require('path');

function load(extra) {
  const env = vm.createContext({ console, setTimeout, clearTimeout, performance });
  env.self = env;
  for (const f of ['engine-env.js', 'controls.js', 'physics.js', 'ai-route.js', 'game.js', 'lab-stats.js', 'lab-follow.js', 'engine-match.js', ...(extra || [])])
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), env, { filename: f });
  return env;
}
const env = load(['mybot.js']), X = env.bbX, C = env.bbCore;
const cfg = seed => ({ lab: true, watch: true, seed, side: 'red', diff: 'normal', assist: true });
const plain = o => JSON.parse(JSON.stringify(o));

test('the same seed plays the same match, event for event', () => {
  const a = X.headless('quick', cfg(7)), b = X.headless('quick', cfg(7));
  assert.deepStrictEqual(plain([a.red, a.blue, a.ticks, a.ev]), plain([b.red, b.blue, b.ticks, b.ev]));
});

test('a different seed plays a different match', () => {
  assert.notStrictEqual(JSON.stringify(X.headless('quick', cfg(7)).ev), JSON.stringify(X.headless('quick', cfg(8)).ev));
});

test('the alliance total is the sum of its parts', () => {
  const o = X.headless('quick', cfg(11));
  for (const t of [o.red, o.blue]) {
    assert.strictEqual(t.total, t.leave + t.parkA + t.parkE + t.tipPts + t.cell + t.flowerOwn + t.nectarBonus + t.garden + t.pen);
    assert.strictEqual(t.tipPts, t.tips * 20);
    assert.strictEqual(t.leave % 3, 0);
    assert.strictEqual(t.parkA % 5, 0);
  }
});

test('penalty points go to the other alliance', () => {
  const o = X.headless('full', cfg(3));
  const fouls = team => o.ev.filter(e => e.k === 'foul' && e.team === team).reduce((s, e) => s + e.pts, 0);
  assert.strictEqual(o.red.pen, fouls('blue'));
  assert.strictEqual(o.blue.pen, fouls('red'));
});

test('added mass slows acceleration', () => {
  assert.ok(C.simDrive(C.mkBuild({ ballast: 20 })).t90 > C.simDrive(C.mkBuild()).t90);
});

test('inspection passes the default robot and fails one that is too wide', () => {
  assert.strictEqual(env.bbMy.inspect().pass, true);
  C.build.w = 19;
  const r = env.bbMy.inspect();
  C.build.w = 17;
  assert.strictEqual(r.pass, false);
  assert.ok(r.items.some(i => !i.ok && /R10/.test(i.rule)));
});

test('a planned autonomous path drives the robot and is repeatable', () => {
  const p = { seed: 5, mode: 'quick', side: 'blue', diff: 'normal', field: null,
    path: { start: { x: 60, y: 135, h: 90 }, segs: [{ c: [[60, 110]], end: { x: 30, y: 100, h: 90 }, mode: 'linear' }] },
    sets: [{ build: C.mkBuild(), auto: 'path' }, { build: C.mkBuild(), auto: 'still' }] };
  /* how far robot 0 gets from where it started, in autonomous only (TeleOp is driven by the AI either way) */
  const run = k => { let from = null, far = 0; env.bbHook.probe = G => { if (G.phase !== 'auto') return; const r = G.me; from = from || [r.x, r.y]; far = Math.max(far, Math.hypot(r.x - from[0], r.y - from[1])); };
    const out = env.bbEngine.match(env, p, k, 0); delete env.bbHook.probe; return { out, far }; };
  const a = run(0), still = run(1);
  assert.deepStrictEqual(plain(a.out), plain(run(0).out));
  assert.ok(a.far > 20, 'the path moved the robot ' + a.far);
  assert.ok(a.far > still.far, `path ${a.far}, still ${still.far}`);
});

test('calibration moves the virtual robot onto the measured numbers', () => {
  const e = load(['calibrate.js']), C2 = e.bbCore, Cal = e.bbCal, base = Cal.simulate(C2, C2.mkBuild());
  const want = { vtop: base.vtop * .85, t90: base.t90 * 1.2, turn: base.turn * .8, exit: base.exit * .9 };
  const got = Cal.simulate(C2, C2.mkBuild(Cal.fit(C2, C2.mkBuild(), want)));
  for (const k of Object.keys(want)) assert.ok(Math.abs(got[k] - want[k]) / want[k] < .08, `${k}: wanted ${want[k]}, got ${got[k]}`);
});
