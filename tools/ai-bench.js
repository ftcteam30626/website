/* Plays AI-only full matches and reports what an alliance does, in the same terms as real match score sheets.
   node tools/ai-bench.js [matches] [level...] */
const fs = require('fs'), vm = require('vm'), path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const root = path.join(__dirname, '..');

function load() {
  globalThis.self = globalThis;
  for (const f of ['engine-env.js', 'controls.js', 'physics.js', 'ai-route.js', 'game.js'])
    vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
  return globalThis;
}
function measure(env, level, seed, prof) {
  const o = env.bbX.headless('full', { lab: true, watch: true, seed, diff: level, side: seed % 2 ? 'red' : 'blue', assist: true, prof });
  return ['red', 'blue'].map(team => {
    const t = o[team], ev = o.ev.filter(e => e.team === team), autoTips = ev.filter(e => e.k === 'tip' && e.t < 30.5).length;
    const fouls = o.ev.filter(e => e.k === 'foul' && e.team === team);
    return { total: t.total - t.pen, auto: t.leave + t.parkA + autoTips * 20, autoTips, teleTips: t.tips - autoTips, cell: t.cell / 2, garden: t.garden, flower: t.flowerOwn + t.nectarBonus,
      leave: t.leave / 3, autoPark: t.parkA / 5, endPark: t.parkE / 5, minors: fouls.filter(e => e.pts === 5).length, majors: fouls.filter(e => e.pts === 20).length, shots: ev.filter(e => e.k === 'shot').length, scored: ev.filter(e => e.k === 'score').length };
  });
}
if (!isMainThread) {
  const env = load();
  parentPort.on('message', d => parentPort.postMessage(measure(env, d.level, d.seed, d.prof)));
}
function pool(size = Math.max(1, os.cpus().length - 1)) {
  const workers = Array.from({ length: size }, () => new Worker(__filename, { workerData: {} }));
  async function run(level, n, prof, seed0 = 1000) {
    let next = 0; const rows = [];
    await Promise.all(workers.map(w => new Promise((done, fail) => {
      const give = () => { if (next >= n) { w.removeAllListeners('message'); w.removeAllListeners('error'); return done(); } w.postMessage({ level, seed: seed0 + next++ * 7919, prof }); };
      w.on('message', r => { rows.push(...r); give(); }); w.on('error', fail); give();
    })));
    const mean = {}; for (const k of Object.keys(rows[0])) mean[k] = +(rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(2);
    const tot = rows.map(r => r.total).sort((a, b) => a - b);
    mean.p10 = tot[Math.floor(.1 * tot.length)]; mean.p90 = tot[Math.floor(.9 * tot.length)];
    return mean;
  }
  return { run, close: () => workers.forEach(w => w.terminate()) };
}
module.exports = { load, measure, pool };
if (isMainThread && require.main === module) (async () => {
  const n = +process.argv[2] || 40, levels = process.argv.slice(3), p = pool();
  for (const l of levels.length ? levels : ['easy', 'normal', 'hard']) console.log(l, JSON.stringify(await p.run(l, n)));
  p.close();
})();
