# BioBuzz simulator: audit against the V2 specification

State on 30 December 2026. Nothing here is committed yet.

## Architecture as it stands

| Area | What it is |
|---|---|
| Framework | Plain HTML, CSS and JavaScript. No build step. |
| Rendering | Three.js 0.147 from jsDelivr, plus a 2D field map |
| Physics | Own 240 Hz 2D rigid-body solver (`physics.js`), ball flight in `game.js`, fixed 60 Hz match step |
| Match, scoring, referee, AI | `game.js` (about 1,400 lines, one closure) |
| Robot builder and inspector | `game.js` (controls), `mybot.js` (rules) |
| Replays and analysis | `sim-plus.js`, `report.js` |
| Lab features | `lab-*.js`, one file each |
| Engine without a page | `engine-env.js`, `engine-match.js`, `engine-worker.js`: used by Match Lab threads and by the tests |
| App frame | `shell.js`, `app.css` |
| Storage | `localStorage` and IndexedDB in the visitor's browser |
| Server / API | None |

## Keep

Physics and scoring that already work, the robot builder with inspection, match modes, replays with analysis, gamepad support, offline use.

## Status by spec section

| Spec | Status | What is missing |
|---|---|---|
| 2 Drivetrain physics | Partly | No real measurements entered yet. Field is 2D: no HIVE contact in 3D, no robot tipping. |
| 2 Autonomous | Partly | Own JavaScript / Java-subset runner, not the FTC SDK. Sensors are simplified, camera tags are not at official positions. Only your robot runs your code. |
| 2 Match Lab | Built | An AI drives your robot. Runs on background threads: 100 full matches took 43 s on a 10-core Mac. Compares two set-ups, every value of one setting, or up to five saved robots. |
| 2 Mechanisms | Partly | Intake, flywheel and turret modelled. No servos, slides or arms. |
| 3 Robot builder | Mostly | Parts, 3D view and settings in three columns on wide screens. No clicking parts in the 3D view; CAD import gives a top-down outline only. |
| 4 Match simulation | Mostly | Rules coverage is the fouls listed in the Guide, not the whole manual. |
| 5 Analytics | Mostly | Distance, average and top speed, standing time and cycle time. No turning efficiency. |
| 6 Experiment lab | Mostly | No changing two settings at once. |
| 7 Real-world validation | Tool built | Calibration page compares top speed, 0 to 90% time, stopping distance, turn rate and shot speed, and adjusts all but stopping distance. Needs the team's measurements. Shot consistency, intake efficiency and localisation error are not compared. |
| 8–11, 13 Redesign | Mostly | Match overlay and pop-up screens keep the earlier game styling. Icons are hand-drawn in the Lucide style. |
| 12 Simulation screen | Mostly | Controls stay in the top row over the field, not a bottom bar. Speed (60, 80, 100%) and recording are on wide screens only. Recording has the 3D view without the scoreboard. |
| 14 Replay center | Mostly | Side-by-side top-down comparison. No notes on events. |
| 15 Responsive | Done | Checked in Chrome at desktop, tablet and phone widths only. |
| 17 Modules and TypeScript | Partly | No TypeScript. The engine runs without a page through a stand-in for the browser, but physics and rendering still share `game.js`. |
| 17 Tests | Built | `node --test tests/`: determinism, scoring, penalties, physics, inspection, paths, calibration, statistics. No automated browser tests in the repository. |

## Needs architectural change

1. **FTC SDK execution.** Real SDK code needs a Java runtime: either compiled to run in the browser or on a server in an isolated container. Both are projects of their own.
2. **Accounts, matchmaking, leaderboards.** These need a hosted service, which has not been chosen.
3. **A 3D physics world.** Needed for tipping, HIVE contact in three dimensions and arm mechanisms.

## Suggested next stages

1. Enter real measurements on the calibration page. This is what makes Match Lab numbers meaningful.
2. Split rendering and interface code out of `game.js` so the stand-in browser is no longer needed.
3. Investigate FTC SDK support.

## Known limits

- A replay link or a seed can drift between different browsers, because floating-point maths differs slightly.
- Online play has been tested between windows on one computer, not between two computers.
- Exported Pedro Pathing and Road Runner code has not been compiled.
- Frame rate on a Chromebook, Safari, real phones and a physical gamepad are untested.
- Calibration adjustments are saved with the robot, so a saved or shared robot carries them.

## 30 December 2026: AI levels, challenge review, similar robots, Software page

Supersedes earlier descriptions of the AI levels and match timing.

- Timing: every mode is 30 s AUTO, 8 s transition, 2:00 TeleOp.
- AI (`AIP` in game.js): Easy, Normal and Hard average 52, 119 and 176 points per alliance in 160 AI-only matches, against real targets of 54, 121 and 187 (`tools/real-matches.json`). AUTO stays below real teams (12/28/38 against 18/35/56). Re-tune Easy and Normal with `node tools/ai-tune.js`; Hard is set by hand. Measure with `node tools/ai-bench.js`.
- Bots path round the HIVE and FLOWERS (`ai-route.js`) and back off when wedged. They are still stationary 26 to 29% of the time (parking, flywheel spin-up, contact).
- AI changes mean replay share links made before today no longer reproduce.
- Challenge review: `judge.js` (G421 and G402, manual TU15, tested in tests/judge.test.js) and `review.js`. The live referee in game.js uses a simpler pin test than the judge, so the two can disagree; the review says which.
- Similar robots: `similar.js`, five teams, published facts only with their wording, gathered 30 December 2026.
- Software page: `software.html`, `software.css`, `software.js`. Code excerpts and the flywheel chart come from the team's robot repo (run RED_20261207_183704). Update the page if the autonomous changes.
- Software page, second version: interactive (part picker, shot walkthrough, AutoBuilder toy, code browser) and links github.com/ftcteam30626/biobuzz. It deliberately leaves out match routines, paths, points, park timing and the distance-to-RPM table; keep it that way when editing.
