(function () {
  'use strict';
  /* the crown renders in each time you scroll back to it */
  var rig = document.querySelector('.rig');
  if (!rig || !window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  rig.classList.add('wait');
  new IntersectionObserver(function (es) {
    var e = es[es.length - 1];
    if (e.intersectionRatio >= .5) { rig.classList.remove('wait'); rig.classList.add('run'); }
    else if (!e.isIntersecting) { rig.classList.remove('run'); rig.classList.add('wait'); }
  }, { threshold: [0, .5] }).observe(rig);
})();
