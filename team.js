/* Team page: flipping cards and mentor bars, as on the previous site. */
// Team cards and mentor bars flip to show facts
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.pk-in, .pbar-in'); if (!b) return;
  if (e.detail > 0 && window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;   // mouse: hover flips; keyboard and touch still toggle
  var card = b.parentElement, on = card.classList.toggle('flipped'); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  var nm = b.dataset.name || b.querySelector('.pk-name').textContent;
  b.setAttribute('aria-label', nm + (on ? '. Select to flip back.' : '. Select to show facts.'));
});
if (location.hash) { var t = document.querySelector('.pk' + location.hash + ', .pbar' + location.hash); if (t) setTimeout(function () { t.classList.add('flipped'); }, 400); }

// Hover (mouse) or tap (touch) flips the team cards.
// Holographic foil on the cards follows the pointer.
document.addEventListener('pointermove', function (e) {
  var k = e.target.closest && e.target.closest('.pk'); if (!k) return; var r = k.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
  k.style.setProperty('--gx', ((k.classList.contains('flipped') || k.matches(':hover') ? 1 - px : px) * 100).toFixed(0) + '%'); k.style.setProperty('--gy', (py * 100).toFixed(0) + '%'); k.style.setProperty('--hx', (px * 100).toFixed(0) + '%');
}, { passive: true });
