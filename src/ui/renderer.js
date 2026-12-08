/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — UI Renderer & Modal Views (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Renders HUD, the isometric farm scene (land, placed fields, buildings,
 *   trees, animals, decorations), the field menu, seed sheet, and Modals (Shop, Barn, Kitchen/Machines, Orders, Quests, Neighbors,
 *   Daily Gift, Settings).
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const els = {};
  let activeModal = null;
  let toastTimeout = null;
  const htmlCache = new WeakMap();

  // Isometric projection (world pixels). Input uses the same numbers to hit-test.
  const ISO = { TW: 104, TH: 52, OX: 550, OY: 300, W: 1100, H: 880 };

  function tileCenter(gx, gy) {
    return {
      x: ISO.OX + (gx - gy) * (ISO.TW / 2),
      y: ISO.OY + (gx + gy + 1) * (ISO.TH / 2),
    };
  }

  function worldToTile(x, y) {
    const a = (x - ISO.OX) / (ISO.TW / 2);
    const b = (y - ISO.OY) / (ISO.TH / 2);
    return { gx: Math.floor((b + a) / 2), gy: Math.floor((b - a) / 2) };
  }

  /** Rewrites an element only when its content changed (keeps taps reliable). */
  function setHtml(el, html) {
    if (!el || htmlCache.get(el) === html) return;
    htmlCache.set(el, html);
    el.innerHTML = html;
  }

  function cacheElements() {
    const byId = (id) => document.getElementById(id);
    els.levelBadge = byId('hud-level');
    els.xpFill = byId('hud-xp-fill');
    els.xpText = byId('hud-xp-text');
    els.coins = byId('hud-coins');
    els.gems = byId('hud-gems');
    els.dailyBadge = byId('badge-daily');
    els.ordersBadge = byId('badge-orders');
    els.questsBadge = byId('badge-quests');
    els.barnBadge = byId('badge-barn');
    els.kitchenBadge = byId('badge-kitchen');

    els.viewport = byId('viewport');
    els.world = byId('world');
    els.land = byId('land-layer');
    els.fields = byId('field-layer');
    els.objects = byId('object-layer');
    els.fx = byId('fx-layer');
    els.ghost = byId('ghost');

    els.modeBar = byId('mode-bar');
    els.modeText = byId('mode-text');
    els.fieldMenu = byId('field-menu');
    els.seedSheet = byId('seed-sheet');
    els.seedList = byId('seed-list');

    els.modalBackdrop = byId('modal-backdrop');
    els.modalTitle = byId('modal-title');
    els.modalBody = byId('modal-body');
    els.toast = byId('toast-banner');

    document.querySelectorAll('[data-icon]').forEach((el) => {
      el.innerHTML = HF.Art.getIcon(el.dataset.icon);
    });
    renderLand();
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

  function showPlotPopup(plotId, text, type) {
    const plot = HF.App.getState().plots.find((p) => p.id === plotId);
    if (!plot || !text) return;
    const c = tileCenter(plot.gx, plot.gy);
    const pop = document.createElement('div');
    pop.className = 'plot-popup ' + (type || '');
    pop.textContent = text;
    pop.style.left = `${c.x}px`;
    pop.style.top = `${c.y - 30}px`;
    els.fx.appendChild(pop);
    setTimeout(() => pop.remove(), 1000);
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
    els.coins.textContent = state.coins.toLocaleString('en-US');
    els.gems.textContent = state.gems.toLocaleString('en-US');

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

  // ===================== FARM SCENE =====================

  function renderLand() {
    const size = HF.Data.GAME_CONFIG.LAND_SIZE;
    const pt = (gx, gy) => `${ISO.OX + (gx - gy) * (ISO.TW / 2)},${ISO.OY + (gx + gy) * (ISO.TH / 2)}`;
    let tiles = '';
    for (let gx = 0; gx < size; gx++) {
      for (let gy = 0; gy < size; gy++) {
        tiles += `<polygon points="${pt(gx, gy)} ${pt(gx + 1, gy)} ${pt(gx + 1, gy + 1)} ${pt(gx, gy + 1)}" fill="${(gx + gy) % 2 ? '#86c94f' : '#8fd157'}"/>`;
      }
    }
    const [top, right, bottom, left] = [pt(0, 0), pt(size, 0), pt(size, size), pt(0, size)];
    const down = (p) => p.split(',').map((n, i) => Number(n) + (i ? 22 : 0)).join(',');
    els.land.innerHTML = `
      <svg viewBox="0 0 ${ISO.W} ${ISO.H}" width="${ISO.W}" height="${ISO.H}">
        <polygon points="${left} ${bottom} ${down(bottom)} ${down(left)}" fill="#a86b3a"/>
        <polygon points="${bottom} ${right} ${down(right)} ${down(bottom)}" fill="#86512a"/>
        ${tiles}
        <polygon points="${top} ${right} ${bottom} ${left}" fill="none" stroke="#5f9c33" stroke-width="3"/>
      </svg>`;
  }

  function fieldSvg(plot) {
    const soil = plot.watered ? '#6a3f1f' : '#99622f';
    const furrows = [-2, -1, 0, 1, 2]
      .map((i) => `<path d="M${52 + i * 15 - 22} ${26 + i * 7.5 + 11}L${52 + i * 15 + 22} ${26 + i * 7.5 - 11}"/>`)
      .join('');
    return `
      <svg viewBox="0 0 104 52" width="104" height="52">
        <polygon points="52,2 100,26 52,50 4,26" fill="${soil}" stroke="${plot.status === 'ready' ? '#ffd83d' : '#5a3515'}" stroke-width="${plot.status === 'ready' ? 4 : 2}"/>
        <g stroke="#000" stroke-opacity="0.22" stroke-width="3" stroke-linecap="round">${furrows}</g>
      </svg>`;
  }

  function renderFields(state) {
    const { CROPS } = HF.Data;
    // Back-to-front so front plants overlap the ones behind them.
    const sorted = [...state.plots].sort((a, b) => a.gx + a.gy - (b.gx + b.gy));
    const html = sorted
      .map((plot) => {
        const c = tileCenter(plot.gx, plot.gy);
        const crop = plot.cropId && CROPS[plot.cropId];
        let plants = '';
        let extra = '';
        if (crop) {
          const ready = plot.status === 'ready';
          const ratio = Math.min(1, (plot.progressSec || 0) / crop.growSeconds);
          const art = HF.Art.getPlotPlantSvg(plot.cropId, ratio, ready);
          plants = [[0, -9], [-23, 2], [23, 2], [0, 14]]
            .map(([dx, dy]) => `<span class="plant" style="left:${52 + dx}px;top:${26 + dy}px">${art}</span>`)
            .join('');
          if (!ready) extra += `<span class="field-progress"><i style="width:${Math.round(ratio * 100)}%"></i></span>`;
          if (plot.issue) {
            extra += `<span class="field-alert">${HF.Art.getIcon(plot.issue)}${plot.issue === 'bug' ? 'آفة' : 'عشب'}</span>`;
          }
        }
        return `<div class="field ${plot.status}" data-field="${plot.id}" style="left:${c.x - 52}px;top:${c.y - 26}px">${fieldSvg(plot)}${plants}${extra}</div>`;
      })
      .join('');
    setHtml(els.fields, html);
  }

  const BUILDING_SPOTS = [
    { id: 'barn', modal: 'barn', name: 'الحظيرة', x: 285, y: 395 },
    { id: 'shop', modal: 'shop', name: 'المتجر', x: 430, y: 322 },
    { id: 'factory', modal: 'kitchen', name: 'المصانع', x: 670, y: 322 },
    { id: 'orders', modal: 'orders', name: 'الطلبات', x: 815, y: 395 },
    { id: 'neighbors', modal: 'neighbors', name: 'الجيران', x: 950, y: 466 },
  ];
  const DECOR_SPOTS = { scarecrow: [150, 470], well: [550, 285], windmill: [70, 560], doghouse: [1035, 555] };

  const at = (x, y) => `left:${x}px;top:${y}px;z-index:${Math.round(y)}`;

  function renderObjects(state) {
    const { TREES, ANIMALS, DECORATIONS } = HF.Data;
    let html = BUILDING_SPOTS.map((b) => `
      <button type="button" class="obj building" data-open-modal="${b.modal}" style="${at(b.x, b.y)}">
        ${HF.Art.getBuildingSvg(b.id)}<span class="obj-label">${b.name}</span>
      </button>`).join('');

    html += Object.keys(DECOR_SPOTS)
      .filter((id) => state.decorations[id])
      .map((id) => `<div class="obj decor" title="${DECORATIONS[id].name}" style="${at(...DECOR_SPOTS[id])}">${HF.Art.getItemSvg(id)}</div>`)
      .join('');

    html += state.trees
      .map((tree, i) => {
        if (!TREES[tree.typeId]) return '';
        const x = 150 + i * 66;
        const ready = tree.status === 'ready';
        return `<button type="button" class="obj tree" data-thing="tree:${tree.uid}" aria-label="${TREES[tree.typeId].name}" style="${at(x, 590 + (x - 134) / 2)}">
          ${HF.Art.getTreeImage(tree.typeId, ready ? 1 : (tree.progressSec || 0) / TREES[tree.typeId].produceSeconds)}${ready ? '<span class="bubble">جاهز</span>' : ''}</button>`;
      })
      .join('');

    html += state.animals
      .map((animal, i) => {
        const def = ANIMALS[animal.typeId];
        if (!def) return '';
        const x = 955 - i * 56;
        const note = animal.status === 'ready' ? 'جاهز' : animal.status === 'hungry' ? 'جائع' : '';
        return `<button type="button" class="obj animal" data-thing="animal:${animal.uid}" aria-label="${def.name}" style="${at(x, 565 + (966 - x) / 2 + (i % 2) * 34)}">
          ${HF.Art.getAnimalImage(animal.typeId, animal.status === 'ready')}${note ? `<span class="bubble ${animal.status}">${note}</span>` : ''}</button>`;
      })
      .join('');

    setHtml(els.objects, html);
  }

  function showGhost(tile, valid) {
    if (!tile) {
      els.ghost.hidden = true;
      return;
    }
    const c = tileCenter(tile.gx, tile.gy);
    els.ghost.hidden = false;
    els.ghost.className = valid ? '' : 'bad';
    els.ghost.style.left = `${c.x - 52}px`;
    els.ghost.style.top = `${c.y - 26}px`;
  }

  // ===================== MODE BAR / FIELD MENU / SEEDS =====================

  function setModeBar(text) {
    els.modeBar.hidden = !text;
    els.modeText.textContent = text || '';
    document.body.classList.toggle('has-mode', Boolean(text));
  }

  const menuButton = (action, icon, label, sub, disabled) => `
    <button type="button" class="menu-btn" data-menu-action="${action}" ${disabled ? 'disabled' : ''}>
      <span class="menu-icon">${HF.Art.getIcon(icon)}</span><b>${label}</b><small>${sub || ''}</small>
    </button>`;

  /** Small panel for a planted field, a tree or an animal. */
  function buildMenu(state, target) {
    const { CROPS, TREES, ANIMALS, PRODUCTS } = HF.Data;
    if (target.kind === 'field') {
      const plot = state.plots.find((p) => p.id === target.id);
      if (!plot || !plot.cropId) return null;
      const crop = CROPS[plot.cropId];
      if (plot.status === 'ready') {
        return { title: `${crop.name} - ناضج`, body: menuButton('harvest', 'harvest', 'حصاد', `+${crop.harvestYield}`) };
      }
      const normal = state.fertilizers.normal || 0;
      const sup = state.fertilizers.super || 0;
      return {
        title: `${crop.name} - باقي ${formatDuration(HF.State.getPlotRemainingSeconds(plot))}`,
        body:
          (plot.issue ? menuButton('clean', 'clean', 'تنظيف', '+4') : '') +
          menuButton('water', 'water', 'سقي', plot.watered ? 'مسقي' : '×2', plot.watered) +
          menuButton('fert-normal', 'fert', 'سماد', `×${normal}`) +
          menuButton('fert-super', 'superfert', 'خارق', `×${sup}`) +
          menuButton('harvest', 'harvest', 'حصاد', 'لم ينضج', true),
      };
    }
    if (target.kind === 'tree') {
      const tree = state.trees.find((t) => t.uid === target.id);
      const def = tree && TREES[tree.typeId];
      if (!def) return null;
      const ready = tree.status === 'ready';
      const rem = formatDuration(def.produceSeconds - (tree.progressSec || 0));
      return {
        title: def.name,
        body: menuButton('tree', 'harvest', 'قطف', ready ? PRODUCTS[def.productId].name : rem, !ready),
      };
    }
    const animal = state.animals.find((a) => a.uid === target.id);
    const def = animal && ANIMALS[animal.typeId];
    if (!def) return null;
    if (animal.status === 'hungry') {
      return { title: def.name, body: menuButton('feed', 'fert', 'أطعم', `${def.feedAmount} ${CROPS[def.feedCropId].name}`) };
    }
    const ready = animal.status === 'ready';
    const rem = formatDuration(def.produceSeconds - (animal.progressSec || 0));
    return {
      title: def.name,
      body: menuButton('collect', 'harvest', 'اجمع', ready ? PRODUCTS[def.productId].name : rem, !ready),
    };
  }

  /** @returns {boolean} false when the target no longer needs a menu */
  function showFieldMenu(state, target, point) {
    const menu = buildMenu(state, target);
    if (!menu) {
      hideFieldMenu();
      return false;
    }
    const el = els.fieldMenu;
    setHtml(el, `<div class="menu-title">${menu.title}</div><div class="menu-row">${menu.body}</div>`);
    el.hidden = false;
    if (point) {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      el.style.left = `${Math.max(6, Math.min(window.innerWidth - w - 6, point.x - w / 2))}px`;
      el.style.top = `${Math.max(70, Math.min(window.innerHeight - h - 90, point.y - h - 24))}px`;
    }
    return true;
  }

  function hideFieldMenu() {
    els.fieldMenu.hidden = true;
  }

  function showSeedSheet(state) {
    els.seedList.innerHTML = Object.values(HF.Data.CROPS)
      .map((crop) => {
        const locked = state.level < crop.unlockLevel;
        return `
          <button type="button" class="seed-card ${state.ui.selectedSeedId === crop.id ? 'selected' : ''}" data-seed="${crop.id}" ${locked ? 'disabled' : ''}>
            <span class="seed-art">${HF.Art.getItemSvg(crop.id)}</span>
            <b>${crop.name}</b>
            <small>${locked ? `مستوى ${crop.unlockLevel}` : `<span class="mini-coin">${HF.Art.getIcon('coin')}</span>${crop.seedCost} · ${formatDuration(crop.growSeconds)}`}</small>
          </button>`;
      })
      .join('');
    els.seedSheet.hidden = false;
  }

  function hideSeedSheet() {
    els.seedSheet.hidden = true;
  }

  function updateTimersOnly(state) {
    renderFields(state);
    renderObjects(state);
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
    htmlCache.delete(els.modalBody);
    els.modalBackdrop.hidden = true;
  }

  function getActiveModal() {
    return activeModal;
  }

  function renderModalContent(state) {
    if (!activeModal) return;

    switch (activeModal) {
      case 'shop':
        els.modalTitle.textContent = 'متجر المزرعة الشامل';
        setHtml(els.modalBody, buildShopHtml(state));
        break;
      case 'barn':
        els.modalTitle.textContent = 'الحظيرة والمستودع';
        setHtml(els.modalBody, buildBarnHtml(state));
        break;
      case 'kitchen':
        els.modalTitle.textContent = 'المخبز ومصانع الإنتاج';
        setHtml(els.modalBody, buildKitchenHtml(state));
        break;
      case 'orders':
        els.modalTitle.textContent = 'لوحة الطلبات والتوصيل';
        setHtml(els.modalBody, buildOrdersHtml(state));
        break;
      case 'quests':
        els.modalTitle.textContent = 'مهام المزارع';
        setHtml(els.modalBody, buildQuestsHtml(state));
        break;
      case 'neighbors':
        els.modalTitle.textContent = 'زيارة مزارع الجيران';
        setHtml(els.modalBody, buildNeighborsHtml(state));
        break;
      case 'daily':
        els.modalTitle.textContent = 'الهدية اليومية';
        setHtml(els.modalBody, buildDailyHtml(state));
        break;
      case 'settings':
        els.modalTitle.textContent = 'الإعدادات والنسخ الاحتياطي';
        setHtml(els.modalBody, buildSettingsHtml(state));
        break;
      default:
        break;
    }
  }

  function buildShopHtml(state) {
    const { CROPS, ANIMALS, TREES, FERTILIZERS, DECORATIONS, PRODUCTS, GAME_CONFIG } = HF.Data;

    const fertHtml = Object.values(FERTILIZERS)
      .map((f) => `
        <div class="list-card">
          <div class="list-card-art">${HF.Art.getIcon(f.id === 'super' ? 'superfert' : 'fert')}</div>
          <div class="list-card-main">
            <div class="list-card-title">${f.name} <span class="qty-pill">لديك ×${state.fertilizers[f.id] || 0}</span></div>
            <div class="list-card-sub">${f.description}</div>
          </div>
          <div class="list-card-action">
            <button type="button" class="btn btn-sm btn-primary" data-buy-fert="${f.id}">
              ${f.coinCost > 0 ? `شراء ${f.coinCost} 🪙` : `شراء ${f.gemCost} 💎`}
            </button>
          </div>
        </div>`)
      .join('');

    const treesHtml = Object.values(TREES)
      .map((t) => {
        const locked = state.level < t.unlockLevel;
        const prod = PRODUCTS[t.productId];
        const full = state.trees.length >= GAME_CONFIG.MAX_TREES;
        return `
          <div class="list-card ${locked ? 'locked' : ''}">
            <div class="list-card-art">${HF.Art.getItemSvg(t.id)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${t.name}</div>
              <div class="list-card-sub">تُنتج ${t.yieldAmount}× ${prod.name} (${prod.sellPrice}🪙 للواحدة) كل ${formatDuration(t.produceSeconds)}</div>
            </div>
            <div class="list-card-action">
              ${
                locked
                  ? `<span class="tag-locked">مستوى ${t.unlockLevel}</span>`
                  : `<button type="button" class="btn btn-sm ${state.coins >= t.cost && !full ? 'btn-primary' : 'btn-muted'}" data-buy-tree="${t.id}">غرس ${t.cost} 🪙</button>`
              }
            </div>
          </div>`;
      })
      .join('');

    const animalsHtml = Object.values(ANIMALS)
      .map((ani) => {
        const locked = state.level < ani.unlockLevel;
        const canAfford = state.coins >= ani.cost;
        const full = state.animals.length >= GAME_CONFIG.MAX_ANIMALS;
        const feedCrop = CROPS[ani.feedCropId];
        const prod = PRODUCTS[ani.productId];
        return `
          <div class="list-card ${locked ? 'locked' : ''}">
            <div class="list-card-art">${HF.Art.getItemSvg(ani.id)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${ani.name}</div>
              <div class="list-card-sub">تأكل: ${feedCrop.name} · تُنتج: ${prod.name} (${prod.sellPrice}🪙) كل ${formatDuration(ani.produceSeconds)}</div>
            </div>
            <div class="list-card-action">
              ${
                locked
                  ? `<span class="tag-locked">مستوى ${ani.unlockLevel}</span>`
                  : `<button type="button" class="btn btn-sm ${canAfford && !full ? 'btn-primary' : 'btn-muted'}" data-buy-animal="${ani.id}">شراء ${ani.cost} 🪙</button>`
              }
            </div>
          </div>`;
      })
      .join('');

    const decoHtml = Object.values(DECORATIONS)
      .map((d) => {
        const owned = Boolean(state.decorations && state.decorations[d.id]);
        const locked = state.level < d.unlockLevel;
        return `
          <div class="list-card ${locked ? 'locked' : ''}">
            <div class="list-card-art">${HF.Art.getItemSvg(d.id)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${d.name}</div>
              <div class="list-card-sub">${d.perkText}</div>
            </div>
            <div class="list-card-action">
              ${
                owned
                  ? '<span class="tag-done">مُثبّت ✓</span>'
                  : locked
                    ? `<span class="tag-locked">مستوى ${d.unlockLevel}</span>`
                    : `<button type="button" class="btn btn-sm btn-gold" data-buy-deco="${d.id}">${d.cost} ${d.currency === 'gems' ? '💎' : '🪙'}</button>`
              }
            </div>
          </div>`;
      })
      .join('');

    const cropsHtml = Object.values(CROPS)
      .map((crop) => {
        const locked = state.level < crop.unlockLevel;
        const profit = crop.harvestYield * crop.sellPrice - crop.seedCost;
        return `
          <div class="list-card ${locked ? 'locked' : ''}">
            <div class="list-card-art">${HF.Art.getItemSvg(crop.id)}</div>
            <div class="list-card-main">
              <div class="list-card-title">${crop.name}</div>
              <div class="list-card-sub">التكلفة: ${crop.seedCost}🪙 · الحصاد: ${crop.harvestYield}× · الربح: +${profit}🪙 · النمو: ${formatDuration(crop.growSeconds)}</div>
            </div>
            <div class="list-card-action">
              ${
                locked
                  ? `<span class="tag-locked">مستوى ${crop.unlockLevel}</span>`
                  : `<button type="button" class="btn btn-sm btn-secondary" data-pick-seed-close="${crop.id}">اختر للزراعة</button>`
              }
            </div>
          </div>`;
      })
      .join('');

    return `
      <div class="modal-section">
        <h3 class="modal-section-title">🧪 الأسمدة والتسريع</h3>
        <div class="card-stack">${fertHtml}</div>
      </div>
      <div class="modal-section">
        <h3 class="modal-section-title">🌳 الأشجار المثمرة (${state.trees.length}/${GAME_CONFIG.MAX_TREES})</h3>
        <div class="card-stack">${treesHtml}</div>
      </div>
      <div class="modal-section">
        <h3 class="modal-section-title">🐄 الحيوانات (${state.animals.length}/${GAME_CONFIG.MAX_ANIMALS})</h3>
        <div class="card-stack">${animalsHtml}</div>
      </div>
      <div class="modal-section">
        <h3 class="modal-section-title">🏡 الديكورات والمباني المساعدة</h3>
        <div class="card-stack">${decoHtml}</div>
      </div>
      <div class="modal-section">
        <h3 class="modal-section-title">🌱 كتالوج البذور والمحاصيل</h3>
        <div class="card-stack">${cropsHtml}</div>
      </div>`;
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
      <div class="barn-summary">القيمة التقديرية للمخزون: <strong>${totalWorth} 🪙</strong> (لوحة الطلبات تمنحك +40% أرباح إضافية!)</div>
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
        const locked = state.level < recipe.unlockLevel;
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
    const nextDay = HF.State.getNextDailyDay(state);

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
          <button type="button" class="btn btn-sm btn-secondary" data-export-save="1">نسخ حفظ التقدم (JSON)</button>
          <label class="btn btn-sm btn-secondary">استرجاع نسخة<input type="file" accept=".json,application/json" data-import-save="1" hidden /></label>
          <button type="button" class="btn btn-sm btn-danger" data-reset-game="1">بدء مزرعة جديدة</button>
        </div>
      </div>`;
  }

  function renderAll(state) {
    renderHud(state);
    renderFields(state);
    renderObjects(state);
    if (activeModal) {
      renderModalContent(state);
    }
  }

  HF.UI = {
    cacheElements,
    renderAll,
    updateTimersOnly,
    showToast,
    showPlotPopup,
    ISO,
    worldToTile,
    tileCenter,
    showGhost,
    setModeBar,
    showFieldMenu,
    hideFieldMenu,
    showSeedSheet,
    hideSeedSheet,
    openModal,
    closeModal,
    getActiveModal,
  };
})(window.HappyFarm = window.HappyFarm || {});
