/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — UI Renderer & Modal Views (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Renders HUD, Scenic Farm Yard (buildings + decorations), 5x4 Plots Grid,
 *   Orchard Trees, Animal Pasture, Bottom Tools/Seeds/Fertilizers Dock,
 *   and Modals (Shop, Barn, Kitchen/Machines, Orders, Quests, Neighbors,
 *   Daily Gift, Settings).
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const els = {};
  let activeModal = null;
  let toastTimeout = null;

  function cacheElements() {
    els.levelBadge = document.getElementById('hud-level');
    els.xpFill = document.getElementById('hud-xp-fill');
    els.xpText = document.getElementById('hud-xp-text');
    els.coins = document.getElementById('hud-coins');
    els.gems = document.getElementById('hud-gems');
    els.autoOps = document.getElementById('hud-auto-ops');
    els.dailyBadge = document.getElementById('badge-daily');
    els.ordersBadge = document.getElementById('badge-orders');
    els.questsBadge = document.getElementById('badge-quests');
    els.barnBadge = document.getElementById('badge-barn');
    els.kitchenBadge = document.getElementById('badge-kitchen');

    els.decorSlots = document.getElementById('scenic-decor-slots');
    els.farmGrid = document.getElementById('farm-grid');
    els.worldBg = document.getElementById('world-bg');
    els.landLayer = document.getElementById('land-layer');
    els.expandLayer = document.getElementById('expand-layer');
    els.orchardList = document.getElementById('orchard-list');
    els.orchardCount = document.getElementById('orchard-count');
    els.pastureList = document.getElementById('pasture-list');
    els.pastureCount = document.getElementById('pasture-count');

    els.seedBar = document.getElementById('seed-selector-bar');
    els.fertBar = document.getElementById('fert-selector-bar');
    els.treeBar = document.getElementById('tree-selector-bar');
    els.smartAreaBadge = document.getElementById('badge-smart-area');
    els.plowAreaBadge = document.getElementById('badge-plow-area');
    els.contextActions = document.getElementById('farm-context-actions');
    els.toolButtons = document.querySelectorAll('[data-tool]');
    els.activeSeedLabel = document.getElementById('active-seed-label');

    els.modalBackdrop = document.getElementById('modal-backdrop');
    els.modalTitle = document.getElementById('modal-title');
    els.modalBody = document.getElementById('modal-body');
    els.toast = document.getElementById('toast-banner');
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.ceil(sec));
    if (s < 60) return `${s}ث`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem > 0 ? `${m}د ${rem}ث` : `${m}د`;
  }

  function showToast(msg, kind) {
    if (!els.toast || !msg) return;
    els.toast.textContent = msg;
    els.toast.className = 'toast-banner visible ' + (kind || 'info');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.classList.remove('visible');
    }, 2700);
  }

  function showPlotPopup(plotIndex, text, type) {
    if (!els.farmGrid || !text) return;
    const tile = els.farmGrid.querySelector(`[data-plot-index="${plotIndex}"]`);
    if (!tile) return;
    const pop = document.createElement('div');
    pop.className = 'plot-popup ' + (type || '');
    pop.textContent = text;
    tile.appendChild(pop);
    setTimeout(() => {
      if (pop.parentNode) pop.parentNode.removeChild(pop);
    }, 1000);
  }

  function setBadge(el, count) {
    if (!el) return;
    if (count) {
      el.textContent = count;
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function renderHud(state) {
    const currLevelXp = HF.Data.getXpForLevel(state.level);
    const nextLevelXp = HF.Data.getXpForLevel(state.level + 1);
    const span = Math.max(1, nextLevelXp - currLevelXp);
    const intoLevel = Math.max(0, state.xp - currLevelXp);
    const pct = Math.min(100, Math.round((intoLevel / span) * 100));

    els.levelBadge.textContent = `المستوى ${state.level}`;
    els.xpFill.style.width = `${pct}%`;
    els.xpText.textContent = `${intoLevel} / ${span} XP`;
    const isDev = Boolean(HF.Data.GAME_CONFIG.DEV_MODE);
    els.coins.textContent = isDev ? '∞' : state.coins.toLocaleString('en-US');
    els.gems.textContent = isDev ? '∞' : state.gems.toLocaleString('en-US');
    if (els.autoOps) {
      els.autoOps.textContent = isDev ? '∞' : (state.autoOps || 0).toLocaleString('en-US');
    }

    setBadge(els.dailyBadge, HF.State.canClaimDailyReward(state) ? '!' : 0);

    const readyOrders = state.orders.filter((ord) =>
      Object.entries(ord.requirements).every(([id, qty]) => (state.barn[id] || 0) >= qty)
    ).length;
    setBadge(els.ordersBadge, readyOrders);

    const claimableQuests = HF.Data.QUESTS.filter(
      (q) => !state.claimedQuests[q.id] && (state.stats[q.statKey] || 0) >= q.target
    ).length;
    setBadge(els.questsBadge, claimableQuests);

    const barnCount = Object.values(state.barn).reduce((sum, n) => sum + n, 0);
    setBadge(els.barnBadge, barnCount);

    const readyKitchen = state.kitchenQueue.filter((j) => j.status === 'ready').length;
    setBadge(els.kitchenBadge, readyKitchen);
  }

  function renderScenicDecorations(state) {
    if (!els.decorSlots) return;
    const owned = Object.values(HF.Data.DECORATIONS).filter((d) => state.decorations && state.decorations[d.id]);
    if (owned.length === 0) {
      els.decorSlots.innerHTML = `
        <button type="button" class="decor-invite-pill" data-open-modal="shop">
          ✨ أضف ديكورات (طاحونة / فزاعة / بئر) من المتجر
        </button>`;
      return;
    }

    els.decorSlots.innerHTML = owned
      .map((d) => `
        <div class="decor-badge" title="${d.name}: ${d.perkText}">
          <span class="decor-art">${HF.Art.getItemSvg(d.id)}</span>
          <span class="decor-name">${d.name}</span>
        </div>`)
      .join('');
  }

  /* ---------- World scene: background + land (independent from the plots) ---------- */
  const GC = () => HF.Data.GAME_CONFIG;
  function gridToWorld(gx, gy) {
    const c = GC();
    return { x: c.ORIGIN_X + (gx - gy) * c.TILE_W / 2, y: c.ORIGIN_Y + (gx + gy) * c.TILE_H / 2 };
  }
  function blockPolygon(bx, by) {
    const n = GC().BLOCK_TILES;
    return [[bx * n, by * n], [(bx + 1) * n, by * n], [(bx + 1) * n, (by + 1) * n], [bx * n, (by + 1) * n]]
      .map(([gx, gy]) => { const p = gridToWorld(gx, gy); return p.x + ',' + p.y; }).join(' ');
  }

  let bgBuilt = false;
  function renderWorldBackground() {
    if (!els.worldBg || bgBuilt) return;
    bgBuilt = true;
    const W = GC().WORLD_W, H = GC().WORLD_H;
    // Deterministic pseudo-random so the scenery never shifts between renders.
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const horizon = 650;
    let hills = '';
    [['#8fc4b0', 60, 0.9], ['#79b87a', 40, 1.3], ['#5fae56', 28, 1.7]].forEach(([col, amp, f], k) => {
      let d = 'M0,' + H;
      for (let x = 0; x <= W; x += 80) d += ' L' + x + ',' + (horizon - 40 + k * 38 - Math.sin(x / 260 * f + k) * amp * .5);
      hills += '<path d="' + d + ' L' + W + ',' + H + ' Z" fill="' + col + '"/>';
    });
    let clouds = '';
    for (let i = 0; i < 9; i++) {
      const cx = 150 + i * 270 + rnd() * 80, cy = 50 + rnd() * 120, r = 26 + rnd() * 22;
      clouds += '<g fill="#fff" opacity=".92"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + r * 2.2 + '" ry="' + r * .8 +
        '"/><ellipse cx="' + (cx - r) + '" cy="' + (cy - r * .5) + '" rx="' + r * 1.1 + '" ry="' + r * .8 +
        '"/><ellipse cx="' + (cx + r * .8) + '" cy="' + (cy - r * .6) + '" rx="' + r * 1.3 + '" ry="' + r * .9 + '"/></g>';
    }
    const L = GC();
    let trees = '';
    for (let i = 0; i < 170; i++) {
      const x = rnd() * W, y = horizon + 20 + rnd() * (H - horizon - 20);
      // keep the farm land (and its possible expansion) clear of scenery
      if (Math.abs(x - L.ORIGIN_X) < 960 && y < L.ORIGIN_Y + 1080) continue;
      const r = 20 + rnd() * 22;
      const pine = rnd() < .35;
      trees += '<g transform="translate(' + x.toFixed(0) + ',' + y.toFixed(0) + ')"><ellipse cx="0" cy="' + r * .55 + '" rx="' + r * .95 + '" ry="' + r * .32 + '" fill="rgba(20,60,20,.25)"/>' +
        (pine
          ? '<polygon points="0,' + (-r * 1.6) + ' ' + (r * .8) + ',' + (r * .5) + ' ' + (-r * .8) + ',' + (r * .5) + '" fill="#2e7d4a"/><polygon points="0,' + (-r * 1.1) + ' ' + (r * .9) + ',' + (r * .7) + ' ' + (-r * .9) + ',' + (r * .7) + '" fill="#2a6f44"/>'
          : '<rect x="' + (-r * .1) + '" y="0" width="' + r * .2 + '" height="' + r * .6 + '" fill="#6b4a2a"/><circle cx="0" cy="' + (-r * .3) + '" r="' + r + '" fill="#3f9d46"/><circle cx="' + (-r * .3) + '" cy="' + (-r * .5) + '" r="' + r * .55 + '" fill="#58b85a"/>') +
        '</g>';
    }
    els.worldBg.innerHTML =
      '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5db7ef"/><stop offset="1" stop-color="#c7eafc"/></linearGradient>' +
      '<linearGradient id="grassG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#54a845"/><stop offset="1" stop-color="#3f8f38"/></linearGradient></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#skyG)"/>' + clouds + hills +
      '<rect y="' + (horizon + 60) + '" width="' + W + '" height="' + (H - horizon - 60) + '" fill="url(#grassG)"/>' + trees + '</svg>';
    // Optional: your own painted background (assets/world/background.webp) is drawn over the generated one if it exists.
    const img = new Image();
    img.onload = () => {
      els.worldBg.style.backgroundImage = 'url(./assets/world/background.webp)';
      els.worldBg.classList.add('has-image');
    };
    img.src = './assets/world/background.webp';
  }

  function renderLandLayer(state) {
    if (!els.landLayer) return;
    const W = GC().WORLD_W, H = GC().WORLD_H;
    const blocks = (state.land && state.land.blocks) || [];
    const key = blocks.join('|');
    if (els.landLayer.dataset.key === key) return;
    els.landLayer.dataset.key = key;
    // One single path (no seams between blocks). Semi-transparent so the painted
    // grass texture shows through: the land looks like a mown patch of the same meadow.
    const d = blocks.map((b) => { const [bx, by] = b.split(',').map(Number); return 'M' + blockPolygon(bx, by).replace(/ /g, 'L') + 'Z'; }).join('');
    els.landLayer.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' +
      '<path d="' + d + '" fill="#c4ee6a" fill-opacity=".5"/></svg>';
  }

  function renderExpandButtons(state) {
    if (!els.expandLayer) return;
    const cost = HF.Actions.getLandExpandCost(state);
    const n = GC().BLOCK_TILES;
    els.expandLayer.innerHTML = HF.Actions.getExpandableBlocks(state).map((b) => {
      const c = gridToWorld(b.bx * n + 1.2, b.by * n + 1.2);
      const can = state.coins >= cost;
      const nextTiles = (b.nextSide || (b.bx + 1)) * n;
      return '<button type="button" class="expand-btn full-strip-expand' + (can ? '' : ' poor') + '" data-expand-block="' + b.key +
        '" style="left:' + c.x + 'px;top:' + c.y + 'px" aria-label="توسيع المزرعة إلى ' + nextTiles + '×' + nextTiles + '">＋ توسيع ' + nextTiles + '×' + nextTiles + '<small>' + cost + ' 🪙</small></button>';
    }).join('');
  }

  function renderFarmGrid(state) {
    const { CROPS, TREES } = HF.Data;
    renderWorldBackground();
    renderLandLayer(state);
    renderExpandButtons(state);
    const halfW = 28, halfH = 16, gap = 3;
    const plotsHtml = state.plots.map((plot) => {
      const left = Number(plot.x) - halfW + gap / 2;
      const top = Number(plot.y) - halfH + gap / 2;
      const zIdx = 10 + Math.round(Number(plot.y) || 0);
      const position = 'left:' + left + 'px;top:' + top + 'px;z-index:' + zIdx + ';';
      const common = 'style="' + position + '" data-plot-index="' + plot.index + '"';
      if (plot.status === 'plowed') return '<button type="button" class="plot-tile plowed" ' + common + ' aria-label="أرض محروثة"></button>';
      const crop = CROPS[plot.cropId];
      if (!crop) return '';
      const isReady = plot.status === 'ready';
      const ratio = Math.min(1, (plot.progressSec || 0) / crop.growSeconds);
      const pct = Math.round(ratio * 100);
      const plantSvg = HF.Art.getPlotPlantSvg(plot.cropId, ratio, isReady);
      return '<button type="button" class="plot-tile ' + (isReady ? 'ready' : 'growing') + '" ' + common + ' aria-label="' + crop.name + '">' +
        (isReady ? '<span class="ready-chip">✨</span>' : '') +
        '<span class="plot-art">' + plantSvg + '</span>' +
        '<span class="mini-progress"><span class="mini-progress-fill" style="width:' + pct + '%"></span></span></button>';
    }).join('');

    const treesHtml = (state.trees || []).map(tree => {
      const def = TREES[tree.typeId];
      if (!def || !Number.isFinite(tree.x) || !Number.isFinite(tree.y)) return '';
      const left = tree.x - 28, top = tree.y - 50;
      const ratio = Math.min(1, (tree.progressSec || 0) / def.produceSeconds);
      const ready = tree.status === 'ready';
      return '<button type="button" class="tree-object ' + (ready ? 'ready' : '') + '" data-tree-uid="' + tree.uid +
        '" style="left:' + left + 'px;top:' + top + 'px;z-index:' + (10 + Math.round(tree.y)) + '" aria-label="' + def.name + '">' +
        HF.Art.getTreeSvg(tree.typeId, ready) +
        (ready ? '<span class="tree-ready">🍎</span>' : '<span class="tree-progress" style="--tree-progress:' + Math.round(ratio*100) + '%"></span>') +
        '</button>';
    }).join('');

    const aniFeedCap = GC().ANIMAL_FEED_CAPACITY || 3;
    const aniOutCap = GC().ANIMAL_OUTPUT_CAPACITY || 3;
    const animalsHtml = (state.animals || []).map(animal => {
      const def = HF.Data.ANIMALS[animal.typeId];
      if (!def || !Number.isFinite(animal.x) || !Number.isFinite(animal.y)) return '';
      const left = animal.x - 56, top = animal.y - 42;
      const feedStock = typeof animal.feedStock === 'number' ? animal.feedStock : (animal.status === 'producing' ? 1 : 0);
      const outputStock = typeof animal.outputStock === 'number' ? animal.outputStock : (animal.status === 'ready' ? 1 : 0);
      const ratio = Math.min(1, (animal.progressSec || 0) / def.produceSeconds);
      const prodDef = HF.Data.PRODUCTS && HF.Data.PRODUCTS[def.productId];
      const feedCropDef = HF.Data.CROPS && HF.Data.CROPS[def.feedCropId];

      let feedSlotsHtml = '';
      for (let i = 0; i < aniFeedCap; i++) {
        if (i < feedStock) {
          feedSlotsHtml += '<span class="trough-unit-slot filled" data-slot-index="' + i + '" data-item-id="' + def.feedCropId + '">' +
            HF.Art.getInputUnitHtml(def.feedCropId) + '</span>';
        } else {
          feedSlotsHtml += '<span class="trough-unit-slot empty" data-slot-index="' + i + '" data-item-id="' + def.feedCropId + '"></span>';
        }
      }
      const inputTrough =
        '<button type="button" class="entity-trough trough-input ' + (feedStock >= aniFeedCap ? 'full' : (feedStock > 0 ? 'partial' : 'empty')) +
        '" data-feed-bubble-animal="' + animal.uid + '" data-count="' + feedStock + '" data-max="' + aniFeedCap +
        '" title="حوض الإطعام (' + feedStock + '/' + aniFeedCap + ' ' + (feedCropDef ? feedCropDef.name : '') + ') — اضغط لإطعام">' +
        '<span class="trough-slots">' + feedSlotsHtml + '</span>' +
        '<em class="trough-count">' + feedStock + '/' + aniFeedCap + '</em></button>';

      let outSlotsHtml = '';
      for (let i = 0; i < outputStock; i++) {
        outSlotsHtml += '<button type="button" class="output-item-slot" data-output-item-animal="' + animal.uid +
          '" data-slot-index="' + i + '" data-product-id="' + def.productId +
          '" title="جمع 1 ' + (prodDef ? prodDef.name : 'منتج') + '">' +
          HF.Art.getOutputUnitHtml(def.productId) + '</button>';
      }
      const outputTrough =
        '<div class="entity-trough trough-output ' + (outputStock > 0 ? 'has-items' : 'empty') +
        '" data-collect-bubble-animal="' + animal.uid + '" data-count="' + outputStock + '" data-max="' + aniOutCap +
        '" data-product-id="' + def.productId +
        '" title="حوض الجمع (' + outputStock + '/' + aniOutCap + ' ' + (prodDef ? prodDef.name : '') + ') — اضغط لجمع حبة">' +
        '<span class="output-items-rack">' + (outSlotsHtml || '<span class="trough-empty-hint">' + HF.Art.getOutputUnitHtml(def.productId) + '</span>') + '</span>' +
        '<em class="trough-count">' + (outputStock > 0 ? '×' + outputStock : '0/' + aniOutCap) + '</em></div>';

      const autoBadge = animal.autoEnabled
        ? '<span class="auto-op-badge" title="التشغيل التلقائي مفعّل">⚡</span>'
        : '';

      return '<div role="button" tabindex="0" class="farm-animal-object ' + animal.status + (outputStock > 0 ? ' has-output' : '') + (animal.autoEnabled ? ' auto-active' : '') +
        '" data-animal-uid="' + animal.uid + '" data-animal-type="' + animal.typeId + '" data-feed-stock="' + feedStock + '" data-output-stock="' + outputStock +
        '" style="left:' + left + 'px;top:' + top +
        'px;z-index:' + (10 + Math.round(animal.y)) + '" aria-label="' + def.name + '">' +
        HF.Art.getAnimalPenSvg(animal.typeId, animal.status) + autoBadge + inputTrough + outputTrough + '</div>';
    }).join('');

    const mInCap = GC().MACHINE_INPUT_CAPACITY || 3;
    const mOutCap = GC().MACHINE_OUTPUT_CAPACITY || 3;
    const machinesHtml = (state.machines || []).map(machine => {
      const def = HF.Data.MACHINES && HF.Data.MACHINES[machine.typeId];
      if (!def || !Number.isFinite(machine.x) || !Number.isFinite(machine.y)) return '';
      const left = machine.x - 56, top = machine.y - 42;
      const recipe = machine.recipeId ? HF.Data.RECIPES[machine.recipeId] : null;
      const inQueue = Array.isArray(machine.inputQueue) ? machine.inputQueue : [];
      const outStock = Array.isArray(machine.outputStock) ? machine.outputStock : [];
      const activeRecipeIds = (machine.status === 'crafting' && machine.recipeId ? [machine.recipeId] : []).concat(inQueue);
      const loadCount = activeRecipeIds.length;
      const outCount = outStock.length;
      const ratio = recipe ? Math.min(1, (machine.progressSec || 0) / recipe.craftSeconds) : 0;
      const chosenRecId = (machine.selectedRecipeId && def.recipes.includes(machine.selectedRecipeId))
        ? machine.selectedRecipeId
        : (machine.recipeId && def.recipes.includes(machine.recipeId) ? machine.recipeId : def.recipes[0]);
      const defaultRec = HF.Data.RECIPES[chosenRecId] || HF.Data.RECIPES[def.recipes[0]];
      const defaultIngId = defaultRec ? Object.keys(defaultRec.ingredients)[0] : 'wheat';
      const defaultProdId = defaultRec ? defaultRec.productId : 'flour';

      let fillSlotsHtml = '';
      for (let i = 0; i < mInCap; i++) {
        if (i < loadCount) {
          const rObj = HF.Data.RECIPES[activeRecipeIds[i]] || defaultRec;
          const ingId = rObj ? Object.keys(rObj.ingredients)[0] : defaultIngId;
          fillSlotsHtml += '<span class="trough-unit-slot filled" data-slot-index="' + i + '" data-item-id="' + ingId + '">' +
            HF.Art.getInputUnitHtml(ingId) + '</span>';
        } else {
          fillSlotsHtml += '<span class="trough-unit-slot empty" data-slot-index="' + i + '" data-item-id="' + defaultIngId + '"></span>';
        }
      }
      const inputTrough =
        '<button type="button" class="entity-trough trough-input ' + (loadCount >= mInCap ? 'full' : (loadCount > 0 ? 'partial' : 'empty')) +
        '" data-fill-bubble-machine="' + machine.uid + '" data-count="' + loadCount + '" data-max="' + mInCap +
        '" title="حوض التشغيل (' + loadCount + '/' + mInCap + ') — اضغط للتعبئة">' +
        '<span class="trough-slots">' + fillSlotsHtml + '</span>' +
        '<em class="trough-count">' + loadCount + '/' + mInCap + '</em></button>';

      let outSlotsHtml = '';
      for (let i = 0; i < outCount; i++) {
        const outRec = HF.Data.RECIPES[outStock[i]] || defaultRec;
        const pid = outRec ? outRec.productId : defaultProdId;
        const pname = outRec ? outRec.name : def.name;
        outSlotsHtml += '<button type="button" class="output-item-slot" data-output-item-machine="' + machine.uid +
          '" data-slot-index="' + i + '" data-product-id="' + pid +
          '" title="استلام 1 ' + pname + '">' +
          HF.Art.getOutputUnitHtml(pid) + '</button>';
      }
      const outputTrough =
        '<div class="entity-trough trough-output ' + (outCount > 0 ? 'has-items' : 'empty') +
        '" data-collect-bubble-machine="' + machine.uid + '" data-count="' + outCount + '" data-max="' + mOutCap +
        '" data-product-id="' + defaultProdId +
        '" title="حوض المنتجات (' + outCount + '/' + mOutCap + ') — اضغط لاستلام حبة">' +
        '<span class="output-items-rack">' + (outSlotsHtml || '<span class="trough-empty-hint">' + HF.Art.getOutputUnitHtml(defaultProdId) + '</span>') + '</span>' +
        '<em class="trough-count">' + (outCount > 0 ? '×' + outCount : '0/' + mOutCap) + '</em></div>';

      const recipeSelectorBtn = def.recipes.length > 1
        ? '<button type="button" class="entity-trough trough-recipe" data-recipe-bubble-machine="' + machine.uid +
          '" data-recipe-id="' + chosenRecId +
          '" title="اختيار المنتج (' + (defaultRec ? defaultRec.name : def.name) + ')">' +
          '<span class="recipe-choice-icon">' + HF.Art.getOutputUnitHtml(defaultProdId) + '</span>' +
          '<em class="recipe-swap-tag">⇄</em></button>'
        : '';
      const autoBadge = machine.autoEnabled
        ? '<span class="auto-op-badge" title="التشغيل التلقائي مفعّل">⚡</span>'
        : '';

      return '<div role="button" tabindex="0" class="farm-machine-object ' + machine.status + (outCount > 0 ? ' has-output' : '') + (machine.autoEnabled ? ' auto-active' : '') +
        '" data-machine-uid="' + machine.uid + '" data-machine-type="' + machine.typeId + '" data-load-count="' + loadCount + '" data-output-stock="' + outCount +
        '" style="left:' + left + 'px;top:' + top +
        'px;z-index:' + (10 + Math.round(machine.y)) + '" aria-label="' + def.name + '">' +
        HF.Art.getMachineSvg(machine.typeId, machine.status) + autoBadge + recipeSelectorBtn + inputTrough + outputTrough + '</div>';
    }).join('');

    const decorsHtml = (state.placedDecors || []).map(dec => {
      const def = HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[dec.typeId];
      if (!def || !Number.isFinite(dec.x) || !Number.isFinite(dec.y)) return '';
      const left = dec.x - 32, top = dec.y - 44;
      return '<div role="button" tabindex="0" class="farm-decor-object" data-decor-uid="' + dec.uid +
        '" data-decor-type="' + dec.typeId + '" style="left:' + left + 'px;top:' + top +
        'px;z-index:' + (10 + Math.round(dec.y)) + '" title="' + def.name + '" aria-label="' + def.name + '">' +
        HF.Art.getPlacedDecorSvg(dec.typeId) + '</div>';
    }).join('');

    const suppliesHtml = (state.supplies || []).map(sup => {
      const def = HF.Data.FERTILIZERS && HF.Data.FERTILIZERS[sup.typeId];
      if (!def || !Number.isFinite(sup.x) || !Number.isFinite(sup.y)) return '';
      const qty = (state.fertilizers && state.fertilizers[sup.typeId]) || 0;
      const isEquipped = state.ui && state.ui.equippedSupplyUid === sup.uid;
      const left = sup.x - 20, top = sup.y - 26;
      return '<button type="button" class="farm-supply-object ' + (qty <= 0 ? 'empty' : '') + (isEquipped ? ' equipped' : '') +
        '" data-supply-uid="' + sup.uid + '" data-supply-type="' + sup.typeId +
        '" style="left:' + left + 'px;top:' + top + 'px;z-index:' + (12 + Math.round(sup.y)) +
        '" title="' + def.name + ' (انقر للاختيار ثم انقر على الهدف)" aria-label="' + def.name + '">' +
        HF.Art.getSupplySvg(sup.typeId) +
        '<span class="supply-qty-badge" data-supply-qty="' + sup.typeId + '">' + qty + '</span></button>';
    }).join('');

    const inspectPopoverHtml = buildInspectPopoverHtml(state);
    els.farmGrid.style.setProperty('--iso-half-w', halfW + 'px');
    els.farmGrid.style.setProperty('--iso-half-h', halfH + 'px');
    els.farmGrid.style.setProperty('--plot-gap', gap + 'px');
    els.farmGrid.style.width = GC().WORLD_W + 'px';
    els.farmGrid.style.height = GC().WORLD_H + 'px';
    // Buildings sit immediately OUTSIDE the upper-left edge of the land.
    // That edge is grid x=0; negative grid-x places the yard beyond it.
    // Keep these anchors in world coordinates so camera pan/zoom affects the
    // buildings and the farm together. Land expansion is only right/down, so
    // this upper-left yard remains fixed as the farm grows.
    const yardAnchors = [
      gridToWorld(-2.4, 12),
      gridToWorld(-2.4, 8),
      gridToWorld(-2.4, 4)
    ];
    const buildingsHtml = [
      { id: 'barn', label: 'الحظيرة', icon: '🏚️' },
      { id: 'kitchen', label: 'المصانع', icon: '🏭' },
      { id: 'orders', label: 'شاحنة الطلبات', icon: '🚚' }
    ].map((b, i) => {
      const p = yardAnchors[i];
      return '<button type="button" class="world-building" data-world-building="' + b.id +
        '" data-open-modal="' + b.id + '" style="left:' + (p.x - 52) + 'px;top:' + (p.y - 76) +
        'px;z-index:' + (10 + Math.round(p.y)) + '" aria-label="' + b.label + '"><span class="building-art">' + b.icon +
        '</span><span class="building-label">' + b.label + '</span></button>';
    }).join('');

    els.farmGrid.innerHTML = plotsHtml + treesHtml + animalsHtml + machinesHtml + decorsHtml + suppliesHtml + buildingsHtml + inspectPopoverHtml;

    if (els.contextActions) {
      const target = state.ui.contextTarget;
      let menu = '';
      if (target && target.type === 'plot') {
        const plot = state.plots.find(p => p.index === target.index);
        if (plot && plot.status === 'growing' && !plot.watered) {
          menu = '<button type="button" data-context-action="care" data-plot-index="' + plot.index + '">🪣 عناية</button>';
        } else if (plot && plot.status === 'ready') {
          menu = '<button type="button" data-context-action="harvest" data-plot-index="' + plot.index + '">🧺 حصاد</button>';
        }
      } else if (target && target.type === 'tree') {
        const tree = state.trees.find(t => t.uid === target.uid);
        if (tree) {
          menu = (tree.status === 'growing' && !tree.cared ? '<button type="button" data-context-action="tree-care" data-tree-uid="' + tree.uid + '">🌿 عناية</button>' : '') +
            (tree.status === 'ready' ? '<button type="button" data-context-action="tree-harvest" data-tree-uid="' + tree.uid + '">🧺 حصاد</button>' : '');
        }
      }
      els.contextActions.innerHTML = menu;
      els.contextActions.hidden = !menu;
    }
  }

  function renderOrchard(state) {
    const { TREES, PRODUCTS, GAME_CONFIG } = HF.Data;
    els.orchardCount.textContent = `${state.trees.length} / ${GAME_CONFIG.MAX_TREES}`;

    if (state.trees.length === 0) {
      els.orchardList.innerHTML = `
        <div class="pasture-empty">
          <span>اغرس أشجار الفواكه المثمرة لتُنتج لك باستمرار!</span>
          <button type="button" class="btn btn-sm btn-primary" data-open-modal="shop">شراء شجرة</button>
        </div>`;
      return;
    }

    els.orchardList.innerHTML = state.trees
      .map((tree) => {
        const def = TREES[tree.typeId];
        if (!def) return '';
        const prod = PRODUCTS[def.productId];
        const ratio = Math.min(1, (tree.progressSec || 0) / def.produceSeconds);
        const rem = Math.max(0, Math.ceil(def.produceSeconds - (tree.progressSec || 0)));

        return `
          <div class="animal-card ${tree.status === 'ready' ? 'ready' : ''}" data-tree-uid="${tree.uid}">
            <div class="animal-art">${HF.Art.getItemSvg(tree.typeId)}</div>
            <div class="animal-info">
              <div class="animal-name">${def.name}</div>
              ${
                tree.status === 'ready'
                  ? `<button type="button" class="btn btn-xs btn-gold pulse" data-harvest-tree="${tree.uid}">قطف ${prod ? prod.name : ''}</button>`
                  : `<div class="mini-progress"><div class="mini-progress-fill" style="width:${Math.round(ratio * 100)}%"></div></div>
                     <span class="animal-timer" data-tree-timer="${tree.uid}">${formatDuration(rem)}</span>`
              }
            </div>
          </div>`;
      })
      .join('');
  }

  function renderPasture(state) {
    const { ANIMALS, CROPS, PRODUCTS, GAME_CONFIG } = HF.Data;
    els.pastureCount.textContent = `${state.animals.length} / ${GAME_CONFIG.MAX_ANIMALS}`;

    if (state.animals.length === 0) {
      els.pastureList.innerHTML = `
        <div class="pasture-empty">
          <span>اشترِ دجاجة أو بقرة من <strong>المتجر</strong>!</span>
          <button type="button" class="btn btn-sm btn-primary" data-open-modal="shop">فتح المتجر</button>
        </div>`;
      return;
    }

    els.pastureList.innerHTML = state.animals
      .map((animal) => {
        const def = ANIMALS[animal.typeId];
        if (!def) return '';
        const feedCrop = CROPS[def.feedCropId];
        const prod = PRODUCTS[def.productId];
        const ratio = Math.min(1, (animal.progressSec || 0) / def.produceSeconds);
        const rem = Math.max(0, Math.ceil(def.produceSeconds - (animal.progressSec || 0)));

        let actionHtml = '';
        if (animal.status === 'hungry') {
          const hasFeed = (state.barn[def.feedCropId] || 0) >= def.feedAmount;
          actionHtml = `
            <button type="button" class="btn btn-xs ${hasFeed ? 'btn-primary' : 'btn-muted'}" data-feed-animal="${animal.uid}">
              أطعم (${def.feedAmount} ${feedCrop ? feedCrop.name : ''})
            </button>`;
        } else if (animal.status === 'producing') {
          actionHtml = `
            <div class="mini-progress"><div class="mini-progress-fill" style="width:${Math.round(ratio * 100)}%"></div></div>
            <span class="animal-timer" data-animal-timer="${animal.uid}">${formatDuration(rem)}</span>`;
        } else {
          actionHtml = `
            <button type="button" class="btn btn-xs btn-gold pulse" data-collect-animal="${animal.uid}">
              اجمع ${prod ? prod.name : ''}
            </button>`;
        }

        return `
          <div class="animal-card ${animal.status}" data-animal-uid="${animal.uid}">
            <div class="animal-art">${HF.Art.getItemSvg(animal.typeId)}</div>
            <div class="animal-info">
              <div class="animal-name">${def.name}</div>
              ${actionHtml}
            </div>
          </div>`;
      })
      .join('');
  }

  function renderDockAndSelectors(state) {
    const activeTool = state.ui.activeTool || 'smart';
    els.toolButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === activeTool);
    });

    const smartSide = [1, 2, 3, 4].includes(Number(state.ui.smartAreaSide)) ? Number(state.ui.smartAreaSide) : 1;
    const plowSide = [1, 2, 3, 4].includes(Number(state.ui.plowAreaSide)) ? Number(state.ui.plowAreaSide) : 1;
    document.querySelectorAll('[data-area-target="smart"]').forEach((btn) => {
      const isAct = Number(btn.dataset.areaSide) === smartSide;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
    document.querySelectorAll('[data-area-target="plow"]').forEach((btn) => {
      const isAct = Number(btn.dataset.areaSide) === plowSide;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
    if (els.smartAreaBadge) {
      els.smartAreaBadge.textContent = (smartSide * smartSide) + '×';
      els.smartAreaBadge.hidden = smartSide <= 1;
    }
    if (els.plowAreaBadge) {
      els.plowAreaBadge.textContent = (plowSide * plowSide) + '×';
      els.plowAreaBadge.hidden = plowSide <= 1;
    }

    const selectedCrop = HF.Data.CROPS[state.ui.selectedSeedId] || HF.Data.CROPS.wheat;
    if (els.activeSeedLabel) {
      els.activeSeedLabel.textContent = selectedCrop.name;
    }

    const showSeedBar = activeTool === 'seed';
    els.seedBar.hidden = !showSeedBar;
    if (showSeedBar) {
      els.seedBar.innerHTML = Object.values(HF.Data.CROPS).map(crop => {
        const locked = !HF.Data.isUnlocked(state, crop.unlockLevel);
        const selected = state.ui.selectedSeedId === crop.id;
        return '<button type="button" class="seed-chip ' + (selected ? 'selected' : '') + '" data-select-seed="' + crop.id + '" ' + (locked ? 'disabled' : '') + '>' +
          '<span class="seed-chip-art">' + HF.Art.getItemSvg(crop.id) + '</span><span class="seed-chip-name">كيس ' + crop.name + '</span>' +
          '<span class="seed-chip-meta">' + (locked ? 'مستوى ' + crop.unlockLevel : crop.seedCost + '🪙') + '</span></button>';
      }).join('');
    }

    const showFertBar = activeTool === 'fertilizer';
    els.fertBar.hidden = !showFertBar;
    if (showFertBar) {
      els.fertBar.innerHTML = Object.values(HF.Data.FERTILIZERS).map(f => {
        const count = state.fertilizers[f.id] || 0;
        const selected = (state.ui.selectedFertId || 'normal') === f.id;
        return '<button type="button" class="seed-chip ' + (selected ? 'selected' : '') + '" data-select-fert="' + f.id + '">' +
          '<span class="seed-chip-art">🧪</span><span class="seed-chip-name">كيس ' + f.name + '</span><span class="seed-chip-meta">المخزون: ' + count + '</span></button>';
      }).join('') + '<button type="button" class="btn btn-xs btn-gold" data-open-modal="shop">شراء سماد +</button>';
    }

    const showTreeBar = activeTool === 'tree';
    if (els.treeBar) {
      els.treeBar.hidden = !showTreeBar;
      if (showTreeBar) {
        els.treeBar.innerHTML = Object.values(HF.Data.TREES).map(tree => {
          const count = (state.treeInventory && state.treeInventory[tree.id]) || 0;
          const selected = state.ui.selectedTreeId === tree.id;
          return '<button type="button" class="seed-chip ' + (selected ? 'selected' : '') + '" data-select-tree="' + tree.id + '" ' + (count <= 0 ? 'disabled' : '') + '>' +
            '<span class="seed-chip-art">' + HF.Art.getItemSvg(tree.id) + '</span><span class="seed-chip-name">' + tree.name + '</span><span class="seed-chip-meta">المخزون: ' + count + '</span></button>';
        }).join('');
      }
    }
  }

  function updateTimersOnly(state) {
    const { CROPS, ANIMALS, TREES } = HF.Data;
    let needGridRedraw = false;

    state.plots.forEach((plot) => {
      const tile = els.farmGrid && els.farmGrid.querySelector(`[data-plot-index="${plot.index}"]`);
      if (!tile) return;

      if (plot.status === 'ready' && !tile.classList.contains('ready')) {
        needGridRedraw = true;
        return;
      }
      if (plot.issue && !tile.classList.contains('has-issue')) {
        needGridRedraw = true;
        return;
      }

      if (plot.status === 'growing' && plot.cropId) {
        const crop = CROPS[plot.cropId];
        if (!crop) return;
        const ratio = Math.min(1, (plot.progressSec || 0) / crop.growSeconds);
        const fill = tile.querySelector('.mini-progress-fill');
        const timerEl = tile.querySelector('.plot-timer');
        if (fill) fill.style.width = `${Math.round(ratio * 100)}%`;
        if (timerEl) timerEl.textContent = formatDuration(HF.State.getPlotRemainingSeconds(plot));
      }
    });
    if (needGridRedraw) renderFarmGrid(state);

    let needOrchardRedraw = false;
    let needFarmRedrawForTree = false;
    state.trees.forEach((tree) => {
      const card = els.orchardList && els.orchardList.querySelector(`[data-tree-uid="${tree.uid}"]`);
      if (tree.status === 'ready') {
        const treeTile = els.farmGrid && els.farmGrid.querySelector(`[data-tree-uid="${tree.uid}"]`);
        if (treeTile && !treeTile.classList.contains('ready')) needFarmRedrawForTree = true;
      }
      if (!card) return;
      if (tree.status === 'ready' && !card.classList.contains('ready')) {
        needOrchardRedraw = true;
        return;
      }
      if (tree.status === 'growing') {
        const def = TREES[tree.typeId];
        if (!def) return;
        const ratio = Math.min(1, (tree.progressSec || 0) / def.produceSeconds);
        const rem = Math.max(0, Math.ceil(def.produceSeconds - (tree.progressSec || 0)));
        const fill = card.querySelector('.mini-progress-fill');
        const timerEl = card.querySelector(`[data-tree-timer="${tree.uid}"]`);
        if (fill) fill.style.width = `${Math.round(ratio * 100)}%`;
        if (timerEl) timerEl.textContent = formatDuration(rem);
      }
    });
    if (needOrchardRedraw) renderOrchard(state);
    if (needFarmRedrawForTree) renderFarmGrid(state);

    let treeTileNeedsRefresh = false;
    state.trees.forEach(tree => {
      const treeTile = els.farmGrid && Array.from(els.farmGrid.querySelectorAll('.tree-object')).find(node => node.dataset.treeUid === tree.uid);
      if (tree.status === 'ready' && treeTile && !treeTile.classList.contains('ready')) treeTileNeedsRefresh = true;
      if (tree.status === 'growing' && treeTile) {
        const def = TREES[tree.typeId];
        const progress = treeTile.querySelector('.tree-progress');
        if (def && progress) progress.style.setProperty('--tree-progress', Math.round((tree.progressSec || 0) / def.produceSeconds * 100) + '%');
      }
    });
    if (treeTileNeedsRefresh) renderFarmGrid(state);

    let needPastureRedraw = false;
    let needFarmEntityRedraw = false;
    state.animals.forEach((animal) => {
      const aniTile = els.farmGrid && els.farmGrid.querySelector(`[data-animal-uid="${animal.uid}"]`);
      if (aniTile) {
        const curFeed = String(animal.feedStock || 0);
        const curOut = String(animal.outputStock || 0);
        if ((animal.status === 'ready' && !aniTile.classList.contains('ready')) ||
            (animal.status === 'producing' && !aniTile.classList.contains('producing')) ||
            aniTile.dataset.feedStock !== curFeed ||
            aniTile.dataset.outputStock !== curOut) {
          needFarmEntityRedraw = true;
        }
      }
      const card = els.pastureList && els.pastureList.querySelector(`[data-animal-uid="${animal.uid}"]`);
      if (!card) return;
      if (animal.status === 'ready' && !card.classList.contains('ready')) {
        needPastureRedraw = true;
        return;
      }
      if (animal.status === 'producing') {
        const def = ANIMALS[animal.typeId];
        if (!def) return;
        const ratio = Math.min(1, (animal.progressSec || 0) / def.produceSeconds);
        const rem = Math.max(0, Math.ceil(def.produceSeconds - (animal.progressSec || 0)));
        const fill = card.querySelector('.mini-progress-fill');
        const timerEl = card.querySelector(`[data-animal-timer="${animal.uid}"]`);
        if (fill) fill.style.width = `${Math.round(ratio * 100)}%`;
        if (timerEl) timerEl.textContent = formatDuration(rem);
      }
    });
    (state.machines || []).forEach((machine) => {
      const mTile = els.farmGrid && els.farmGrid.querySelector(`[data-machine-uid="${machine.uid}"]`);
      if (!mTile) return;
      const curLoad = String((Array.isArray(machine.inputQueue) ? machine.inputQueue.length : 0) + (machine.status === 'crafting' ? 1 : 0));
      const curOut = String(Array.isArray(machine.outputStock) ? machine.outputStock.length : 0);
      if ((machine.status === 'ready' && !mTile.classList.contains('ready')) ||
          (machine.status === 'crafting' && !mTile.classList.contains('crafting')) ||
          mTile.dataset.loadCount !== curLoad ||
          mTile.dataset.outputStock !== curOut) {
        needFarmEntityRedraw = true;
      }
    });
    if (needPastureRedraw) renderPasture(state);
    if (needFarmEntityRedraw) renderFarmGrid(state);
    updateInspectPopover(state);
    if (HF.Input && HF.Input.refreshHoverTooltip) HF.Input.refreshHoverTooltip();

    if (activeModal === 'kitchen' || activeModal === 'neighbors') {
      renderModalContent(state);
    }
    renderHud(state);
  }

  // ===================== MODALS =====================

  function openModal(name, state) {
    activeModal = name;
    els.modalBackdrop.hidden = false;
    renderModalContent(state);
  }

  function closeModal() {
    activeModal = null;
    els.modalBackdrop.hidden = true;
  }

  function getActiveModal() {
    return activeModal;
  }

  function renderModalContent(state) {
    if (!activeModal) return;
    const prevScroll = els.modalBody ? els.modalBody.scrollTop : 0;

    switch (activeModal) {
      case 'seedPicker':
        els.modalTitle.textContent = 'اختر البذور للزراعة';
        els.modalBody.innerHTML = buildSeedPickerHtml(state);
        break;
      case 'machinePicker': {
        const m = (state.machines || []).find((x) => x.uid === state.ui.activeMachineUid);
        const mDef = m && HF.Data.MACHINES[m.typeId];
        els.modalTitle.textContent = mDef ? mDef.name : 'وصفات الآلة';
        els.modalBody.innerHTML = buildMachinePickerHtml(state, m);
        break;
      }
      case 'shop':
        els.modalTitle.textContent = HF.Data.GAME_CONFIG.DEV_MODE ? 'متجر المزرعة (وضع المطور ∞)' : 'متجر المزرعة السعيدة';
        els.modalBody.innerHTML = buildShopHtml(state);
        break;
      case 'barn':
        els.modalTitle.textContent = 'الحظيرة والمستودع';
        els.modalBody.innerHTML = buildBarnHtml(state);
        break;
      case 'kitchen':
        els.modalTitle.textContent = 'المخبز ومصانع الإنتاج';
        els.modalBody.innerHTML = buildKitchenHtml(state);
        break;
      case 'orders':
        els.modalTitle.textContent = 'لوحة الطلبات والتوصيل';
        els.modalBody.innerHTML = buildOrdersHtml(state);
        break;
      case 'quests':
        els.modalTitle.textContent = 'مهام المزارع';
        els.modalBody.innerHTML = buildQuestsHtml(state);
        break;
      case 'neighbors':
        els.modalTitle.textContent = 'زيارة مزارع الجيران';
        els.modalBody.innerHTML = buildNeighborsHtml(state);
        break;
      case 'daily':
        els.modalTitle.textContent = 'الهدية اليومية';
        els.modalBody.innerHTML = buildDailyHtml(state);
        break;
      case 'settings':
        els.modalTitle.textContent = 'الإعدادات والنسخ الاحتياطي';
        els.modalBody.innerHTML = buildSettingsHtml(state);
        break;
      default:
        break;
    }
    if (els.modalBody && prevScroll && activeModal !== 'shop') {
      els.modalBody.scrollTop = prevScroll;
    }
  }

  function getInspectData(state) {
    const t = state.ui && state.ui.inspectTarget;
    if (!t) return null;
    if (t.type === 'tree') {
      const tr = (state.trees || []).find((x) => x.uid === t.uid);
      const def = tr && HF.Data.TREES[tr.typeId];
      if (!tr || !def || tr.status !== 'growing') return null;
      const total = def.produceSeconds;
      const prog = Math.min(total, tr.progressSec || 0);
      return { x: tr.x, y: tr.y - 60, title: def.name, pct: Math.round((prog / total) * 100), rem: Math.max(0, Math.ceil(total - prog)) };
    }
    if (t.type === 'plot') {
      const p = (state.plots || []).find((x) => x.index === t.index);
      const crop = p && p.cropId && HF.Data.CROPS[p.cropId];
      if (!p || !crop || p.status !== 'growing') return null;
      const total = crop.growSeconds;
      const prog = Math.min(total, p.progressSec || 0);
      return { x: p.x, y: p.y - 44, title: crop.name, pct: Math.round((prog / total) * 100), rem: HF.State.getPlotRemainingSeconds(p) };
    }
    return null;
  }

  function buildInspectPopoverHtml(state) {
    const info = getInspectData(state);
    if (!info) return '';
    return '<div id="live-timer-popover" class="live-timer-popover" style="left:' + info.x + 'px;top:' + info.y + 'px">' +
      '<div class="ltp-head"><strong class="ltp-title">' + info.title + '</strong>' +
      '<span class="ltp-sec" id="ltp-sec">' + formatDuration(info.rem) + '</span></div>' +
      '<div class="ltp-bar"><div class="ltp-fill" id="ltp-fill" style="width:' + info.pct + '%"></div></div>' +
      '<div class="ltp-pct" id="ltp-pct">' + info.pct + '%</div>' +
    '</div>';
  }

  function updateInspectPopover(state) {
    const pop = document.getElementById('live-timer-popover');
    const info = getInspectData(state);
    if (!info) {
      if (pop) pop.remove();
      if (state.ui && state.ui.inspectTarget) state.ui.inspectTarget = null;
      return;
    }
    if (!pop) {
      renderFarmGrid(state);
      return;
    }
    const secEl = document.getElementById('ltp-sec');
    const fillEl = document.getElementById('ltp-fill');
    const pctEl = document.getElementById('ltp-pct');
    if (secEl) secEl.textContent = formatDuration(info.rem);
    if (fillEl) fillEl.style.width = info.pct + '%';
    if (pctEl) pctEl.textContent = info.pct + '%';
  }

  function buildSeedPickerHtml(state) {
    return '<div class="shop-grid">' + Object.values(HF.Data.CROPS).map(crop => {
      const locked = !HF.Data.isUnlocked(state, crop.unlockLevel);
      return '<button type="button" class="shop-grid-card seed-card ' + (locked ? 'locked' : '') + '" data-pick-seed-close="' + crop.id + '" ' +
        (locked ? 'disabled' : '') + '>' +
        '<span class="sgc-art">' + HF.Art.getItemSvg(crop.id) + '</span>' +
        '<strong class="sgc-title">' + crop.name + '</strong>' +
        '<span class="sgc-meta">' + (locked ? '🔒 مستوى ' + crop.unlockLevel : crop.seedCost + ' 🪙 · ' + formatDuration(crop.growSeconds)) + '</span>' +
        '<span class="sgc-cta">' + (locked ? 'مغلق' : 'زراعة 🌱') + '</span></button>';
    }).join('') + '</div>';
  }

  function buildMachinePickerHtml(state, machine) {
    if (!machine) return '<p class="empty-note">الآلة غير موجودة.</p>';
    const def = HF.Data.MACHINES[machine.typeId];
    if (!def) return '<p class="empty-note">آلة غير معروفة.</p>';
    const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
    const outCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
    const loadCount = (Array.isArray(machine.inputQueue) ? machine.inputQueue.length : 0) + (machine.status === 'crafting' ? 1 : 0);
    const outCount = Array.isArray(machine.outputStock) ? machine.outputStock.length : 0;
    const isFull = loadCount >= inCap;
    const chosenRecId = (machine.selectedRecipeId && def.recipes.includes(machine.selectedRecipeId))
      ? machine.selectedRecipeId
      : def.recipes[0];
    const rows = def.recipes.map((rid) => {
      const r = HF.Data.RECIPES[rid];
      if (!r) return '';
      const locked = !HF.Data.isUnlocked(state, r.unlockLevel);
      const isSelected = rid === chosenRecId;
      const ingParts = Object.entries(r.ingredients).map(([id, qty]) => {
        const info = HF.Data.getItemInfo(id);
        const have = state.barn[id] || 0;
        return `<span class="ing-pill ${have >= qty ? 'ok' : 'missing'}">${info ? info.name : id} ${have}/${qty}</span>`;
      }).join(' ');
      const canCraft = !locked && !isFull && Object.entries(r.ingredients).every(([id, qty]) => (state.barn[id] || 0) >= qty);
      return `
        <div class="shop-grid-card ${locked ? 'locked' : ''} ${isSelected ? 'selected-recipe-card' : ''}">
          <div class="sgc-art">${HF.Art.getItemSvg(r.productId)}</div>
          <div class="sgc-title">${r.name}</div>
          <div class="sgc-meta">⏱ ${formatDuration(r.craftSeconds)}</div>
          <div class="sgc-ings">${ingParts}</div>
          <div class="sgc-action btn-row">
            ${locked ? `<span class="tag-locked">مستوى ${r.unlockLevel}</span>`
              : `<button type="button" class="btn btn-xs ${isSelected ? 'btn-gold' : 'btn-secondary'}" data-select-machine-recipe="${machine.uid}" data-recipe-id="${r.id}">${isSelected ? 'مختار ✓' : 'اختيار'}</button>
                 <button type="button" class="btn btn-xs ${canCraft ? 'btn-primary' : 'btn-muted'}" data-machine-craft="${machine.uid}" data-recipe-id="${r.id}">${isFull ? 'ممتلئ' : 'تعبئة +1'}</button>`}
          </div>
        </div>`;
    }).join('');
    return `<p class="barn-summary">${def.description} · حوض التشغيل: <strong>${loadCount}/${inCap}</strong> · حوض المنتجات: <strong>${outCount}/${outCap}</strong></p><div class="shop-grid">${rows}</div>`;
  }

  function buildShopHtml(state) {
    const { CROPS, ANIMALS, TREES, MACHINES, FERTILIZERS, DECORATIONS, PRODUCTS, GAME_CONFIG } = HF.Data;
    const activeTab = state.ui.shopTab || 'seeds';
    const tabs = [
      { id: 'seeds', label: '🌱 البذور' },
      { id: 'trees', label: '🌳 الأشجار' },
      { id: 'animals', label: '🐄 الحيوانات' },
      { id: 'machines', label: '⚙️ الآلات' },
      { id: 'fert', label: '🧪 السماد والسقاية' },
      { id: 'deco', label: '🏡 الديكورات' },
    ];
    const tabsHtml = '<div class="shop-tabs" role="tablist">' + tabs.map((t) =>
      `<button type="button" class="shop-tab ${activeTab === t.id ? 'active' : ''}" data-shop-tab="${t.id}" role="tab" aria-selected="${activeTab === t.id}">${t.label}</button>`
    ).join('') + '</div>';

    let bodyHtml = '';

    if (activeTab === 'seeds') {
      bodyHtml = Object.values(CROPS).map((crop) => {
        const locked = !HF.Data.isUnlocked(state, crop.unlockLevel);
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(crop.id)}</div>
            <div class="sgc-title">${crop.name}</div>
            <div class="sgc-meta">⏱ ${formatDuration(crop.growSeconds)} · حصاد ${crop.harvestYield}×</div>
            <div class="sgc-action">
              ${locked ? `<span class="tag-locked">مستوى ${crop.unlockLevel}</span>`
                : `<button type="button" class="btn btn-sm btn-primary" data-pick-seed-close="${crop.id}">${crop.seedCost} 🪙 · زراعة</button>`}
            </div>
          </div>`;
      }).join('');
    } else if (activeTab === 'trees') {
      const treeCap = HF.Data.getCap(GAME_CONFIG.MAX_TREES);
      const treeStock = Object.values(state.treeInventory || {}).reduce((sum, n) => sum + n, 0);
      const full = state.trees.length + treeStock >= treeCap;
      bodyHtml = Object.values(TREES).map((t) => {
        const locked = !HF.Data.isUnlocked(state, t.unlockLevel);
        const prod = PRODUCTS[t.productId];
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(t.id)}</div>
            <div class="sgc-title">${t.name}</div>
            <div class="sgc-meta">${t.yieldAmount}× ${prod.name} · ${formatDuration(t.produceSeconds)}</div>
            <div class="sgc-action">
              ${locked ? `<span class="tag-locked">مستوى ${t.unlockLevel}</span>`
                : `<button type="button" class="btn btn-sm ${state.coins >= t.cost && !full ? 'btn-primary' : 'btn-muted'}" data-buy-tree="${t.id}">شراء ${t.cost} 🪙</button>`}
            </div>
          </div>`;
      }).join('');
    } else if (activeTab === 'animals') {
      const aniCap = HF.Data.getCap(GAME_CONFIG.MAX_ANIMALS);
      const full = state.animals.length >= aniCap;
      bodyHtml = Object.values(ANIMALS).map((ani) => {
        const locked = !HF.Data.isUnlocked(state, ani.unlockLevel);
        const feedCrop = CROPS[ani.feedCropId];
        const prod = PRODUCTS[ani.productId];
        const feedNote = Array.isArray(ani.autoForageCrops) ? 'رحيق تلقائي' : feedCrop.name;
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(ani.id)}</div>
            <div class="sgc-title">${ani.name}</div>
            <div class="sgc-meta">${feedNote} ⬅ ${prod.name} (${formatDuration(ani.produceSeconds)})</div>
            <div class="sgc-action">
              ${locked ? `<span class="tag-locked">مستوى ${ani.unlockLevel}</span>`
                : `<button type="button" class="btn btn-sm ${state.coins >= ani.cost && !full ? 'btn-primary' : 'btn-muted'}" data-buy-animal="${ani.id}">شراء ${ani.cost} 🪙</button>`}
            </div>
          </div>`;
      }).join('');
    } else if (activeTab === 'machines') {
      const mCap = HF.Data.getCap(GAME_CONFIG.MAX_MACHINES);
      const mList = state.machines || [];
      const mInv = Object.values(state.machineInventory || {}).reduce((s, n) => s + n, 0);
      const full = mList.length + mInv >= mCap;
      bodyHtml = Object.values(MACHINES).map((m) => {
        const locked = !HF.Data.isUnlocked(state, m.unlockLevel);
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(m.id)}</div>
            <div class="sgc-title">${m.name}</div>
            <div class="sgc-meta">${m.description}</div>
            <div class="sgc-action">
              ${locked ? `<span class="tag-locked">مستوى ${m.unlockLevel}</span>`
                : `<button type="button" class="btn btn-sm ${state.coins >= m.cost && !full ? 'btn-primary' : 'btn-muted'}" data-buy-machine="${m.id}">شراء ${m.cost} 🪙</button>`}
            </div>
          </div>`;
      }).join('');
    } else if (activeTab === 'fert') {
      bodyHtml = Object.values(FERTILIZERS).map((f) => {
        const qty = (state.fertilizers && state.fertilizers[f.id]) || 0;
        const placed = (state.supplies || []).some((s) => s.typeId === f.id);
        return `
          <div class="shop-grid-card">
            <div class="sgc-art">${HF.Art.getSupplySvg(f.id)}</div>
            <div class="sgc-title">${f.name}</div>
            <div class="sgc-meta">${f.description}</div>
            <div class="sgc-qty">الكمية: <strong>${qty}</strong>${placed ? ' · بالمزرعة ✓' : ''}</div>
            <div class="sgc-action">
              <button type="button" class="btn btn-sm btn-primary" data-buy-fert="${f.id}">
                ${placed ? 'شراء +1' : 'شراء ووضع'} (${f.coinCost > 0 ? `${f.coinCost} 🪙` : `${f.gemCost} 💎`})
              </button>
            </div>
          </div>`;
      }).join('');
    } else {
      const placeableDecos = Object.values(HF.Data.PLACED_DECORS || {}).map((d) => {
        const locked = !HF.Data.isUnlocked(state, d.unlockLevel);
        const cap = HF.Data.getCap(GAME_CONFIG.MAX_PLACED_DECORS || 24);
        const invCount = Object.values(state.decorInventory || {}).reduce((s, n) => s + n, 0);
        const full = (state.placedDecors || []).length + invCount >= cap;
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(d.id)}</div>
            <div class="sgc-title">${d.name}</div>
            <div class="sgc-meta">${d.description} (+${d.xp} XP)</div>
            <div class="sgc-action">
              ${locked ? `<span class="tag-locked">مستوى ${d.unlockLevel}</span>`
                : `<button type="button" class="btn btn-sm ${state.coins >= d.cost && !full ? 'btn-primary' : 'btn-muted'}" data-buy-placed-decor="${d.id}">شراء ووضع (${d.cost} 🪙)</button>`}
            </div>
          </div>`;
      }).join('');
      const perkDecos = Object.values(DECORATIONS).map((d) => {
        const owned = Boolean(state.decorations && state.decorations[d.id]);
        const locked = !HF.Data.isUnlocked(state, d.unlockLevel);
        return `
          <div class="shop-grid-card ${locked ? 'locked' : ''}">
            <div class="sgc-art">${HF.Art.getItemSvg(d.id)}</div>
            <div class="sgc-title">${d.name}</div>
            <div class="sgc-meta">${d.perkText}</div>
            <div class="sgc-action">
              ${owned ? '<span class="tag-done">مُثبّت ✓</span>'
                : locked ? `<span class="tag-locked">مستوى ${d.unlockLevel}</span>`
                  : `<button type="button" class="btn btn-sm btn-gold" data-buy-deco="${d.id}">${d.cost} ${d.currency === 'gems' ? '💎' : '🪙'}</button>`}
            </div>
          </div>`;
      }).join('');
      bodyHtml = placeableDecos + perkDecos;
    }

    return `${tabsHtml}<div class="shop-grid">${bodyHtml}</div>`;
  }

  function buildBarnHtml(state) {
    const entries = Object.entries(state.barn).filter(([, qty]) => qty > 0);
    if (entries.length === 0) {
      return '<p class="empty-note">الحظيرة فارغة حالياً. ازرع واحصد المحاصيل أو اجمع منتجات الحيوانات والأشجار!</p>';
    }

    const totalWorth = entries.reduce((sum, [id, qty]) => {
      const info = HF.Data.getItemInfo(id);
      return sum + (info ? info.sellPrice * qty : 0);
    }, 0);

    const rows = entries
      .map(([id, qty]) => {
        const info = HF.Data.getItemInfo(id);
        if (!info) return '';
        return `
          <div class="list-card">
            <div class="list-card-art">${HF.Art.getItemSvg(id)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${info.name} <span class="qty-pill">×${qty}</span></div>
              <div class="list-card-sub">سعر الوحدة: ${info.sellPrice} 🪙 (الإجمالي: ${info.sellPrice * qty} 🪙)</div>
            </div>
            <div class="list-card-action btn-row">
              <button type="button" class="btn btn-xs btn-secondary" data-sell-item="${id}" data-sell-qty="1">بيع 1</button>
              <button type="button" class="btn btn-xs btn-gold" data-sell-item="${id}" data-sell-qty="${qty}">بيع الكل</button>
            </div>
          </div>`;
      })
      .join('');

    return `
      <div class="barn-summary barn-summary-row">
        <span>إجمالي قيمة الحظيرة: <strong>${totalWorth.toLocaleString('en-US')} 🪙</strong> <small>(الطلبات تمنح +40%)</small></span>
        <button type="button" class="btn btn-sm btn-gold" data-sell-all-barn="1">💰 بيع الكل (+${totalWorth} 🪙)</button>
      </div>
      <div class="card-stack">${rows}</div>`;
  }

  function buildKitchenHtml(state) {
    const { RECIPES, PRODUCTS } = HF.Data;

    const queueHtml =
      state.kitchenQueue.length === 0
        ? '<p class="empty-note">لا توجد طلبات تصنيع قيد التحضير حالياً.</p>'
        : state.kitchenQueue
            .map((job) => {
              const recipe = RECIPES[job.recipeId];
              if (!recipe) return '';
              const ratio = Math.min(1, (job.progressSec || 0) / recipe.craftSeconds);
              const rem = Math.max(0, Math.ceil(recipe.craftSeconds - (job.progressSec || 0)));
              return `
                <div class="list-card">
                  <div class="list-card-art">${HF.Art.getItemSvg(recipe.productId)}</div>
                  <div class="list-card-main">
                    <div class="list-card-title">${recipe.name} <small>(${recipe.machine})</small></div>
                    ${
                      job.status === 'ready'
                        ? '<div class="list-card-sub text-good">جاهز للاستلام!</div>'
                        : `<div class="mini-progress"><div class="mini-progress-fill" style="width:${Math.round(ratio * 100)}%"></div></div>
                           <div class="list-card-sub">متبقي: ${formatDuration(rem)}</div>`
                    }
                  </div>
                  <div class="list-card-action">
                    ${
                      job.status === 'ready'
                        ? `<button type="button" class="btn btn-sm btn-gold" data-collect-craft="${job.uid}">استلام</button>`
                        : '<span class="tag-busy">يُحضّر...</span>'
                    }
                  </div>
                </div>`;
            })
            .join('');

    const recipesHtml = Object.values(RECIPES)
      .map((recipe) => {
        const locked = !HF.Data.isUnlocked(state, recipe.unlockLevel);
        const prod = PRODUCTS[recipe.productId];
        const ingText = Object.entries(recipe.ingredients)
          .map(([id, needed]) => {
            const info = HF.Data.getItemInfo(id);
            const have = state.barn[id] || 0;
            const ok = have >= needed;
            return `<span class="ing-pill ${ok ? 'ok' : 'missing'}">${info ? info.name : id} ${have}/${needed}</span>`;
          })
          .join(' ');
        const canCraft =
          !locked &&
          state.kitchenQueue.length < 4 &&
          Object.entries(recipe.ingredients).every(([id, needed]) => (state.barn[id] || 0) >= needed);

        return `
          <div class="list-card ${locked ? 'locked' : ''}">
            <div class="list-card-art">${HF.Art.getItemSvg(recipe.productId)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${recipe.name} <span class="qty-pill">${recipe.machine}</span> <small>(${prod.sellPrice}🪙)</small></div>
              <div class="list-card-sub">${ingText} · ⏱️ ${formatDuration(recipe.craftSeconds)}</div>
            </div>
            <div class="list-card-action">
              ${
                locked
                  ? `<span class="tag-locked">مستوى ${recipe.unlockLevel}</span>`
                  : `<button type="button" class="btn btn-sm ${canCraft ? 'btn-primary' : 'btn-muted'}" data-start-craft="${recipe.id}">تصنيع</button>`
              }
            </div>
          </div>`;
      })
      .join('');

    return `
      <div class="modal-section">
        <h3 class="modal-section-title">طاولة التصنيع (${state.kitchenQueue.length}/4)</h3>
        <div class="card-stack">${queueHtml}</div>
      </div>
      <div class="modal-section">
        <h3 class="modal-section-title">وصفات المخبز والألبان والعصّارة</h3>
        <div class="card-stack">${recipesHtml}</div>
      </div>`;
  }

  function buildOrdersHtml(state) {
    const windmillNote = state.decorations && state.decorations.windmill
      ? ' (مُعزّز +15% بالطاحونة!)'
      : '';
    return `
      <p class="barn-summary">أكمل طلبات الجيران وسوق القرية لتحصل على <strong>عملات إضافية +40%${windmillNote}</strong> ونقاط خبرة XP!</p>
      <div class="card-stack">
        ${state.orders
          .map((ord) => {
            const reqHtml = Object.entries(ord.requirements)
              .map(([id, qty]) => {
                const info = HF.Data.getItemInfo(id);
                const have = state.barn[id] || 0;
                const ok = have >= qty;
                return `
                  <span class="order-req ${ok ? 'ok' : 'missing'}">
                    <span class="inline-art">${HF.Art.getItemSvg(id)}</span>
                    ${info ? info.name : id}: ${have}/${qty}
                  </span>`;
              })
              .join('');

            const ready = Object.entries(ord.requirements).every(([id, qty]) => (state.barn[id] || 0) >= qty);

            return `
              <div class="list-card order-card ${ready ? 'order-ready' : ''}">
                <div class="list-card-main">
                  <div class="list-card-title">📦 طلب: ${ord.customer}</div>
                  <div class="order-req-list">${reqHtml}</div>
                  <div class="list-card-sub">المكافأة: <strong>+${ord.rewardCoins} 🪙</strong> و <strong>+${ord.rewardXp} XP</strong></div>
                </div>
                <div class="list-card-action btn-row">
                  <button type="button" class="btn btn-sm ${ready ? 'btn-gold' : 'btn-muted'}" data-fulfill-order="${ord.id}">توصيل</button>
                  <button type="button" class="btn btn-xs btn-secondary" data-refresh-order="${ord.id}">تبديل</button>
                </div>
              </div>`;
          })
          .join('')}
      </div>`;
  }

  function buildQuestsHtml(state) {
    return `
      <div class="card-stack">
        ${HF.Data.QUESTS.map((q) => {
          const claimed = Boolean(state.claimedQuests[q.id]);
          const progress = Math.min(q.target, state.stats[q.statKey] || 0);
          const ready = !claimed && progress >= q.target;
          return `
            <div class="list-card ${claimed ? 'quest-done' : ''}">
              <div class="list-card-main">
                <div class="list-card-title">${q.title} (${progress}/${q.target})</div>
                <div class="list-card-sub">${q.description}</div>
                <div class="list-card-sub">المكافأة: +${q.rewardCoins} 🪙 · +${q.rewardGems || 0} 💎 · +${q.rewardXp} XP</div>
              </div>
              <div class="list-card-action">
                ${
                  claimed
                    ? '<span class="tag-done">مكتملة ✓</span>'
                    : `<button type="button" class="btn btn-sm ${ready ? 'btn-gold' : 'btn-muted'}" data-claim-quest="${q.id}">استلام</button>`
                }
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function buildNeighborsHtml(state) {
    const now = Date.now();
    const cd = HF.Data.GAME_CONFIG.NEIGHBOR_COOLDOWN_MS;
    return `
      <p class="barn-summary">تذكّر متعة المزرعة السعيدة! زُر جيرانك لتساعدهم بسقي محاصيلهم وتكسب عملات، أو اخطف محصولاً ناضجاً قبل أن ينتبهوا 😜</p>
      <div class="card-stack">
        ${HF.Data.NEIGHBORS.map((n) => {
          const entry = state.neighborCooldowns[n.id] || { helpAt: 0, stealAt: 0 };
          const helpWait = Math.max(0, Math.ceil((cd - (now - entry.helpAt)) / 1000));
          const stealWait = Math.max(0, Math.ceil((cd - (now - entry.stealAt)) / 1000));
          const stealInfo = HF.Data.getItemInfo(n.stealItem);
          return `
            <div class="list-card">
              <div class="list-card-art"><span class="big-emoji">${n.avatar}</span></div>
              <div class="list-card-main">
                <div class="list-card-title">${n.name} <span class="qty-pill">مستوى ${n.level}</span></div>
                <div class="list-card-sub">تخصّص المزرعة: ${stealInfo ? stealInfo.name : n.stealItem}</div>
              </div>
              <div class="list-card-action btn-row">
                <button type="button" class="btn btn-xs ${helpWait === 0 ? 'btn-primary' : 'btn-muted'}" data-visit-neighbor="${n.id}" data-visit-mode="help">
                  ${helpWait === 0 ? '🤝 مساعدة (+18🪙)' : `⏳ ${formatDuration(helpWait)}`}
                </button>
                <button type="button" class="btn btn-xs ${stealWait === 0 ? 'btn-gold' : 'btn-muted'}" data-visit-neighbor="${n.id}" data-visit-mode="steal">
                  ${stealWait === 0 ? `😜 خطف ×${n.stealQty}` : `⏳ ${formatDuration(stealWait)}`}
                </button>
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function buildDailyHtml(state) {
    const canClaim = HF.State.canClaimDailyReward(state);
    const currentStreak = state.daily.streak || 0;
    const nextDay = (currentStreak % HF.Data.DAILY_REWARDS.length) + 1;

    return `
      <p class="barn-summary">ادخل كل يوم لتحصل على عملات وجواهر وأسمدة مجانية!</p>
      <div class="card-stack">
        ${HF.Data.DAILY_REWARDS.map((r) => {
          const isNext = canClaim && r.day === nextDay;
          const isDone = !canClaim && r.day <= currentStreak;
          return `
            <div class="list-card ${isNext ? 'order-ready' : ''} ${isDone ? 'quest-done' : ''}">
              <div class="list-card-main">
                <div class="list-card-title">اليوم ${r.day}</div>
                <div class="list-card-sub">${r.label}</div>
              </div>
              <div class="list-card-action">
                ${
                  isNext
                    ? '<button type="button" class="btn btn-sm btn-gold pulse" data-claim-daily="1">استلام الآن 🎁</button>'
                    : isDone
                      ? '<span class="tag-done">تم الاستلام ✓</span>'
                      : '<span class="tag-locked">قادم</span>'
                }
              </div>
            </div>`;
        }).join('')}
      </div>`;
  }

  function buildSettingsHtml(state) {
    const soundOn = state.settings.soundEnabled !== false;
    const hapticsOn = state.settings.hapticsEnabled !== false;
    return `
      <div class="settings-panel">
        <div class="setting-row">
          <span>المؤثرات الصوتية</span>
          <button type="button" class="btn btn-sm ${soundOn ? 'btn-primary' : 'btn-secondary'}" data-toggle-setting="soundEnabled">
            ${soundOn ? 'مفعّلة 🔊' : 'صامت 🔇'}
          </button>
        </div>
        <div class="setting-row">
          <span>اهتزاز اللمس (للجوال)</span>
          <button type="button" class="btn btn-sm ${hapticsOn ? 'btn-primary' : 'btn-secondary'}" data-toggle-setting="hapticsEnabled">
            ${hapticsOn ? 'مفعّل 📳' : 'معطّل'}
          </button>
        </div>
        <hr class="divider"/>
        <div class="setting-stats">
          <div>إجمالي المحاصيل المحصودة: <strong>${state.stats.harvestedCount}</strong></div>
          <div>الأعشاب والآفات المُنظّفة: <strong>${state.stats.cleanedCount}</strong></div>
          <div>الطلبات المنجزة: <strong>${state.stats.ordersCompletedCount}</strong></div>
          <div>زيارات الجيران: <strong>${state.stats.neighborVisitsCount}</strong></div>
          <div>إجمالي الأرباح: <strong>${state.stats.totalCoinsEarned} 🪙</strong></div>
        </div>
        <hr class="divider"/>
        <div class="btn-row">
          <button type="button" class="btn btn-sm btn-secondary" data-export-save="1">تصدير الحفظ (JSON)</button>
          <button type="button" class="btn btn-sm btn-primary" data-import-save="1">استعادة حفظ (JSON)</button>
          <input type="file" id="import-save-input" accept="application/json,.json" hidden />
          <button type="button" class="btn btn-sm btn-danger" data-reset-game="1">بدء مزرعة جديدة</button>
        </div>
      </div>`;
  }

  function renderAll(state) {
    renderHud(state);
    renderScenicDecorations(state);
    renderFarmGrid(state);
    renderOrchard(state);
    renderPasture(state);
    renderDockAndSelectors(state);
    if (activeModal) {
      renderModalContent(state);
    }
  }

  function spawnBurst(x, y, color, count) {
    const layer = document.getElementById('ghost-layer');
    if (!layer || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const n = Math.min(28, Math.max(4, count || 12));
    const col = color || '#ffe066';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'fx-particle';
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
      const dist = 22 + Math.random() * 34;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 14;
      const size = 4 + Math.random() * 4;
      p.style.left = x + 'px';
      p.style.top = y + 'px';
      p.style.width = size + 'px';
      p.style.height = size + 'px';
      p.style.background = col;
      p.style.setProperty('--fx-dx', dx.toFixed(1) + 'px');
      p.style.setProperty('--fx-dy', dy.toFixed(1) + 'px');
      frag.appendChild(p);
      window.setTimeout(() => p.remove(), 760);
    }
    layer.appendChild(frag);
  }

  function spawnFloatingText(x, y, text, color) {
    const layer = document.getElementById('ghost-layer');
    if (!layer || !text || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const el = document.createElement('div');
    el.className = 'fx-float-text';
    el.textContent = text;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    if (color) el.style.color = color;
    layer.appendChild(el);
    window.setTimeout(() => el.remove(), 1280);
  }

  HF.UI = {
    cacheElements,
    renderAll,
    renderModalContent,
    updateTimersOnly,
    showToast,
    showPlotPopup,
    spawnBurst,
    spawnFloatingText,
    openModal,
    closeModal,
    getActiveModal,
  };
})(window.HappyFarm = window.HappyFarm || {});
