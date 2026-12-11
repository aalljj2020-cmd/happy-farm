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
    const ghostLayer = document.getElementById('ghost-layer') || farmGrid;
    const viewportEl = document.getElementById('farm-viewport');
    let isDraggingPlots = false;
    const visitedDuringDrag = new Set();
    let cameraTap = null;
    let activePaintPointer = null;
    let holdToMove = null;
    let holdTimer = null;
    let pendingMoveDrop = null;
    let harvestDrag = null;
    let seedDrag = null;
    let supplyDrag = null;
    let activeSeedId = null;
    let activeHarvestMode = false;
    let activeHarvestCursor = false;
    let harvestHoverTimer = null;
    let harvestHoverPlotIndex = null;
    let plotSweep = null; // { pointerId, kind: 'seed' | 'harvest', seedId }
    let equippedSupply = null; // { uid, typeId } — stays active until 👆 Interact is pressed!
    let hoveredTargetEl = null;
    let hoveredPartEl = null;
    let hoveredMultiPlotEls = [];
    let lastPointerClient = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    function getSmartAreaSide(state) {
      const s = Number(state && state.ui && (state.ui.smartAreaSide || state.ui.areaSide));
      return [1, 2, 3, 4].includes(s) ? s : 1;
    }

    function getPlowAreaSide(state) {
      const s = Number(state && state.ui && (state.ui.plowAreaSide || state.ui.areaSide));
      return [1, 2, 3, 4].includes(s) ? s : 1;
    }

    function getAreaSide(state) {
      const tool = state && state.ui && state.ui.activeTool;
      return tool === 'plow' ? getPlowAreaSide(state) : getSmartAreaSide(state);
    }

    function closeAllAreaPopovers() {
      document.querySelectorAll('.tool-btn-wrap.popover-open').forEach(w => w.classList.remove('popover-open'));
    }

    // ===== Frameless Floating Harvest Basket Cursor (Mouse 1s Stationary Hover Only — No Bubble!) =====
    function clearHarvestHoverTimer() {
      if (harvestHoverTimer) {
        clearTimeout(harvestHoverTimer);
        harvestHoverTimer = null;
      }
      harvestHoverPlotIndex = null;
    }

    function clearHarvestCursor() {
      clearHarvestHoverTimer();
      activeHarvestCursor = false;
      activeHarvestMode = false;
      const el = document.getElementById('harvest-cursor-icon');
      if (el) el.remove();
    }

    function moveHarvestCursor(clientX, clientY) {
      const el = document.getElementById('harvest-cursor-icon');
      if (!el) return;
      el.style.left = clientX + 'px';
      el.style.top = clientY + 'px';
    }

    function activateHarvestCursor(clientX, clientY) {
      clearHarvestHoverTimer();
      removeFloatingDragBoxes();
      clearSeedCursor();
      equippedSupply = null;
      const st = getState();
      if (st && st.ui) st.ui.equippedSupplyUid = null;
      activeHarvestCursor = true;
      activeHarvestMode = true;
      let el = document.getElementById('harvest-cursor-icon');
      if (!el) {
        el = document.createElement('div');
        el.id = 'harvest-cursor-icon';
        el.className = 'harvest-cursor-icon';
        el.setAttribute('aria-hidden', 'true');
        el.innerHTML =
          '<svg viewBox="0 0 64 64" class="art-svg">' +
            '<path d="M18 28 Q32 8 46 28" fill="none" stroke="#8c541c" stroke-width="4.5" stroke-linecap="round"/>' +
            '<path d="M12 28 H52 L46 53 Q45 57 40 57 H24 Q19 57 18 53 Z" fill="#dfa24f" stroke="#7d4714" stroke-width="2.5" stroke-linejoin="round"/>' +
            '<path d="M15 36 H49 M17 45 H47 M25 28 L27 57 M39 28 L37 57 M32 28 V57" stroke="#9e5f1e" stroke-width="2"/>' +
            '<rect x="10" y="25" width="44" height="6" rx="3" fill="#f0ba67" stroke="#7d4714" stroke-width="2"/>' +
          '</svg>';
        document.body.appendChild(el);
      }
      const cx = Number.isFinite(clientX) ? clientX : lastPointerClient.x;
      const cy = Number.isFinite(clientY) ? clientY : lastPointerClient.y;
      moveHarvestCursor(cx, cy);
    }

    // ===== Frameless Floating Plant Cursor (No Bubble/Background) =====
    function clearSeedCursor() {
      activeSeedId = null;
      const el = document.getElementById('seed-cursor-icon');
      if (el) el.remove();
      clearMultiHoverGhost();
    }

    function moveSeedCursor(clientX, clientY) {
      const el = document.getElementById('seed-cursor-icon');
      if (!el) return;
      el.style.left = clientX + 'px';
      el.style.top = clientY + 'px';
    }

    function activateSeedCursor(seedId, clientX, clientY) {
      clearHarvestCursor();
      removeFloatingDragBoxes();
      equippedSupply = null;
      const st = getState();
      if (st && st.ui) st.ui.equippedSupplyUid = null;
      activeSeedId = seedId;
      let el = document.getElementById('seed-cursor-icon');
      if (!el) {
        el = document.createElement('div');
        el.id = 'seed-cursor-icon';
        el.className = 'seed-cursor-icon';
        el.setAttribute('aria-hidden', 'true');
        document.body.appendChild(el);
      }
      el.dataset.seedId = seedId;
      el.innerHTML = HF.Art.getItemSvg(seedId);
      const cx = Number.isFinite(clientX) ? clientX : lastPointerClient.x;
      const cy = Number.isFinite(clientY) ? clientY : lastPointerClient.y;
      moveSeedCursor(cx, cy);
    }

    function triggerHappyAnimal(uid) {
      if (!uid) return;
      window.setTimeout(() => {
        const el = farmGrid.querySelector('[data-animal-uid="' + uid + '"]');
        if (!el) return;
        el.classList.add('is-happy');
        window.setTimeout(() => {
          const cur = farmGrid.querySelector('[data-animal-uid="' + uid + '"]');
          if (cur) cur.classList.remove('is-happy');
        }, 1600);
      }, 30);
    }

    // ===== Classic Family Farm Green Loading Ghost & Action Queue =====
    const actionQueue = [];
    const queuedActionKeys = new Set();
    let activeActionJob = null;
    let actionRafId = null;

    function getEntityPartWorldAnchor(job) {
      const isAnimal = job.kind === 'animal-feed' || job.kind === 'animal-collect';
      const isMachine = job.kind === 'machine-craft' || job.kind === 'machine-collect';
      if (!isAnimal && !isMachine) return null;
      const isCollect = job.kind === 'animal-collect' || job.kind === 'machine-collect';
      const attr = isAnimal ? 'data-animal-uid' : 'data-machine-uid';
      const host = farmGrid.querySelector('[' + attr + '="' + job.uid + '"]');
      let targetEl = null;
      if (host) {
        if (isCollect) {
          const slots = Array.from(host.querySelectorAll('.output-item-slot'));
          if (slots.length) {
            if (job.slotIndex !== undefined && slots[job.slotIndex]) {
              targetEl = slots[job.slotIndex];
            } else {
              const nonBusy = slots.filter(s => !s.classList.contains('is-loading-green'));
              targetEl = nonBusy.length ? nonBusy[nonBusy.length - 1] : slots[slots.length - 1];
            }
          }
          if (!targetEl) targetEl = host.querySelector('.trough-output');
        } else {
          targetEl = host.querySelector('.trough-input');
        }
      }
      const gridRect = farmGrid.getBoundingClientRect();
      const c = HF.Data.GAME_CONFIG;
      if (targetEl && gridRect.width && gridRect.height) {
        const r = targetEl.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          const scaleX = c.WORLD_W / gridRect.width;
          const scaleY = c.WORLD_H / gridRect.height;
          return {
            el: targetEl,
            x: (r.left + r.width / 2 - gridRect.left) * scaleX,
            y: (r.top + r.height / 2 - gridRect.top) * scaleY,
            w: Math.max(20, r.width * scaleX),
            h: Math.max(18, r.height * scaleY),
            isUnit: isCollect && targetEl.classList.contains('output-item-slot'),
          };
        }
      }
      // Fallback world anchor aligned with embedded trough positions
      return {
        el: targetEl,
        x: job.x + (isCollect ? -34 : 34),
        y: job.y + 24,
        w: isCollect ? 24 : 56,
        h: 22,
        isUnit: isCollect,
      };
    }

    function createActionOverlay(job) {
      const part = getEntityPartWorldAnchor(job);
      if (part) {
        job.partX = part.x;
        job.partY = part.y;
        job.partH = part.h;
        if (part.el) {
          part.el.classList.add('is-loading-green');
          job.partEl = part.el;
        }
        const tile = document.createElement('div');
        tile.className = 'action-queue-part' + (part.isUnit ? ' unit' : ' trough');
        tile.style.left = (part.x - part.w / 2 - 2) + 'px';
        tile.style.top = (part.y - part.h / 2 - 2) + 'px';
        tile.style.width = (part.w + 4) + 'px';
        tile.style.height = (part.h + 4) + 'px';
        ghostLayer.appendChild(tile);
        job.tileEl = tile;
        return;
      }
      const tile = document.createElement('div');
      tile.className = 'action-queue-tile';
      tile.style.left = (job.x - 28) + 'px';
      tile.style.top = (job.y - 16) + 'px';
      ghostLayer.appendChild(tile);
      job.tileEl = tile;
    }

    function cleanupActionJob(job) {
      if (!job) return;
      queuedActionKeys.delete(job.key);
      if (job.partEl) job.partEl.classList.remove('is-loading-green');
      if (job.tileEl && job.tileEl.parentNode) job.tileEl.remove();
      if (job.barEl && job.barEl.parentNode) job.barEl.remove();
    }

    function executeActionJob(job) {
      const state = getState();
      if (job.kind === 'seed') {
        const p = state.plots.find(x => x.index === job.plotIndex);
        if (p && p.status === 'plowed') {
          state.ui.selectedSeedId = job.seedId || state.ui.selectedSeedId || 'clover';
          const res = HF.Actions.interactWithPlot(state, job.plotIndex, 'seed', true);
          if (res.ok) onStateChanged(res);
          else if (res.message) HF.UI.showToast(res.message, 'error');
        }
      } else if (job.kind === 'harvest') {
        const p = state.plots.find(x => x.index === job.plotIndex);
        if (p && p.status === 'ready') {
          const res = HF.Actions.interactWithPlot(state, job.plotIndex, 'harvest', true);
          if (res.ok) onStateChanged(res);
        }
      } else if (job.kind === 'tree-harvest') {
        const t = state.trees.find(x => x.uid === job.uid);
        if (t && t.status === 'ready') {
          const res = HF.Actions.harvestTree(state, job.uid);
          if (res.ok) onStateChanged(res);
        }
      } else if (job.kind === 'animal-feed') {
        const res = HF.Actions.feedAnimal(state, job.uid);
        onStateChanged(res);
        if (res && res.ok) triggerHappyAnimal(job.uid);
      } else if (job.kind === 'animal-collect') {
        const a = state.animals.find(x => x.uid === job.uid);
        if (a && ((a.outputStock || 0) > 0 || a.status === 'ready')) {
          const res = HF.Actions.collectAnimal(state, job.uid);
          if (res.ok) {
            onStateChanged(res);
            triggerHappyAnimal(job.uid);
          }
        }
      } else if (job.kind === 'machine-craft') {
        const res = HF.Actions.startMachineCraft(state, job.uid, job.recipeId);
        onStateChanged(res);
      } else if (job.kind === 'machine-collect') {
        const m = (state.machines || []).find(x => x.uid === job.uid);
        if (m && ((Array.isArray(m.outputStock) && m.outputStock.length > 0) || m.status === 'ready')) {
          const res = HF.Actions.collectMachine(state, job.uid, job.slotIndex);
          if (res.ok) onStateChanged(res);
        }
      }
      if (HF.Input && HF.Input.refreshHoverTooltip) HF.Input.refreshHoverTooltip();
    }

    function pumpActionQueue() {
      if (activeActionJob) return;
      if (!actionQueue.length) return;
      const job = actionQueue.shift();
      activeActionJob = job;
      job.startedAt = performance.now();

      const bar = document.createElement('div');
      bar.className = 'action-queue-bar';
      const hasPart = Number.isFinite(job.partX) && Number.isFinite(job.partY);
      bar.style.left = (hasPart ? job.partX : job.x) + 'px';
      bar.style.top = (hasPart ? (job.partY - (job.partH || 22) / 2 - 6) : (job.y - 24)) + 'px';
      bar.innerHTML = '<div class="action-queue-fill"></div><span class="action-queue-text">' + job.label + ': 0%</span>';
      ghostLayer.appendChild(bar);
      job.barEl = bar;
      const fillEl = bar.querySelector('.action-queue-fill');
      const textEl = bar.querySelector('.action-queue-text');

      function step(now) {
        if (activeActionJob !== job) return;
        const ratio = Math.min(1, (now - job.startedAt) / job.durationMs);
        const pct = Math.round(ratio * 100);
        if (fillEl) fillEl.style.width = pct + '%';
        if (textEl) textEl.textContent = job.label + ': ' + pct + '%';
        if (ratio >= 1) {
          cleanupActionJob(job);
          activeActionJob = null;
          executeActionJob(job);
          pumpActionQueue();
          return;
        }
        actionRafId = window.requestAnimationFrame(step);
      }
      actionRafId = window.requestAnimationFrame(step);
    }

    let actionSeq = 0;
    function enqueueFarmAction(opts) {
      const baseKey = opts.kind + ':' + (opts.plotIndex !== undefined ? opts.plotIndex : opts.uid);
      if (!opts.allowMulti && queuedActionKeys.has(baseKey)) return false;
      const key = opts.allowMulti ? (baseKey + ':' + (++actionSeq)) : baseKey;
      queuedActionKeys.add(key);
      const label = opts.kind === 'seed' ? 'الزراعة'
        : opts.kind === 'harvest' ? 'حصاد'
        : opts.kind === 'tree-harvest' ? 'قطف'
        : opts.kind === 'animal-feed' ? 'تطعيم'
        : opts.kind === 'machine-craft' ? 'تعبئة'
        : 'تجميع';
      const job = Object.assign({ key, label, durationMs: 420 }, opts);
      createActionOverlay(job);
      actionQueue.push(job);
      pumpActionQueue();
      return true;
    }

    function formatHoverTime(sec) {
      const s = Math.max(0, Math.ceil(sec || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
    }

    // ===== Multi-Tile Area Math (1x / 4x / 9x / 16x for Plow, Seed & Harvest Only) =====
    function getAreaTileCoords(state, rawX, rawY, side, mode) {
      const s = [1, 2, 3, 4].includes(Number(side)) ? Number(side) : 1;
      if (s === 1) {
        let x = rawX;
        let y = rawY;
        if (mode === 'plow') {
          const half = toolFootprint('plow');
          const clamped = clampWorldPointToLand(state, x, y, half);
          x = clamped.x;
          y = clamped.y;
          const snapped = snapSoilMagnet(state, x, y);
          if (footprintInsideLand(state, snapped.x, snapped.y, half, half)) {
            x = snapped.x;
            y = snapped.y;
          }
        }
        return [{
          x,
          y,
          valid: mode === 'plow' ? checkPlacementValid(state, 'plow', x, y) : true,
        }];
      }

      let g = worldGridPoint(rawX, rawY);
      // Align smoothly to nearby existing plots so 4x/9x/16x grids lock cleanly edge-to-edge
      let nearest = null;
      let nearestDist = Infinity;
      for (let i = 0; i < state.plots.length; i++) {
        const p = state.plots[i];
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
        const d = gridBoxDist(rawX, rawY, p.x, p.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = p;
        }
      }
      if (nearest && nearestDist <= (mode === 'area' ? s + 0.75 : 2.6)) {
        const ng = worldGridPoint(nearest.x, nearest.y);
        const agx = s % 2 === 1
          ? ng.gx + Math.round(g.gx - ng.gx)
          : ng.gx + Math.floor(g.gx - ng.gx) + 0.5;
        const agy = s % 2 === 1
          ? ng.gy + Math.round(g.gy - ng.gy)
          : ng.gy + Math.floor(g.gy - ng.gy) + 0.5;
        const snappedWorld = gridToWorldPoint(agx, agy);
        if (mode === 'area' || Math.hypot(snappedWorld.x - rawX, snappedWorld.y - rawY) <= 10) {
          g = { gx: agx, gy: agy };
        }
      }

      const start = -(s - 1) / 2;
      const tiles = [];
      for (let iy = 0; iy < s; iy++) {
        for (let ix = 0; ix < s; ix++) {
          const pt = gridToWorldPoint(g.gx + start + ix, g.gy + start + iy);
          tiles.push({
            x: pt.x,
            y: pt.y,
            valid: mode === 'plow' ? checkPlacementValid(state, 'plow', pt.x, pt.y) : true,
          });
        }
      }
      return tiles;
    }

    function getPlotsInArea(state, rawX, rawY, side, statusFilter) {
      const s = [1, 2, 3, 4].includes(Number(side)) ? Number(side) : 1;
      const tiles = getAreaTileCoords(state, rawX, rawY, s, 'area');
      const matched = [];
      const seen = new Set();
      for (let i = 0; i < tiles.length; i++) {
        const t = tiles[i];
        let bestPlot = null;
        let bestD = 0.62;
        for (let j = 0; j < state.plots.length; j++) {
          const p = state.plots[j];
          if (seen.has(p.index)) continue;
          if (statusFilter && p.status !== statusFilter) continue;
          const d = gridBoxDist(t.x, t.y, p.x, p.y);
          if (d < bestD) {
            bestD = d;
            bestPlot = p;
          }
        }
        if (bestPlot) {
          seen.add(bestPlot.index);
          matched.push(bestPlot);
        }
      }
      return { tiles, matched };
    }

    function clearMultiPlowGhost() {
      const el = ghostLayer.querySelector('#multi-plow-ghost');
      if (el) el.remove();
    }

    function renderMultiPlowGhost(state, rawX, rawY) {
      const side = getPlowAreaSide(state);
      const tiles = getAreaTileCoords(state, rawX, rawY, side, 'plow');
      let wrap = ghostLayer.querySelector('#multi-plow-ghost');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'multi-plow-ghost';
        wrap.className = 'multi-plow-ghost';
        ghostLayer.appendChild(wrap);
      }
      wrap.innerHTML = tiles.map(t =>
        '<div class="multi-plow-tile ' + (t.valid ? 'valid' : 'invalid') +
        '" style="left:' + (t.x - 28) + 'px;top:' + (t.y - 16) + 'px"></div>'
      ).join('');
      return tiles;
    }

    function clearMultiHoverGhost() {
      const el = ghostLayer.querySelector('#multi-hover-ghost');
      if (el) el.remove();
      if (hoveredMultiPlotEls.length) {
        hoveredMultiPlotEls.forEach(pEl => pEl.classList.remove('hover-yellow-target'));
        hoveredMultiPlotEls = [];
      }
    }

    function renderMultiHoverGhost(tiles, matchedPlots) {
      let wrap = ghostLayer.querySelector('#multi-hover-ghost');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'multi-hover-ghost';
        wrap.className = 'multi-hover-ghost';
        ghostLayer.appendChild(wrap);
      }
      wrap.innerHTML = tiles.map(t =>
        '<div class="multi-hover-tile" style="left:' + (t.x - 28) + 'px;top:' + (t.y - 16) + 'px"></div>'
      ).join('');
      if (hoveredMultiPlotEls.length) {
        hoveredMultiPlotEls.forEach(pEl => pEl.classList.remove('hover-yellow-target'));
        hoveredMultiPlotEls = [];
      }
      (matchedPlots || []).forEach(p => {
        const pEl = farmGrid.querySelector('[data-plot-index="' + p.index + '"]');
        if (pEl) {
          pEl.classList.add('hover-yellow-target');
          hoveredMultiPlotEls.push(pEl);
        }
      });
    }

    function plowTilesBatch(state, tiles) {
      const validTiles = (tiles || []).filter(t => t.valid && checkPlacementValid(state, 'plow', t.x, t.y));
      if (!validTiles.length) {
        HF.UI.showToast('لا توجد مساحة صالحة للحرث هنا.', 'info');
        return 0;
      }
      const plowCost = HF.Data.GAME_CONFIG.PLOW_COST || 0;
      const isDev = Boolean(HF.Data.GAME_CONFIG.DEV_MODE);
      let plowed = 0;
      let sumX = 0;
      let sumY = 0;
      let lastErr = '';
      for (let i = 0; i < validTiles.length; i++) {
        const t = validTiles[i];
        if (!checkPlacementValid(state, 'plow', t.x, t.y)) continue;
        if (!isDev && state.coins < plowCost) {
          lastErr = 'رصيد العملات غير كافٍ لإكمال الحرث!';
          break;
        }
        const plot = {
          index: state.plots.length,
          x: t.x,
          y: t.y,
          unlocked: true,
          status: 'empty',
          cropId: null,
          watered: false,
          issue: null,
          issueChecked: true,
          progressSec: 0,
        };
        state.plots.push(plot);
        const res = HF.Actions.interactWithPlot(state, plot.index, 'plow', true);
        if (res.ok) {
          plowed += 1;
          sumX += t.x;
          sumY += t.y;
        } else {
          state.plots.pop();
          lastErr = res.message || lastErr;
          break;
        }
      }
      if (plowed > 0) {
        state.ui.contextTarget = null;
        const cx = sumX / plowed;
        const cy = sumY / plowed;
        const totalCost = plowCost * plowed;
        onStateChanged({
          ok: true,
          sound: 'plow',
          effect: {
            x: cx,
            y: cy,
            burstColor: '#c28546',
            burstCount: Math.min(20, 8 + plowed * 2),
            floatText: plowed > 1
              ? ('🪓 حرث ' + plowed + (totalCost > 0 && !isDev ? (' (-' + totalCost + ' 🪙)') : ''))
              : (totalCost > 0 && !isDev ? ('-' + totalCost + ' 🪙') : '🪓 حرث'),
            floatColor: '#fde68a',
          },
        });
      } else if (lastErr) {
        HF.UI.showToast(lastErr, 'error');
      }
      return plowed;
    }

    function buildEntityBarnLines(state, productId, ingredientIds) {
      const lines = [];
      if (productId) {
        const pInfo = HF.Data.getItemInfo(productId);
        const pQty = (state.barn && state.barn[productId]) || 0;
        lines.push('<div class="hover-tip-sub">' + (pInfo ? pInfo.name : productId) + ' في الحظيرة: <strong>' + pQty + '</strong></div>');
      }
      const seen = new Set();
      (ingredientIds || []).forEach(id => {
        if (!id || seen.has(id)) return;
        seen.add(id);
        const info = HF.Data.getItemInfo(id);
        const qty = (state.barn && state.barn[id]) || 0;
        lines.push('<div class="hover-tip-sub">' + (info ? info.name : id) + ' في الحظيرة: <strong>' + qty + '</strong></div>');
      });
      return lines.join('');
    }

    let lastHoverClient = null;
    function clearHoverHighlight() {
      clearHarvestHoverTimer();
      if (hoveredTargetEl) {
        hoveredTargetEl.classList.remove('hover-yellow-target');
        hoveredTargetEl = null;
      }
      if (hoveredPartEl) {
        hoveredPartEl.classList.remove('hover-yellow-part');
        hoveredPartEl = null;
      }
      clearMultiHoverGhost();
      clearMultiPlowGhost();
      lastHoverClient = null;
      const tip = ghostLayer.querySelector('#farm-hover-tooltip');
      if (tip) tip.remove();
    }

    function setHoverTooltipHtml(html, wx, wy) {
      if (!html) {
        const old = ghostLayer.querySelector('#farm-hover-tooltip');
        if (old) old.remove();
        return;
      }
      let tip = ghostLayer.querySelector('#farm-hover-tooltip');
      if (!tip) {
        tip = document.createElement('div');
        tip.id = 'farm-hover-tooltip';
        tip.className = 'farm-hover-tooltip';
        ghostLayer.appendChild(tip);
      }
      tip.innerHTML = html;
      tip.style.left = wx + 'px';
      tip.style.top = wy + 'px';
    }

    function updateMouseHoverHighlight(clientX, clientY) {
      if (pendingMoveDrop || pendingPlowPreview || harvestDrag || seedDrag || supplyDrag ||
          (holdToMove && holdToMove.activated) || (viewportEl && viewportEl.classList.contains('is-panning'))) {
        clearHoverHighlight();
        return;
      }
      lastHoverClient = { x: clientX, y: clientY };
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      const plowSide = getPlowAreaSide(state);
      const smartSide = getSmartAreaSide(state);

      // Mouse Live Multi-Tile Plow Preview (1x / 4x / 9x / 16x — green valid / red occupied)
      if (tool === 'plow') {
        clearHarvestHoverTimer();
        if (hoveredTargetEl) { hoveredTargetEl.classList.remove('hover-yellow-target'); hoveredTargetEl = null; }
        if (hoveredPartEl) { hoveredPartEl.classList.remove('hover-yellow-part'); hoveredPartEl = null; }
        clearMultiHoverGhost();
        const overViewport = viewportEl && (document.elementFromPoint(clientX, clientY) && viewportEl.contains(document.elementFromPoint(clientX, clientY)));
        const pt = overViewport ? worldPointAt(clientX, clientY) : null;
        if (!pt) {
          clearMultiPlowGhost();
          setHoverTooltipHtml('', 0, 0);
          return;
        }
        const tiles = renderMultiPlowGhost(state, pt.x, pt.y);
        const validCount = tiles.filter(t => t.valid).length;
        const label = validCount > 0
          ? ('🪓 انقر للحرث (' + validCount + '/' + tiles.length + ')')
          : 'المساحة غير متاحة للحرث';
        setHoverTooltipHtml('<div class="hover-tip-label">' + label + '</div>', pt.x, pt.y - (plowSide * 14 + 14));
        return;
      }
      clearMultiPlowGhost();

      const el = document.elementFromPoint(clientX, clientY);
      const target = el && el.closest && el.closest('[data-plot-index],[data-tree-uid],[data-animal-uid],[data-machine-uid],[data-decor-uid],[data-supply-uid],[data-world-building]');

      // Auto-Operate tool hover (⚡ applies ONLY to Animals & Machines!)
      if (tool === 'auto') {
        clearHarvestHoverTimer();
        clearMultiHoverGhost();
        if (hoveredPartEl) { hoveredPartEl.classList.remove('hover-yellow-part'); hoveredPartEl = null; }
        if (!target || !farmGrid.contains(target) || (!target.dataset.animalUid && !target.dataset.machineUid)) {
          if (hoveredTargetEl) { hoveredTargetEl.classList.remove('hover-yellow-target'); hoveredTargetEl = null; }
          setHoverTooltipHtml('', 0, 0);
          return;
        }
        if (hoveredTargetEl && hoveredTargetEl !== target) hoveredTargetEl.classList.remove('hover-yellow-target');
        hoveredTargetEl = target;
        target.classList.add('hover-yellow-target');
        if (target.dataset.animalUid) {
          const ani = state.animals.find(a => a.uid === target.dataset.animalUid);
          const def = ani && HF.Data.ANIMALS[ani.typeId];
          if (ani && def) {
            const msg = ani.autoEnabled
              ? ('⚡ التشغيل التلقائي مفعّل (' + def.name + ') — انقر للإطفاء')
              : ('⚡ انقر لتفعيل التشغيل التلقائي لـ ' + def.name);
            setHoverTooltipHtml('<div class="hover-tip-label">' + msg + '</div><div class="hover-tip-sub">يستهلك <strong>1 ⚡</strong> لكل عملية إطعام أو جمع</div>', ani.x, ani.y - 46);
          }
        } else if (target.dataset.machineUid) {
          const m = (state.machines || []).find(x => x.uid === target.dataset.machineUid);
          const def = m && HF.Data.MACHINES[m.typeId];
          if (m && def) {
            const msg = m.autoEnabled
              ? ('⚡ التشغيل التلقائي مفعّل (' + def.name + ') — انقر للإطفاء')
              : ('⚡ انقر لتفعيل التشغيل التلقائي لـ ' + def.name);
            setHoverTooltipHtml('<div class="hover-tip-label">' + msg + '</div><div class="hover-tip-sub">يستهلك <strong>1 ⚡</strong> لكل عملية تعبئة أو استلام</div>', m.x, m.y - 46);
          }
        }
        return;
      }

      // Multi-tile (4x/9x/16x) Yellow Interactive Ghost when planting or hovering soil in smart mode
      const isSoilHover = Boolean(target && target.dataset.plotIndex !== undefined && farmGrid.contains(target));
      if (smartSide > 1 && (activeSeedId || (tool === 'smart' && isSoilHover))) {
        clearHarvestHoverTimer();
        const pt = worldPointAt(clientX, clientY);
        const overFarm = Boolean(el && viewportEl && viewportEl.contains(el));
        if (pt && overFarm && (!target || isSoilHover)) {
          if (hoveredTargetEl) { hoveredTargetEl.classList.remove('hover-yellow-target'); hoveredTargetEl = null; }
          if (hoveredPartEl) { hoveredPartEl.classList.remove('hover-yellow-part'); hoveredPartEl = null; }
          const filterStatus = activeSeedId ? 'plowed' : 'ready';
          const area = getPlotsInArea(state, pt.x, pt.y, smartSide, filterStatus);
          renderMultiHoverGhost(area.tiles, area.matched);
          const cx = area.tiles.reduce((s, t) => s + t.x, 0) / area.tiles.length;
          const cy = area.tiles.reduce((s, t) => s + t.y, 0) / area.tiles.length;
          let caption = '';
          if (activeSeedId && HF.Data.CROPS[activeSeedId]) {
            caption = area.matched.length > 0
              ? ('انقر لتزرع ' + HF.Data.CROPS[activeSeedId].name + ' (' + area.matched.length + '/' + area.tiles.length + ')')
              : ('لا توجد تربة محروثة هنا (' + (smartSide * smartSide) + '×)');
          } else if (area.matched.length > 0) {
            caption = 'انقر لتحصد ' + area.matched.length + ' محاصيل جاهزة (' + (smartSide * smartSide) + '×)';
          } else if (isSoilHover) {
            const hoveredPlot = state.plots.find(p => p.index === Number(target.dataset.plotIndex));
            if (hoveredPlot && hoveredPlot.status === 'plowed') caption = 'تربة جاهزة — انقر لاختيار البذور';
            else if (hoveredPlot && hoveredPlot.status === 'growing') {
              const crop = HF.Data.CROPS[hoveredPlot.cropId];
              caption = (crop ? crop.name : 'ينمو') + ' — ' + formatHoverTime(HF.State.getPlotRemainingSeconds(hoveredPlot)) + ' متبقي';
            }
          }
          setHoverTooltipHtml(caption ? '<div class="hover-tip-label">' + caption + '</div>' : '', cx, cy - (smartSide * 14 + 10));
          return;
        }
      }
      clearMultiHoverGhost();

      if (!target || !farmGrid.contains(target)) {
        clearHoverHighlight();
        return;
      }

      // ===== SEPARATED YELLOW INTERACTIVE GHOST FOR ANIMALS & MACHINES =====
      if (target.dataset.animalUid || target.dataset.machineUid) {
        clearHarvestHoverTimer();
        if (hoveredTargetEl) {
          hoveredTargetEl.classList.remove('hover-yellow-target');
          hoveredTargetEl = null;
        }
        const isAnimal = Boolean(target.dataset.animalUid);
        const overOutput = Boolean(el && el.closest && el.closest('.trough-output, .output-item-slot'));
        const overRecipe = Boolean(el && el.closest && el.closest('.trough-recipe'));
        const inputEl = target.querySelector('.trough-input');
        const outputEl = target.querySelector('.trough-output');
        const recipeEl = target.querySelector('.trough-recipe');

        if (isAnimal) {
          const ani = state.animals.find(a => a.uid === target.dataset.animalUid);
          const def = ani && HF.Data.ANIMALS[ani.typeId];
          if (!ani || !def) { clearHoverHighlight(); return; }
          const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
          const feedCount = ani.feedStock || 0;
          const outCount = (ani.outputStock || 0) > 0 ? ani.outputStock : (ani.status === 'ready' ? 1 : 0);
          const prod = HF.Data.PRODUCTS[def.productId];
          const feedCrop = HF.Data.CROPS[def.feedCropId];
          const highlightOutput = overOutput && outCount > 0 && outputEl;
          const nextPart = highlightOutput ? outputEl : inputEl;
          if (hoveredPartEl && hoveredPartEl !== nextPart) hoveredPartEl.classList.remove('hover-yellow-part');
          hoveredPartEl = nextPart || null;
          if (hoveredPartEl) hoveredPartEl.classList.add('hover-yellow-part');

          let headerLine = '';
          let meterHtml = '';
          if (highlightOutput) {
            headerLine = 'انقر للجمع (' + (prod ? prod.name : 'منتج') + ' ×' + outCount + ')';
          } else {
            headerLine = feedCount >= feedCap
              ? (def.name + ' · صندوق الإطعام ممتلئ (' + feedCount + '/' + feedCap + ')')
              : ('انقر لتطعمه ' + (feedCrop ? feedCrop.name : 'علف') + ' الآن (' + feedCount + '/' + feedCap + ')');
            if (ani.status === 'producing') {
              const total = Math.max(1, def.produceSeconds);
              const prog = Math.min(total, ani.progressSec || 0);
              const pct = Math.round((prog / total) * 100);
              const rem = Math.max(0, Math.ceil(total - prog));
              meterHtml =
                '<div class="hover-tip-meter">' +
                  '<div class="hover-tip-bar"><div class="hover-tip-fill" style="width:' + pct + '%"></div></div>' +
                  '<span class="hover-tip-timer">⏱ ' + formatHoverTime(rem) + ' · ' + pct + '%</span>' +
                '</div>';
            }
          }
          const autoLine = ani.autoEnabled ? '<div class="hover-tip-sub">⚡ التشغيل التلقائي مفعّل</div>' : '';
          const barnLines = buildEntityBarnLines(state, def.productId, [def.feedCropId]);
          const tipHtml = '<div class="hover-tip-label">' + headerLine + '</div>' + meterHtml + barnLines + autoLine;
          setHoverTooltipHtml(tipHtml, ani.x + (highlightOutput ? -26 : 10), ani.y - 44);
          return;
        } else {
          const m = (state.machines || []).find(x => x.uid === target.dataset.machineUid);
          const def = m && HF.Data.MACHINES[m.typeId];
          if (!m || !def) { clearHoverHighlight(); return; }
          const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
          const loadCount = (Array.isArray(m.inputQueue) ? m.inputQueue.length : 0) + (m.status === 'crafting' ? 1 : 0);
          const outStockArr = Array.isArray(m.outputStock) ? m.outputStock : [];
          const outCount = outStockArr.length > 0 ? outStockArr.length : (m.status === 'ready' ? 1 : 0);

          const chosenRecId = (m.selectedRecipeId && def.recipes.includes(m.selectedRecipeId))
            ? m.selectedRecipeId
            : (m.recipeId && def.recipes.includes(m.recipeId) ? m.recipeId : def.recipes[0]);
          const rec = HF.Data.RECIPES[chosenRecId] || HF.Data.RECIPES[def.recipes[0]];
          const prodId = rec ? rec.productId : null;
          const prodInfo = prodId ? HF.Data.getItemInfo(prodId) : null;
          const ingIds = rec && rec.ingredients ? Object.keys(rec.ingredients) : [];

          const highlightRecipe = overRecipe && recipeEl;
          const highlightOutput = !highlightRecipe && overOutput && outCount > 0 && outputEl;
          const nextPart = highlightRecipe ? recipeEl : (highlightOutput ? outputEl : inputEl);
          if (hoveredPartEl && hoveredPartEl !== nextPart) hoveredPartEl.classList.remove('hover-yellow-part');
          hoveredPartEl = nextPart || null;
          if (hoveredPartEl) hoveredPartEl.classList.add('hover-yellow-part');

          let headerLine = '';
          let meterHtml = '';
          if (highlightRecipe) {
            headerLine = 'انقر لاختيار المنتج (' + (rec ? rec.name : def.name) + ')';
          } else if (highlightOutput) {
            const slotEl = el && el.closest && el.closest('.output-item-slot');
            const slotProdId = (slotEl && slotEl.dataset.productId) || prodId;
            const slotProdInfo = slotProdId ? HF.Data.getItemInfo(slotProdId) : prodInfo;
            headerLine = 'انقر للجمع (' + (slotProdInfo ? slotProdInfo.name : def.name) + ' ×' + outCount + ')';
          } else {
            headerLine = loadCount >= inCap
              ? (def.name + ' · صندوق التشغيل ممتلئ (' + loadCount + '/' + inCap + ')')
              : ('انقر لتعبئة ' + (rec ? rec.name : def.name) + ' (' + loadCount + '/' + inCap + ')');
            const activeRec = m.recipeId ? HF.Data.RECIPES[m.recipeId] : rec;
            if (m.status === 'crafting' && activeRec) {
              const total = Math.max(1, activeRec.craftSeconds);
              const prog = Math.min(total, m.progressSec || 0);
              const pct = Math.round((prog / total) * 100);
              const rem = Math.max(0, Math.ceil(total - prog));
              meterHtml =
                '<div class="hover-tip-meter">' +
                  '<div class="hover-tip-bar"><div class="hover-tip-fill" style="width:' + pct + '%"></div></div>' +
                  '<span class="hover-tip-timer">⏱ ' + formatHoverTime(rem) + ' · ' + pct + '%</span>' +
                '</div>';
            }
          }
          const autoLine = m.autoEnabled ? '<div class="hover-tip-sub">⚡ التشغيل التلقائي مفعّل</div>' : '';
          const barnLines = buildEntityBarnLines(state, prodId, ingIds);
          const tipHtml = '<div class="hover-tip-label">' + headerLine + '</div>' + meterHtml + barnLines + autoLine;
          setHoverTooltipHtml(tipHtml, m.x + (highlightOutput ? -26 : (highlightRecipe ? 0 : 10)), m.y - (highlightRecipe ? 56 : 44));
          return;
        }
      }

      if (hoveredPartEl) {
        hoveredPartEl.classList.remove('hover-yellow-part');
        hoveredPartEl = null;
      }
      if (hoveredTargetEl && hoveredTargetEl !== target) {
        hoveredTargetEl.classList.remove('hover-yellow-target');
      }
      hoveredTargetEl = target;
      target.classList.add('hover-yellow-target');

      let label = '';
      let wx = 0;
      let wy = 0;

      if (target.dataset.plotIndex !== undefined) {
        const idx = Number(target.dataset.plotIndex);
        const plot = state.plots.find(p => p.index === idx);
        if (!plot) { clearHoverHighlight(); return; }
        wx = plot.x;
        wy = plot.y - 24;
        if (plot.status === 'plowed') {
          if (activeSeedId && HF.Data.CROPS[activeSeedId]) {
            label = 'انقر لتزرع ' + HF.Data.CROPS[activeSeedId].name;
          } else {
            label = 'تربة جاهزة — اضغط لتزرع';
          }
        } else if (plot.status === 'ready') {
          const crop = HF.Data.CROPS[plot.cropId];
          label = (crop ? crop.name : 'محصول') + ' — اضغط لتحصد';
          if (tool === 'smart' && smartSide === 1 && !activeSeedId && !equippedSupply && !activeHarvestCursor) {
            if (harvestHoverPlotIndex !== idx) {
              clearHarvestHoverTimer();
              harvestHoverPlotIndex = idx;
              harvestHoverTimer = window.setTimeout(() => {
                harvestHoverTimer = null;
                const curState = getState();
                const curPlot = curState.plots.find(p => p.index === idx);
                if (curPlot && curPlot.status === 'ready' && (curState.ui.activeTool || 'smart') === 'smart' &&
                    getSmartAreaSide(curState) === 1 && !activeSeedId && !equippedSupply && !pendingMoveDrop && !pendingPlowPreview) {
                  activateHarvestCursor(lastPointerClient.x, lastPointerClient.y);
                }
              }, 1000);
            }
          } else {
            clearHarvestHoverTimer();
          }
        } else if (plot.status === 'growing') {
          clearHarvestHoverTimer();
          const crop = HF.Data.CROPS[plot.cropId];
          const rem = HF.State.getPlotRemainingSeconds(plot);
          const extra = equippedSupply && HF.Data.FERTILIZERS[equippedSupply.typeId] && HF.Data.FERTILIZERS[equippedSupply.typeId].target === 'crop'
            ? ' · اضغط للتسميد'
            : '';
          label = (crop ? crop.name : 'ينمو') + ' — ' + formatHoverTime(rem) + ' متبقي' + extra;
        } else {
          clearHarvestHoverTimer();
        }
      } else {
        clearHarvestHoverTimer();
      }
      if (target.dataset.treeUid) {
        const tree = state.trees.find(t => t.uid === target.dataset.treeUid);
        const def = tree && HF.Data.TREES[tree.typeId];
        if (!tree || !def) { clearHoverHighlight(); return; }
        wx = tree.x;
        wy = tree.y - 54;
        if (tree.status === 'ready') {
          label = def.name + ' — اضغط لتقطف';
        } else {
          const rem = Math.max(0, def.produceSeconds - (tree.progressSec || 0));
          const extra = equippedSupply && HF.Data.FERTILIZERS[equippedSupply.typeId] && HF.Data.FERTILIZERS[equippedSupply.typeId].target === 'tree'
            ? ' · اضغط للسقاية'
            : '';
          label = def.name + ' — ' + formatHoverTime(rem) + ' متبقي' + extra;
        }
      } else if (target.dataset.decorUid) {
        const dec = (state.placedDecors || []).find(d => d.uid === target.dataset.decorUid);
        const def = dec && HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[dec.typeId];
        if (!dec || !def) { clearHoverHighlight(); return; }
        wx = dec.x;
        wy = dec.y - 44;
        label = def.name;
      } else if (target.dataset.supplyUid) {
        const sup = (state.supplies || []).find(s => s.uid === target.dataset.supplyUid);
        const def = sup && HF.Data.FERTILIZERS[sup.typeId];
        if (!sup || !def) { clearHoverHighlight(); return; }
        const qty = (state.fertilizers && state.fertilizers[sup.typeId]) || 0;
        wx = sup.x;
        wy = sup.y - 30;
        label = def.name + ' (×' + qty + ') — اضغط للاستخدام';
      } else if (target.dataset.worldBuilding) {
        const bNames = { barn: 'الحظيرة — اضغط للفتح', kitchen: 'المصانع — اضغط للفتح', orders: 'شاحنة الطلبات — اضغط للفتح' };
        label = bNames[target.dataset.worldBuilding] || 'اضغط للفتح';
        wx = parseFloat(target.style.left || '0') + 52;
        wy = parseFloat(target.style.top || '0') - 6;
      }

      setHoverTooltipHtml(label ? '<div class="hover-tip-label">' + label + '</div>' : '', wx, wy);
    }

    HF.Input.refreshHoverTooltip = function () {
      if ((hoveredTargetEl || hoveredPartEl || ghostLayer.querySelector('#multi-hover-ghost')) && lastHoverClient) {
        updateMouseHoverHighlight(lastHoverClient.x, lastHoverClient.y);
      }
    };

    function getEntityGhostIcon(state, entity) {
      if (!entity) return '🟫';
      if (entity.type === 'tree') {
        const t = state.trees.find(x => x.uid === entity.uid);
        return HF.Art.getTreeSvg((t && t.typeId) || 'apple_tree', Boolean(t && t.status === 'ready'));
      }
      if (entity.type === 'animal') {
        const a = state.animals.find(x => x.uid === entity.uid);
        return HF.Art.getAnimalPenSvg((a && a.typeId) || 'cow', (a && a.status) || 'hungry');
      }
      if (entity.type === 'machine') {
        const m = (state.machines || []).find(x => x.uid === entity.uid);
        return HF.Art.getMachineSvg((m && m.typeId) || 'mill', (m && m.status) || 'idle');
      }
      if (entity.type === 'decor') {
        const d = (state.placedDecors || []).find(x => x.uid === entity.uid);
        return HF.Art.getPlacedDecorSvg((d && d.typeId) || 'flower_bed');
      }
      if (entity.type === 'supply') {
        const s = (state.supplies || []).find(x => x.uid === entity.uid);
        return HF.Art.getSupplySvg((s && s.typeId) || 'normal');
      }
      return '';
    }

    function removeFloatingDragBoxes() {
      const h = ghostLayer.querySelector('.floating-drag-box.harvest-box');
      if (h) h.remove();
      const s = ghostLayer.querySelector('.floating-drag-box.seed-box');
      if (s) s.remove();
      const sup = ghostLayer.querySelector('.floating-drag-box.supply-drag-box');
      if (sup) sup.remove();
    }

    function showSupplyDragBox(clientX, clientY, supplyTypeId) {
      removeFloatingDragBoxes();
      const box = document.createElement('div');
      box.className = 'floating-drag-box supply-drag-box';
      box.dataset.supplyBox = supplyTypeId;
      box.innerHTML = HF.Art.getSupplySvg(supplyTypeId);
      ghostLayer.appendChild(box);
      moveFloatingBoxToClient('.floating-drag-box.supply-drag-box', clientX, clientY);
    }

    function showSupplyBoxAtWorld(wx, wy, supplyTypeId) {
      removeFloatingDragBoxes();
      const box = document.createElement('div');
      box.className = 'floating-drag-box supply-drag-box';
      box.dataset.supplyBox = supplyTypeId;
      box.style.left = (wx - 29) + 'px';
      box.style.top = (wy - 66) + 'px';
      box.innerHTML = HF.Art.getSupplySvg(supplyTypeId);
      ghostLayer.appendChild(box);
    }

    function showHarvestBoxAtWorld() {
      // Replaced by frameless mouse 1s hover basket cursor (never shown on tap/touch!)
      removeFloatingDragBoxes();
    }

    function showSeedBoxAtWorld(wx, wy, seedId) {
      activateSeedCursor(seedId, lastPointerClient.x, lastPointerClient.y);
    }

    function moveFloatingBoxToClient(selector, clientX, clientY) {
      const point = worldPointAt(clientX, clientY);
      const box = ghostLayer.querySelector(selector);
      if (!point || !box) return;
      box.style.left = (point.x - 29) + 'px';
      box.style.top = (point.y - 30) + 'px';
    }

    // Exact screen coordinates of the teardrop pin's bottom pointed tip,
    // so the teardrop tip itself acts as the planting/harvesting/fertilizing tool!
    function getDragTipClientPoint(selector, fallbackX, fallbackY) {
      const box = ghostLayer.querySelector(selector);
      if (!box) return { x: fallbackX, y: fallbackY };
      const r = box.getBoundingClientRect();
      if (!r.width || !r.height) return { x: fallbackX, y: fallbackY };
      return { x: r.left + r.width / 2, y: r.bottom - 2 };
    }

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

    function worldPointAt(clientX, clientY) {
      const state = getState();
      const c = HF.Data.GAME_CONFIG;
      const rect = farmGrid.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      const x = (clientX - rect.left) * c.WORLD_W / rect.width;
      const y = (clientY - rect.top) * c.WORLD_H / rect.height;
      const dx = (x - c.ORIGIN_X) / (c.TILE_W / 2), dy = (y - c.ORIGIN_Y) / (c.TILE_H / 2);
      const gx = (dx + dy) / 2, gy = (dy - dx) / 2;
      // keep a half-tile margin so items never hang over the land edge
      const inside = HF.Actions.isPointOnLand(state, gx, gy);
      return { x, y, inside };
    }

    function worldGridPoint(x, y) {
      const c = HF.Data.GAME_CONFIG;
      const dx = (x - c.ORIGIN_X) / (c.TILE_W / 2);
      const dy = (y - c.ORIGIN_Y) / (c.TILE_H / 2);
      return { gx: (dx + dy) / 2, gy: (dy - dx) / 2 };
    }

    const LAND_EPS = 1e-4;

    function treeBaseScale() {
      return (HF.Data && HF.Data.GAME_CONFIG && HF.Data.GAME_CONFIG.TREE_BASE_SCALE) || (1 / 3);
    }

    function toolFootprint(kind) {
      if (kind === 'animal' || kind === 'machine') return 1;
      if (kind === 'tree') return treeBaseScale() * 0.5; // 1/3 tile width -> 1/9 soil area!
      if (kind === 'supply') return 0.38;
      return 0.5;
    }

    // Exact isometric grid Chebyshev distance dynamically bound to GAME_CONFIG.TILE_W & TILE_H
    function gridBoxDist(x1, y1, x2, y2) {
      const c = HF.Data.GAME_CONFIG;
      return Math.abs(x1 - x2) / (c.TILE_W || 56) + Math.abs(y1 - y2) / (c.TILE_H || 32);
    }

    function gridToWorldPoint(gx, gy) {
      const c = HF.Data.GAME_CONFIG;
      return {
        x: c.ORIGIN_X + (gx - gy) * c.TILE_W / 2,
        y: c.ORIGIN_Y + (gx + gy) * c.TILE_H / 2
      };
    }

    // Validate the complete footprint inside the closed land polygon.
    // Inset corners by a tiny epsilon so exact border placements never fail
    // Math.floor(edge / BLOCK_TILES) or floating-point roundoff.
    function footprintInsideLand(state, x, y, halfTilesX, halfTilesY) {
      const p = worldGridPoint(x, y);
      const hx = Math.max(0, halfTilesX - LAND_EPS);
      const hy = Math.max(0, halfTilesY - LAND_EPS);
      return [[-1,-1],[-1,1],[1,-1],[1,1]].every(([sx,sy]) =>
        HF.Actions.isPointOnLand(state, p.gx + sx * hx, p.gy + sy * hy)
      );
    }

    function clampWorldPointToLand(state, x, y, halfTiles) {
      const p = worldGridPoint(x, y);
      const n = HF.Data.GAME_CONFIG.BLOCK_TILES;
      const rawBlocks = (state.land && state.land.blocks) || [];
      if (!rawBlocks.length) return { x, y };
      if (footprintInsideLand(state, x, y, halfTiles, halfTiles)) {
        return { x, y };
      }

      const owned = new Set(rawBlocks);
      const has = (bx, by) => owned.has(bx + ',' + by);
      const h = Math.min(halfTiles, n / 2 - LAND_EPS);

      // Project onto the exact valid eroded region of every owned block so
      // elements glide smoothly along outer borders, across internal block seams,
      // and around concave L-shaped corners without jumping or jittering.
      let best = null;
      let bestDistSq = Infinity;

      for (let i = 0; i < rawBlocks.length; i++) {
        const parts = rawBlocks[i].split(',');
        const bx = Number(parts[0]);
        const by = Number(parts[1]);

        const minX = has(bx - 1, by) ? bx * n : bx * n + h;
        const maxX = has(bx + 1, by) ? (bx + 1) * n : (bx + 1) * n - h;
        const minY = has(bx, by - 1) ? by * n : by * n + h;
        const maxY = has(bx, by + 1) ? (by + 1) * n : (by + 1) * n - h;

        let cx = Math.max(minX, Math.min(maxX, p.gx));
        let cy = Math.max(minY, Math.min(maxY, p.gy));

        // Trim concave inner corners where two orthogonal neighbors are owned
        // but their shared diagonal neighbor is missing.
        const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
        for (let k = 0; k < diag.length; k++) {
          const dx = diag[k][0];
          const dy = diag[k][1];
          if (has(bx + dx, by) && has(bx, by + dy) && !has(bx + dx, by + dy)) {
            const ex = dx > 0 ? (bx + 1) * n - h : bx * n + h;
            const ey = dy > 0 ? (by + 1) * n - h : by * n + h;
            const inCutX = dx > 0 ? cx > ex : cx < ex;
            const inCutY = dy > 0 ? cy > ey : cy < ey;
            if (inCutX && inCutY) {
              if (Math.abs(cx - ex) <= Math.abs(cy - ey)) cx = ex;
              else cy = ey;
            }
          }
        }

        const dgx = cx - p.gx;
        const dgy = cy - p.gy;
        const distSq = dgx * dgx + dgy * dgy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          best = { gx: cx, gy: cy };
        }
      }

      return best ? gridToWorldPoint(best.gx, best.gy) : { x, y };
    }

    function entityFootprint(entity) {
      return toolFootprint(entity && entity.type);
    }

    function moveCandidateIsValid(state, entity, point) {
      const machines = state.machines || [];
      const supplies = state.supplies || [];
      const decors = state.placedDecors || [];
      const ts = treeBaseScale();
      const dTreePlot = (0.5 + ts * 0.5) * 0.92;
      const dTreeBig = (0.93 + ts * 0.5) * 0.96;
      const dTreeSup = (0.38 + ts * 0.5) * 0.95;
      if (entity.type === 'plot') {
        const plot = state.plots.find(p => p.index === entity.index);
        return Boolean(plot &&
          !state.plots.some(p => p.index !== entity.index && gridBoxDist(point.x, point.y, p.x, p.y) < 0.94) &&
          !state.trees.some(t => gridBoxDist(point.x, point.y, t.x, t.y) < dTreePlot) &&
          !decors.some(d => gridBoxDist(point.x, point.y, d.x, d.y) < 0.90) &&
          !state.animals.some(a => gridBoxDist(point.x, point.y, a.x, a.y) < 1.38) &&
          !machines.some(m => gridBoxDist(point.x, point.y, m.x, m.y) < 1.38) &&
          !supplies.some(s => gridBoxDist(point.x, point.y, s.x, s.y) < 0.74));
      }
      if (entity.type === 'tree') {
        // Trees enforce 2-tile spacing from other trees; dynamic 1/9 soil base against everything else!
        return !state.trees.some(t => t.uid !== entity.uid && gridBoxDist(point.x, point.y, t.x, t.y) < 2.0) &&
          !state.plots.some(p => gridBoxDist(point.x, point.y, p.x, p.y) < dTreePlot) &&
          !decors.some(d => gridBoxDist(point.x, point.y, d.x, d.y) < dTreePlot) &&
          !state.animals.some(a => gridBoxDist(point.x, point.y, a.x, a.y) < dTreeBig) &&
          !machines.some(m => gridBoxDist(point.x, point.y, m.x, m.y) < dTreeBig) &&
          !supplies.some(s => gridBoxDist(point.x, point.y, s.x, s.y) < dTreeSup);
      }
      if (entity.type === 'decor') {
        return !decors.some(d => d.uid !== entity.uid && gridBoxDist(point.x, point.y, d.x, d.y) < 0.90) &&
          !state.plots.some(p => gridBoxDist(point.x, point.y, p.x, p.y) < 0.90) &&
          !state.trees.some(t => gridBoxDist(point.x, point.y, t.x, t.y) < dTreePlot) &&
          !state.animals.some(a => gridBoxDist(point.x, point.y, a.x, a.y) < 1.38) &&
          !machines.some(m => gridBoxDist(point.x, point.y, m.x, m.y) < 1.38) &&
          !supplies.some(s => gridBoxDist(point.x, point.y, s.x, s.y) < 0.74);
      }
      if (entity.type === 'supply') {
        return !supplies.some(s => s.uid !== entity.uid && gridBoxDist(point.x, point.y, s.x, s.y) < 0.65) &&
          !state.plots.some(p => gridBoxDist(point.x, point.y, p.x, p.y) < 0.74) &&
          !state.trees.some(t => gridBoxDist(point.x, point.y, t.x, t.y) < dTreeSup) &&
          !decors.some(d => gridBoxDist(point.x, point.y, d.x, d.y) < 0.74) &&
          !state.animals.some(a => gridBoxDist(point.x, point.y, a.x, a.y) < 1.18) &&
          !machines.some(m => gridBoxDist(point.x, point.y, m.x, m.y) < 1.18);
      }
      // Animals & Machines (true 112x76 = 1.86x1.86 tile diamond): touch flush fence-to-fence with zero invisible gap!
      const skipUid = entity.uid;
      return !state.animals.some(a => !(entity.type === 'animal' && a.uid === skipUid) &&
        gridBoxDist(point.x, point.y, a.x, a.y) < 1.80) &&
        !machines.some(m => !(entity.type === 'machine' && m.uid === skipUid) &&
          gridBoxDist(point.x, point.y, m.x, m.y) < 1.80) &&
        !state.plots.some(p => gridBoxDist(point.x, point.y, p.x, p.y) < 1.38) &&
        !state.trees.some(t => gridBoxDist(point.x, point.y, t.x, t.y) < dTreeBig) &&
        !decors.some(d => gridBoxDist(point.x, point.y, d.x, d.y) < 1.38) &&
        !supplies.some(s => gridBoxDist(point.x, point.y, s.x, s.y) < 1.18);
    }

    function showMoveDrop(point, entity) {
      const state = getState();
      const half = entityFootprint(entity);
      let clamped = clampWorldPointToLand(state, point.x, point.y, half);
      if (entity.type === 'plot') {
        const snapped = snapSoilMagnet(state, clamped.x, clamped.y, entity.index);
        if (footprintInsideLand(state, snapped.x, snapped.y, half, half)) {
          clamped = snapped;
        }
      }
      const valid = footprintInsideLand(state, clamped.x, clamped.y, half, half) &&
        moveCandidateIsValid(state, entity, clamped);
      pendingMoveDrop = { point: clamped, entity, valid };
      movingEntity = entity;
      const moveKey = 'move:' + entity.type + ':' + (entity.uid || entity.index);
      let ghost = ghostLayer.querySelector('.placement-ghost');
      if (!ghost || ghost.dataset.moveKey !== moveKey) {
        if (ghost) ghost.remove();
        ghost = document.createElement('div');
        ghost.dataset.moveKey = moveKey;
        ghost.innerHTML = getEntityGhostIcon(state, entity) +
          '<div class="floating-action-box plow-box move-box">' +
            '<button type="button" class="placement-confirm" data-confirm-move ' +
            (valid ? '' : 'disabled') + ' aria-label="تأكيد النقل">✓</button>' +
            '<button type="button" class="placement-cancel" data-cancel-move aria-label="إلغاء النقل">×</button>' +
          '</div>';
        ghostLayer.appendChild(ghost);
      }
      ghost.className = 'placement-ghost move ' + entity.type + ' ' + (valid ? 'valid' : 'invalid');
      const wide = entity.type === 'animal' || entity.type === 'machine';
      const tallTree = entity.type === 'tree';
      const isDecor = entity.type === 'decor';
      const isSupply = entity.type === 'supply';
      ghost.style.left = (clamped.x - (wide ? 56 : isDecor ? 32 : isSupply ? 20 : 28)) + 'px';
      ghost.style.top = (clamped.y - (wide ? 42 : tallTree ? 50 : isDecor ? 44 : isSupply ? 26 : 16)) + 'px';
      const confirmBtn = ghost.querySelector('[data-confirm-move]');
      if (confirmBtn) confirmBtn.disabled = !valid;
    }

    function commitMoveDrop() {
      if (!pendingMoveDrop || !pendingMoveDrop.valid) return;
      const state = getState();
      const { point, entity } = pendingMoveDrop;
      if (entity.type === 'plot') {
        const plot = state.plots.find(p => p.index === entity.index);
        if (plot) { plot.x = point.x; plot.y = point.y; }
      } else if (entity.type === 'tree') {
        const tree = state.trees.find(t => t.uid === entity.uid);
        if (tree) { tree.x = point.x; tree.y = point.y; }
      } else if (entity.type === 'machine') {
        const machine = (state.machines || []).find(m => m.uid === entity.uid);
        if (machine) { machine.x = point.x; machine.y = point.y; }
      } else if (entity.type === 'decor') {
        const dec = (state.placedDecors || []).find(d => d.uid === entity.uid);
        if (dec) { dec.x = point.x; dec.y = point.y; }
      } else if (entity.type === 'supply') {
        const sup = (state.supplies || []).find(s => s.uid === entity.uid);
        if (sup) { sup.x = point.x; sup.y = point.y; }
      } else {
        const animal = state.animals.find(a => a.uid === entity.uid);
        if (animal) { animal.x = point.x; animal.y = point.y; }
      }
      pendingMoveDrop = null;
      movingEntity = null;
      if (viewportEl) delete viewportEl.dataset.movingEntity;
      const ghost = ghostLayer.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      state.ui.contextTarget = null;
      onStateChanged({ ok: true, message: 'تم نقل العنصر إلى موقعه الجديد.' });
    }

    function renderPlacementGhost(clientX, clientY) {
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      const moving = (holdToMove && holdToMove.activated ? holdToMove.entity : null) ||
        (pendingPlacement && pendingPlacement.moving ? movingEntity : null);
      let point = worldPointAt(clientX, clientY);
      if (point && (moving || ['plow','smart','tree','animal','machine','decor','supply'].includes(tool))) {
        const half = moving ? entityFootprint(moving) : toolFootprint(tool);
        const clamped = clampWorldPointToLand(state, point.x, point.y, half);
        point = Object.assign({}, point, clamped, { inside: true });
      }
      if (moving && point) {
        showMoveDrop(point, moving);
        return;
      }
      let ghost = ghostLayer.querySelector('.placement-ghost');
      if (!point || (!point.inside && !moving) || !['plow','smart','tree','animal','machine','decor','supply','move','seed','water','fertilizer','harvest'].includes(tool)) {
        if (ghost) ghost.remove();
        return;
      }
      if (!ghost) {
        ghost = document.createElement('div');
        ghost.className = 'placement-ghost';
        ghostLayer.appendChild(ghost);
      }
      const ghostKey = moving
        ? ('move:' + moving.type + ':' + (moving.uid || moving.index))
        : ('tool:' + tool + ':' + (state.ui.selectedTreeId || '') + ':' + (state.ui.selectedAnimalId || '') + ':' + (state.ui.selectedMachineId || '') + ':' + (state.ui.selectedSupplyId || '') + ':' + (state.ui.selectedSeedId || ''));
      if (ghost.dataset.ghostKey !== ghostKey) {
        const icon = moving
          ? getEntityGhostIcon(state, moving)
          : tool === 'tree' ? HF.Art.getTreeSvg(state.ui.selectedTreeId || 'apple_tree', false)
          : tool === 'move' ? '✋'
          : tool === 'animal' ? HF.Art.getAnimalPenSvg(state.ui.selectedAnimalId || 'cow', 'hungry')
          : tool === 'machine' ? HF.Art.getMachineSvg(state.ui.selectedMachineId || 'mill', 'idle')
          : tool === 'supply' ? HF.Art.getSupplySvg(state.ui.selectedSupplyId || 'normal')
          : tool === 'seed' ? HF.Art.getItemSvg(state.ui.selectedSeedId || 'clover')
          : tool === 'water' ? '🪣'
          : tool === 'fertilizer' ? '🧪'
          : tool === 'harvest' ? '🧺' : '🪓';
        ghost.innerHTML = icon;
        ghost.dataset.ghostKey = ghostKey;
      }
      let validityClass = '';
      if (moving) {
        const half = entityFootprint(moving);
        const isOk = footprintInsideLand(state, point.x, point.y, half, half) && moveCandidateIsValid(state, moving, point);
        validityClass = isOk ? ' valid' : ' invalid';
        ghost.dataset.valid = isOk ? '1' : '0';
      } else {
        ghost.dataset.valid = '1';
      }
      ghost.className = 'placement-ghost ' + (moving ? 'move ' + moving.type + validityClass : tool);
      const wide = moving ? (moving.type === 'animal' || moving.type === 'machine') : (tool === 'animal' || tool === 'machine');
      const tallTree = moving ? moving.type === 'tree' : tool === 'tree';
      const isDecor = moving ? moving.type === 'decor' : tool === 'decor';
      const isSupply = moving ? moving.type === 'supply' : tool === 'supply';
      ghost.style.left = (point.x - (wide ? 56 : isDecor ? 32 : isSupply ? 20 : 28)) + 'px';
      ghost.style.top = (point.y - (wide ? 42 : tallTree ? 50 : isDecor ? 44 : isSupply ? 26 : 16)) + 'px';
    }

    function placePlotAtPoint(clientX, clientY, silent) {
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      let point = worldPointAt(clientX, clientY);
      if (!point) return null;
      if (['plow','smart','tree','animal','machine','decor','supply'].includes(tool)) {
        const half = toolFootprint(tool);
        const clamped = clampWorldPointToLand(state, point.x, point.y, half);
        point = Object.assign({}, point, clamped, { inside: true });
      }
      if (!point.inside) return null;
      const x = point.x, y = point.y;

      if (tool === 'decor') {
        const decorTypeId = state.ui.selectedDecorId;
        const def = HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[decorTypeId];
        const count = (state.decorInventory && state.decorInventory[decorTypeId]) || 0;
        if (!def || count <= 0) { if (!silent) HF.UI.showToast('اشترِ الديكور من المتجر أولاً.', 'info'); return null; }
        if (!checkPlacementValid(state, 'decor', x, y)) {
          if (!silent) HF.UI.showToast('اختر مكاناً فارغاً داخل أرض المزرعة.', 'info');
          return null;
        }
        const result = HF.Actions.placeDecor(state, decorTypeId, x, y);
        if (result.ok) { state.ui.contextTarget = null; onStateChanged(result); return 'decor'; }
        if (!silent && result.message) HF.UI.showToast(result.message, 'error');
        return null;
      }

      if (tool === 'supply') {
        const supplyTypeId = state.ui.selectedSupplyId || state.ui.selectedFertId || 'normal';
        if (!checkPlacementValid(state, 'supply', x, y)) {
          if (!silent) HF.UI.showToast('اختر مكاناً فارغاً داخل أرض المزرعة.', 'info');
          return null;
        }
        const result = HF.Actions.placeSupply(state, supplyTypeId, x, y);
        if (result.ok) { state.ui.contextTarget = null; onStateChanged(result); return 'supply'; }
        if (!silent && result.message) HF.UI.showToast(result.message, 'error');
        return null;
      }

      if (tool === 'machine') {
        const machineTypeId = state.ui.selectedMachineId;
        const def = HF.Data.MACHINES && HF.Data.MACHINES[machineTypeId];
        const count = (state.machineInventory && state.machineInventory[machineTypeId]) || 0;
        if (!def || count <= 0) { if (!silent) HF.UI.showToast('اشترِ الآلة من المتجر أولاً.', 'info'); return null; }
        if (!checkPlacementValid(state, 'machine', x, y)) {
          if (!silent) HF.UI.showToast('المساحة غير كافية لوضع الآلة هنا.', 'info');
          return null;
        }
        const result = HF.Actions.placeMachine(state, machineTypeId, x, y);
        if (result.ok) { state.ui.contextTarget = null; onStateChanged(result); return 'machine'; }
        if (!silent && result.message) HF.UI.showToast(result.message, 'error');
        return null;
      }

      if (tool === 'animal') {
        const animalTypeId = state.ui.selectedAnimalId;
        const def = HF.Data.ANIMALS[animalTypeId];
        const count = (state.animalInventory && state.animalInventory[animalTypeId]) || 0;
        if (!def || count <= 0) { if (!silent) HF.UI.showToast('اشترِ الحيوان من المتجر أولاً.', 'info'); return null; }
        if (!checkPlacementValid(state, 'animal', x, y)) {
          if (!silent) HF.UI.showToast('المساحة غير كافية لوضع الحيوان هنا.', 'info');
          return null;
        }
        const result = HF.Actions.placeAnimal(state, animalTypeId, x, y);
        if (result.ok) { state.ui.contextTarget=null; onStateChanged(result); return 'animal'; }
        if (!silent && result.message) HF.UI.showToast(result.message,'error');
        return null;
      }

      if (tool === 'tree') {
        const treeTypeId = state.ui.selectedTreeId;
        const count = (state.treeInventory && state.treeInventory[treeTypeId]) || 0;
        if (!treeTypeId || count <= 0) {
          if (!silent) HF.UI.showToast('اشترِ كيس شتلة من المتجر أولاً.', 'info');
          return null;
        }
        if (state.trees.length >= HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_TREES)) {
          if (!silent) HF.UI.showToast('وصلت للحد الأقصى للأشجار.', 'error');
          return null;
        }
        const treeHalf = toolFootprint('tree');
        if (!footprintInsideLand(state, x, y, treeHalf, treeHalf)) {
          if (!silent) HF.UI.showToast('يجب أن تكون رقعة الشجرة كاملة داخل أرض المزرعة.', 'info');
          return null;
        }
        const tooClose = state.trees.some(tree => gridBoxDist(x, y, tree.x, tree.y) < 2.0);
        if (tooClose) {
          if (!silent) HF.UI.showToast('اترك مسافة تربتين على الأقل بين كل شجرتين.', 'info');
          return null;
        }
        if (!checkPlacementValid(state, 'tree', x, y)) {
          if (!silent) HF.UI.showToast('الشجرة لا يمكن أن تتداخل مع عنصر آخر.', 'info');
          return null;
        }
        state.treeInventory[treeTypeId] = count - 1;
        state.trees.push({
          uid: 'tree_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
          typeId: treeTypeId, x, y, status: 'growing', progressSec: 0
        });
        state.ui.contextTarget = null;
        onStateChanged({ ok: true, message: 'تم غرس الشجرة في المزرعة.' });
        return 'tree';
      }

      if (tool !== 'smart' && tool !== 'plow') return null;
      const plotHalf = toolFootprint('plot');
      if (!footprintInsideLand(state, x, y, plotHalf, plotHalf)) {
        if (!silent) HF.UI.showToast('يجب أن تبقى قطعة الحرث كاملة داخل أرض المزرعة.', 'info');
        return null;
      }
      if (!checkPlacementValid(state, 'plow', x, y)) {
        if (!silent) HF.UI.showToast('المكان متداخل مع عنصر آخر في المزرعة.', 'info');
        return null;
      }
      const plot = {
        index: state.plots.length, x, y, unlocked: true, status: 'empty',
        cropId: null, watered: false, issue: null, issueChecked: true, progressSec: 0
      };
      state.plots.push(plot);
      const result = HF.Actions.interactWithPlot(state, plot.index, 'plow', false);
      if (result.ok) {
        state.ui.contextTarget = null;
        const plowCost = HF.Data.GAME_CONFIG.PLOW_COST || 0;
        result.effect = Object.assign({
          x,
          y,
          burstColor: '#c28546',
          burstCount: 10,
          floatText: plowCost > 0 ? `-${plowCost} 🪙` : '🪓 حرث',
          floatColor: '#fca5a5',
        }, result.effect || {});
        onStateChanged(result);
        return plot.index;
      }
      state.plots.pop();
      if (!silent && result.message) HF.UI.showToast(result.message, 'error');
      return null;
    }

    function getBuildingAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const building = el && el.closest('[data-world-building]');
      return building ? building.dataset.worldBuilding : null;
    }

    function getTreeAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const tree = el && el.closest('[data-tree-uid]');
      return tree ? tree.dataset.treeUid : null;
    }

    function getAnimalAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const animal = el && el.closest('[data-animal-uid]');
      return animal ? animal.dataset.animalUid : null;
    }

    function getDecorAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const dec = el && el.closest('[data-decor-uid]');
      return dec ? dec.dataset.decorUid : null;
    }

    function getMachineAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const machine = el && el.closest('[data-machine-uid]');
      return machine ? machine.dataset.machineUid : null;
    }

    function getSupplyAtPoint(clientX, clientY) {
      const el = document.elementFromPoint(clientX, clientY);
      const sup = el && el.closest('[data-supply-uid]');
      return sup ? { uid: sup.dataset.supplyUid, typeId: sup.dataset.supplyType } : null;
    }

    function stateForGhostTool() { return getState().ui.activeTool || 'smart'; }

    function showPlotContext(index) {
      const state = getState();
      state.ui.contextTarget = { type: 'plot', index };
      onStateChanged();
    }

    let pendingPlowPreview = null;
    let pendingPlacement = null;
    let pendingPlowMovePointerId = null;
    let soilPinchActive = false;
    let movingEntity = null;
    let lastPlowPos = null;
    let lastPlowDir = null;

    function snapSoilMagnet(state, x, y, excludeIndex) {
      let best = null;
      let bestDist = 3.5;
      const stepOffsets = [[28,16],[-28,16],[28,-16],[-28,-16]];
      for (const plot of state.plots) {
        if (excludeIndex !== undefined && plot.index === excludeIndex) continue;
        if (!Number.isFinite(plot.x) || !Number.isFinite(plot.y)) continue;
        for (const [ox, oy] of stepOffsets) {
          const cx = plot.x + ox;
          const cy = plot.y + oy;
          const d = Math.hypot(x - cx, y - cy);
          if (d < bestDist) {
            bestDist = d;
            best = { x: cx, y: cy };
          }
        }
      }
      return best || { x, y };
    }

    function cancelPlowPreview() {
      pendingPlowPreview = null;
      pendingPlowMovePointerId = null;
      soilPinchActive = false;
      cameraTap = null;
      lastPlowPos = null;
      lastPlowDir = null;
      const ghost = ghostLayer.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      const viewport = document.getElementById('farm-viewport');
      if (viewport) {
        delete viewport.dataset.movingSoilGhost;
        delete viewport.dataset.cameraMoved;
      }
    }

    function checkPlacementValid(state, mode, x, y) {
      const half = toolFootprint(mode);
      const insideLand = footprintInsideLand(state, x, y, half, half);
      if (!insideLand) return false;
      const buildings = [{x:1390,y:535},{x:1662,y:535},{x:1934,y:535}];
      const overlapsBuilding = buildings.some(b => Math.abs(x-b.x) < 66 && Math.abs(y-b.y) < 58);
      if (overlapsBuilding) return false;

      const machines = state.machines || [];
      const supplies = state.supplies || [];
      const decors = state.placedDecors || [];
      const ts = treeBaseScale();
      const dTreePlot = (0.5 + ts * 0.5) * 0.92;
      const dTreeBig = (0.93 + ts * 0.5) * 0.96;
      const dTreeSup = (0.38 + ts * 0.5) * 0.95;
      if (mode === 'supply') {
        return !supplies.some(s => gridBoxDist(x, y, s.x, s.y) < 0.65) &&
          !state.plots.some(plot => gridBoxDist(x, y, plot.x, plot.y) < 0.74) &&
          !state.trees.some(tree => gridBoxDist(x, y, tree.x, tree.y) < dTreeSup) &&
          !decors.some(d => gridBoxDist(x, y, d.x, d.y) < 0.74) &&
          !state.animals.some(animal => gridBoxDist(x, y, animal.x, animal.y) < 1.18) &&
          !machines.some(m => gridBoxDist(x, y, m.x, m.y) < 1.18);
      }
      if (mode === 'animal' || mode === 'machine') {
        return !state.plots.some(plot => gridBoxDist(x, y, plot.x, plot.y) < 1.38) &&
          !state.animals.some(animal => gridBoxDist(x, y, animal.x, animal.y) < 1.80) &&
          !machines.some(m => gridBoxDist(x, y, m.x, m.y) < 1.80) &&
          !state.trees.some(tree => gridBoxDist(x, y, tree.x, tree.y) < dTreeBig) &&
          !decors.some(d => gridBoxDist(x, y, d.x, d.y) < 1.38) &&
          !supplies.some(s => gridBoxDist(x, y, s.x, s.y) < 1.18);
      }
      if (mode === 'tree') {
        // Trees need 2-tile spacing from other trees; dynamic 1/9 soil base against everything else!
        return !state.trees.some(tree => gridBoxDist(x, y, tree.x, tree.y) < 2.0) &&
          !state.plots.some(plot => gridBoxDist(x, y, plot.x, plot.y) < dTreePlot) &&
          !decors.some(d => gridBoxDist(x, y, d.x, d.y) < dTreePlot) &&
          !state.animals.some(animal => gridBoxDist(x, y, animal.x, animal.y) < dTreeBig) &&
          !machines.some(m => gridBoxDist(x, y, m.x, m.y) < dTreeBig) &&
          !supplies.some(s => gridBoxDist(x, y, s.x, s.y) < dTreeSup);
      }
      if (mode === 'decor') {
        return !decors.some(d => gridBoxDist(x, y, d.x, d.y) < 0.90) &&
          !state.plots.some(plot => gridBoxDist(x, y, plot.x, plot.y) < 0.90) &&
          !state.trees.some(tree => gridBoxDist(x, y, tree.x, tree.y) < dTreePlot) &&
          !state.animals.some(animal => gridBoxDist(x, y, animal.x, animal.y) < 1.38) &&
          !machines.some(m => gridBoxDist(x, y, m.x, m.y) < 1.38) &&
          !supplies.some(s => gridBoxDist(x, y, s.x, s.y) < 0.74);
      }
      // plow (soil)
      return !state.plots.some(plot => gridBoxDist(x, y, plot.x, plot.y) < 0.94) &&
        !(state.trees || []).some(tree => gridBoxDist(x, y, tree.x, tree.y) < dTreePlot) &&
        !decors.some(d => gridBoxDist(x, y, d.x, d.y) < 0.90) &&
        !(state.animals || []).some(animal => gridBoxDist(x, y, animal.x, animal.y) < 1.38) &&
        !machines.some(m => gridBoxDist(x, y, m.x, m.y) < 1.38) &&
        !supplies.some(s => gridBoxDist(x, y, s.x, s.y) < 0.74);
    }

    function showPlowPreviewAtWorld(wx, wy, modeOverride) {
      const state = getState();
      const mode = modeOverride || (state.ui.activeTool === 'tree' ? 'tree' : state.ui.activeTool === 'animal' ? 'animal' : state.ui.activeTool === 'machine' ? 'machine' : state.ui.activeTool === 'decor' ? 'decor' : state.ui.activeTool === 'supply' ? 'supply' : 'plow');
      const areaSide = mode === 'plow' ? getPlowAreaSide(state) : 1;

      if (mode === 'plow' && areaSide > 1) {
        const tiles = getAreaTileCoords(state, wx, wy, areaSide, 'plow');
        const validCount = tiles.filter(t => t.valid).length;
        const valid = validCount > 0;
        const cx = tiles.reduce((s, t) => s + t.x, 0) / tiles.length;
        const cy = tiles.reduce((s, t) => s + t.y, 0) / tiles.length;
        const key = 'plow:multi:' + areaSide;
        let ghost = ghostLayer.querySelector('.placement-ghost');
        if (!ghost || ghost.dataset.placeKey !== key) {
          if (ghost) ghost.remove();
          ghost = document.createElement('div');
          ghost.dataset.placeKey = key;
          ghostLayer.appendChild(ghost);
        }
        ghost.className = 'placement-ghost plow multi-plow-preview ' + (valid ? 'valid' : 'invalid');
        ghost.style.left = (cx - 28) + 'px';
        ghost.style.top = (cy - 16) + 'px';
        const subTilesHtml = tiles.map(t =>
          '<div class="multi-plow-tile ' + (t.valid ? 'valid' : 'invalid') +
          '" style="left:' + (t.x - cx) + 'px;top:' + (t.y - cy) + 'px"></div>'
        ).join('');
        ghost.innerHTML = subTilesHtml +
          '<div class="floating-action-box plow-box" style="top:' + (-(areaSide * 14 + 34)) + 'px">' +
          '<button type="button" class="placement-confirm" data-confirm-plow ' +
          (valid ? '' : 'disabled') + ' aria-label="تأكيد الحرث">✓</button>' +
          '</div>';
        pendingPlowPreview = { x: cx, y: cy, valid, mode, tiles, areaSide };
        return;
      }

      const half = toolFootprint(mode);
      const clamped = clampWorldPointToLand(state, wx, wy, half);
      let x = clamped.x, y = clamped.y;
      if (mode === 'plow') {
        const snapped = snapSoilMagnet(state, x, y);
        if (footprintInsideLand(state, snapped.x, snapped.y, half, half)) {
          x = snapped.x;
          y = snapped.y;
        }
      }
      const valid = checkPlacementValid(state, mode, x, y);
      const key = mode + ':' + (mode === 'tree' ? (state.ui.selectedTreeId || '') : mode === 'animal' ? (state.ui.selectedAnimalId || '') : mode === 'machine' ? (state.ui.selectedMachineId || '') : mode === 'decor' ? (state.ui.selectedDecorId || '') : mode === 'supply' ? (state.ui.selectedSupplyId || '') : 'plow');

      let ghost = ghostLayer.querySelector('.placement-ghost');
      if (!ghost || ghost.dataset.placeKey !== key) {
        if (ghost) ghost.remove();
        ghost = document.createElement('div');
        ghost.dataset.placeKey = key;
        let artHtml = '';
        if (mode === 'tree') {
          artHtml = HF.Art.getTreeSvg(state.ui.selectedTreeId || 'apple_tree', false);
        } else if (mode === 'animal') {
          artHtml = HF.Art.getAnimalPenSvg(state.ui.selectedAnimalId || 'cow', 'hungry');
        } else if (mode === 'machine') {
          artHtml = HF.Art.getMachineSvg(state.ui.selectedMachineId || 'mill', 'idle');
        } else if (mode === 'decor') {
          artHtml = HF.Art.getPlacedDecorSvg(state.ui.selectedDecorId || 'flower_bed');
        } else if (mode === 'supply') {
          artHtml = HF.Art.getSupplySvg(state.ui.selectedSupplyId || 'normal');
        }
        ghost.innerHTML = artHtml +
          '<div class="floating-action-box plow-box">' +
          '<button type="button" class="placement-confirm" data-confirm-plow ' +
          (valid ? '' : 'disabled') + ' aria-label="تأكيد الوضع">✓</button>' +
          '</div>';
        ghostLayer.appendChild(ghost);
      }

      ghost.className = 'placement-ghost ' + mode + ' ' + (valid ? 'valid' : 'invalid');
      const wide = mode === 'animal' || mode === 'machine';
      const tallTree = mode === 'tree';
      const isDecor = mode === 'decor';
      const isSupply = mode === 'supply';
      ghost.style.left = (x - (wide ? 56 : isDecor ? 32 : isSupply ? 20 : 28)) + 'px';
      ghost.style.top = (y - (wide ? 42 : tallTree ? 50 : isDecor ? 44 : isSupply ? 26 : 16)) + 'px';
      const btn = ghost.querySelector('[data-confirm-plow]');
      if (btn) btn.disabled = !valid;
      pendingPlowPreview = { x, y, valid, mode };
    }

    function showPlowPreview(clientX, clientY) {
      const point = worldPointAt(clientX, clientY);
      if (!point) return;
      showPlowPreviewAtWorld(point.x, point.y);
    }

    function confirmPlowPreview() {
      if (!pendingPlowPreview || !pendingPlowPreview.valid) return;
      const p = pendingPlowPreview;
      const state = getState();
      const rect = farmGrid.getBoundingClientRect();
      const c = HF.Data.GAME_CONFIG;
      const clientX = rect.left + p.x * rect.width / c.WORLD_W;
      const clientY = rect.top + p.y * rect.height / c.WORLD_H;
      pendingPlowPreview = null;
      const ghost = ghostLayer.querySelector('.placement-ghost');
      if (ghost) ghost.remove();

      if (p.mode === 'plow' && Array.isArray(p.tiles) && p.tiles.length > 1) {
        const plowedCount = plowTilesBatch(state, p.tiles);
        if (plowedCount > 0) {
          const step = p.areaSide || getAreaSide(state);
          const offsets = [[28 * step, 16 * step], [-28 * step, 16 * step], [28 * step, -16 * step], [-28 * step, -16 * step]];
          for (const [ox, oy] of offsets) {
            showPlowPreviewAtWorld(p.x + ox, p.y + oy, 'plow');
            if (pendingPlowPreview && pendingPlowPreview.valid) break;
          }
        }
        return;
      }

      if (p.mode === 'tree' || p.mode === 'animal' || p.mode === 'machine' || p.mode === 'decor' || p.mode === 'supply') {
        const prevTool = state.ui.activeTool;
        state.ui.activeTool = p.mode;
        const placed = placePlotAtPoint(clientX, clientY, false);
        if (placed) {
          if (p.mode === 'supply') {
            state.ui.activeTool = 'smart';
            onStateChanged();
            return;
          }
          const inv = p.mode === 'tree'
            ? (state.treeInventory && state.treeInventory[state.ui.selectedTreeId]) || 0
            : p.mode === 'animal'
              ? (state.animalInventory && state.animalInventory[state.ui.selectedAnimalId]) || 0
              : p.mode === 'decor'
                ? (state.decorInventory && state.decorInventory[state.ui.selectedDecorId]) || 0
                : (state.machineInventory && state.machineInventory[state.ui.selectedMachineId]) || 0;
          if (inv > 0) {
            showPlowPreviewAtWorld(p.x + 56, p.y + 32, p.mode);
          } else {
            state.ui.activeTool = 'smart';
            onStateChanged();
          }
        } else {
          state.ui.activeTool = prevTool;
        }
        return;
      }

      // Soil placement with directional memory (horizontal vs vertical isometric follow)
      if (lastPlowPos) {
        const dx = p.x - lastPlowPos.x;
        const dy = p.y - lastPlowPos.y;
        if (Math.hypot(dx, dy) > 8) {
          const sx = dx >= 0 ? 28 : -28;
          const sy = dy >= 0 ? 16 : -16;
          lastPlowDir = [sx, sy];
        }
      }
      lastPlowPos = { x: p.x, y: p.y };

      const placed = placePlotAtPoint(clientX, clientY, false);
      if (placed !== null && placed !== undefined) {
        const baseOffsets = [[28,16],[-28,16],[28,-16],[-28,-16]];
        const offsets = lastPlowDir
          ? [lastPlowDir, ...baseOffsets.filter(o => o[0] !== lastPlowDir[0] || o[1] !== lastPlowDir[1])]
          : baseOffsets;
        for (const [ox, oy] of offsets) {
          showPlowPreviewAtWorld(p.x + ox, p.y + oy, 'plow');
          if (pendingPlowPreview && pendingPlowPreview.valid) break;
        }
      }
    }

    ghostLayer.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('[data-confirm-move],[data-cancel-move],[data-confirm-plow],[data-cancel-plow],[data-cancel-seed]')) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      // Touching the placement/move ghost itself drags the element (camera stays still);
      // touching anywhere else on the farm pans the camera!
      const ghostHit = e.target.closest && e.target.closest('.placement-ghost');
      if (ghostHit) {
        if (pendingMoveDrop) {
          const pt = worldPointAt(e.clientX, e.clientY);
          if (pt) {
            holdToMove = {
              pointerId: e.pointerId,
              entity: pendingMoveDrop.entity,
              startX: e.clientX,
              startY: e.clientY,
              offsetX: pendingMoveDrop.point.x - pt.x,
              offsetY: pendingMoveDrop.point.y - pt.y,
              activated: true
            };
            if (viewportEl) viewportEl.dataset.movingEntity = '1';
            e.preventDefault();
            e.stopPropagation();
            if (ghostLayer.setPointerCapture) ghostLayer.setPointerCapture(e.pointerId);
            cameraTap = null;
            return;
          }
        }
        if (pendingPlowPreview) {
          const pt = worldPointAt(e.clientX, e.clientY);
          if (pt) {
            pendingPlowMovePointerId = e.pointerId;
            pendingPlowPreview.offsetX = pendingPlowPreview.x - pt.x;
            pendingPlowPreview.offsetY = pendingPlowPreview.y - pt.y;
            if (viewportEl) viewportEl.dataset.movingSoilGhost = '1';
            e.preventDefault();
            e.stopPropagation();
            if (ghostLayer.setPointerCapture) ghostLayer.setPointerCapture(e.pointerId);
            cameraTap = null;
            return;
          }
        }
      }
      const harvestBox = e.target.closest && e.target.closest('[data-harvest-box]');
      if (harvestBox) {
        harvestDrag = { pointerId: e.pointerId };
        visitedDuringDrag.clear();
        harvestBox.classList.add('is-dragging');
        if (viewportEl) viewportEl.dataset.draggingHarvest = '1';
        moveFloatingBoxToClient('.floating-drag-box.harvest-box', e.clientX, e.clientY);
        e.preventDefault();
        e.stopPropagation();
        if (ghostLayer.setPointerCapture) ghostLayer.setPointerCapture(e.pointerId);
        cameraTap = null;
        return;
      }
      const seedBox = e.target.closest && e.target.closest('[data-seed-box]');
      if (seedBox) {
        seedDrag = { pointerId: e.pointerId, seedId: seedBox.dataset.seedBox };
        visitedDuringDrag.clear();
        seedBox.classList.add('is-dragging');
        if (viewportEl) viewportEl.dataset.draggingSeed = '1';
        moveFloatingBoxToClient('.floating-drag-box.seed-box', e.clientX, e.clientY);
        e.preventDefault();
        e.stopPropagation();
        if (ghostLayer.setPointerCapture) ghostLayer.setPointerCapture(e.pointerId);
        cameraTap = null;
        return;
      }
    });

    farmGrid.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('[data-confirm-plow],[data-cancel-plow],[data-confirm-move],[data-cancel-move],[data-cancel-seed],[data-harvest-box],[data-seed-box]')) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (HF.Camera && HF.Camera.isEnabled()) {
        const viewport = document.getElementById('farm-viewport');
        if (pendingPlowMovePointerId !== null && pendingPlowMovePointerId !== e.pointerId) {
          pendingPlowMovePointerId = null;
          soilPinchActive = true;
          if (viewport) delete viewport.dataset.movingSoilGhost;
          cameraTap = null;
          return;
        }
        if (soilPinchActive) return;
        if (e.target.closest && e.target.closest('[data-confirm-plow],[data-confirm-move],[data-cancel-move]')) return;
        // While a move or placement preview is parked on screen, touching anywhere OUTSIDE
        // the ghost itself lets the user pan the camera freely without dragging the element.
        if (pendingMoveDrop || pendingPlowPreview) {
          cameraTap = null;
          return;
        }
        const state = getState();
        const tool = state.ui.activeTool || 'smart';

        // Auto-Operate tool (⚡): toggle automatic feeding/crafting/collecting on Animals & Machines ONLY
        if (tool === 'auto') {
          const aniUidAuto = getAnimalAtPoint(e.clientX, e.clientY);
          const machUidAuto = getMachineAtPoint(e.clientX, e.clientY);
          if (aniUidAuto) {
            const ani = state.animals.find(a => a.uid === aniUidAuto);
            if (ani) {
              ani.autoEnabled = !ani.autoEnabled;
              const aDef = HF.Data.ANIMALS[ani.typeId];
              HF.Audio.play('tap', state.settings);
              onStateChanged({
                ok: true,
                message: ani.autoEnabled
                  ? ('⚡ تم تفعيل التشغيل التلقائي لـ ' + (aDef ? aDef.name : 'الحيوان'))
                  : ('تم إطفاء التشغيل التلقائي لـ ' + (aDef ? aDef.name : 'الحيوان')),
              });
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          if (machUidAuto) {
            const m = (state.machines || []).find(x => x.uid === machUidAuto);
            if (m) {
              m.autoEnabled = !m.autoEnabled;
              const mDef = HF.Data.MACHINES && HF.Data.MACHINES[m.typeId];
              HF.Audio.play('tap', state.settings);
              onStateChanged({
                ok: true,
                message: m.autoEnabled
                  ? ('⚡ تم تفعيل التشغيل التلقائي لـ ' + (mDef ? mDef.name : 'الآلة'))
                  : ('تم إطفاء التشغيل التلقائي لـ ' + (mDef ? mDef.name : 'الآلة')),
              });
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          if (getPlotIndexAtPoint(e.clientX, e.clientY) !== null || getTreeAtPoint(e.clientX, e.clientY)) {
            HF.UI.showToast('⚡ التشغيل التلقائي يعمل على الحيوانات والآلات فقط (بدون التربة).', 'info');
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
        }

        // Direct clicks on the dedicated Feed/Fill trough, Ready Output trough (continues into feeding when empty!), or 3rd Recipe Selector button
        if (tool !== 'sell' && tool !== 'move' && tool !== 'plow' && tool !== 'auto') {
          const recipeMachEl = e.target.closest && e.target.closest('[data-recipe-bubble-machine]');
          if (recipeMachEl) {
            if (activeSeedId) clearSeedCursor();
            if (activeHarvestCursor) clearHarvestCursor();
            state.ui.activeMachineUid = recipeMachEl.dataset.recipeBubbleMachine;
            HF.Audio.play('tap', state.settings);
            HF.UI.openModal('machinePicker', state);
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          const feedAniEl = e.target.closest && e.target.closest('[data-feed-bubble-animal]');
          if (feedAniEl) {
            if (activeSeedId) clearSeedCursor();
            if (activeHarvestCursor) clearHarvestCursor();
            const uid = feedAniEl.dataset.feedBubbleAnimal;
            const ani = state.animals.find(a => a.uid === uid);
            if (ani) {
              const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
              const pendingFeeds = actionQueue.filter(j => j.kind === 'animal-feed' && j.uid === uid).length +
                (activeActionJob && activeActionJob.kind === 'animal-feed' && activeActionJob.uid === uid ? 1 : 0);
              if ((ani.feedStock || 0) + pendingFeeds >= feedCap) {
                HF.UI.showToast(`صندوق الإطعام ممتلئ (${feedCap}/${feedCap})!`, 'info');
              } else {
                enqueueFarmAction({ kind: 'animal-feed', uid, x: ani.x, y: ani.y, allowMulti: true });
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          const collectAniItemEl = e.target.closest && e.target.closest('[data-output-item-animal],[data-collect-bubble-animal]');
          if (collectAniItemEl) {
            if (activeSeedId) clearSeedCursor();
            if (activeHarvestCursor) clearHarvestCursor();
            const uid = collectAniItemEl.dataset.outputItemAnimal || collectAniItemEl.dataset.collectBubbleAnimal;
            const slotIdx = collectAniItemEl.dataset.slotIndex !== undefined ? Number(collectAniItemEl.dataset.slotIndex) : undefined;
            const ani = state.animals.find(a => a.uid === uid);
            if (ani) {
              const avail = (ani.outputStock || 0) > 0 ? ani.outputStock : (ani.status === 'ready' ? 1 : 0);
              const pendingCollects = actionQueue.filter(j => j.kind === 'animal-collect' && j.uid === uid).length +
                (activeActionJob && activeActionJob.kind === 'animal-collect' && activeActionJob.uid === uid ? 1 : 0);
              if (avail - pendingCollects > 0) {
                enqueueFarmAction({ kind: 'animal-collect', uid, slotIndex: slotIdx, x: ani.x, y: ani.y, allowMulti: true });
              } else {
                // Once all products are collected, clicking the output button seamlessly feeds the animal!
                const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
                const pendingFeeds = actionQueue.filter(j => j.kind === 'animal-feed' && j.uid === uid).length +
                  (activeActionJob && activeActionJob.kind === 'animal-feed' && activeActionJob.uid === uid ? 1 : 0);
                if ((ani.feedStock || 0) + pendingFeeds >= feedCap) {
                  HF.UI.showToast(`صندوق الإطعام ممتلئ (${feedCap}/${feedCap})!`, 'info');
                } else {
                  enqueueFarmAction({ kind: 'animal-feed', uid, x: ani.x, y: ani.y, allowMulti: true });
                }
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          const fillMachEl = e.target.closest && e.target.closest('[data-fill-bubble-machine]');
          if (fillMachEl) {
            if (activeSeedId) clearSeedCursor();
            if (activeHarvestCursor) clearHarvestCursor();
            const uid = fillMachEl.dataset.fillBubbleMachine;
            const m = (state.machines || []).find(x => x.uid === uid);
            const mDef = m && HF.Data.MACHINES && HF.Data.MACHINES[m.typeId];
            if (m && mDef) {
              const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
              const pendingFills = actionQueue.filter(j => j.kind === 'machine-craft' && j.uid === uid).length +
                (activeActionJob && activeActionJob.kind === 'machine-craft' && activeActionJob.uid === uid ? 1 : 0);
              const curLoad = (Array.isArray(m.inputQueue) ? m.inputQueue.length : 0) + (m.status === 'crafting' ? 1 : 0);
              const activeRecId = (m.selectedRecipeId && mDef.recipes.includes(m.selectedRecipeId))
                ? m.selectedRecipeId
                : mDef.recipes[0];
              if (curLoad + pendingFills >= inCap) {
                HF.UI.showToast(`حوض تشغيل الآلة ممتلئ (${inCap}/${inCap})!`, 'info');
              } else {
                enqueueFarmAction({ kind: 'machine-craft', uid, recipeId: activeRecId, x: m.x, y: m.y, allowMulti: true });
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          const collectMachItemEl = e.target.closest && e.target.closest('[data-output-item-machine],[data-collect-bubble-machine]');
          if (collectMachItemEl) {
            if (activeSeedId) clearSeedCursor();
            if (activeHarvestCursor) clearHarvestCursor();
            const uid = collectMachItemEl.dataset.outputItemMachine || collectMachItemEl.dataset.collectBubbleMachine;
            const slotIdx = collectMachItemEl.dataset.slotIndex !== undefined ? Number(collectMachItemEl.dataset.slotIndex) : undefined;
            const m = (state.machines || []).find(x => x.uid === uid);
            const mDef = m && HF.Data.MACHINES && HF.Data.MACHINES[m.typeId];
            if (m && mDef) {
              const avail = Array.isArray(m.outputStock) && m.outputStock.length > 0
                ? m.outputStock.length
                : (m.status === 'ready' ? 1 : 0);
              const pendingCollects = actionQueue.filter(j => j.kind === 'machine-collect' && j.uid === uid).length +
                (activeActionJob && activeActionJob.kind === 'machine-collect' && activeActionJob.uid === uid ? 1 : 0);
              if (avail - pendingCollects > 0) {
                enqueueFarmAction({ kind: 'machine-collect', uid, slotIndex: slotIdx, x: m.x, y: m.y, allowMulti: true });
              } else {
                // Once all products are collected, clicking the output button seamlessly fills the machine!
                const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
                const pendingFills = actionQueue.filter(j => j.kind === 'machine-craft' && j.uid === uid).length +
                  (activeActionJob && activeActionJob.kind === 'machine-craft' && activeActionJob.uid === uid ? 1 : 0);
                const curLoad = (Array.isArray(m.inputQueue) ? m.inputQueue.length : 0) + (m.status === 'crafting' ? 1 : 0);
                const activeRecId = (m.selectedRecipeId && mDef.recipes.includes(m.selectedRecipeId))
                  ? m.selectedRecipeId
                  : mDef.recipes[0];
                if (curLoad + pendingFills >= inCap) {
                  HF.UI.showToast(`حوض تشغيل الآلة ممتلئ (${inCap}/${inCap})!`, 'info');
                } else {
                  enqueueFarmAction({ kind: 'machine-craft', uid, recipeId: activeRecId, x: m.x, y: m.y, allowMulti: true });
                }
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
        }

        const plotIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
        const treeUid = getTreeAtPoint(e.clientX, e.clientY);
        const animalUid = getAnimalAtPoint(e.clientX, e.clientY);
        const machineUid = getMachineAtPoint(e.clientX, e.clientY);
        const decorUid = getDecorAtPoint(e.clientX, e.clientY);
        const supplyHit = getSupplyAtPoint(e.clientX, e.clientY);
        const buildingId = getBuildingAtPoint(e.clientX, e.clientY);

        // Plow tool: let drag pan camera; quick mouse click plows valid green tiles directly, quick touch parks preview with ✓
        if (tool === 'plow') {
          cameraTap = {
            pointerId: e.pointerId,
            pointerType: e.pointerType,
            plowClick: true,
            plotIndex: null,
            treeUid: null,
            animalUid: null,
            machineUid: null,
            buildingId: null,
          };
          return;
        }

        // If user clicks any non-soil farm element while plant or harvest cursor is active, cancel cursor and interact normally
        if (treeUid || animalUid || machineUid || decorUid || supplyHit || buildingId) {
          if (activeSeedId) clearSeedCursor();
          if (activeHarvestCursor) clearHarvestCursor();
        }

        if (tool === 'sell' && (plotIndex !== null || treeUid || animalUid || machineUid || decorUid || supplyHit)) {
          if (supplyHit) {
            state.supplies = (state.supplies || []).filter(s => s.uid !== supplyHit.uid);
            onStateChanged({ ok: true, message: 'تمت إزالة العنصر من المزرعة (مخزونك محفوظ في المتجر).' });
          } else if (decorUid) {
            const dec = (state.placedDecors || []).find(d => d.uid === decorUid);
            if (dec) {
              const def = HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[dec.typeId];
              state.coins += Math.floor((def ? def.cost : 0) * .5);
              state.placedDecors = state.placedDecors.filter(d => d.uid !== decorUid);
              onStateChanged({ ok: true, message: 'تم بيع الديكور واسترداد نصف قيمته.' });
            }
          } else if (machineUid) {
            const machine = (state.machines || []).find(m => m.uid === machineUid);
            if (machine) {
              const def = HF.Data.MACHINES && HF.Data.MACHINES[machine.typeId];
              state.coins += Math.floor((def ? def.cost : 0) * .5);
              state.machines = state.machines.filter(m => m.uid !== machineUid);
              onStateChanged({ ok: true, message: 'تم بيع الآلة واسترداد نصف قيمتها.' });
            }
          } else if (animalUid) {
            const animal = state.animals.find(a => a.uid === animalUid);
            if (animal) {
              const def = HF.Data.ANIMALS[animal.typeId];
              state.coins += Math.floor((def ? def.cost : 0) * .5);
              state.animals = state.animals.filter(a => a.uid !== animalUid);
              onStateChanged({ ok: true, message: 'تم بيع الحيوان واسترداد نصف قيمته.' });
            }
          } else if (treeUid) {
            const tree = state.trees.find(t => t.uid === treeUid);
            if (tree) {
              const def = HF.Data.TREES[tree.typeId];
              state.coins += Math.floor((def ? def.cost : 0) * .5);
              state.trees = state.trees.filter(t => t.uid !== treeUid);
              onStateChanged({ ok: true, message: 'تم بيع الشجرة واسترداد نصف قيمتها.' });
            }
          } else {
            state.plots = state.plots.filter(p => p.index !== plotIndex);
            state.plots.forEach((p, i) => { p.index = i; });
            onStateChanged({ ok: true, message: 'تم حذف قطعة الحقل.' });
          }
          e.preventDefault();
          e.stopPropagation();
          return;
        }

        // Classic Move tool: grab and move any entity immediately (no 550ms wait)
        if (tool === 'move' && (plotIndex !== null || treeUid || animalUid || machineUid || decorUid || supplyHit)) {
          const entity = supplyHit ? { type: 'supply', uid: supplyHit.uid }
            : decorUid ? { type: 'decor', uid: decorUid }
            : machineUid ? { type: 'machine', uid: machineUid }
            : animalUid ? { type: 'animal', uid: animalUid }
            : treeUid ? { type: 'tree', uid: treeUid }
            : { type: 'plot', index: plotIndex };
          holdToMove = { pointerId: e.pointerId, entity, startX: e.clientX, startY: e.clientY, activated: true };
          movingEntity = entity;
          if (viewportEl) viewportEl.dataset.movingEntity = '1';
          HF.Audio.play('tap', state.settings);
          renderPlacementGhost(e.clientX, e.clientY);
          e.preventDefault();
          e.stopPropagation();
          if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
          cameraTap = null;
          return;
        }

        // Equip an on-farm fertilizer (crops only) or tree watering can (trees only) for direct click-to-apply;
        // no drag/teardrop — just tap growing crops/trees 1..4 times, and press 👆 Interact to cancel!
        if (supplyHit && tool !== 'sell' && tool !== 'move') {
          if (equippedSupply && equippedSupply.uid === supplyHit.uid) {
            equippedSupply = null;
            state.ui.equippedSupplyUid = null;
            HF.Audio.play('tap', state.settings);
            onStateChanged();
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          const qty = (state.fertilizers && state.fertilizers[supplyHit.typeId]) || 0;
          if (qty <= 0) {
            HF.UI.showToast('نفدت الكمية! اشترِ المزيد من المتجر.', 'info');
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          clearSeedCursor();
          activeHarvestMode = false;
          removeFloatingDragBoxes();
          equippedSupply = { uid: supplyHit.uid, typeId: supplyHit.typeId };
          state.ui.equippedSupplyUid = supplyHit.uid;
          HF.Audio.play('tap', state.settings);
          const sDef = HF.Data.FERTILIZERS[supplyHit.typeId];
          onStateChanged({
            ok: true,
            message: (sDef && sDef.target === 'tree')
              ? '🚿 اخترت دلو السقاية: انقر مباشرةً على الأشجار النامية (و 👆 للإلغاء).'
              : '🧪 اخترت السماد: انقر مباشرةً على النباتات النامية (و 👆 للإلغاء).'
          });
          e.preventDefault();
          e.stopPropagation();
          cameraTap = null;
          return;
        }

        // Equipped fertilizer / watering can: every direct tap applies a consecutive dose (+25% x 4 = 100%, or 100% super)
        if (equippedSupply && tool !== 'sell' && tool !== 'move') {
          const sDef = HF.Data.FERTILIZERS && HF.Data.FERTILIZERS[equippedSupply.typeId];
          if (sDef && sDef.target === 'crop' && plotIndex !== null) {
            const plot = state.plots.find(p => p.index === plotIndex);
            if (plot) {
              const res = HF.Actions.applySupplyToPlot(state, equippedSupply.typeId, plotIndex, false);
              if (res.ok) {
                onStateChanged(res);
                const remQty = (state.fertilizers && state.fertilizers[equippedSupply.typeId]) || 0;
                if (remQty <= 0) { equippedSupply = null; state.ui.equippedSupplyUid = null; onStateChanged(); }
              } else if (res.message) {
                HF.UI.showToast(res.message, 'info');
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          if (sDef && sDef.target === 'tree' && treeUid) {
            const tree = state.trees.find(t => t.uid === treeUid);
            if (tree) {
              const res = HF.Actions.fertilizeTree(state, treeUid, equippedSupply.typeId, false);
              if (res.ok) {
                onStateChanged(res);
                const remQty = (state.fertilizers && state.fertilizers[equippedSupply.typeId]) || 0;
                if (remQty <= 0) { equippedSupply = null; state.ui.equippedSupplyUid = null; onStateChanged(); }
              } else if (res.message) {
                HF.UI.showToast(res.message, 'info');
              }
            }
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          if (sDef && sDef.target === 'crop' && treeUid) {
            HF.UI.showToast('سماد التربة للنباتات فقط، استخدم دلو السقاية للأشجار.', 'info');
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
          if (sDef && sDef.target === 'tree' && plotIndex !== null) {
            HF.UI.showToast('دلو السقاية للأشجار فقط، استخدم سماد التربة للنباتات.', 'info');
            e.preventDefault();
            e.stopPropagation();
            cameraTap = null;
            return;
          }
        }

        // Frameless Floating Plant Cursor:
        // - In 1x: clicking OR sweeping across plowed plots plants immediately (locking camera when starting on plowed plot); dragging from empty grass pans camera, clicking empty grass cancels!
        // - In 4x/9x/16x: quick click plants all plowed plots inside the area (or cancels on empty grass).
        if (activeSeedId && tool !== 'sell' && tool !== 'move' && tool !== 'auto') {
          const smartSide = getSmartAreaSide(state);
          if (smartSide === 1 && plotIndex !== null) {
            const plot = state.plots.find(p => p.index === plotIndex);
            if (plot && plot.status === 'plowed') {
              plotSweep = { pointerId: e.pointerId, kind: 'seed', seedId: activeSeedId };
              visitedDuringDrag.clear();
              visitedDuringDrag.add(plotIndex);
              if (viewportEl) viewportEl.dataset.sweepingPlots = '1';
              enqueueFarmAction({ kind: 'seed', plotIndex, seedId: activeSeedId, x: plot.x, y: plot.y });
              e.preventDefault();
              e.stopPropagation();
              if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
              cameraTap = null;
              return;
            }
          }
          cameraTap = {
            pointerId: e.pointerId,
            pointerType: e.pointerType,
            seedClick: true,
            plotIndex,
            treeUid: null,
            animalUid: null,
            machineUid: null,
            buildingId: null,
          };
          return;
        }

        // 1x Direct Harvest & Sweep (both Touch without basket AND Mouse quick-click or 1s-hover frameless basket!)
        if (tool === 'smart' && !equippedSupply && getSmartAreaSide(state) === 1) {
          if (plotIndex !== null) {
            const p = state.plots.find(x => x.index === plotIndex);
            if (p && p.status === 'ready') {
              clearHarvestHoverTimer();
              plotSweep = { pointerId: e.pointerId, kind: 'harvest' };
              visitedDuringDrag.clear();
              visitedDuringDrag.add(plotIndex);
              if (viewportEl) viewportEl.dataset.sweepingPlots = '1';
              enqueueFarmAction({ kind: 'harvest', plotIndex, x: p.x, y: p.y });
              e.preventDefault();
              e.stopPropagation();
              if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
              cameraTap = null;
              return;
            }
          }
          if (activeHarvestCursor) {
            // Clicking empty grass or non-ready plot cancels the frameless basket cursor (while dragging pans camera)
            cameraTap = {
              pointerId: e.pointerId,
              pointerType: e.pointerType,
              harvestCursorCancelClick: true,
              plotIndex,
              treeUid: null,
              animalUid: null,
              machineUid: null,
              buildingId: null,
            };
            return;
          }
        }

        // Classic Harvest tool: swipe continuously to harvest crops, trees, animals, and machines
        if (tool === 'harvest' && (plotIndex !== null || treeUid || animalUid || machineUid)) {
          activePaintPointer = e.pointerId;
          visitedDuringDrag.clear();
          if (plotIndex !== null) {
            visitedDuringDrag.add('p:' + plotIndex);
            applyPlotAction(plotIndex, false);
          } else if (treeUid) {
            visitedDuringDrag.add('t:' + treeUid);
            const r = HF.Actions.harvestTree(state, treeUid);
            if (r.ok) onStateChanged(r);
          } else if (animalUid) {
            visitedDuringDrag.add('a:' + animalUid);
            const r = HF.Actions.collectAnimal(state, animalUid);
            if (r.ok) onStateChanged(r);
          } else if (machineUid) {
            visitedDuringDrag.add('m:' + machineUid);
            const r = HF.Actions.collectMachine(state, machineUid);
            if (r.ok) onStateChanged(r);
          }
          e.preventDefault();
          e.stopPropagation();
          if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
          cameraTap = null;
          return;
        }

        // Classic Fertilizer tool: tap/swipe growing plots and trees to speed up
        if (tool === 'fertilizer' && (plotIndex !== null || treeUid)) {
          if (plotIndex !== null) {
            applyPlotAction(plotIndex, false);
          } else if (treeUid) {
            onStateChanged(HF.Actions.fertilizeTree(state, treeUid));
          }
          e.preventDefault();
          e.stopPropagation();
          cameraTap = null;
          return;
        }

        // In camera mode, object gestures take priority over panning.
        if (tool !== 'sell' && (plotIndex !== null || treeUid || animalUid || machineUid || decorUid) &&
            !(plotIndex !== null && tool === 'seed')) {
          const entity = decorUid ? { type: 'decor', uid: decorUid }
            : machineUid ? { type: 'machine', uid: machineUid }
            : animalUid ? { type: 'animal', uid: animalUid }
            : treeUid ? { type: 'tree', uid: treeUid }
            : { type: 'plot', index: plotIndex };
          holdToMove = { pointerId: e.pointerId, entity, startX: e.clientX, startY: e.clientY, activated: false };
          const holdRef = holdToMove;
          const holdTarget = e.target.closest && e.target.closest('[data-plot-index],[data-tree-uid],[data-animal-uid],[data-machine-uid],[data-decor-uid]');
          if (holdTarget) {
            const ring = document.createElement('span');
            ring.className = 'hold-move-ring';
            holdTarget.appendChild(ring);
            holdRef.ring = ring;
          }
          holdTimer = setTimeout(() => {
            if (holdToMove !== holdRef) return;
            if (holdRef.ring && holdRef.ring.parentNode) holdRef.ring.parentNode.removeChild(holdRef.ring);
            holdRef.activated = true;
            movingEntity = entity;
            if (viewportEl) viewportEl.dataset.movingEntity = '1';
            HF.Audio.play('tap', getState().settings);
            renderPlacementGhost(holdRef.startX, holdRef.startY);
            HF.UI.showToast('اسحب العنصر إلى المكان الجديد ثم اضغط ✓ للتأكيد.', 'info');
          }, 550);
          e.preventDefault();
          e.stopPropagation();
          if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
          cameraTap = null;
          return;
        }

        if (plotIndex !== null && tool === 'seed') {
          activePaintPointer = e.pointerId;
          visitedDuringDrag.clear();
          visitedDuringDrag.add(plotIndex);
          applyPlotAction(plotIndex, false);
          e.preventDefault();
          e.stopPropagation();
          if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
          cameraTap = null;
          return;
        }

        if ((tool === 'plow' || tool === 'tree' || tool === 'animal' || tool === 'machine' || tool === 'supply') && plotIndex === null && !treeUid && !animalUid && !machineUid && !supplyHit && !buildingId) {
          // Let 1-finger drag pan the camera; a short tap (without panning) creates the preview at that spot.
          cameraTap = { pointerId: e.pointerId, plotIndex: null, treeUid: null, animalUid: null, machineUid: null, buildingId: null };
          return;
        }
        cameraTap = { pointerId:e.pointerId, plotIndex, treeUid, animalUid, machineUid, buildingId };
        return;
      }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      const idx = getPlotIndexAtPoint(e.clientX, e.clientY);
      const treeUid = getTreeAtPoint(e.clientX, e.clientY);
      const animalUid = getAnimalAtPoint(e.clientX, e.clientY);

      if (tool === 'sell' && (idx !== null || treeUid || animalUid)) {
        if (animalUid) {
          const animal = state.animals.find(a => a.uid === animalUid);
          if (animal) {
            const def = HF.Data.ANIMALS[animal.typeId];
            state.coins += Math.floor((def ? def.cost : 0) * .5);
            state.animals = state.animals.filter(a => a.uid !== animalUid);
            onStateChanged({ ok: true, message: 'تم بيع الحيوان واسترداد نصف قيمته.' });
          }
        } else if (treeUid) {
          const tree = state.trees.find(t => t.uid === treeUid);
          if (tree) {
            const def = HF.Data.TREES[tree.typeId];
            state.coins += Math.floor((def ? def.cost : 0) * .5);
            state.trees = state.trees.filter(t => t.uid !== treeUid);
            onStateChanged({ ok: true, message: 'تم بيع الشجرة واسترداد نصف قيمتها.' });
          }
        } else {
          state.plots = state.plots.filter(p => p.index !== idx);
          state.plots.forEach((p, i) => { p.index = i; });
          state.ui.contextTarget = null;
          onStateChanged({ ok: true, message: 'تم حذف قطعة الحقل.' });
        }
        return;
      }

      if ((idx !== null || treeUid || animalUid) && !(idx !== null && tool === 'seed')) {
        const entity = animalUid ? { type: 'animal', uid: animalUid }
          : treeUid ? { type: 'tree', uid: treeUid }
          : { type: 'plot', index: idx };
        holdToMove = { pointerId: e.pointerId, entity, startX: e.clientX, startY: e.clientY, activated: false };
        const holdRef = holdToMove;
        const holdTarget = e.target.closest && e.target.closest('[data-plot-index],[data-tree-uid],[data-animal-uid]');
        if (holdTarget) {
          const ring = document.createElement('span');
          ring.className = 'hold-move-ring';
          holdTarget.appendChild(ring);
          holdRef.ring = ring;
        }
        holdTimer = setTimeout(() => {
          if (holdToMove !== holdRef) return;
          if (holdRef.ring && holdRef.ring.parentNode) holdRef.ring.parentNode.removeChild(holdRef.ring);
          holdRef.activated = true;
          movingEntity = entity;
          if (viewportEl) viewportEl.dataset.movingEntity = '1';
          HF.Audio.play('tap', getState().settings);
          renderPlacementGhost(holdRef.startX, holdRef.startY);
          HF.UI.showToast('اسحب العنصر إلى المكان الجديد ثم اضغط ✓ للتأكيد.', 'info');
        }, 550);
        return;
      }

      if (tool === 'move' && (idx !== null || treeUid || animalUid)) {
        movingEntity = animalUid
          ? { type: 'animal', uid: animalUid }
          : treeUid ? { type: 'tree', uid: treeUid }
          : { type: 'plot', index: idx };
        pendingPlacement = { pointerId: e.pointerId, moving: true };
        renderPlacementGhost(e.clientX, e.clientY);
        return;
      }

      if (treeUid) {
        state.ui.contextTarget = { type: 'tree', uid: treeUid };
        onStateChanged();
        return;
      }

      if (idx !== null) {
        const plot = state.plots.find(p => p.index === idx);
        if (plot && (tool === 'seed' || tool === 'harvest' || (tool === 'smart' && plot.status === 'ready'))) {
          activePaintPointer = e.pointerId;
          visitedDuringDrag.clear();
          visitedDuringDrag.add(idx);
          applyPlotAction(idx, false);
          return;
        }
        if (plot && (tool === 'smart') && (plot.status === 'growing' || plot.status === 'ready')) {
          showPlotContext(idx);
        } else {
          applyPlotAction(idx, false);
        }
        return;
      }

      if (tool === 'plow' || tool === 'smart' || tool === 'tree' || tool === 'animal') {
        pendingPlacement = { pointerId: e.pointerId, moving: false };
        renderPlacementGhost(e.clientX, e.clientY);
      }
    });

    window.addEventListener('pointermove', (e) => {
      lastPointerClient = { x: e.clientX, y: e.clientY };
      if (activeSeedId) moveSeedCursor(e.clientX, e.clientY);
      if (activeHarvestCursor) moveHarvestCursor(e.clientX, e.clientY);
      if (plotSweep && plotSweep.pointerId === e.pointerId) {
        const state = getState();
        const plotIdx = getPlotIndexAtPoint(e.clientX, e.clientY);
        if (plotIdx !== null && !visitedDuringDrag.has(plotIdx)) {
          const p = state.plots.find(x => x.index === plotIdx);
          if (plotSweep.kind === 'seed' && p && p.status === 'plowed') {
            visitedDuringDrag.add(plotIdx);
            enqueueFarmAction({ kind: 'seed', plotIndex: plotIdx, seedId: plotSweep.seedId, x: p.x, y: p.y });
          } else if (plotSweep.kind === 'harvest' && p && p.status === 'ready') {
            visitedDuringDrag.add(plotIdx);
            enqueueFarmAction({ kind: 'harvest', plotIndex: plotIdx, x: p.x, y: p.y });
          }
        }
        return;
      }
      if (supplyDrag && supplyDrag.pointerId === e.pointerId) {
        moveFloatingBoxToClient('.floating-drag-box.supply-drag-box', e.clientX, e.clientY);
        const tip = getDragTipClientPoint('.floating-drag-box.supply-drag-box', e.clientX, e.clientY);
        const state = getState();
        const def = HF.Data.FERTILIZERS && HF.Data.FERTILIZERS[supplyDrag.typeId];
        if (!def) return;
        if (def.target === 'crop') {
          const plotIdx = getPlotIndexAtPoint(tip.x, tip.y);
          const key = plotIdx !== null ? 'p:' + plotIdx : null;
          if (key !== supplyDrag.lastTargetKey) {
            supplyDrag.lastTargetKey = key;
            if (plotIdx !== null) {
              const p = state.plots.find(x => x.index === plotIdx);
              if (p && p.status === 'growing') {
                const res = HF.Actions.applySupplyToPlot(state, supplyDrag.typeId, plotIdx, true);
                if (res.ok) onStateChanged(res);
              }
            }
          }
        } else if (def.target === 'tree') {
          const tUid = getTreeAtPoint(tip.x, tip.y);
          const key = tUid ? 't:' + tUid : null;
          if (key !== supplyDrag.lastTargetKey) {
            supplyDrag.lastTargetKey = key;
            if (tUid) {
              const t = state.trees.find(x => x.uid === tUid);
              if (t && t.status === 'growing') {
                const res = HF.Actions.fertilizeTree(state, tUid, supplyDrag.typeId, true);
                if (res.ok) onStateChanged(res);
              }
            }
          }
        }
        return;
      }
      if (harvestDrag && harvestDrag.pointerId === e.pointerId) {
        moveFloatingBoxToClient('.floating-drag-box.harvest-box', e.clientX, e.clientY);
        const tip = getDragTipClientPoint('.floating-drag-box.harvest-box', e.clientX, e.clientY);
        const state = getState();
        const plotIdx = getPlotIndexAtPoint(tip.x, tip.y);
        if (plotIdx !== null && !visitedDuringDrag.has(plotIdx)) {
          const p = state.plots.find(x => x.index === plotIdx);
          if (p && p.status === 'ready') {
            visitedDuringDrag.add(plotIdx);
            enqueueFarmAction({ kind: 'harvest', plotIndex: plotIdx, x: p.x, y: p.y });
          }
        }
        const tUid = getTreeAtPoint(tip.x, tip.y);
        if (tUid) {
          const t = state.trees.find(x => x.uid === tUid);
          if (t && t.status === 'ready') {
            enqueueFarmAction({ kind: 'tree-harvest', uid: tUid, x: t.x, y: t.y });
          }
        }
        const aUid = getAnimalAtPoint(tip.x, tip.y);
        if (aUid) {
          const a = state.animals.find(x => x.uid === aUid);
          if (a && ((a.outputStock || 0) > 0 || a.status === 'ready')) {
            enqueueFarmAction({ kind: 'animal-collect', uid: aUid, x: a.x, y: a.y });
          }
        }
        const mUid = getMachineAtPoint(tip.x, tip.y);
        if (mUid) {
          const m = (state.machines || []).find(x => x.uid === mUid);
          if (m && ((Array.isArray(m.outputStock) && m.outputStock.length > 0) || m.status === 'ready')) {
            enqueueFarmAction({ kind: 'machine-collect', uid: mUid, x: m.x, y: m.y });
          }
        }
        return;
      }
      if (seedDrag && seedDrag.pointerId === e.pointerId) {
        moveFloatingBoxToClient('.floating-drag-box.seed-box', e.clientX, e.clientY);
        const tip = getDragTipClientPoint('.floating-drag-box.seed-box', e.clientX, e.clientY);
        const state = getState();
        const plotIdx = getPlotIndexAtPoint(tip.x, tip.y);
        if (plotIdx !== null && !visitedDuringDrag.has(plotIdx)) {
          const p = state.plots.find(x => x.index === plotIdx);
          if (p && p.status === 'plowed') {
            visitedDuringDrag.add(plotIdx);
            enqueueFarmAction({ kind: 'seed', plotIndex: plotIdx, seedId: seedDrag.seedId || state.ui.selectedSeedId || 'clover', x: p.x, y: p.y });
          }
        }
        return;
      }
      if (HF.Camera && HF.Camera.isEnabled()) {
        if (e.pointerType === 'mouse' && !holdToMove && activePaintPointer === null && pendingPlowMovePointerId === null) {
          updateMouseHoverHighlight(e.clientX, e.clientY);
        }
        if (holdToMove && holdToMove.pointerId === e.pointerId) {
          if (!holdToMove.activated && Math.hypot(e.clientX-holdToMove.startX, e.clientY-holdToMove.startY) > 16) {
            clearTimeout(holdTimer);
            holdTimer = null;
            if (holdToMove.ring && holdToMove.ring.parentNode) holdToMove.ring.parentNode.removeChild(holdToMove.ring);
            holdToMove = null;
          } else if (holdToMove.activated) {
            const pt = worldPointAt(e.clientX, e.clientY);
            if (pt) {
              const ox = holdToMove.offsetX || 0;
              const oy = holdToMove.offsetY || 0;
              showMoveDrop({ x: pt.x + ox, y: pt.y + oy }, holdToMove.entity);
            }
            return;
          }
        }
        if (activePaintPointer === e.pointerId) {
          const paintState = getState();
          const paintIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
          if (paintIndex !== null && !visitedDuringDrag.has('p:' + paintIndex) && !visitedDuringDrag.has(paintIndex)) {
            visitedDuringDrag.add('p:' + paintIndex);
            visitedDuringDrag.add(paintIndex);
            const paintPlot = paintState.plots.find(p => p.index === paintIndex);
            const paintTool = paintToolFor(paintPlot, paintState);
            if (paintTool) {
              const previousTool = paintState.ui.activeTool;
              paintState.ui.activeTool = paintTool;
              applyPlotAction(paintIndex, true);
              paintState.ui.activeTool = previousTool;
            }
          }
          if (paintState.ui.activeTool === 'harvest') {
            const tUid = getTreeAtPoint(e.clientX, e.clientY);
            if (tUid && !visitedDuringDrag.has('t:' + tUid)) {
              visitedDuringDrag.add('t:' + tUid);
              const r = HF.Actions.harvestTree(paintState, tUid);
              if (r.ok) onStateChanged(r);
            }
            const aUid = getAnimalAtPoint(e.clientX, e.clientY);
            if (aUid && !visitedDuringDrag.has('a:' + aUid)) {
              visitedDuringDrag.add('a:' + aUid);
              const r = HF.Actions.collectAnimal(paintState, aUid);
              if (r.ok) onStateChanged(r);
            }
            const mUid = getMachineAtPoint(e.clientX, e.clientY);
            if (mUid && !visitedDuringDrag.has('m:' + mUid)) {
              visitedDuringDrag.add('m:' + mUid);
              const r = HF.Actions.collectMachine(paintState, mUid);
              if (r.ok) onStateChanged(r);
            }
          }
          return;
        }
        if (pendingPlowMovePointerId === e.pointerId) {
          const pt = worldPointAt(e.clientX, e.clientY);
          if (pt) {
            const ox = (pendingPlowPreview && pendingPlowPreview.offsetX) || 0;
            const oy = (pendingPlowPreview && pendingPlowPreview.offsetY) || 0;
            showPlowPreviewAtWorld(pt.x + ox, pt.y + oy);
            if (pendingPlowPreview) {
              pendingPlowPreview.offsetX = ox;
              pendingPlowPreview.offsetY = oy;
            }
          }
        }
        return;
      }
      const tool = getState().ui.activeTool || 'smart';
      const overFarm = e.target && (e.target === farmGrid || farmGrid.contains(e.target));
      if (holdToMove && holdToMove.pointerId === e.pointerId) {
        if (!holdToMove.activated && Math.hypot(e.clientX-holdToMove.startX, e.clientY-holdToMove.startY) > 16) {
          clearTimeout(holdTimer);
          holdTimer = null;
          holdToMove = null;
        } else if (holdToMove.activated) {
          renderPlacementGhost(e.clientX, e.clientY);
          return;
        }
      }
      if (activePaintPointer === e.pointerId) {
        const paintIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
        if (paintIndex !== null && !visitedDuringDrag.has(paintIndex)) {
          visitedDuringDrag.add(paintIndex);
          const paintState = getState();
          const paintPlot = paintState.plots.find(p => p.index === paintIndex);
          const paintTool = paintToolFor(paintPlot, paintState);
          if (paintTool) {
            const previousTool = paintState.ui.activeTool;
            paintState.ui.activeTool = paintTool;
            applyPlotAction(paintIndex, true);
            paintState.ui.activeTool = previousTool;
          }
        }
        return;
      }
      if (pendingPlacement && pendingPlacement.pointerId === e.pointerId) {
        renderPlacementGhost(e.clientX, e.clientY);
      } else if (overFarm && ['plow','smart','tree','animal','seed','water','fertilizer'].includes(tool)) {
        const plotIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
        const treeUid = getTreeAtPoint(e.clientX, e.clientY);
        const state = getState();
        const plot = plotIndex === null ? null : state.plots.find(p => p.index === plotIndex);
        const validTarget = tool === 'plow' || tool === 'smart' || tool === 'tree'
          ? plotIndex === null && !treeUid
          : tool === 'seed' ? Boolean(plot && plot.status === 'plowed')
          : tool === 'water' ? Boolean(plot && plot.status === 'growing' && !plot.watered)
          : Boolean(plot && plot.status === 'growing');
        if (validTarget) renderPlacementGhost(e.clientX, e.clientY);
        else {
          const ghost = ghostLayer.querySelector('.placement-ghost');
          if (ghost) ghost.remove();
        }
      } else if (!overFarm) {
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
      }
    });

    window.addEventListener('pointerup', (e) => {
      if (plotSweep && plotSweep.pointerId === e.pointerId) {
        plotSweep = null;
        visitedDuringDrag.clear();
        if (viewportEl) delete viewportEl.dataset.sweepingPlots;
        cameraTap = null;
        return;
      }
      if (supplyDrag && supplyDrag.pointerId === e.pointerId) {
        supplyDrag = null;
        removeFloatingDragBoxes();
        if (viewportEl) delete viewportEl.dataset.draggingSupply;
        return;
      }
      if (harvestDrag && harvestDrag.pointerId === e.pointerId) {
        harvestDrag = null;
        visitedDuringDrag.clear();
        const box = ghostLayer.querySelector('.floating-drag-box.harvest-box');
        if (box) box.classList.remove('is-dragging');
        if (viewportEl) delete viewportEl.dataset.draggingHarvest;
        return;
      }
      if (seedDrag && seedDrag.pointerId === e.pointerId) {
        const state = getState();
        if (visitedDuringDrag.size === 0) {
          const tip = getDragTipClientPoint('.floating-drag-box.seed-box', e.clientX, e.clientY);
          const plotIdx = getPlotIndexAtPoint(tip.x, tip.y);
          if (plotIdx !== null) {
            const p = state.plots.find(x => x.index === plotIdx);
            if (p && p.status === 'plowed') {
              enqueueFarmAction({ kind: 'seed', plotIndex: plotIdx, seedId: seedDrag.seedId || state.ui.selectedSeedId || 'clover', x: p.x, y: p.y });
            }
          }
        }
        seedDrag = null;
        visitedDuringDrag.clear();
        const box = ghostLayer.querySelector('.floating-drag-box.seed-box');
        if (box) box.classList.remove('is-dragging');
        if (viewportEl) delete viewportEl.dataset.draggingSeed;
        return;
      }
      if (activePaintPointer === e.pointerId) {
        activePaintPointer = null;
        visitedDuringDrag.clear();
        cameraTap = null;
        return;
      }
      if (soilPinchActive) {
        soilPinchActive = false;
        cameraTap = null;
        return;
      }
      const hit = document.elementFromPoint(e.clientX, e.clientY);
      if (holdToMove && holdToMove.pointerId === e.pointerId) {
        clearTimeout(holdTimer);
        holdTimer = null;
        if (holdToMove.ring && holdToMove.ring.parentNode) holdToMove.ring.parentNode.removeChild(holdToMove.ring);
        const held = holdToMove;
        holdToMove = null;
        if (held.activated) {
          const point = worldPointAt(e.clientX, e.clientY);
          if (point) {
            const ox = held.offsetX || 0;
            const oy = held.offsetY || 0;
            showMoveDrop({ x: point.x + ox, y: point.y + oy }, held.entity);
          }
          // Release camera lock so touching empty farm ground pans the camera while ✓/× stays parked!
          if (viewportEl) delete viewportEl.dataset.movingEntity;
          return;
        }
        const state = getState();
        if (held.entity.type === 'animal') {
          const ani = state.animals.find(a => a.uid === held.entity.uid);
          if (ani) {
            const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
            const outCap = HF.Data.GAME_CONFIG.ANIMAL_OUTPUT_CAPACITY || 3;
            const pendingFeeds = actionQueue.filter(j => j.kind === 'animal-feed' && j.uid === ani.uid).length +
              (activeActionJob && activeActionJob.kind === 'animal-feed' && activeActionJob.uid === ani.uid ? 1 : 0);
            const pendingCollects = actionQueue.filter(j => j.kind === 'animal-collect' && j.uid === ani.uid).length +
              (activeActionJob && activeActionJob.kind === 'animal-collect' && activeActionJob.uid === ani.uid ? 1 : 0);
            const outAvail = (ani.outputStock || 0) > 0 ? ani.outputStock : (ani.status === 'ready' ? 1 : 0);
            if (outAvail >= outCap && outAvail - pendingCollects > 0) {
              state.ui.inspectTarget = null;
              enqueueFarmAction({ kind: 'animal-collect', uid: ani.uid, x: ani.x, y: ani.y, allowMulti: true });
            } else if ((ani.feedStock || 0) + pendingFeeds < feedCap) {
              state.ui.inspectTarget = null;
              enqueueFarmAction({ kind: 'animal-feed', uid: ani.uid, x: ani.x, y: ani.y, allowMulti: true });
            } else if (outAvail - pendingCollects > 0) {
              state.ui.inspectTarget = null;
              enqueueFarmAction({ kind: 'animal-collect', uid: ani.uid, x: ani.x, y: ani.y, allowMulti: true });
            }
          }
        } else if (held.entity.type === 'machine') {
          const m = (state.machines || []).find(x => x.uid === held.entity.uid);
          const mDef = m && HF.Data.MACHINES && HF.Data.MACHINES[m.typeId];
          if (m && mDef) {
            const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
            const outCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
            const curLoad = (Array.isArray(m.inputQueue) ? m.inputQueue.length : 0) + (m.status === 'crafting' ? 1 : 0);
            const pendingFills = actionQueue.filter(j => j.kind === 'machine-craft' && j.uid === m.uid).length +
              (activeActionJob && activeActionJob.kind === 'machine-craft' && activeActionJob.uid === m.uid ? 1 : 0);
            const pendingCollects = actionQueue.filter(j => j.kind === 'machine-collect' && j.uid === m.uid).length +
              (activeActionJob && activeActionJob.kind === 'machine-collect' && activeActionJob.uid === m.uid ? 1 : 0);
            const outAvail = Array.isArray(m.outputStock) && m.outputStock.length > 0 ? m.outputStock.length : (m.status === 'ready' ? 1 : 0);
            if (outAvail >= outCap && outAvail - pendingCollects > 0) {
              state.ui.inspectTarget = null;
              enqueueFarmAction({ kind: 'machine-collect', uid: m.uid, x: m.x, y: m.y, allowMulti: true });
            } else if (curLoad + pendingFills < inCap) {
              state.ui.inspectTarget = null;
              const activeRecId = (m.selectedRecipeId && mDef.recipes.includes(m.selectedRecipeId))
                ? m.selectedRecipeId
                : mDef.recipes[0];
              enqueueFarmAction({ kind: 'machine-craft', uid: m.uid, recipeId: activeRecId, x: m.x, y: m.y, allowMulti: true });
            } else if (outAvail - pendingCollects > 0) {
              state.ui.inspectTarget = null;
              enqueueFarmAction({ kind: 'machine-collect', uid: m.uid, x: m.x, y: m.y, allowMulti: true });
            }
          }
        } else if (held.entity.type === 'tree') {
          const tree = state.trees.find(t => t.uid === held.entity.uid);
          if (tree && tree.status === 'ready') {
            state.ui.inspectTarget = null;
            enqueueFarmAction({ kind: 'tree-harvest', uid: held.entity.uid, x: tree.x, y: tree.y });
          } else if (tree) {
            state.ui.inspectTarget = { type: 'tree', uid: held.entity.uid };
            onStateChanged();
          }
        } else if (held.entity.type === 'plot') {
          const plot = state.plots.find(p => p.index === held.entity.index);
          const smartSide = getSmartAreaSide(state);
          if (plot && plot.status === 'plowed' && state.ui.activeTool !== 'seed') {
            state.ui.inspectTarget = null;
            state.ui.contextTarget = { type: 'plot', index: held.entity.index };
            HF.UI.openModal('seedPicker', state);
          } else if (plot && plot.status === 'ready') {
            state.ui.inspectTarget = null;
            if (smartSide > 1) {
              const clickPt = worldPointAt(e.clientX, e.clientY) || plot;
              const area = getPlotsInArea(state, clickPt.x, clickPt.y, smartSide, 'ready');
              area.matched.forEach(p => enqueueFarmAction({ kind: 'harvest', plotIndex: p.index, x: p.x, y: p.y }));
            } else {
              enqueueFarmAction({ kind: 'harvest', plotIndex: plot.index, x: plot.x, y: plot.y });
            }
          } else if (plot && plot.status === 'growing') {
            state.ui.inspectTarget = { type: 'plot', index: held.entity.index };
            onStateChanged();
          } else {
            state.ui.inspectTarget = null;
            applyPlotAction(held.entity.index, false);
          }
        }
        return;
      }
      if (hit && hit.closest('[data-confirm-move]')) {
        commitMoveDrop();
        return;
      }
      if (hit && hit.closest('[data-cancel-move]')) {
        pendingMoveDrop = null;
        movingEntity = null;
        if (viewportEl) delete viewportEl.dataset.movingEntity;
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
        return;
      }
      if (hit && hit.closest('[data-confirm-plow]')) {
        pendingPlowMovePointerId = null;
        confirmPlowPreview();
        cameraTap = null;
        const viewport = document.getElementById('farm-viewport');
        if (viewport) {
          delete viewport.dataset.cameraMoved;
          delete viewport.dataset.movingSoilGhost;
        }
        return;
      }
      if (pendingPlowMovePointerId === e.pointerId) {
        pendingPlowMovePointerId = null;
        cameraTap = null;
        const viewport = document.getElementById('farm-viewport');
        if (viewport) delete viewport.dataset.movingSoilGhost;
        return;
      }
      if (pendingPlacement && pendingPlacement.pointerId === e.pointerId) {
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
        const state = getState();
        const rawPoint = worldPointAt(e.clientX, e.clientY);
        if (rawPoint) {
          if (pendingPlacement.moving && movingEntity) {
            const half = entityFootprint(movingEntity);
            const point = clampWorldPointToLand(state, rawPoint.x, rawPoint.y, half);
            const inside = footprintInsideLand(state, point.x, point.y, half, half);
            let movedOk = false;
            if (movingEntity.type === 'plot') {
              const plot = state.plots.find(p => p.index === movingEntity.index);
              const valid = inside && moveCandidateIsValid(state, movingEntity, point);
              if (plot && valid) { plot.x = point.x; plot.y = point.y; movedOk = true; }
              else if (plot) HF.UI.showToast(!inside ? 'يجب إبقاء قطعة الحرث كاملة داخل أرض المزرعة.' : 'المكان قريب من عنصر آخر.', 'info');
            } else if (movingEntity.type === 'tree') {
              const tree = state.trees.find(t => t.uid === movingEntity.uid);
              const valid = inside && moveCandidateIsValid(state, movingEntity, point);
              if (tree && valid) { tree.x = point.x; tree.y = point.y; movedOk = true; }
              else if (tree) HF.UI.showToast(!inside ? 'يجب إبقاء الشجرة كاملة داخل أرض المزرعة.' : 'اترك ثلاث بلوكات على الأقل بين كل شجرتين وتجنب التداخل.', 'info');
            } else {
              const animal = state.animals.find(a => a.uid === movingEntity.uid);
              const valid = inside && moveCandidateIsValid(state, movingEntity, point);
              if (animal && valid) { animal.x = point.x; animal.y = point.y; movedOk = true; }
              else if (animal) HF.UI.showToast(!inside ? 'يجب إبقاء الحيوان كاملاً داخل أرض المزرعة.' : 'المساحة متداخلة مع عنصر آخر.', 'info');
            }
            if (movedOk) {
              state.ui.contextTarget = null;
              onStateChanged({ ok: true, message: 'تم نقل العنصر.' });
            }
          } else {
            placePlotAtPoint(e.clientX, e.clientY, false);
          }
        }
        pendingPlacement = null;
        movingEntity = null;
      }

      if (!cameraTap || cameraTap.pointerId !== e.pointerId) return;
      const state = getState();
      const viewport = document.getElementById('farm-viewport');
      const moved = viewport && viewport.dataset.cameraMoved === '1';
      const releasedIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
      const releasedTree = getTreeAtPoint(e.clientX, e.clientY);
      if (!moved) {
        const plowSide = getPlowAreaSide(state);
        const smartSide = getSmartAreaSide(state);
        if (cameraTap.harvestCursorCancelClick && activeHarvestCursor) {
          clearHarvestCursor();
          cameraTap = null;
          if (viewport) delete viewport.dataset.cameraMoved;
          return;
        }
        if (cameraTap.plowClick && state.ui.activeTool === 'plow') {
          const pt = worldPointAt(e.clientX, e.clientY);
          if (pt) {
            if (cameraTap.pointerType === 'mouse' || e.pointerType === 'mouse') {
              const tiles = getAreaTileCoords(state, pt.x, pt.y, plowSide, 'plow');
              plowTilesBatch(state, tiles);
              updateMouseHoverHighlight(e.clientX, e.clientY);
            } else {
              showPlowPreviewAtWorld(pt.x, pt.y, 'plow');
            }
          }
          cameraTap = null;
          if (viewport) delete viewport.dataset.cameraMoved;
          return;
        }
        if (cameraTap.seedClick && activeSeedId) {
          const pt = worldPointAt(e.clientX, e.clientY);
          let planted = 0;
          if (pt) {
            if (smartSide > 1) {
              const area = getPlotsInArea(state, pt.x, pt.y, smartSide, 'plowed');
              area.matched.forEach(p => {
                if (enqueueFarmAction({ kind: 'seed', plotIndex: p.index, seedId: activeSeedId, x: p.x, y: p.y })) {
                  planted += 1;
                }
              });
            } else if (releasedIndex !== null) {
              const p = state.plots.find(x => x.index === releasedIndex);
              if (p && p.status === 'plowed') {
                if (enqueueFarmAction({ kind: 'seed', plotIndex: p.index, seedId: activeSeedId, x: p.x, y: p.y })) {
                  planted += 1;
                }
              }
            }
          }
          if (planted === 0) {
            // Clicking empty grass or non-plowed ground cancels the floating plant cursor!
            clearSeedCursor();
          } else if (e.pointerType === 'mouse') {
            updateMouseHoverHighlight(e.clientX, e.clientY);
          }
          cameraTap = null;
          if (viewport) delete viewport.dataset.cameraMoved;
          return;
        }
        const buildingId = getBuildingAtPoint(e.clientX, e.clientY) || cameraTap.buildingId;
        if (buildingId) {
          // The delegated data-open-modal click handler opens the building panel once.
        } else if (cameraTap.treeUid && releasedTree === cameraTap.treeUid) {
          state.ui.contextTarget = { type: 'tree', uid: cameraTap.treeUid };
          onStateChanged();
        } else if (cameraTap.plotIndex !== null && releasedIndex === cameraTap.plotIndex) {
          const plot = state.plots.find(p => p.index === releasedIndex);
          if (plot && plot.status === 'plowed' && state.ui.activeTool !== 'seed') {
            state.ui.contextTarget = { type: 'plot', index: releasedIndex };
            HF.UI.openModal('seedPicker', state);
          } else if (plot && plot.status === 'ready') {
            if (smartSide > 1) {
              const clickPt = worldPointAt(e.clientX, e.clientY) || plot;
              const area = getPlotsInArea(state, clickPt.x, clickPt.y, smartSide, 'ready');
              area.matched.forEach(p => enqueueFarmAction({ kind: 'harvest', plotIndex: p.index, x: p.x, y: p.y }));
            } else {
              enqueueFarmAction({ kind: 'harvest', plotIndex: plot.index, x: plot.x, y: plot.y });
            }
          } else if (plot && plot.status === 'growing' &&
              (state.ui.activeTool || 'smart') === 'smart') showPlotContext(releasedIndex);
          else applyPlotAction(releasedIndex, false);
        } else if (cameraTap.plotIndex === null && !cameraTap.treeUid && releasedIndex === null && !releasedTree) {
          if (state.ui.inspectTarget) {
            state.ui.inspectTarget = null;
            onStateChanged();
          }
          if (state.ui.activeTool === 'seed') {
            state.ui.activeTool = 'smart';
            state.ui.contextTarget = null;
            onStateChanged();
          } else if (['plow', 'tree', 'animal', 'machine', 'supply'].includes(state.ui.activeTool || 'smart')) {
            showPlowPreview(e.clientX, e.clientY);
          }
        }
      }
      cameraTap = null;
      if (viewport) delete viewport.dataset.cameraMoved;
    });

    function paintToolFor(plot, state) {
      if (!plot) return null;
      if (state.ui.activeTool === 'seed' && plot.status === 'plowed') return 'seed';
      if (state.ui.activeTool === 'harvest' && plot.status === 'ready') return 'harvest';
      if (state.ui.activeTool === 'smart' && plot.status === 'ready') return 'harvest';
      return null;
    }

    function endDrag(e) {
      if (!e || activePaintPointer === e.pointerId) activePaintPointer = null;
      isDraggingPlots = false;
      visitedDuringDrag.clear();
    }

    window.addEventListener('pointerup', endDrag);
    if (viewportEl) {
      viewportEl.addEventListener('pointerleave', clearHoverHighlight);
    }
    window.addEventListener('pointercancel', (e) => {
      if (plotSweep && plotSweep.pointerId === e.pointerId) {
        plotSweep = null;
        visitedDuringDrag.clear();
        if (viewportEl) delete viewportEl.dataset.sweepingPlots;
      }
      if (supplyDrag && supplyDrag.pointerId === e.pointerId) {
        supplyDrag = null;
        removeFloatingDragBoxes();
        if (viewportEl) delete viewportEl.dataset.draggingSupply;
      }
      if (harvestDrag && harvestDrag.pointerId === e.pointerId) {
        harvestDrag = null;
        visitedDuringDrag.clear();
        removeFloatingDragBoxes();
        if (viewportEl) delete viewportEl.dataset.draggingHarvest;
      }
      if (seedDrag && seedDrag.pointerId === e.pointerId) {
        seedDrag = null;
        visitedDuringDrag.clear();
        removeFloatingDragBoxes();
        if (viewportEl) delete viewportEl.dataset.draggingSeed;
      }
      if (viewportEl) delete viewportEl.dataset.movingEntity;
      if (pendingPlacement && pendingPlacement.pointerId === e.pointerId) {
        pendingPlacement = null;
        movingEntity = null;
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
      }
      if (holdToMove && holdToMove.pointerId === e.pointerId) {
        clearTimeout(holdTimer);
        holdTimer = null;
        if (holdToMove.ring && holdToMove.ring.parentNode) holdToMove.ring.parentNode.removeChild(holdToMove.ring);
        holdToMove = null;
      }
      if (pendingMoveDrop) {
        pendingMoveDrop = null;
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
      }
      if (pendingPlowMovePointerId === e.pointerId) cancelPlowPreview();
      endDrag();
    });

    farmGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tile = e.target.closest('[data-plot-index]');
      if (!tile) return;
      e.preventDefault();
      applyPlotAction(Number(tile.dataset.plotIndex), false);
    });

    document.addEventListener('click', (e) => {
      const state = getState();

      if (e.target.closest('[data-confirm-move]')) {
        commitMoveDrop();
        return;
      }
      if (e.target.closest('[data-cancel-move]')) {
        pendingMoveDrop = null;
        movingEntity = null;
        if (viewportEl) delete viewportEl.dataset.movingEntity;
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
        return;
      }
      if (e.target.closest('[data-cancel-plow]')) {
        cancelPlowPreview();
        state.ui.activeTool = 'smart';
        onStateChanged();
        return;
      }
      if (e.target.closest('[data-cancel-seed]')) {
        seedDrag = null;
        clearSeedCursor();
        if (viewportEl) delete viewportEl.dataset.draggingSeed;
        removeFloatingDragBoxes();
        state.ui.activeTool = 'smart';
        onStateChanged();
        return;
      }

      if (!e.target.closest('.tool-btn-wrap')) {
        closeAllAreaPopovers();
      }

      const areaSideBtn = e.target.closest('[data-area-side]');
      if (areaSideBtn) {
        const nextSide = Number(areaSideBtn.dataset.areaSide);
        const areaTarget = areaSideBtn.dataset.areaTarget || (state.ui.activeTool === 'plow' ? 'plow' : 'smart');
        if ([1, 2, 3, 4].includes(nextSide)) {
          if (areaTarget === 'plow') {
            state.ui.plowAreaSide = nextSide;
            state.ui.activeTool = 'plow';
            clearSeedCursor();
            clearHarvestCursor();
            if (pendingPlowPreview && pendingPlowPreview.mode === 'plow') {
              showPlowPreviewAtWorld(pendingPlowPreview.x, pendingPlowPreview.y, 'plow');
            }
          } else {
            state.ui.smartAreaSide = nextSide;
            state.ui.activeTool = 'smart';
            cancelPlowPreview();
            clearMultiPlowGhost();
            if (nextSide > 1) {
              clearHarvestCursor();
            }
          }
          closeAllAreaPopovers();
          HF.Audio.play('tap', state.settings);
          onStateChanged();
          if (lastHoverClient) updateMouseHoverHighlight(lastHoverClient.x, lastHoverClient.y);
        }
        return;
      }

      const menuToggle = e.target.closest('#menu-toggle');
      const gameMenu = document.getElementById('game-menu');
      if (menuToggle && gameMenu) {
        gameMenu.hidden = !gameMenu.hidden;
        menuToggle.setAttribute('aria-expanded', String(!gameMenu.hidden));
        return;
      }
      if (gameMenu && !e.target.closest('#game-menu') && !menuToggle) {
        gameMenu.hidden = true;
        const toggle = document.getElementById('menu-toggle');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }

      const expandBtn = e.target.closest('[data-expand-block]');
      if (expandBtn) {
        const [bx, by] = expandBtn.dataset.expandBlock.split(',').map(Number);
        onStateChanged(HF.Actions.expandLand(state, bx, by));
        return;
      }

      const toolBtn = e.target.closest('[data-tool]');
      if (toolBtn) {
        const requestedTool = toolBtn.dataset.tool;
        const wrap = toolBtn.closest('.tool-btn-wrap');
        const wasOpen = Boolean(wrap && wrap.classList.contains('popover-open'));
        closeAllAreaPopovers();
        if (wrap && (requestedTool === 'smart' || requestedTool === 'plow')) {
          if (!wasOpen) wrap.classList.add('popover-open');
        }
        const nextTool = (requestedTool !== 'smart' && requestedTool !== 'plow' && state.ui.activeTool === requestedTool) ? 'smart' : requestedTool;
        // Selecting 👆 Interact (smart) or switching tools cancels any active move/place/drag state cleanly.
        if (nextTool === 'smart' || !['plow', 'tree', 'animal', 'machine', 'supply'].includes(nextTool)) {
          cancelPlowPreview();
        }
        pendingMoveDrop = null;
        movingEntity = null;
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (holdToMove && holdToMove.ring && holdToMove.ring.parentNode) holdToMove.ring.parentNode.removeChild(holdToMove.ring);
        holdToMove = null;
        pendingPlacement = null;
        harvestDrag = null;
        seedDrag = null;
        supplyDrag = null;
        plotSweep = null;
        clearSeedCursor();
        clearHarvestCursor();
        clearMultiPlowGhost();
        clearMultiHoverGhost();
        equippedSupply = null;
        activePaintPointer = null;
        visitedDuringDrag.clear();
        if (viewportEl) {
          delete viewportEl.dataset.movingEntity;
          delete viewportEl.dataset.movingSoilGhost;
          delete viewportEl.dataset.draggingHarvest;
          delete viewportEl.dataset.draggingSeed;
          delete viewportEl.dataset.draggingSupply;
          delete viewportEl.dataset.sweepingPlots;
        }
        const ghost = ghostLayer.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
        removeFloatingDragBoxes();
        state.ui.activeTool = nextTool;
        state.ui.contextTarget = null;
        state.ui.inspectTarget = null;
        state.ui.equippedSupplyUid = null;
        document.querySelectorAll('[data-tool]').forEach(btn => {
          const active = btn.dataset.tool === nextTool;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        HF.Audio.play('tap', state.settings);
        const toolHints = {
          plow: '🪓 أداة الحرث: اختر المساحة من الفقاعة (1×/4×/9×/16×) وانقر مباشرة بالماوس أو ✓ باللمس.',
          auto: '⚡ التشغيل التلقائي: انقر على أي حيوان أو آلة لتفعيل/إطفاء التشغيل التلقائي (يستهلك 1 ⚡ لكل عملية).',
          move: '✋ أداة التحريك: اضغط واسحب أي عنصر لنقله ثم اضغط ✓.',
          harvest: '🧺 أداة الحصاد: اسحب فوق المحاصيل والأشجار والحيوانات والآلات الجاهزة.',
          fertilizer: '🧪 أداة السماد: انقر على أي محصول أو شجرة نامية لتسريع النمو.',
          sell: '💰 أداة البيع/الحذف: انقر على أي عنصر لبيعه أو حذفه من المزرعة.',
        };
        if (toolHints[nextTool]) HF.UI.showToast(toolHints[nextTool], 'info');
        onStateChanged();
        return;
      }

      const shopTabBtn = e.target.closest('[data-shop-tab]');
      if (shopTabBtn) {
        state.ui.shopTab = shopTabBtn.dataset.shopTab;
        HF.Audio.play('tap', state.settings);
        HF.UI.renderModalContent(state);
        return;
      }

      const buyMachineBtn = e.target.closest('[data-buy-machine]');
      if (buyMachineBtn) {
        const machineId = buyMachineBtn.dataset.buyMachine;
        const res = HF.Actions.buyMachine(state, machineId);
        if (res.ok) {
          state.ui.activeTool = 'machine';
          state.ui.selectedMachineId = machineId;
          HF.UI.closeModal();
          onStateChanged(res);
          const c = HF.Data.GAME_CONFIG;
          showPlowPreviewAtWorld(c.ORIGIN_X, c.ORIGIN_Y + 260, 'machine');
        } else {
          onStateChanged(res);
        }
        return;
      }

      const selectMachineRecBtn = e.target.closest('[data-select-machine-recipe]');
      if (selectMachineRecBtn) {
        const mUid = selectMachineRecBtn.dataset.selectMachineRecipe;
        const rId = selectMachineRecBtn.dataset.recipeId;
        const m = (state.machines || []).find(x => x.uid === mUid);
        const rec = HF.Data.RECIPES && HF.Data.RECIPES[rId];
        if (m && rec) {
          m.selectedRecipeId = rId;
          HF.Audio.play('tap', state.settings);
          onStateChanged({ ok: true, message: 'تم اختيار «' + rec.name + '» كمنتج للآلة.' });
          HF.UI.renderModalContent(state);
        }
        return;
      }

      const machineCraftBtn = e.target.closest('[data-machine-craft]');
      if (machineCraftBtn) {
        const mUid = machineCraftBtn.dataset.machineCraft;
        const rId = machineCraftBtn.dataset.recipeId;
        const m = (state.machines || []).find(x => x.uid === mUid);
        if (m) {
          m.selectedRecipeId = rId;
          const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
          const curLoad = (Array.isArray(m.inputQueue) ? m.inputQueue.length : 0) + (m.status === 'crafting' ? 1 : 0);
          const pendingFills = actionQueue.filter(j => j.kind === 'machine-craft' && j.uid === mUid).length +
            (activeActionJob && activeActionJob.kind === 'machine-craft' && activeActionJob.uid === mUid ? 1 : 0);
          if (curLoad + pendingFills >= inCap) {
            HF.UI.showToast(`حوض تشغيل الآلة ممتلئ (${inCap}/${inCap})!`, 'info');
            HF.UI.closeModal();
          } else {
            enqueueFarmAction({ kind: 'machine-craft', uid: mUid, recipeId: rId, x: m.x, y: m.y, allowMulti: true });
            if (curLoad + pendingFills + 1 >= inCap) {
              HF.UI.closeModal();
            } else {
              HF.UI.renderModalContent(state);
            }
          }
        } else {
          HF.UI.closeModal();
          onStateChanged(HF.Actions.startMachineCraft(state, mUid, rId));
        }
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

      const treeBtn = e.target.closest('[data-select-tree]');
      if (treeBtn) {
        state.ui.selectedTreeId = treeBtn.dataset.selectTree;
        state.ui.activeTool = 'tree';
        onStateChanged();
        return;
      }

      const contextBtn = e.target.closest('[data-context-action]');
      if (contextBtn) {
        const action = contextBtn.dataset.contextAction;
        let result = { ok: false };
        if (action === 'care') result = HF.Actions.interactWithPlot(state, Number(contextBtn.dataset.plotIndex), 'water', false);
        if (action === 'harvest') result = HF.Actions.interactWithPlot(state, Number(contextBtn.dataset.plotIndex), 'harvest', false);
        if (action === 'tree-harvest') result = HF.Actions.harvestTree(state, contextBtn.dataset.treeUid);
        if (action === 'tree-care') {
          const tree = state.trees.find(t => t.uid === contextBtn.dataset.treeUid);
          const def = tree && HF.Data.TREES[tree.typeId];
          if (tree && def && tree.status === 'growing' && !tree.cared) {
            tree.progressSec = Math.min(def.produceSeconds, (tree.progressSec || 0) + def.produceSeconds * .15);
            tree.cared = true;
            if (tree.progressSec >= def.produceSeconds) tree.status = 'ready';
            state.ui.contextTarget = null;
            onStateChanged({ ok: true, message: 'تمت العناية بالشجرة وتسريع نموها.' });
          } else {
            HF.UI.showToast('تمت العناية بهذه الشجرة مسبقاً.', 'info');
            state.ui.contextTarget = null;
            onStateChanged();
          }
          return;
        }
        state.ui.contextTarget = null;
        onStateChanged(result);
        return;
      }

      const modalTrigger = e.target.closest('[data-open-modal]');
      if (modalTrigger) {
        if (gameMenu) gameMenu.hidden = true;
        const menuButton = document.getElementById('menu-toggle');
        if (menuButton) menuButton.setAttribute('aria-expanded', 'false');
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
        const fertId = buyFertBtn.dataset.buyFert;
        const res = HF.Actions.buyFertilizer(state, fertId);
        if (res.ok && res.needsPlacement) {
          state.ui.activeTool = 'supply';
          state.ui.selectedSupplyId = fertId;
          state.ui.selectedFertId = fertId;
          HF.UI.closeModal();
          onStateChanged(res);
          const c = HF.Data.GAME_CONFIG;
          showPlowPreviewAtWorld(c.ORIGIN_X, c.ORIGIN_Y + 260, 'supply');
        } else {
          state.ui.selectedFertId = fertId;
          onStateChanged(res);
        }
        return;
      }

      const buyTreeBtn = e.target.closest('[data-buy-tree]');
      if (buyTreeBtn) {
        const treeId = buyTreeBtn.dataset.buyTree;
        const res = HF.Actions.buyTree(state, treeId);
        if (res.ok) {
          state.ui.activeTool = 'tree';
          state.ui.selectedTreeId = treeId;
          HF.UI.closeModal();
          onStateChanged(res);
          const c = HF.Data.GAME_CONFIG;
          showPlowPreviewAtWorld(c.ORIGIN_X, c.ORIGIN_Y + 260, 'tree');
        } else {
          onStateChanged(res);
        }
        return;
      }

      const buyPlacedDecorBtn = e.target.closest('[data-buy-placed-decor]');
      if (buyPlacedDecorBtn) {
        const decorId = buyPlacedDecorBtn.dataset.buyPlacedDecor;
        const res = HF.Actions.buyPlacedDecor(state, decorId);
        if (res.ok) {
          state.ui.activeTool = 'decor';
          state.ui.selectedDecorId = decorId;
          HF.UI.closeModal();
          onStateChanged(res);
          const c = HF.Data.GAME_CONFIG;
          showPlowPreviewAtWorld(c.ORIGIN_X, c.ORIGIN_Y + 260, 'decor');
        } else {
          onStateChanged(res);
        }
        return;
      }

      const buyDecoBtn = e.target.closest('[data-buy-deco]');
      if (buyDecoBtn) {
        onStateChanged(HF.Actions.buyDecoration(state, buyDecoBtn.dataset.buyDeco));
        return;
      }

      const buyAniBtn = e.target.closest('[data-buy-animal]');
      if (buyAniBtn) {
        const aniId = buyAniBtn.dataset.buyAnimal;
        const res = HF.Actions.buyAnimal(state, aniId);
        if (res.ok) {
          state.ui.activeTool = 'animal';
          state.ui.selectedAnimalId = aniId;
          HF.UI.closeModal();
          onStateChanged(res);
          const c = HF.Data.GAME_CONFIG;
          showPlowPreviewAtWorld(c.ORIGIN_X, c.ORIGIN_Y + 260, 'animal');
        } else {
          onStateChanged(res);
        }
        return;
      }

      const pickSeedCloseBtn = e.target.closest('[data-pick-seed-close]');
      if (pickSeedCloseBtn) {
        const seedId = pickSeedCloseBtn.dataset.pickSeedClose;
        state.ui.selectedSeedId = seedId;
        state.ui.activeTool = 'smart';
        HF.Audio.play('tap', state.settings);
        HF.UI.closeModal();
        state.ui.contextTarget = null;
        onStateChanged();
        activateSeedCursor(seedId, e.clientX, e.clientY);
        if (e.pointerType !== 'touch') {
          updateMouseHoverHighlight(e.clientX, e.clientY);
        }
        return;
      }

      if (e.target.closest('[data-sell-all-barn]')) {
        onStateChanged(HF.Actions.sellAllBarn(state));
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

      if (e.target.closest('[data-import-save]')) {
        const fileInput = document.getElementById('import-save-input');
        if (fileInput) fileInput.click();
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

    document.addEventListener('change', (e) => {
      if (e.target && e.target.id === 'import-save-input' && e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = () => {
          const parsed = HF.Storage.parseBackup(String(reader.result || ''));
          if (!parsed) {
            HF.UI.showToast('ملف النسخة الاحتياطية غير صالح.', 'error');
            return;
          }
          HF.App.importState(parsed);
          HF.UI.closeModal();
          HF.UI.showToast('تمت استعادة المزرعة بنجاح!', 'success');
        };
        reader.readAsText(file);
        e.target.value = '';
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
