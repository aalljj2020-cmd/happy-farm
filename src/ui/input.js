/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Unified Mouse & Touch Input Controller (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Pointer Events (`pointerdown`, `pointermove`, `pointerup`) handle Mouse,
 *   Trackpad, Touch, and Stylus uniformly including drag-painting across plots.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  function initInput(getState, onStateChanged) {
    const farmGrid = document.getElementById('farm-grid');
    let isDraggingPlots = false;
    const visitedDuringDrag = new Set();
    let cameraTap = null;

    function applyPlotAction(plotIndex, isDragStep) {
      const state = getState();
      const result = HF.Actions.interactWithPlot(
        state,
        plotIndex,
        state.ui.activeTool,
        isDragStep
      );

      if (result.ok) {
        onStateChanged(result);
      } else if (!isDragStep && result.message) {
        HF.UI.showToast(result.message, 'error');
      }
    }

    function getPlotIndexAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      if (!el) return null;
      const tile = el.closest('[data-plot-index]');
      if (!tile) return null;
      const idx = Number(tile.dataset.plotIndex);
      return Number.isInteger(idx) ? idx : null;
    }

    function placePlotAtPoint(clientX, clientY, silent) {
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      if (tool !== 'smart' && tool !== 'plow') {
        if (!silent) HF.UI.showToast('اختر أداة الحرث أولاً لوضع قطعة حقل جديدة.', 'info');
        return null;
      }
      const rect = farmGrid.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const size = state.boardSize || 16;
      const worldWidth = size * 56, worldHeight = size * 32;
      const x = (clientX - rect.left) * worldWidth / rect.width;
      const y = (clientY - rect.top) * worldHeight / rect.height;
      const insetX = worldWidth / 2 - 28, insetY = worldHeight / 2 - 16;
      if (insetX <= 0 || insetY <= 0 ||
          Math.abs(x - worldWidth / 2) / insetX + Math.abs(y - worldHeight / 2) / insetY > 1) return null;
      const tooClose = state.plots.some(plot => Number.isFinite(plot.x) && Number.isFinite(plot.y) &&
        Math.abs(x - plot.x) / 26.5 + Math.abs(y - plot.y) / 14.5 < 2.12);
      if (tooClose) {
        if (!silent) HF.UI.showToast('اترك مسافة بسيطة بين قطع الحرث.', 'info');
        return null;
      }
      const plot = {
        index: state.plots.length, x, y, unlocked: true, status: 'empty',
        cropId: null, watered: false, issue: null, issueChecked: false, progressSec: 0
      };
      state.plots.push(plot);
      const result = HF.Actions.interactWithPlot(state, plot.index, tool, false);
      if (result.ok) {
        onStateChanged(result);
        return plot.index;
      }
      state.plots.pop();
      if (!silent && result.message) HF.UI.showToast(result.message, 'error');
      return null;
    }

    farmGrid.addEventListener('pointerdown', (e) => {
      if (HF.Camera && HF.Camera.isEnabled()) {
        cameraTap = { pointerId: e.pointerId, plotIndex: getPlotIndexAtPoint(e.clientX, e.clientY) };
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      let idx = getPlotIndexAtPoint(e.clientX, e.clientY);
      isDraggingPlots = true;
      visitedDuringDrag.clear();
      if (idx === null) {
        idx = placePlotAtPoint(e.clientX, e.clientY, false);
        if (idx === null) { isDraggingPlots = false; return; }
      } else {
        applyPlotAction(idx, false);
      }
      visitedDuringDrag.add(idx);
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDraggingPlots) return;
      let idx = getPlotIndexAtPoint(e.clientX, e.clientY);
      if (idx === null) {
        idx = placePlotAtPoint(e.clientX, e.clientY, true);
        if (idx !== null) visitedDuringDrag.add(idx);
        return;
      }
      if (visitedDuringDrag.has(idx)) return;
      visitedDuringDrag.add(idx);
      applyPlotAction(idx, true);
    });

    window.addEventListener('pointerup', (e) => {
      if (!cameraTap || cameraTap.pointerId !== e.pointerId) return;
      const viewport = document.getElementById('farm-viewport');
      const moved = viewport && viewport.dataset.cameraMoved === '1';
      const releasedIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
      if (!moved) {
        if (cameraTap.plotIndex !== null && releasedIndex === cameraTap.plotIndex) {
          applyPlotAction(cameraTap.plotIndex, false);
        } else if (cameraTap.plotIndex === null && releasedIndex === null) {
          placePlotAtPoint(e.clientX, e.clientY, false);
        }
      }
      cameraTap = null;
      if (viewport) delete viewport.dataset.cameraMoved;
    });

    function endDrag() {
      isDraggingPlots = false;
      visitedDuringDrag.clear();
    }

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    farmGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tile = e.target.closest('[data-plot-index]');
      if (!tile) return;
      e.preventDefault();
      applyPlotAction(Number(tile.dataset.plotIndex), false);
    });

    document.addEventListener('click', (e) => {
      const state = getState();

      const toolBtn = e.target.closest('[data-tool]');
      if (toolBtn) {
        state.ui.activeTool = toolBtn.dataset.tool;
        HF.Audio.play('tap', state.settings);
        onStateChanged();
        return;
      }

      const seedBtn = e.target.closest('[data-select-seed]');
      if (seedBtn) {
        state.ui.selectedSeedId = seedBtn.dataset.selectSeed;
        if (state.ui.activeTool !== 'smart') state.ui.activeTool = 'seed';
        HF.Audio.play('tap', state.settings);
        onStateChanged();
        return;
      }

      const fertBtn = e.target.closest('[data-select-fert]');
      if (fertBtn) {
        state.ui.selectedFertId = fertBtn.dataset.selectFert;
        state.ui.activeTool = 'fertilizer';
        HF.Audio.play('tap', state.settings);
        onStateChanged();
        return;
      }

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
        state.ui.selectedSeedId = pickSeedCloseBtn.dataset.pickSeedClose;
        state.ui.activeTool = 'seed';
        HF.Audio.play('tap', state.settings);
        HF.UI.closeModal();
        onStateChanged();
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
          HF.App.resetToFreshState();
          HF.UI.closeModal();
          HF.UI.showToast('تم إنشاء مزرعة جديدة!', 'info');
        }
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && HF.UI.getActiveModal()) {
        HF.UI.closeModal();
      }
    });
  }

  HF.Input = {
    initInput,
  };
})(window.HappyFarm = window.HappyFarm || {});
