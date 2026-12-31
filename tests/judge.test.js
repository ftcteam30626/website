const test = require('node:test'), assert = require('node:assert'), J = require('../judge.js');
const bot = (team, x, y, o) => Object.assign({ team, x, y, a: 0, hl: 9, hw: 9, vx: 0, vy: 0, cmd: 0 }, o);
/* a red robot against the left wall with a blue robot pushing it, sampled ten times a second */
const hold = (secs, me, foe, phase = 'tele') => Array.from({ length: Math.round(secs * 10) }, (_, i) => ({ t: 40 + i / 10, phase, bots: [bot('red', 9.2, 72, me), bot('blue', 27.6, 72, foe)] }));
const field = { rails: [], posts: [] };

test('more than 3 seconds of holding you against the wall is a pin', () => {
  const r = J.pin(hold(4.5, { cmd: 1 }, { cmd: 1 }), 0, field);
  assert.strictEqual(r.yes, true); assert.strictEqual(r.fouls, 1);
});
test('a second foul follows after 3 more seconds', () => assert.strictEqual(J.pin(hold(6.6, { cmd: 1 }, { cmd: 1 }), 0, field).fouls, 2));
test('a 2 second hold is not a pin and the reason says so', () => {
  const r = J.pin(hold(2, { cmd: 1 }, { cmd: 1 }), 0, field);
  assert.strictEqual(r.yes, false); assert.match(r.reasons[0], /more than 3 s/);
});
test('touching while you are not trying to move is not a pin', () => {
  const r = J.pin(hold(6, { cmd: 0 }, { cmd: 1 }), 0, field);
  assert.strictEqual(r.yes, false); assert.match(r.reasons.join(' '), /not pushing the sticks/);
});
test('nothing counts during the transition period', () => assert.strictEqual(J.pin(hold(6, { cmd: 1 }, { cmd: 1 }, 'trans'), 0, field).yes, false));
test('contact in AUTO counts only on your own side', () => {
  assert.strictEqual(J.auto(hold(1, {}, {}, 'auto'), 0).yes, true);
  const away = hold(1, {}, {}, 'auto'); away.forEach(s => { s.bots[0].x += 90; s.bots[1].x += 90; });
  assert.strictEqual(J.auto(away, 0).yes, false);
});
test('space between robots is measured edge to edge', () => assert.ok(Math.abs(J.gap(J.corners(bot('red', 20, 20)), J.corners(bot('blue', 48, 20))) - 10) < 1e-6));
