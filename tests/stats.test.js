const test = require('node:test'), assert = require('node:assert');
const S = require('../lab-stats.js');

test('mean, median and standard deviation', () => {
  assert.strictEqual(S.mean([2, 4, 4, 4, 5, 5, 7, 9]), 5);
  assert.strictEqual(S.median([3, 1, 2]), 2);
  assert.strictEqual(S.median([4, 1, 2, 3]), 2.5);
  assert.ok(Math.abs(S.sd([2, 4, 4, 4, 5, 5, 7, 9]) - 2.138) < .001);
});

test('confidence interval uses Student t for small samples', () => {
  const r = S.ci([10, 12, 14]);
  assert.ok(Math.abs(r.half - 4.30 * 2 / Math.sqrt(3)) < .001);
});

test('Wilson interval stays inside 0..1', () => {
  const r = S.wilson(10, 10);
  assert.ok(r.hi <= 1 && r.lo > .6);
});

test('a difference is only "clear" with enough matches and an interval away from zero', () => {
  const a = Array.from({ length: 30 }, (_, i) => 50 + i % 5);
  assert.strictEqual(S.paired(a, a.map((v, i) => v + 10 + i % 3)).clear, true);
  assert.strictEqual(S.paired(a, a.map((v, i) => v + (i % 2 ? 4 : -4))).clear, false);
  assert.strictEqual(S.paired(a.slice(0, 5), a.slice(0, 5).map(v => v + 10)).clear, false);
});

test('histogram counts every value once', () => {
  const h = S.histogram([[1, 5, 9], [2, 2]], 3);
  assert.deepStrictEqual(h.counts.map(c => c.reduce((x, y) => x + y)), [3, 2]);
});

test('a match summary counts only the chosen robot', () => {
  const side = { total: 40, leave: 3, parkA: 5, pen: 0, tips: 1 };
  const s = S.summarise({ side: 'red', me: 0, red: side, blue: { total: 30 }, ev: [
    { k: 'pick', id: 0, t: 1 }, { k: 'shot', id: 0, t: 4 }, { k: 'score', id: 0, t: 5 }, { k: 'shot', id: 2, t: 6 } ] });
  assert.deepStrictEqual([s.shots, s.scored, s.picks, s.cycle, s.win, s.auto], [1, 1, 1, 3, 1, 8]);
});
