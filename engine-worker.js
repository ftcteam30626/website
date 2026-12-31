/* A background thread that plays experiment matches. It reads nothing but the job it is sent. */
importScripts('engine-env.js', 'controls.js', 'physics.js', 'ai-route.js', 'game.js', 'lab-stats.js', 'lab-follow.js', 'engine-match.js');
var params = null;
self.onmessage = function (e) {
  var d = e.data;
  try {
    if (d.params) params = d.params;
    else self.postMessage({ k: d.k, i: d.i, r: self.bbEngine.match(self, params, d.k, d.i) });
  } catch (err) { self.postMessage({ error: String(err && err.stack || err) }); }
};
