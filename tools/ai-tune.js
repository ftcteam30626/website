/* Keeps each AI level driving at a set speed and adjusts how widely it misses until AI-only matches score like
   the matching band of real alliances. Change spd below to change how fast a level looks.
   Hard is set by hand in game.js (full speed, no added scatter).
   node tools/ai-tune.js [rounds] */
const { pool } = require('./ai-bench.js');
const real = require('./real-matches.json');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = v => Math.round(v * 100) / 100;
/* weak bots stay quick and busy, they just miss more */
const START = {
  easy: { spd: .55, scatter: 1.1, sig: 3, cdm: 2, wait: 0, aShoot: 1, aPark: .8, leave: .8, park: .96, parkAt: 17, flower: .01, clean: .92 },
  normal: { spd: .72, scatter: .45, sig: 2.3, cdm: 2, wait: 0, aShoot: 1, aPark: .9, leave: .9, park: .91, parkAt: 16, flower: .03, clean: .95 }
};
(async () => {
  const p = pool(), rounds = +process.argv[2] || 6;
  for (const level of Object.keys(START)) {
    const T = real.levels[level], s = { ...START[level] };
    for (let i = 0; i < rounds; i++) {
      const m = await p.run(level, 80, s, 5000);
      console.log(level, i, 'total', m.total, '/', T.total, 'auto', m.auto, '/', T.auto, JSON.stringify(s));
      s.scatter = r2(clamp(s.scatter * Math.pow(m.total / T.total, i < rounds / 2 ? 1.3 : .7), 0, 2.5));
    }
    console.log('\nPROFILE', level, JSON.stringify(s));
    console.log('CHECK', level, JSON.stringify(await p.run(level, 160, s, 90001)));
  }
  p.close();
})();
