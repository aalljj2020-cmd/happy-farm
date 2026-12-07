/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Unified Mouse & Touch Input Controller (v3)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Camera: drag to pan, pinch / mouse wheel to zoom.
 * - Modes: null (look around), 'plow', 'move', or a tool applied by swiping
 *   across fields: 'seed' | 'water' | 'fertilizer' | 'clean' | 'harvest'.
 *   Tapping empty ground leaves the current mode.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const TAP_SLOP = 8; // px of movement still treated as a tap

  function initInput(getState, onStateChanged) {
    const viewport = document.getElementById('viewport');
    const world = document.getElementById('world');
    const cam = { x: 0, y: 0, s: 1 };
    const pointers = new Map();
    let mode = null;
    let gesture = null; // current one-finger gesture
    let pinch = null;
    let movingId = null; // field picked up in move mode
    let menuTarget = null;
    let seedTargetId = null;

    // ---------- camera ----------
    function applyCamera() {
      const { W, H } = HF.UI.ISO;
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      cam.s = Math.max(0.45, Math.min(2, cam.s));
      // Keep at least part of the farm on screen.
      cam.x = Math.max(vw / 2 - W * cam.s, Math.min(vw / 2, cam.x));
      cam.y = Math.max(vh / 2 - H * cam.s, Math.min(vh / 2, cam.y));
      world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`;
    }

    function centerCamera() {
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      cam.s = Math.max(0.72, Math.min(1.4, vw / 1100, vh / 760));
      cam.x = vw / 2 - 550 * cam.s;
      cam.y = vh / 2 - 480 * cam.s;
      applyCamera();
    }

    function zoomAt(px, py, factor) {
      const next = Math.max(0.45, Math.min(2, cam.s * factor));
      cam.x = px - ((px - cam.x) / cam.s) * next;
      cam.y = py - ((py - cam.y) / cam.s) * next;
      cam.s = next;
      applyCamera();
    }

    function localPoint(e) {
      const r = viewport.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function tileAt(e) {
      const p = localPoint(e);
      const tile = HF.UI.worldToTile((p.x - cam.x) / cam.s, (p.y - cam.y) / cam.s);
      const size = HF.Data.GAME_CONFIG.LAND_SIZE;
      const inside = tile.gx >= 0 && tile.gy >= 0 && tile.gx < size && tile.gy < size;
      return inside ? tile : null;
    }

    const fieldAt = (tile) => tile && HF.Actions.getFieldAt(getState(), tile.gx, tile.gy);

    // ---------- modes & panels ----------
    function closePanels() {
      menuTarget = null;
      seedTargetId = null;
      HF.UI.hideFieldMenu();
      HF.UI.hideSeedSheet();
    }

    function modeText() {
      const state = getState();
      switch (mode) {
        case 'plow': {
          const cost = HF.Actions.getNextFieldCost(state);
          const count = `${state.plots.length}/${HF.Data.GAME_CONFIG.MAX_FIELDS}`;
          return `حرث ${count}: المس مكاناً فاضياً ${cost ? `(${cost} عملة)` : '(مجاناً)'}`;
        }
        case 'move': return movingId ? 'اختر المكان الجديد' : 'المس الحقل الذي تريد نقله';
        case 'seed': return `زراعة ${HF.Data.CROPS[state.ui.selectedSeedId].name}: مرّر على الحقول`;
        case 'water': return 'سقي: مرّر على الحقول';
        case 'clean': return 'تنظيف: مرّر على الحقول';
        case 'harvest': return 'حصاد: مرّر على الحقول الناضجة';
        case 'fertilizer': {
          const id = state.ui.selectedFertId;
          return `${HF.Data.FERTILIZERS[id].name} (${state.fertilizers[id] || 0}): مرّر على الحقول`;
        }
        default: return '';
      }
    }

    function refreshModeUi() {
      HF.UI.setModeBar(modeText());
      document.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
      });
    }

    function setMode(next, seedId) {
      closePanels();
      movingId = null;
      HF.UI.showGhost(null);
      mode = next;
      if (seedId) getState().ui.selectedSeedId = seedId;
      refreshModeUi();
    }

    function openMenu(target, point) {
      closePanels();
      menuTarget = HF.UI.showFieldMenu(getState(), target, point) ? target : null;
    }

    // ---------- actions ----------
    function run(result) {
      if (result.ok) onStateChanged(result);
      refreshModeUi();
      return result;
    }

    function applyTool(field, silent) {
      const result = run(HF.Actions.interactWithPlot(getState(), field.id, mode, silent));
      if (!result.ok && !silent && result.message) HF.UI.showToast(result.message, 'error');
    }

    function plowAt(tile, dragging) {
      if (!tile || fieldAt(tile)) return;
      // Dragging only places free fields, so coins are never spent by accident.
      if (dragging && HF.Actions.getNextFieldCost(getState()) > 0) return;
      const result = run(HF.Actions.placeField(getState(), tile.gx, tile.gy));
      if (!result.ok && result.message) HF.UI.showToast(result.message, 'error');
    }

    function dropField(tile) {
      const result = run(HF.Actions.moveField(getState(), movingId, tile.gx, tile.gy));
      if (result.ok) {
        movingId = null;
        HF.UI.showGhost(null);
        refreshModeUi();
      } else if (result.message) {
        HF.UI.showToast(result.message, 'error');
      }
    }

    function tapNormal(e) {
      const field = fieldAt(tileAt(e));
      closePanels();
      if (!field) return;
      if (field.status === 'plowed') {
        seedTargetId = field.id;
        HF.UI.showSeedSheet(getState());
      } else {
        openMenu({ kind: 'field', id: field.id }, { x: e.clientX, y: e.clientY });
      }
    }

    // ---------- pointer gestures ----------
    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('[data-open-modal], [data-thing]')) return;
      pointers.set(e.pointerId, localPoint(e));
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) };
        gesture = null;
        return;
      }
      if (pointers.size > 2) return;

      const tile = tileAt(e);
      const field = fieldAt(tile);
      gesture = { id: e.pointerId, start: localPoint(e), last: localPoint(e), moved: false, kind: 'pan' };

      if (mode === 'plow' && tile) {
        gesture.kind = 'plow';
        plowAt(tile, false);
      } else if (mode === 'move' && field) {
        gesture.kind = 'carry';
        movingId = field.id;
        HF.UI.showGhost(tile, true);
        refreshModeUi();
      } else if (mode && mode !== 'plow' && mode !== 'move' && field) {
        gesture.kind = 'paint';
        gesture.visited = new Set([field.id]);
        // Swiping seeds often starts on a planted field: no error for that.
        applyTool(field, mode === 'seed');
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) {
        if (movingId && e.pointerType === 'mouse') {
          const hover = tileAt(e);
          HF.UI.showGhost(hover, hover && !fieldAt(hover));
        }
        return;
      }
      const p = localPoint(e);
      pointers.set(e.pointerId, p);

      if (pinch && pointers.size >= 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch.dist > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, dist / pinch.dist);
        pinch.dist = dist;
        return;
      }
      if (!gesture || gesture.id !== e.pointerId) return;
      if (Math.hypot(p.x - gesture.start.x, p.y - gesture.start.y) > TAP_SLOP) gesture.moved = true;

      if (gesture.kind === 'pan' && gesture.moved) {
        closePanels();
        cam.x += p.x - gesture.last.x;
        cam.y += p.y - gesture.last.y;
        applyCamera();
      } else if (gesture.kind === 'plow') {
        plowAt(tileAt(e), true);
      } else if (gesture.kind === 'paint') {
        const field = fieldAt(tileAt(e));
        if (field && !gesture.visited.has(field.id)) {
          gesture.visited.add(field.id);
          applyTool(field, true);
        }
      } else if (gesture.kind === 'carry') {
        const tile = tileAt(e);
        HF.UI.showGhost(tile, tile && !fieldAt(tile));
      }
      gesture.last = p;
    });

    function endPointer(e) {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size < 2) pinch = null;
      const g = gesture;
      if (!g || g.id !== e.pointerId) return;
      gesture = null;
      if (e.type === 'pointercancel') return;

      if (g.kind === 'carry' && g.moved) {
        const tile = tileAt(e);
        if (tile && !fieldAt(tile)) dropField(tile);
        return;
      }
      if (g.kind !== 'pan' || g.moved) return;

      // A tap that did not start on a field/tool target.
      if (!mode) {
        tapNormal(e);
      } else if (mode === 'move' && movingId && tileAt(e)) {
        dropField(tileAt(e));
      } else {
        setMode(null); // tap on empty space cancels
      }
    }

    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      closePanels();
      const p = localPoint(e);
      zoomAt(p.x, p.y, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });

    window.addEventListener('resize', applyCamera);

    // Keep the open menu's timer fresh.
    window.setInterval(() => {
      if (menuTarget && !HF.UI.showFieldMenu(getState(), menuTarget)) menuTarget = null;
    }, 1000);

    // ---------- buttons ----------
    function handleMenuAction(action) {
      const state = getState();
      const target = menuTarget;
      if (!target) return;
      closePanels();
      if (action === 'tree') return void run(HF.Actions.harvestTree(state, target.id));
      if (action === 'feed') return void onStateChanged(HF.Actions.feedAnimal(state, target.id));
      if (action === 'collect') return void run(HF.Actions.collectAnimal(state, target.id));

      if (action.startsWith('fert-')) state.ui.selectedFertId = action.slice(5);
      setMode(action.startsWith('fert-') ? 'fertilizer' : action);
      const field = state.plots.find((p) => p.id === target.id);
      if (field) applyTool(field, false);
    }

    document.addEventListener('click', (e) => {
      const state = getState();

      const modeBtn = e.target.closest('[data-mode]');
      if (modeBtn) {
        HF.Audio.play('tap', state.settings);
        setMode(mode === modeBtn.dataset.mode ? null : modeBtn.dataset.mode);
        return;
      }

      if (e.target.closest('[data-cancel-mode]')) {
        setMode(null);
        return;
      }

      const thing = e.target.closest('[data-thing]');
      if (thing) {
        const [kind, id] = thing.dataset.thing.split(':');
        setMode(null);
        const r = thing.getBoundingClientRect();
        openMenu({ kind, id }, { x: r.left + r.width / 2, y: r.top });
        return;
      }

      const menuBtn = e.target.closest('[data-menu-action]');
      if (menuBtn) {
        handleMenuAction(menuBtn.dataset.menuAction);
        return;
      }

      const seedBtn = e.target.closest('[data-seed]');
      if (seedBtn) {
        const targetId = seedTargetId;
        setMode('seed', seedBtn.dataset.seed);
        const field = state.plots.find((p) => p.id === targetId);
        if (field) applyTool(field, false);
        HF.Storage.saveState(state);
        return;
      }

      if (e.target.closest('[data-close-seeds]')) {
        closePanels();
        return;
      }

      if (e.target.closest('[data-open-modal]')) setMode(null);

      const modalTrigger = e.target.closest('[data-open-modal]');
      if (modalTrigger) {
        HF.Audio.play('tap', state.settings);
        HF.UI.openModal(modalTrigger.dataset.openModal, state);
        return;
      }

      if (e.target.closest('[data-close-modal]') || e.target.id === 'modal-backdrop') {
        HF.Audio.play('tap', state.settings);
        HF.UI.closeModal();
        return;
      }

      const feedBtn = e.target.closest('[data-feed-animal]');
      if (feedBtn) {
        onStateChanged(HF.Actions.feedAnimal(state, feedBtn.dataset.feedAnimal));
        return;
      }

      const collectAniBtn = e.target.closest('[data-collect-animal]');
      if (collectAniBtn) {
        onStateChanged(HF.Actions.collectAnimal(state, collectAniBtn.dataset.collectAnimal));
        return;
      }

      const harvestTreeBtn = e.target.closest('[data-harvest-tree]');
      if (harvestTreeBtn) {
        onStateChanged(HF.Actions.harvestTree(state, harvestTreeBtn.dataset.harvestTree));
        return;
      }

      const buyFertBtn = e.target.closest('[data-buy-fert]');
      if (buyFertBtn) {
        onStateChanged(HF.Actions.buyFertilizer(state, buyFertBtn.dataset.buyFert));
        return;
      }

      const buyTreeBtn = e.target.closest('[data-buy-tree]');
      if (buyTreeBtn) {
        onStateChanged(HF.Actions.buyTree(state, buyTreeBtn.dataset.buyTree));
        return;
      }

      const buyDecoBtn = e.target.closest('[data-buy-deco]');
      if (buyDecoBtn) {
        onStateChanged(HF.Actions.buyDecoration(state, buyDecoBtn.dataset.buyDeco));
        return;
      }

      const buyAniBtn = e.target.closest('[data-buy-animal]');
      if (buyAniBtn) {
        onStateChanged(HF.Actions.buyAnimal(state, buyAniBtn.dataset.buyAnimal));
        return;
      }

      const pickSeedCloseBtn = e.target.closest('[data-pick-seed-close]');
      if (pickSeedCloseBtn) {
        HF.UI.closeModal();
        setMode('seed', pickSeedCloseBtn.dataset.pickSeedClose);
        return;
      }

      const sellBtn = e.target.closest('[data-sell-item]');
      if (sellBtn) {
        onStateChanged(
          HF.Actions.sellItem(state, sellBtn.dataset.sellItem, Number(sellBtn.dataset.sellQty || 1))
        );
        return;
      }

      const craftBtn = e.target.closest('[data-start-craft]');
      if (craftBtn) {
        onStateChanged(HF.Actions.startCraft(state, craftBtn.dataset.startCraft));
        return;
      }

      const collectCraftBtn = e.target.closest('[data-collect-craft]');
      if (collectCraftBtn) {
        onStateChanged(HF.Actions.collectCraft(state, collectCraftBtn.dataset.collectCraft));
        return;
      }

      const fulfillBtn = e.target.closest('[data-fulfill-order]');
      if (fulfillBtn) {
        onStateChanged(HF.Actions.fulfillOrder(state, fulfillBtn.dataset.fulfillOrder));
        return;
      }

      const refreshOrdBtn = e.target.closest('[data-refresh-order]');
      if (refreshOrdBtn) {
        onStateChanged(HF.Actions.refreshOrder(state, refreshOrdBtn.dataset.refreshOrder));
        return;
      }

      const claimQuestBtn = e.target.closest('[data-claim-quest]');
      if (claimQuestBtn) {
        onStateChanged(HF.Actions.claimQuest(state, claimQuestBtn.dataset.claimQuest));
        return;
      }

      const visitBtn = e.target.closest('[data-visit-neighbor]');
      if (visitBtn) {
        onStateChanged(
          HF.Actions.visitNeighbor(state, visitBtn.dataset.visitNeighbor, visitBtn.dataset.visitMode)
        );
        return;
      }

      if (e.target.closest('[data-claim-daily]')) {
        onStateChanged(HF.Actions.claimDailyReward(state));
        return;
      }

      const toggleBtn = e.target.closest('[data-toggle-setting]');
      if (toggleBtn) {
        const key = toggleBtn.dataset.toggleSetting;
        state.settings[key] = !(state.settings[key] !== false);
        HF.Audio.play('tap', state.settings);
        onStateChanged();
        return;
      }

      if (e.target.closest('[data-export-save]')) {
        const json = HF.Storage.exportBackup(state);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'happy-farm-backup.json';
        a.click();
        URL.revokeObjectURL(url);
        HF.UI.showToast('تم تنزيل ملف النسخة الاحتياطية!', 'success');
        return;
      }

      if (e.target.closest('[data-reset-game]')) {
        if (window.confirm('هل أنت متأكد من حذف التقدم الحالي وبدء مزرعة جديدة؟')) {
          HF.Storage.clearState();
          setMode(null);
          HF.App.resetToFreshState();
          HF.UI.closeModal();
          HF.UI.showToast('تم إنشاء مزرعة جديدة!', 'info');
        }
      }
    });

    document.addEventListener('change', (e) => {
      const input = e.target.closest('[data-import-save]');
      const file = input && input.files && input.files[0];
      if (!file) return;
      file.text().then((text) => {
        const parsed = HF.Storage.parseBackup(text);
        if (!parsed) {
          HF.UI.showToast('الملف ليس نسخة حفظ صالحة.', 'error');
          return;
        }
        if (!window.confirm('سيتم استبدال تقدمك الحالي بالنسخة. متابعة؟')) return;
        setMode(null);
        HF.UI.closeModal();
        HF.App.loadBackup(parsed);
        HF.UI.showToast('تم استرجاع النسخة!', 'success');
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (HF.UI.getActiveModal()) HF.UI.closeModal();
      else setMode(null);
    });

    centerCamera();
  }

  HF.Input = {
    initInput,
  };
})(window.HappyFarm = window.HappyFarm || {});
