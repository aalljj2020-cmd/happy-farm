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
    let activePaintPointer = null;
    let holdToMove = null;
    let holdTimer = null;
    let pendingMoveDrop = null;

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

    // Validate the complete footprint, not only the object's centre.
    function footprintInsideLand(state, x, y, halfTilesX, halfTilesY) {
      const p = worldGridPoint(x, y);
      return [[-1,-1],[-1,1],[1,-1],[1,1]].every(([sx,sy]) =>
        HF.Actions.isPointOnLand(state, p.gx + sx * halfTilesX, p.gy + sy * halfTilesY)
      );
    }

    function clampWorldPointToLand(state, x, y, halfTiles) {
      const p = worldGridPoint(x, y);
      const n = HF.Data.GAME_CONFIG.BLOCK_TILES;
      const blocks = (state.land.blocks || []).map(key => key.split(',').map(Number));
      if (!blocks.length) return { x, y };
      const minBx = Math.min(...blocks.map(b => b[0]));
      const maxBx = Math.max(...blocks.map(b => b[0]));
      const minBy = Math.min(...blocks.map(b => b[1]));
      const maxBy = Math.max(...blocks.map(b => b[1]));
      // Expansion adds adjacent blocks, so clamp to the complete connected land
      // rectangle instead of snapping to an individual 4x4 sub-block.
      const gx = Math.max(minBx*n + halfTiles, Math.min((maxBx+1)*n - halfTiles, p.gx));
      const gy = Math.max(minBy*n + halfTiles, Math.min((maxBy+1)*n - halfTiles, p.gy));
      let best = { gx, gy };
      const c = HF.Data.GAME_CONFIG;
      const toWorld = (v) => ({
        x: c.ORIGIN_X + (v.gx-v.gy) * c.TILE_W / 2,
        y: c.ORIGIN_Y + (v.gx+v.gy) * c.TILE_H / 2
      });
      const broad = toWorld(best);
      if (!footprintInsideLand(state, broad.x, broad.y, halfTiles, halfTiles)) {
        let nearest = null;
        blocks.forEach(([bx,by]) => {
          const cx = Math.max(bx*n+halfTiles, Math.min((bx+1)*n-halfTiles, p.gx));
          const cy = Math.max(by*n+halfTiles, Math.min((by+1)*n-halfTiles, p.gy));
          const candidate = toWorld({gx:cx,gy:cy});
          if (!footprintInsideLand(state,candidate.x,candidate.y,halfTiles,halfTiles)) return;
          const distance = Math.hypot(cx-p.gx,cy-p.gy);
          if (!nearest || distance < nearest.distance) nearest = {gx:cx,gy:cy,distance};
        });
        if (nearest) best = nearest;
      }
      return toWorld(best);
    }

    function entityFootprint(entity) {
      return entity.type === 'animal' ? 1 : entity.type === 'tree' ? .5 : .46;
    }

    function moveCandidateIsValid(state, entity, point) {
      if (entity.type === 'plot') {
        const plot = state.plots.find(p => p.index === entity.index);
        return Boolean(plot &&
          !state.plots.some(p => p.index !== entity.index &&
            Math.abs(point.x-p.x)/28 + Math.abs(point.y-p.y)/16 < 1.88) &&
          !state.trees.some(t => Math.abs(point.x-t.x)/56 + Math.abs(point.y-t.y)/32 < 1) &&
          !state.animals.some(a => Math.abs(point.x-a.x)/56 + Math.abs(point.y-a.y)/32 < 1.5));
      }
      if (entity.type === 'tree') {
        return !state.trees.some(t => t.uid !== entity.uid &&
          Math.hypot((point.x-t.x)/56, (point.y-t.y)/32) < 3) &&
          !state.plots.some(p => Math.abs(point.x-p.x)/56 + Math.abs(point.y-p.y)/32 < 1) &&
          !state.animals.some(a => Math.abs(point.x-a.x)/56 + Math.abs(point.y-a.y)/32 < 1.5);
      }
      return !state.animals.some(a => a.uid !== entity.uid &&
        Math.abs(point.x-a.x)/56 + Math.abs(point.y-a.y)/32 < 2.2) &&
        !state.plots.some(p => Math.abs(point.x-p.x)/56 + Math.abs(point.y-p.y)/32 < 2.15) &&
        !state.trees.some(t => Math.abs(point.x-t.x)/56 + Math.abs(point.y-t.y)/32 < 1.9);
    }

    function showMoveDrop(point, entity) {
      const state = getState();
      const clamped = clampWorldPointToLand(state, point.x, point.y, entityFootprint(entity));
      const valid = footprintInsideLand(state, clamped.x, clamped.y, entityFootprint(entity), entityFootprint(entity)) &&
        moveCandidateIsValid(state, entity, clamped);
      pendingMoveDrop = { point: clamped, entity, valid };
      const old = farmGrid.querySelector('.placement-ghost');
      if (old) old.remove();
      const ghost = document.createElement('div');
      ghost.className = 'placement-ghost move ' + (valid ? 'valid' : 'invalid');
      ghost.style.left = (clamped.x - 28) + 'px';
      ghost.style.top = (clamped.y - 16) + 'px';
      ghost.innerHTML = '<button type="button" class="placement-confirm" data-confirm-move ' +
        (valid ? '' : 'disabled') + ' aria-label="تأكيد النقل">✓</button>' +
        '<button type="button" data-cancel-move aria-label="إلغاء النقل" style="position:absolute;left:50%;top:-34px;transform:translateX(20px);width:28px;height:28px;border:2px solid #fff;border-radius:50%;background:#b83b32;color:#fff;font-weight:900">×</button>';
      farmGrid.appendChild(ghost);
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
      } else {
        const animal = state.animals.find(a => a.uid === entity.uid);
        if (animal) { animal.x = point.x; animal.y = point.y; }
      }
      pendingMoveDrop = null;
      movingEntity = null;
      const ghost = farmGrid.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      state.ui.contextTarget = null;
      onStateChanged({ ok: true, message: 'تم نقل العنصر إلى موقعه الجديد.' });
    }

    function renderPlacementGhost(clientX, clientY) {
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      const moving = holdToMove && holdToMove.activated ? holdToMove.entity : null;
      let point = worldPointAt(clientX, clientY);
      if (point && (moving || ['plow','smart','tree','animal'].includes(tool))) {
        const half = moving ? entityFootprint(moving)
          : tool === 'animal' ? 1 : tool === 'tree' ? .5 : .46;
        const clamped = clampWorldPointToLand(state, point.x, point.y, half);
        point = Object.assign({}, point, clamped, { inside: true });
      }
      let ghost = farmGrid.querySelector('.placement-ghost');
      if (!point || (!point.inside && !moving) || !['plow','smart','tree','animal','move','seed','water','fertilizer','harvest'].includes(tool)) {
        if (ghost) ghost.remove();
        return;
      }
      if (!ghost) {
        ghost = document.createElement('div');
        ghost.className = 'placement-ghost';
        farmGrid.appendChild(ghost);
      }
      let icon = moving
        ? moving.type === 'tree' ? HF.Art.getItemSvg((state.trees.find(t => t.uid === moving.uid) || {}).typeId || 'apple_tree')
          : moving.type === 'animal' ? HF.Art.getItemSvg((state.animals.find(a => a.uid === moving.uid) || {}).typeId || 'chicken')
          : '🟫'
        : tool === 'tree' ? HF.Art.getItemSvg(state.ui.selectedTreeId || 'apple_tree')
        : tool === 'move' ? '✋'
        : tool === 'animal' ? HF.Art.getItemSvg(state.ui.selectedAnimalId || 'chicken')
        : tool === 'seed' ? HF.Art.getItemSvg(state.ui.selectedSeedId || 'wheat')
        : tool === 'water' ? '🪣'
        : tool === 'fertilizer' ? '🛍️'
        : tool === 'harvest' ? '🧺' : '🪓';
      ghost.innerHTML = icon;
      ghost.className = 'placement-ghost ' + (moving ? 'move ' + moving.type : tool);
      const wide = moving ? moving.type === 'animal' : tool === 'animal';
      const tallTree = moving ? moving.type === 'tree' : tool === 'tree';
      ghost.style.left = (point.x - (wide ? 56 : 28)) + 'px';
      ghost.style.top = (point.y - (tallTree ? 45 : wide ? 32 : 16)) + 'px';
      ghost.dataset.valid = '1';
    }

    function placePlotAtPoint(clientX, clientY, silent) {
      const state = getState();
      const tool = state.ui.activeTool || 'smart';
      let point = worldPointAt(clientX, clientY);
      if (!point) return null;
      if (['plow','smart','tree','animal'].includes(tool)) {
        const half = tool === 'animal' ? 1 : tool === 'tree' ? .5 : .46;
        const clamped = clampWorldPointToLand(state, point.x, point.y, half);
        point = Object.assign({}, point, clamped, { inside: true });
      }
      if (!point.inside) return null;
      const x = point.x, y = point.y;

      if (tool === 'animal') {
        const animalTypeId = state.ui.selectedAnimalId;
        const def = HF.Data.ANIMALS[animalTypeId];
        const count = (state.animalInventory && state.animalInventory[animalTypeId]) || 0;
        if (!def || count <= 0) { if (!silent) HF.UI.showToast('اشترِ الحيوان من المتجر أولاً.', 'info'); return null; }
        if (!footprintInsideLand(state, x, y, 1, 1)) {
          if (!silent) HF.UI.showToast('الحيوان يحتاج مساحة 2×2 داخل أرض المزرعة.', 'info'); return null;
        }
        const overlapsPlot = state.plots.some(plot =>
          Math.abs(x - plot.x) / 56 + Math.abs(y - plot.y) / 32 < 2.15
        );
        const overlapsAnimal = state.animals.some(animal =>
          Math.abs(x - animal.x) / 56 + Math.abs(y - animal.y) / 32 < 2.2
        );
        const overlapsTree = state.trees.some(tree =>
          Math.abs(x - tree.x) / 56 + Math.abs(y - tree.y) / 32 < 1.9
        );
        if (overlapsPlot || overlapsAnimal || overlapsTree) {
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
        if (state.trees.length >= HF.Data.GAME_CONFIG.MAX_TREES) {
          if (!silent) HF.UI.showToast('وصلت للحد الأقصى للأشجار.', 'error');
          return null;
        }
        if (!footprintInsideLand(state, x, y, .5, .5)) {
          if (!silent) HF.UI.showToast('يجب أن تكون رقعة الشجرة كاملة داخل أرض المزرعة.', 'info');
          return null;
        }
        const tooClose = state.trees.some(tree =>
          Math.hypot((x - tree.x) / 56, (y - tree.y) / 32) < 3
        );
        const overlapsPlot = state.plots.some(plot =>
          Math.abs(x - plot.x) / 56 + Math.abs(y - plot.y) / 32 < 1
        );
        const overlapsAnimal = state.animals.some(animal =>
          Math.abs(x - animal.x) / 56 + Math.abs(y - animal.y) / 32 < 1.5
        );
        if (overlapsPlot || overlapsAnimal) {
          if (!silent) HF.UI.showToast('الشجرة لا يمكن أن تتداخل مع عنصر آخر.', 'info');
          return null;
        }
        if (tooClose) {
          if (!silent) HF.UI.showToast('اترك ثلاث بلوكات على الأقل بين كل شجرتين.', 'info');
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
      if (!footprintInsideLand(state, x, y, .46, .46)) {
        if (!silent) HF.UI.showToast('يجب أن تبقى قطعة الحرث كاملة داخل أرض المزرعة.', 'info');
        return null;
      }
      const tooClose = state.plots.some(plot =>
        Number.isFinite(plot.x) && Number.isFinite(plot.y) &&
        Math.abs(x - plot.x) / 28 + Math.abs(y - plot.y) / 16 < 1.88
      );
      const overlapsTree = state.trees.some(tree =>
        Math.abs(x-tree.x)/56 + Math.abs(y-tree.y)/32 < 1
      );
      const overlapsAnimal = state.animals.some(animal =>
        Math.abs(x-animal.x)/56 + Math.abs(y-animal.y)/32 < 1.5
      );
      if (overlapsTree || overlapsAnimal) {
        if (!silent) HF.UI.showToast('لا يمكن وضع التربة فوق شجرة أو حيوان.', 'info');
        return null;
      }
      if (tooClose) {
        if (!silent) HF.UI.showToast('اترك مسافة بسيطة بين قطع الحرث.', 'info');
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

    function cancelPlowPreview() {
      pendingPlowPreview = null;
      pendingPlowMovePointerId = null;
      soilPinchActive = false;
      cameraTap = null;
      const ghost = farmGrid.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      const viewport = document.getElementById('farm-viewport');
      if (viewport) {
        delete viewport.dataset.movingSoilGhost;
        delete viewport.dataset.cameraMoved;
      }
    }

    function showPlowPreview(clientX, clientY) {
      const state = getState();
      let point = worldPointAt(clientX, clientY);
      if (!point) return;
      const clamped = clampWorldPointToLand(state, point.x, point.y, .46);
      point = Object.assign({}, point, clamped, { inside: true });
      const c = HF.Data.GAME_CONFIG;
      const dx = (point.x - c.ORIGIN_X) / (c.TILE_W / 2);
      const dy = (point.y - c.ORIGIN_Y) / (c.TILE_H / 2);
      const rawGx = (dx + dy) / 2, rawGy = (dy - dx) / 2;
      const cellGx = Math.floor(rawGx) + 0.5, cellGy = Math.floor(rawGy) + 0.5;
      const snapX = c.ORIGIN_X + (cellGx - cellGy) * c.TILE_W / 2;
      const snapY = c.ORIGIN_Y + (cellGx + cellGy) * c.TILE_H / 2;
      // A light magnetic pull: snap only when the finger is already close to a cell centre.
      const useSnap = Math.hypot(point.x - snapX, point.y - snapY) <= 12;
      const x = useSnap ? snapX : point.x;
      const y = useSnap ? snapY : point.y;
      const placedDx = (x - c.ORIGIN_X) / (c.TILE_W / 2);
      const placedDy = (y - c.ORIGIN_Y) / (c.TILE_H / 2);
      const gx = (placedDx + placedDy) / 2, gy = (placedDy - placedDx) / 2;
      const corners = [[-.46,-.46],[-.46,.46],[.46,-.46],[.46,.46]];
      const insideLand = corners.every(([ox,oy]) => HF.Actions.isPointOnLand(state,gx+ox,gy+oy));
      const overlapsPlot = state.plots.some(plot =>
        Math.abs(x - plot.x) / 28 + Math.abs(y - plot.y) / 16 < 1.88
      );
      const overlapsTree = (state.trees || []).some(tree =>
        Math.abs(x-tree.x)/56 + Math.abs(y-tree.y)/32 < 1
      );
      const overlapsAnimal = (state.animals || []).some(animal =>
        Math.abs(x-animal.x)/56 + Math.abs(y-animal.y)/32 < 1.5
      );
      const buildings = [{x:1390,y:535},{x:1662,y:535},{x:1934,y:535}];
      const overlapsBuilding = buildings.some(b => Math.abs(x-b.x) < 66 && Math.abs(y-b.y) < 58);
      const valid = Boolean(insideLand && !overlapsPlot && !overlapsTree && !overlapsAnimal && !overlapsBuilding);
      let ghost = farmGrid.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      ghost = document.createElement('div');
      ghost.className = 'placement-ghost plow ' + (valid ? 'valid' : 'invalid');
      ghost.style.left = (x - 28) + 'px';
      ghost.style.top = (y - 16) + 'px';
      ghost.innerHTML = '<button type="button" class="placement-confirm" data-confirm-plow ' +
        (valid ? '' : 'disabled') + ' aria-label="تأكيد وضع التربة">✓</button>';
      farmGrid.appendChild(ghost);
      pendingPlowPreview = { x, y, valid };
    }

    function confirmPlowPreview() {
      if (!pendingPlowPreview || !pendingPlowPreview.valid) return;
      const p = pendingPlowPreview;
      const rect = farmGrid.getBoundingClientRect();
      const c = HF.Data.GAME_CONFIG;
      const clientX = rect.left + p.x * rect.width / c.WORLD_W;
      const clientY = rect.top + p.y * rect.height / c.WORLD_H;
      pendingPlowPreview = null;
      const ghost = farmGrid.querySelector('.placement-ghost');
      if (ghost) ghost.remove();
      const placed = placePlotAtPoint(clientX, clientY, false);
      if (placed !== null && placed !== undefined) {
        // Keep the next soil tile ready beside the one just placed.
        const offsets = [[28,16],[-28,16],[28,-16],[-28,-16]];
        const nextRect = farmGrid.getBoundingClientRect();
        for (const [ox,oy] of offsets) {
          const nx = nextRect.left + (p.x + ox) * nextRect.width / c.WORLD_W;
          const ny = nextRect.top + (p.y + oy) * nextRect.height / c.WORLD_H;
          showPlowPreview(nx, ny);
          if (pendingPlowPreview && pendingPlowPreview.valid) break;
        }
      }
    }

    farmGrid.addEventListener('pointerdown', (e) => {
      if (e.target.closest && e.target.closest('[data-confirm-plow]')) {
        e.preventDefault();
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
        if (e.target.closest && e.target.closest('[data-confirm-plow]')) return;
        const state = getState();
        const tool = state.ui.activeTool || 'smart';
        const plotIndex = getPlotIndexAtPoint(e.clientX, e.clientY);
        const treeUid = getTreeAtPoint(e.clientX, e.clientY);
        const animalUid = getAnimalAtPoint(e.clientX, e.clientY);
        const buildingId = getBuildingAtPoint(e.clientX, e.clientY);

        if (tool === 'sell' && (plotIndex !== null || treeUid || animalUid)) {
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
            state.plots = state.plots.filter(p => p.index !== plotIndex);
            state.plots.forEach((p, i) => { p.index = i; });
            onStateChanged({ ok: true, message: 'تم حذف قطعة الحقل.' });
          }
          e.preventDefault();
          e.stopPropagation();
          return;
        }

        // In camera mode, object gestures take priority over panning.
        if (tool !== 'sell' && (plotIndex !== null || treeUid || animalUid) &&
            !(plotIndex !== null && (tool === 'seed' || tool === 'harvest' ||
              (tool === 'smart' && state.plots.some(p => p.index === plotIndex && p.status === 'ready'))))) {
          const entity = animalUid ? { type: 'animal', uid: animalUid }
            : treeUid ? { type: 'tree', uid: treeUid }
            : { type: 'plot', index: plotIndex };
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
            renderPlacementGhost(holdRef.startX, holdRef.startY);
            HF.UI.showToast('اسحب العنصر إلى المكان الجديد ثم اضغط ✓ للتأكيد.', 'info');
          }, 2200);
          e.preventDefault();
          e.stopPropagation();
          if (farmGrid.setPointerCapture) farmGrid.setPointerCapture(e.pointerId);
          cameraTap = null;
          return;
        }

        const paintPlot = plotIndex === null ? null : state.plots.find(p => p.index === plotIndex);
        if (plotIndex !== null && (tool === 'seed' || tool === 'harvest' ||
            (tool === 'smart' && paintPlot && paintPlot.status === 'ready'))) {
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

        if (tool === 'plow' && plotIndex === null && !treeUid && !buildingId) {
          pendingPlowMovePointerId = e.pointerId;
          const viewport = document.getElementById('farm-viewport');
          if (viewport) viewport.dataset.movingSoilGhost = '1';
          showPlowPreview(e.clientX, e.clientY);
          cameraTap = null;
          return;
        }
        cameraTap = { pointerId:e.pointerId, plotIndex, treeUid, buildingId };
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

      if ((idx !== null || treeUid || animalUid) &&
          !(idx !== null && (tool === 'seed' || tool === 'harvest' ||
            (tool === 'smart' && state.plots.some(p => p.index === idx && p.status === 'ready'))))) {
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
          renderPlacementGhost(holdRef.startX, holdRef.startY);
          HF.UI.showToast('اسحب العنصر إلى المكان الجديد ثم اضغط ✓ للتأكيد.', 'info');
        }, 2200);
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
      if (HF.Camera && HF.Camera.isEnabled()) {
        if (holdToMove && holdToMove.pointerId === e.pointerId) {
          if (!holdToMove.activated && Math.hypot(e.clientX-holdToMove.startX, e.clientY-holdToMove.startY) > 12) {
            clearTimeout(holdTimer);
            holdTimer = null;
            if (holdToMove.ring && holdToMove.ring.parentNode) holdToMove.ring.parentNode.removeChild(holdToMove.ring);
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
        if (pendingPlowMovePointerId === e.pointerId) showPlowPreview(e.clientX, e.clientY);
        return;
      }
      const tool = getState().ui.activeTool || 'smart';
      const overFarm = e.target && (e.target === farmGrid || farmGrid.contains(e.target));
      if (holdToMove && holdToMove.pointerId === e.pointerId) {
        if (!holdToMove.activated && Math.hypot(e.clientX-holdToMove.startX, e.clientY-holdToMove.startY) > 12) {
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
          const ghost = farmGrid.querySelector('.placement-ghost');
          if (ghost) ghost.remove();
        }
      } else if (!overFarm) {
        const ghost = farmGrid.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
      }
    });

    window.addEventListener('pointerup', (e) => {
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
          if (point) showMoveDrop(point, held.entity);
          movingEntity = null;
          return;
        }
        const state = getState();
        if (held.entity.type === 'tree') {
          state.ui.contextTarget = { type: 'tree', uid: held.entity.uid };
          onStateChanged();
        } else if (held.entity.type === 'plot') {
          const plot = state.plots.find(p => p.index === held.entity.index);
          if (plot && plot.status === 'plowed' && state.ui.activeTool !== 'seed') {
            state.ui.contextTarget = { type: 'plot', index: held.entity.index };
            HF.UI.openModal('seedPicker', state);
          } else if (plot && (plot.status === 'growing' || plot.status === 'ready')) showPlotContext(held.entity.index);
          else applyPlotAction(held.entity.index, false);
        }
        return;
      }
      if (hit && hit.closest('[data-confirm-move]')) {
        commitMoveDrop();
        return;
      }
      if (hit && hit.closest('[data-cancel-move]')) {
        pendingMoveDrop = null;
        const ghost = farmGrid.querySelector('.placement-ghost');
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
        const ghost = farmGrid.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
        const state = getState();
        const point = worldPointAt(e.clientX, e.clientY);
        if (point && point.inside) {
          if (pendingPlacement.moving && movingEntity) {
            if (movingEntity.type === 'plot') {
              const plot = state.plots.find(p => p.index === movingEntity.index);
              const blocked = state.plots.some(p => p.index !== movingEntity.index &&
                Math.abs(point.x - p.x) / 26.5 + Math.abs(point.y - p.y) / 14.5 < 2.12);
              if (plot && !blocked) { plot.x = point.x; plot.y = point.y; }
              else if (plot) HF.UI.showToast('المكان قريب من قطعة حرث أخرى.', 'info');
            } else if (movingEntity.type === 'tree') {
              const tree = state.trees.find(t => t.uid === movingEntity.uid);
              const blocked = state.trees.some(t => t.uid !== movingEntity.uid &&
                Math.hypot((point.x - t.x) / 56, (point.y - t.y) / 32) < 3);
              const inside = footprintInsideLand(state, point.x, point.y, .5, .5);
              if (tree && !blocked && inside) { tree.x = point.x; tree.y = point.y; }
              else if (tree) HF.UI.showToast(!inside ? 'يجب إبقاء الشجرة كاملة داخل أرض المزرعة.' : 'اترك ثلاث بلوكات على الأقل بين كل شجرتين.', 'info');
            } else {
              const animal = state.animals.find(a => a.uid === movingEntity.uid);
              const inside = footprintInsideLand(state, point.x, point.y, 1, 1);
              const blocked = state.animals.some(a => a.uid !== movingEntity.uid &&
                Math.abs(point.x-a.x)/56 + Math.abs(point.y-a.y)/32 < 2.2);
              if (animal && inside && !blocked) { animal.x = point.x; animal.y = point.y; }
              else if (animal) HF.UI.showToast(!inside ? 'يجب إبقاء الحيوان كاملاً داخل أرض المزرعة.' : 'المساحة متداخلة مع حيوان آخر.', 'info');
            }
            state.ui.contextTarget = null;
            onStateChanged({ ok: true, message: 'تم نقل العنصر.' });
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
          } else if (plot && (plot.status === 'growing' || plot.status === 'ready') &&
              (state.ui.activeTool || 'smart') === 'smart') showPlotContext(releasedIndex);
          else applyPlotAction(releasedIndex, false);
        } else if (cameraTap.plotIndex === null && !cameraTap.treeUid && releasedIndex === null && !releasedTree) {
          if (state.ui.activeTool === 'seed') {
            state.ui.activeTool = 'smart';
            state.ui.contextTarget = null;
            onStateChanged();
          } else if ((state.ui.activeTool || 'smart') === 'plow' || (state.ui.activeTool || 'smart') === 'smart') {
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
    window.addEventListener('pointercancel', (e) => {
      if (pendingPlacement && pendingPlacement.pointerId === e.pointerId) {
        pendingPlacement = null;
        movingEntity = null;
        const ghost = farmGrid.querySelector('.placement-ghost');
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
        const ghost = farmGrid.querySelector('.placement-ghost');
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
        const ghost = farmGrid.querySelector('.placement-ghost');
        if (ghost) ghost.remove();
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
        const nextTool = requestedTool === 'plow' && state.ui.activeTool === 'plow' ? 'smart' : requestedTool;
        if (nextTool !== 'plow') cancelPlowPreview();
        state.ui.activeTool = nextTool;
        document.querySelectorAll('[data-tool]').forEach(btn => {
          const active = btn.dataset.tool === nextTool;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        state.ui.contextTarget = null;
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
        state.ui.activeTool = 'fertilizer';
        state.ui.selectedFertId = buyFertBtn.dataset.buyFert;
        onStateChanged(HF.Actions.buyFertilizer(state, buyFertBtn.dataset.buyFert));
        return;
      }

      const buyTreeBtn = e.target.closest('[data-buy-tree]');
      if (buyTreeBtn) {
        state.ui.activeTool = 'tree';
        state.ui.selectedTreeId = buyTreeBtn.dataset.buyTree;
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
        const target = state.ui.contextTarget;
        HF.UI.closeModal();
        if (target && target.type === 'plot') {
          state.ui.contextTarget = null;
          const result = HF.Actions.interactWithPlot(state, target.index, 'seed', false);
          onStateChanged(result);
        } else onStateChanged();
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
