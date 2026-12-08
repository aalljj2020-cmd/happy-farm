/* Happy Farm — draggable, pinch/scroll zoom camera */
(function () {
  'use strict';
  function init() {
    const viewport = document.getElementById('farm-viewport');
    const camera = document.getElementById('farm-camera');
    const label = document.getElementById('farm-zoom-label');
    const plus = document.getElementById('farm-zoom-in');
    const minus = document.getElementById('farm-zoom-out');
    const reset = document.getElementById('farm-zoom-reset');
    if (!viewport || !camera) return;
    let scale = 1, x = 0, y = 0, pointers = new Map(), start = null, pinchStart = null;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    function paint() {
      camera.style.transform = 'translate(calc(-50% + ' + x + 'px), calc(-50% + ' + y + 'px)) scale(' + scale + ')';
      if (label) label.textContent = Math.round(scale * 100) + '%';
    }
    function zoom(next) { scale = clamp(next, .62, 1.85); paint(); }
    plus && plus.addEventListener('click', () => zoom(scale + .15));
    minus && minus.addEventListener('click', () => zoom(scale - .15));
    reset && reset.addEventListener('click', () => { scale = 1; x = 0; y = 0; paint(); });
    viewport.addEventListener('wheel', e => { e.preventDefault(); zoom(scale + (e.deltaY < 0 ? .1 : -.1)); }, {passive:false});
    viewport.addEventListener('pointerdown', e => {
      if (e.target.closest('[data-plot-index],button')) return;
      viewport.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, {x:e.clientX,y:e.clientY});
      if (pointers.size === 1) start = {x:e.clientX,y:e.clientY, ox:x, oy:y};
      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        pinchStart = {distance:Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y), scale};
        start = null;
      }
      viewport.classList.add('is-panning');
    });
    viewport.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if (pointers.size === 2 && pinchStart) {
        const pts=[...pointers.values()];
        const d=Math.hypot(pts[0].x-pts[1].x,pts[0].y-pts[1].y);
        zoom(pinchStart.scale * d / Math.max(1,pinchStart.distance));
      } else if (start) {
        x=start.ox+(e.clientX-start.x); y=start.oy+(e.clientY-start.y); paint();
      }
    });
    function end(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStart = null;
      if (!pointers.size) { start=null; viewport.classList.remove('is-panning'); }
      else {
        const p=[...pointers.values()][0];
        start={x:p.x,y:p.y,ox:x,oy:y};
      }
    }
    viewport.addEventListener('pointerup',end);
    viewport.addEventListener('pointercancel',end);
    paint();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();