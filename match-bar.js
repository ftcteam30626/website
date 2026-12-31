/* Two more match controls: practice speed, and recording the 3D view to a video file kept on this device. */
(function () {
  'use strict';
  var X = window.bbX, Lab = window.bbLab, top = document.querySelector('.d-game .g-top'), app = document.getElementById('app');
  if (!X || !Lab || !top) return;
  var speed = document.createElement('select'); speed.id = 'g-rate'; speed.className = 'g-extra'; speed.setAttribute('aria-label', 'Practice speed');
  speed.innerHTML = '<option value="1">Full speed</option><option value="0.8">80% speed</option><option value="0.6">60% speed</option>';
  top.appendChild(speed);
  speed.addEventListener('change', function () { var b = document.querySelector('[data-spd="' + speed.value + '"]'); if (b) b.click(); speed.blur(); });
  function sync() { var on = document.querySelector('[data-spd].on'); if (on) speed.value = on.dataset.spd; speed.hidden = !!X.cfg; }   // set-up matches always run at full speed

  var rec = null, btn = null;
  if (window.MediaRecorder && HTMLCanvasElement.prototype.captureStream) {
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'g-video'; btn.className = 'd-btn ib g-extra'; btn.textContent = 'Record'; btn.setAttribute('aria-pressed', 'false');
    btn.title = 'Record the 3D view as a video (without the scoreboard)'; top.appendChild(btn);
    btn.addEventListener('click', function () { btn.blur(); if (rec) stop(); else start(); });
  }
  function start() {
    var cv = document.querySelector('#view3d canvas'); if (!cv) return;
    var type = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].filter(function (t) { return MediaRecorder.isTypeSupported(t); })[0]; if (!type) return;
    var parts = [], stream = cv.captureStream(30);
    try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 }); } catch (e) { rec = null; return; }
    rec.ondataavailable = function (e) { if (e.data.size) parts.push(e.data); };
    rec.onstop = function () {
      stream.getTracks().forEach(function (t) { t.stop(); });
      if (!parts.length) return;
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(parts, { type: type })); a.download = 'biobuzz-match.' + (type.indexOf('mp4') > 0 ? 'mp4' : 'webm'); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    };
    rec.start(1000); btn.textContent = 'Stop and save'; btn.setAttribute('aria-pressed', 'true');
  }
  function stop() { if (!rec) return; if (rec.state !== 'inactive') rec.stop(); rec = null; btn.textContent = 'Record'; btn.setAttribute('aria-pressed', 'false'); }
  Lab.on('start', function () { setTimeout(sync, 0); });
  new MutationObserver(function () { if (!app.classList.contains('playing')) stop(); else sync(); }).observe(app, { attributes: true, attributeFilter: ['class'] });
  Lab.on('finish', function () { setTimeout(stop, 2500); });
})();
