/* Fixed-world farm camera. The world stays still; only this viewport transform changes. */
(function (HF) {
  'use strict';
  function init() {
    const viewport = document.getElementById('farm-viewport');
    const camera = document.getElementById('farm-camera');
    const label = document.getElementById('farm-zoom-label');
    const plus = document.getElementById('farm-zoom-in');
    const minus = document.getElementById('farm-zoom-out');
    const reset = document.getElementById('farm-zoom-reset');
    const fullscreenButton = document.getElementById('farm-fullscreen-toggle');
    const toggle = document.getElementById('farm-camera-toggle');
    const hint = document.getElementById('farm-camera-hint');
    if (!viewport || !camera) return;

    let enabled = false, scale = 1, x = 0, y = 0;
    // Fit the starting 16x16 land in the viewport, centred on the land (not on the world).
    function fit() {
      const c = HF.Data.GAME_CONFIG;
      const landW = c.START_BLOCKS * c.BLOCK_TILES * c.TILE_W, landH = c.START_BLOCKS * c.BLOCK_TILES * c.TILE_H;
      scale = Math.max(.3, Math.min(1.4, viewport.clientWidth * .96 / landW, viewport.clientHeight * .92 / landH));
      x = 0; y = (c.WORLD_H / 2 - (c.ORIGIN_Y + landH / 2)) * scale;
    }
    let pointers = new Map(), gesture = null, pinchStart = null;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    // The painted world has real edges: never let the view go past them.
    function limits() {
      const c = HF.Data.GAME_CONFIG;
      const min = Math.max(.3, viewport.clientWidth / c.WORLD_W, viewport.clientHeight / c.WORLD_H);
      return { min, maxX: Math.max(0, (c.WORLD_W * scale - viewport.clientWidth) / 2), maxY: Math.max(0, (c.WORLD_H * scale - viewport.clientHeight) / 2) };
    }
    function paint() {
      const l = limits();
      scale = Math.max(scale, l.min);
      const l2 = limits();
      x = clamp(x, -l2.maxX, l2.maxX);
      y = clamp(y, -l2.maxY, l2.maxY);
      camera.style.transform = 'translate(calc(-50% + ' + x + 'px), calc(-50% + ' + y + 'px)) scale(' + scale + ')';
      if (label) label.textContent = Math.round(scale * 100) + '%';
    }
    function zoom(next) { scale = clamp(next, limits().min, 2); paint(); }
    function setMode(next) {
      enabled = Boolean(next);
      viewport.classList.toggle('camera-enabled', enabled);
      if (toggle) {
        toggle.classList.toggle('active', enabled);
        toggle.setAttribute('aria-pressed', String(enabled));
        toggle.textContent = enabled ? '🏹' : '🏹';
        toggle.title = enabled ? 'إيقاف تحريك الكاميرا' : 'تفعيل تحريك الكاميرا';
      }
      if (hint) hint.textContent = enabled
        ? 'وضع الكاميرا: اسحب بإصبع واحد للتحريك، وبإصبعين للتقريب والتبعيد. انقر على الحقول للتفاعل.'
        : 'اختر أداة الحرث أو العنصر، ثم حرّك المؤشر لرؤية مكان وضعه.';
    }

    if (toggle) toggle.addEventListener('click', () => setMode(!enabled));
    if (plus) plus.addEventListener('click', () => zoom(scale + .15));
    if (minus) minus.addEventListener('click', () => zoom(scale - .15));
    if (reset) reset.addEventListener('click', () => { fit(); paint(); });

    async function toggleFullscreenOrientation() {
      if (!fullscreenButton) return;
      try {
        if (!document.fullscreenElement) {
          const root = document.documentElement;
          if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
          if (screen.orientation && screen.orientation.lock) {
            try { await screen.orientation.lock('landscape'); } catch (_) { /* Some browsers only allow fullscreen without orientation lock. */ }
          }
        } else {
          if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
          await document.exitFullscreen();
        }
      } catch (err) {
        if (!document.fullscreenElement) {
          HF.UI && HF.UI.showToast('متصفحك لا يسمح بملء الشاشة من هذه الصفحة.', 'info');
        }
      }
      updateFullscreenButton();
      window.setTimeout(() => { fit(); paint(); }, 120);
    }
    function updateFullscreenButton() {
      if (!fullscreenButton) return;
      const active = Boolean(document.fullscreenElement);
      fullscreenButton.textContent = active ? '↙' : '⛶';
      fullscreenButton.title = active ? 'العودة إلى وضع الشاشة العادي' : 'ملء الشاشة بالعرض';
      fullscreenButton.setAttribute('aria-pressed', String(active));
    }
    if (fullscreenButton) fullscreenButton.addEventListener('click', toggleFullscreenOrientation);
    document.addEventListener('fullscreenchange', updateFullscreenButton);

    viewport.addEventListener('wheel', e => {
      if (!enabled) return;
      e.preventDefault();
      zoom(scale + (e.deltaY < 0 ? .1 : -.1));
    }, { passive: false });

    viewport.addEventListener('pointerdown', e => {
      if (!enabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      if (e.target.closest && e.target.closest('[data-expand-block]')) return;
      if (viewport.dataset.movingSoilGhost === '1') {
        // Track the first soil-placement finger without panning; a second finger can still pinch-zoom.
        e.preventDefault();
        viewport.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x:e.clientX, y:e.clientY });
        gesture = null;
        pinchStart = null;
        return;
      }
      if (viewport.dataset.movingEntity === '1' || viewport.dataset.draggingHarvest === '1' || viewport.dataset.draggingSeed === '1' || viewport.dataset.draggingSupply === '1' || viewport.dataset.sweepingPlots === '1') return;
      if (e.target.closest && e.target.closest('[data-area-side],[data-recipe-bubble-machine],[data-confirm-plow],[data-cancel-plow],[data-confirm-move],[data-cancel-move],[data-harvest-box],[data-seed-box],[data-cancel-seed],[data-cancel-harvest],[data-feed-bubble-animal],[data-collect-bubble-animal],[data-output-item-animal],[data-fill-bubble-machine],[data-collect-bubble-machine],[data-output-item-machine]')) return;
      e.preventDefault();
      viewport.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      viewport.dataset.cameraMoved = '0';
      if (pointers.size === 1) {
        gesture = { x: e.clientX, y: e.clientY, ox: x, oy: y, moved: false };
        pinchStart = null;
      } else if (pointers.size === 2) {
        viewport.dataset.cameraMoved = '1';
        const pts = Array.from(pointers.values());
        pinchStart = { distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), scale: scale };
        gesture = null;
      }
      viewport.classList.add('is-panning');
    });

    viewport.addEventListener('pointermove', e => {
      if (!enabled || !pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinchStart) {
        const pts = Array.from(pointers.values());
        const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        zoom(pinchStart.scale * distance / Math.max(1, pinchStart.distance));
      } else if (gesture) {
        const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
        if (Math.hypot(dx, dy) > 4) {
          gesture.moved = true;
          viewport.dataset.cameraMoved = '1';
        }
        if (gesture.moved) {
          x = gesture.ox + dx;
          y = gesture.oy + dy;
          paint();
        }
      }
    });

    function end(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchStart = null;
      if (!pointers.size) {
        gesture = null;
        viewport.classList.remove('is-panning');
      } else {
        const point = Array.from(pointers.values())[0];
        gesture = { x: point.x, y: point.y, ox: x, oy: y, moved: true };
        viewport.dataset.cameraMoved = '1';
      }
    }
    viewport.addEventListener('pointerup', end);
    viewport.addEventListener('pointercancel', end);
    // Touch dragging always pans the world; there is no separate camera mode.
    setMode(true);
    fit();
    paint();
    window.addEventListener('resize', () => { fit(); paint(); updateFullscreenButton(); });
  }

  HF.Camera = {
    isEnabled: function () {
      const viewport = document.getElementById('farm-viewport');
      return Boolean(viewport && viewport.classList.contains('camera-enabled'));
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.HappyFarm = window.HappyFarm || {});
