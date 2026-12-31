const test = require('node:test'), assert = require('node:assert'), S = require('../similar.js');
const build = o => Object.assign({ dt: 'mecanum', turret: false, back: false, odo: false, lime: false }, o);
test('a turret mecanum robot with odometry is closest to the team that published exactly that', () => assert.strictEqual(S.rank(build({ turret: true, odo: true }))[0].team.n, 30686));
test('a rear-facing Limelight robot with odometry is closest to the team that published that', () => assert.strictEqual(S.rank(build({ back: true, lime: true, odo: true }))[0].team.n, 12303));
test('every published fact carries the words it came from', () => S.TEAMS.forEach(t => Object.values(t.f).forEach(v => assert.ok(v[1].length > 5))));
test('a catapult robot is not the closest match for the default flywheel build', () => assert.notStrictEqual(S.rank(build({ lime: true }))[0].team.n, 38977));
