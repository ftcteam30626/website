/* Just enough of a web page for the game engine to run where there is none: in a background thread or in Node tests.
   Elements accept anything and do nothing. Loading this in a real page does nothing at all. */
(function (g) {
  'use strict';
  if (g.document) return;
  var BASE = { value: '', checked: false, textContent: '', innerHTML: '', className: '', length: 0, width: 300, height: 300, clientWidth: 300, clientHeight: 300, offsetWidth: 300, nodeType: 1 };
  function anything() {
    var kept = {}, self = new Proxy(function () {}, {
      get: function (t, k) {
        if (k in kept) return kept[k];
        if (k === Symbol.toPrimitive) return function () { return 0; };
        if (k === Symbol.iterator) return function () { return [][Symbol.iterator](); };
        if (typeof k === 'symbol' || k === 'then') return undefined;
        if (k in BASE) return BASE[k];
        if (k === 'forEach') return function () {};
        return (kept[k] = anything());
      },
      set: function (t, k, v) { kept[k] = v; return true; },
      apply: function () { return anything(); },
      construct: function () { return anything(); }
    });
    return self;
  }
  var store = {};
  g.window = g;
  g.document = { getElementById: function () { return anything(); }, querySelector: function () { return anything(); }, querySelectorAll: function () { return []; }, createElement: function () { return anything(); }, addEventListener: function () {}, documentElement: anything(), body: anything(), head: anything(), hidden: false };
  g.localStorage = { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
  if (!g.navigator) g.navigator = {};
  if (!g.addEventListener) g.addEventListener = function () {};
  g.requestAnimationFrame = function () { return 0; }; g.cancelAnimationFrame = function () {}; g.setInterval = function () { return 0; };
  g.matchMedia = function () { return { matches: false, addEventListener: function () {} }; };
  g.devicePixelRatio = 1; g.innerWidth = 1280; g.innerHeight = 800;
})(typeof self !== 'undefined' ? self : this);
