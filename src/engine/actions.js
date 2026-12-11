/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Gameplay Actions & Rules Engine (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Pure rule validation & state mutation functions returning:
 *   `{ ok: boolean, message?: string, effect?: object }`
 * - Includes crops, weed/bug cleaning, fertilizers, gem instant-finish,
 *   permanent orchard trees, animals, kitchen crafting, decorations,
 *   daily login streak rewards, and neighbor farm visits!
 * ============================================================================
 */
(function (HF) {
  'use strict';

  function fail(message, state) {
    HF.Audio.play('error', state && state.settings);
    return { ok: false, message };
  }

  function addToBarn(state, itemId, qty) {
    state.barn[itemId] = (state.barn[itemId] || 0) + qty;
  }

  function removeFromBarn(state, itemId, qty) {
    const current = state.barn[itemId] || 0;
    if (current < qty) return false;
    const next = current - qty;
    if (next <= 0) delete state.barn[itemId];
    else state.barn[itemId] = next;
    return true;
  }

  function interactWithPlot(state, plotIndex, tool, silentIfNoop) {
    const plot = state.plots[plotIndex];
    if (!plot) return { ok: false };

    if (!plot.unlocked) {
      if (silentIfNoop) return { ok: false };
      return unlockPlot(state, plotIndex);
    }

    let resolvedTool = tool || state.ui.activeTool || 'smart';
    if (resolvedTool === 'smart') {
      if (plot.status === 'empty') resolvedTool = 'plow';
      else if (plot.status === 'plowed') resolvedTool = 'seed';
      else if (plot.status === 'ready') resolvedTool = 'harvest';
      else if (HF.Data.GAME_CONFIG.ENABLE_WEEDS_AND_WATER && plot.status === 'growing' && plot.issue) resolvedTool = 'clean';
      else if (HF.Data.GAME_CONFIG.ENABLE_WEEDS_AND_WATER && plot.status === 'growing' && !plot.watered) resolvedTool = 'water';
      else return { ok: false };
    }

    switch (resolvedTool) {
      case 'plow': {
        if (plot.status !== 'empty') {
          return silentIfNoop ? { ok: false } : fail('هذه القطعة محروثة أو مزروعة بالفعل.', state);
        }
        const plowCost = HF.Data.GAME_CONFIG.DEV_MODE ? 0 : (HF.Data.GAME_CONFIG.PLOW_COST || 0);
        if (plowCost > 0 && state.coins < plowCost) {
          return silentIfNoop ? { ok: false } : fail(`تحتاج ${plowCost} عملة لحرث قطعة تربة جديدة.`, state);
        }
        if (plowCost > 0) state.coins -= plowCost;
        plot.status = 'plowed';
        plot.cropId = null;
        plot.watered = false;
        plot.issue = null;
        plot.issueChecked = true;
        plot.progressSec = 0;
        state.stats.plowedCount += 1;
        HF.Audio.play('plow', state.settings);
        return { ok: true, effect: { type: 'plow', plotIndex, label: plowCost > 0 ? `تم الحرث -${plowCost}🪙` : 'تم الحرث' } };
      }

      case 'seed': {
        if (plot.status !== 'plowed') {
          return silentIfNoop ? { ok: false } : fail('احرث الأرض أولاً قبل الزراعة!', state);
        }
        const seedId = state.ui.selectedSeedId || 'clover';
        const crop = HF.Data.CROPS[seedId];
        if (!crop) return { ok: false };
        if (!HF.Data.isUnlocked(state, crop.unlockLevel)) {
          return silentIfNoop ? { ok: false } : fail(`تحتاج المستوى ${crop.unlockLevel} لزراعة ${crop.name}.`, state);
        }

        let cost = crop.seedCost;
        const hasAnyAssets =
          state.coins >= cost ||
          Object.keys(state.barn).length > 0 ||
          state.plots.some((p) => p.status === 'growing' || p.status === 'ready');
        if (seedId === 'wheat' && state.coins < cost && !hasAnyAssets) {
          cost = 0;
        }
        if (state.coins < cost) {
          return silentIfNoop ? { ok: false } : fail(`لا توجد عملات كافية (${cost} عملة مطلوبة).`, state);
        }

        state.coins -= cost;
        plot.status = 'growing';
        plot.cropId = seedId;
        plot.watered = false;
        plot.issue = null;
        plot.issueChecked = false;
        plot.progressSec = 0;
        state.stats.plantedCount += 1;
        HF.Audio.play('plant', state.settings);
        return {
          ok: true,
          effect: {
            type: 'plant',
            plotIndex,
            x: plot.x,
            y: plot.y,
            burstColor: '#86efac',
            burstCount: 8,
            floatText: cost > 0 ? `-${cost} 🪙` : `🌱 ${crop.name}`,
            floatColor: cost > 0 ? '#fca5a5' : '#bbf7d0',
            label: cost > 0 ? `-${cost} 🪙` : 'بذرة مجانية!',
          },
        };
      }

      case 'water': {
        if (plot.status !== 'growing') {
          return silentIfNoop ? { ok: false } : fail('السقاية متاحة للمحاصيل التي تنمو فقط.', state);
        }
        if (plot.watered) return { ok: false };
        plot.watered = true;
        state.stats.wateredCount += 1;
        let bonusXp = 0;
        if (state.decorations && state.decorations.well) {
          bonusXp = 2;
          HF.State.addXp(state, bonusXp);
        }
        HF.Audio.play('water', state.settings);
        return {
          ok: true,
          effect: {
            type: 'water',
            plotIndex,
            label: bonusXp ? `سرعة ×2 💧 +${bonusXp}XP` : 'سرعة ×2 💧',
          },
        };
      }

      case 'clean': {
        if (plot.status !== 'growing' || !plot.issue) {
          return silentIfNoop ? { ok: false } : fail('لا توجد أعشاب أو آفات في هذه القطعة.', state);
        }
        const wasBug = plot.issue === 'bug';
        plot.issue = null;
        state.coins += 4;
        state.stats.cleanedCount += 1;
        state.stats.totalCoinsEarned += 4;
        const xpRes = HF.State.addXp(state, 3);
        HF.Audio.play(xpRes.leveledUp ? 'levelup' : 'plant', state.settings);
        return {
          ok: true,
          effect: {
            type: 'clean',
            plotIndex,
            label: (wasBug ? '🐛 تمت الإزالة' : '🌿 نُظّفت') + ' +4🪙 +3XP',
            leveledUp: xpRes.leveledUp,
            newLevel: xpRes.newLevel,
          },
        };
      }

      case 'fertilizer': {
        if (plot.status !== 'growing' || !plot.cropId) {
          return silentIfNoop ? { ok: false } : fail('سماد التربة يُستخدم للمحاصيل التي تنمو فقط.', state);
        }
        const fertType = state.ui.selectedFertId || 'normal';
        const fertDef = HF.Data.FERTILIZERS[fertType];
        if (!fertDef || fertDef.target !== 'crop') {
          return silentIfNoop ? { ok: false } : fail('هذا العنصر خاص بالأشجار فقط، استخدم سماد التربة للمحاصيل.', state);
        }
        const count = state.fertilizers[fertType] || 0;
        if (count <= 0) {
          return silentIfNoop ? { ok: false } : fail('نفد هذا السماد! اشترِ المزيد من المتجر.', state);
        }
        const crop = HF.Data.CROPS[plot.cropId];
        if (!crop) return { ok: false };

        state.fertilizers[fertType] -= 1;
        state.stats.fertilizedCount += 1;

        if (fertDef.boostRatio >= 1) {
          plot.progressSec = crop.growSeconds;
          plot.status = 'ready';
          plot.issue = null;
          HF.Audio.play('harvest', state.settings);
          return {
            ok: true,
            effect: {
              type: 'fertilizer',
              plotIndex,
              x: plot.x,
              y: plot.y,
              burstColor: '#fde047',
              burstCount: 14,
              floatText: '✨ نضج فوري 100%!',
              floatColor: '#fef08a',
              label: '✨ نضج فوري 100%!',
            },
          };
        }

        // Classic +25% of full grow duration (4 uses = 100%)
        plot.progressSec = Math.min(crop.growSeconds, (plot.progressSec || 0) + crop.growSeconds * fertDef.boostRatio);
        if (plot.progressSec >= crop.growSeconds) {
          plot.status = 'ready';
          plot.issue = null;
        }
        HF.Audio.play('plant', state.settings);
        return {
          ok: true,
          effect: {
            type: 'fertilizer',
            plotIndex,
            x: plot.x,
            y: plot.y,
            burstColor: '#86efac',
            burstCount: 10,
            floatText: plot.status === 'ready' ? '✨ 100% جاهز!' : '🧪 +25%',
            floatColor: '#bbf7d0',
            label: plot.status === 'ready' ? '✨ اكتمل النمو 100%!' : '🧪 تسريع +25%',
          },
        };
      }

      case 'harvest': {
        if (plot.status !== 'ready' || !plot.cropId) {
          return silentIfNoop ? { ok: false } : fail('المحصول لم ينضج بعد!', state);
        }
        const crop = HF.Data.CROPS[plot.cropId];
        if (!crop) return { ok: false };

        addToBarn(state, crop.id, crop.harvestYield);
        const hasDog = Boolean(state.decorations && state.decorations.doghouse);
        const extraCoins = hasDog ? 2 : 0;
        const extraXp = hasDog ? 1 : 0;
        if (extraCoins) {
          state.coins += extraCoins;
          state.stats.totalCoinsEarned += extraCoins;
        }
        const xpResult = HF.State.addXp(state, crop.xp + extraXp);
        state.stats.harvestedCount += 1;

        plot.status = 'plowed';
        plot.cropId = null;
        plot.watered = false;
        plot.issue = null;
        plot.issueChecked = false;
        plot.progressSec = 0;

        HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
        return {
          ok: true,
          effect: {
            type: 'harvest',
            plotIndex,
            x: plot.x,
            y: plot.y,
            burstColor: crop.color || '#ffe066',
            burstCount: 14,
            floatText: `+${crop.harvestYield} ${crop.name}`,
            floatColor: '#fff59d',
            label: `+${crop.harvestYield} ${crop.name} | +${crop.xp + extraXp} XP`,
            leveledUp: xpResult.leveledUp,
            newLevel: xpResult.newLevel,
          },
        };
      }

      default:
        return { ok: false };
    }
  }

  function unlockPlot(state, plotIndex) {
    const plot = state.plots[plotIndex];
    if (!plot || plot.unlocked) return { ok: false };
    const oldSize = state.farmSize || 16;
    const nextSize = oldSize + 4;
    const nextBoard = nextSize + 4;
    const cost = 500 + Math.max(0, oldSize - 16) * 120;
    if (state.coins < cost) return fail(`تحتاج ${cost} عملة لتوسعة المزرعة إلى ${nextSize}×${nextSize}.`, state);

    const oldBoard = state.boardSize || Math.round(Math.sqrt(state.plots.length));
    const nextPlots = [];
    for (let row = 0; row < nextBoard; row++) {
      for (let col = 0; col < nextBoard; col++) {
        const nextIndex = row * nextBoard + col;
        const oldIndex = row * oldBoard + col;
        const existing = state.plots[oldIndex];
        const nextPlot = existing ? Object.assign({}, existing, { index: nextIndex }) : createExpansionPlot(nextIndex);
        nextPlot.unlocked = row < nextSize && col < nextSize;
        if (!existing && nextPlot.unlocked) nextPlot.status = 'empty';
        nextPlots.push(nextPlot);
      }
    }
    state.coins -= cost;
    state.farmSize = nextSize;
    state.boardSize = nextBoard;
    state.plots = nextPlots;
    HF.Audio.play('coin', state.settings);
    return {
      ok: true,
      message: `تم توسيع المزرعة إلى ${nextSize}×${nextSize}! (+4 صفوف وأعمدة) -${cost} 🪙`,
      effect: { type: 'expansion', farmSize: nextSize, label: `توسعة ${nextSize}×${nextSize}` },
    };
  }

  /* ---- Land blocks (4x4 tiles each). Land only grows toward the bottom
         (+gx = bottom-right, +gy = bottom-left), never toward the top corner. ---- */
  function landSet(state) {
    return new Set((state.land && state.land.blocks) || []);
  }

  function getCurrentLandSideBlocks(state) {
    const start = HF.Data.GAME_CONFIG.START_BLOCKS || 4;
    const blocks = (state.land && state.land.blocks) || [];
    let maxB = start - 1;
    blocks.forEach((key) => {
      const [bx, by] = key.split(',').map(Number);
      if (Number.isFinite(bx) && bx > maxB) maxB = bx;
      if (Number.isFinite(by) && by > maxB) maxB = by;
    });
    return maxB + 1;
  }

  function getExpandableBlocks(state) {
    const max = HF.Data.GAME_CONFIG.MAX_BLOCKS_PER_SIDE;
    const side = getCurrentLandSideBlocks(state);
    if (side >= max) return [];
    // Classic Family Farm: expand BOTH bottom-right and bottom-left sides
    // completely by +4 tiles at once (16x16 -> 20x20 -> 24x24 -> 28x28 -> 32x32).
    return [{ bx: side, by: side, key: 'ring:' + (side + 1), nextSide: side + 1 }];
  }

  function getLandExpandCost(state) {
    const { START_BLOCKS, LAND_EXPAND_BASE, LAND_EXPAND_STEP } = HF.Data.GAME_CONFIG;
    const side = getCurrentLandSideBlocks(state);
    const tier = Math.max(0, side - START_BLOCKS);
    return LAND_EXPAND_BASE + tier * LAND_EXPAND_STEP * 3;
  }

  function expandLand(state) {
    const max = HF.Data.GAME_CONFIG.MAX_BLOCKS_PER_SIDE;
    const side = getCurrentLandSideBlocks(state);
    if (side >= max) {
      return fail('وصلت مزرعتك للحد الأقصى للتوسعة!', state);
    }
    const cost = getLandExpandCost(state);
    if (state.coins < cost) return fail('تحتاج ' + cost + ' عملة لتوسيع المزرعة (+4 من اليمين واليسار).', state);
    state.coins -= cost;
    const nextSide = side + 1;
    const owned = landSet(state);
    for (let by = 0; by < nextSide; by++) {
      for (let bx = 0; bx < nextSide; bx++) {
        const k = bx + ',' + by;
        if (!owned.has(k)) {
          state.land.blocks.push(k);
          owned.add(k);
        }
      }
    }
    const tiles = nextSide * HF.Data.GAME_CONFIG.BLOCK_TILES;
    HF.Audio.play('levelup', state.settings);
    return { ok: true, message: `تم توسيع المزرعة بالكامل (+4 يمين ويسار) إلى ${tiles}×${tiles}!` };
  }

  function isPointOnLand(state, gx, gy) {
    const n = HF.Data.GAME_CONFIG.BLOCK_TILES;
    if (gx < 0 || gy < 0) return false;
    return landSet(state).has(Math.floor(gx / n) + ',' + Math.floor(gy / n));
  }

  function createExpansionPlot(index) {
    return { index, unlocked: false, status: 'empty', cropId: null, watered: false, issue: null, issueChecked: false, progressSec: 0 };
  }

  function buyFertilizer(state, fertId) {
    const def = HF.Data.FERTILIZERS[fertId];
    if (!def) return fail('عنصر غير معروف.', state);
    if (def.coinCost > 0) {
      if (state.coins < def.coinCost) return fail(`تحتاج ${def.coinCost} عملة.`, state);
      state.coins -= def.coinCost;
    } else if (def.gemCost > 0) {
      if (state.gems < def.gemCost) return fail(`تحتاج ${def.gemCost} جوهرة 💎.`, state);
      state.gems -= def.gemCost;
    }
    state.fertilizers = state.fertilizers || {};
    state.fertilizers[fertId] = (state.fertilizers[fertId] || 0) + 1;
    state.supplies = state.supplies || [];
    const alreadyPlaced = state.supplies.some((s) => s.typeId === fertId);
    HF.Audio.play('coin', state.settings);
    return {
      ok: true,
      needsPlacement: !alreadyPlaced,
      message: alreadyPlaced
        ? `تم شراء +1 ${def.name} (الكمية الآن: ${state.fertilizers[fertId]})`
        : `تم شراء ${def.name}! ضعه في المكان المناسب داخل المزرعة.`,
    };
  }

  function placeSupply(state, supplyTypeId, x, y) {
    const def = HF.Data.FERTILIZERS[supplyTypeId];
    if (!def) return fail('عنصر غير معروف.', state);
    state.supplies = state.supplies || [];
    const existing = state.supplies.find((s) => s.typeId === supplyTypeId);
    if (existing) {
      existing.x = x;
      existing.y = y;
    } else {
      state.supplies.push({
        uid: 'sup_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
        typeId: supplyTypeId,
        x,
        y,
      });
    }
    state.ui.contextTarget = null;
    HF.Audio.play('tap', state.settings);
    return { ok: true, message: `تم وضع ${def.name} داخل المزرعة! اسحبه للاستخدام.` };
  }

  function applySupplyToPlot(state, supplyTypeId, plotIndex, silentIfNoop) {
    const def = HF.Data.FERTILIZERS[supplyTypeId];
    if (!def || def.target !== 'crop') {
      return silentIfNoop ? { ok: false } : fail('دلو السقاية مخصص للأشجار فقط!', state);
    }
    const prev = state.ui.selectedFertId;
    state.ui.selectedFertId = supplyTypeId;
    const res = interactWithPlot(state, plotIndex, 'fertilizer', silentIfNoop);
    state.ui.selectedFertId = prev;
    return res;
  }

  function buyTree(state, treeTypeId) {
    const def = HF.Data.TREES[treeTypeId];
    if (!def) return fail('شجرة غير معروفة.', state);
    if (!HF.Data.isUnlocked(state, def.unlockLevel)) return fail(`تُفتح عند المستوى ${def.unlockLevel}.`, state);
    const owned = state.trees.length + Object.values(state.treeInventory || {}).reduce((sum, n) => sum + n, 0);
    if (owned >= HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_TREES)) return fail('وصلت للحد الأقصى للأشجار.', state);
    if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة لشراء ${def.name}.`, state);
    state.coins -= def.cost;
    state.treeInventory = state.treeInventory || {};
    state.treeInventory[treeTypeId] = (state.treeInventory[treeTypeId] || 0) + 1;
    state.stats.treesBoughtCount += 1;
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: 'تم شراء ' + def.name + '. ضعها في المكان المناسب بالمزرعة.' };
  }

  function fertilizeTree(state, treeUid, supplyTypeId, silentIfNoop) {
    const tree = state.trees.find((t) => t.uid === treeUid);
    if (!tree || tree.status !== 'growing') {
      return silentIfNoop ? { ok: false } : fail('هذه الشجرة ناضجة بالفعل!', state);
    }
    const def = HF.Data.TREES[tree.typeId];
    if (!def) return { ok: false };
    const fertType = supplyTypeId || state.ui.selectedFertId || 'tree_normal';
    const fertDef = HF.Data.FERTILIZERS[fertType];
    if (!fertDef || fertDef.target !== 'tree') {
      return silentIfNoop ? { ok: false } : fail('سماد التربة للمحاصيل فقط، استخدم دلو سقاية الأشجار!', state);
    }
    const count = (state.fertilizers && state.fertilizers[fertType]) || 0;
    if (count <= 0) {
      return silentIfNoop ? { ok: false } : fail('نفد دلو السقاية! اشترِ المزيد من المتجر.', state);
    }
    state.fertilizers[fertType] -= 1;
    state.stats.fertilizedCount += 1;
    if (fertDef.boostRatio >= 1) {
      tree.progressSec = def.produceSeconds;
      tree.status = 'ready';
      HF.Audio.play('harvest', state.settings);
      return {
        ok: true,
        message: `💧✨ نضجت ${def.name} 100% فوراً!`,
        effect: { x: tree.x, y: tree.y - 16, burstColor: '#38bdf8', burstCount: 14, floatText: '💧✨ 100% جاهز!', floatColor: '#7dd3fc' },
      };
    }
    // Classic +25% of full tree growth duration (4 uses = 100%)
    tree.progressSec = Math.min(def.produceSeconds, (tree.progressSec || 0) + def.produceSeconds * fertDef.boostRatio);
    if (tree.progressSec >= def.produceSeconds) tree.status = 'ready';
    HF.Audio.play('water', state.settings);
    return {
      ok: true,
      message: tree.status === 'ready'
        ? `💧✨ اكتمل نمو ${def.name} 100%!`
        : `🚿 تم سقي ${def.name} (+25% نمو)`,
      effect: { x: tree.x, y: tree.y - 16, burstColor: '#38bdf8', burstCount: 10, floatText: tree.status === 'ready' ? '✨ 100%!' : '💧 +25%', floatColor: '#7dd3fc' },
    };
  }

  function harvestTree(state, treeUid) {
    const tree = state.trees.find((t) => t.uid === treeUid);
    if (!tree || tree.status !== 'ready') return { ok: false };
    const def = HF.Data.TREES[tree.typeId];
    const prod = def && HF.Data.PRODUCTS[def.productId];
    if (!def || !prod) return { ok: false };

    addToBarn(state, prod.id, def.yieldAmount);
    const xpResult = HF.State.addXp(state, def.xp);
    tree.status = 'growing';
    tree.progressSec = 0;
    tree.cared = false;

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم قطف +${def.yieldAmount} ${prod.name} (+${def.xp} XP)`,
      effect: {
        x: tree.x,
        y: tree.y - 18,
        burstColor: '#fbbf24',
        burstCount: 14,
        floatText: `+${def.yieldAmount} ${prod.name}`,
        floatColor: '#fff59d',
        leveledUp: xpResult.leveledUp,
        newLevel: xpResult.newLevel,
      },
    };
  }

  function buyPlacedDecor(state, decorTypeId) {
    const def = HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[decorTypeId];
    if (!def) return fail('ديكور غير معروف.', state);
    if (!HF.Data.isUnlocked(state, def.unlockLevel)) return fail(`يُفتح عند المستوى ${def.unlockLevel}.`, state);
    const cap = HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_PLACED_DECORS || 24);
    state.placedDecors = state.placedDecors || [];
    const invCount = Object.values(state.decorInventory || {}).reduce((s, n) => s + n, 0);
    if (state.placedDecors.length + invCount >= cap) return fail('وصلت للحد الأقصى للديكورات.', state);
    if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة لشراء ${def.name}.`, state);
    state.coins -= def.cost;
    state.decorInventory = state.decorInventory || {};
    state.decorInventory[decorTypeId] = (state.decorInventory[decorTypeId] || 0) + 1;
    state.ui.selectedDecorId = decorTypeId;
    state.ui.activeTool = 'decor';
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: 'تم شراء ' + def.name + '. ضعه داخل أرض المزرعة.' };
  }

  function placeDecor(state, decorTypeId, x, y) {
    const def = HF.Data.PLACED_DECORS && HF.Data.PLACED_DECORS[decorTypeId];
    const count = (state.decorInventory && state.decorInventory[decorTypeId]) || 0;
    if (!def || count <= 0) return fail('لا يوجد هذا الديكور في المخزون.', state);
    state.placedDecors = state.placedDecors || [];
    if (state.placedDecors.length >= HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_PLACED_DECORS || 24)) {
      return fail('وصلت للحد الأقصى للديكورات.', state);
    }
    state.decorInventory[decorTypeId] = count - 1;
    state.placedDecors.push({
      uid: 'dec_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      typeId: decorTypeId,
      x,
      y,
    });
    const xpResult = HF.State.addXp(state, def.xp || 6);
    state.ui.contextTarget = null;
    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'plant', state.settings);
    return {
      ok: true,
      message: `تم وضع ${def.name} (+${def.xp || 6} XP)!`,
      effect: {
        x,
        y: y - 14,
        burstColor: '#a7f3d0',
        burstCount: 12,
        floatText: `✨ ${def.name}`,
        floatColor: '#bbf7d0',
        leveledUp: xpResult.leveledUp,
        newLevel: xpResult.newLevel,
      },
    };
  }

  function buyDecoration(state, decoId) {
    const def = HF.Data.DECORATIONS[decoId];
    if (!def) return fail('ديكور غير معروف.', state);
    if (state.decorations[decoId]) return fail('تمتلك هذا الديكور بالفعل!', state);
    if (!HF.Data.isUnlocked(state, def.unlockLevel)) return fail(`يُفتح عند المستوى ${def.unlockLevel}.`, state);

    if (def.currency === 'gems') {
      if (state.gems < def.cost) return fail(`تحتاج ${def.cost} جواهر 💎.`, state);
      state.gems -= def.cost;
    } else {
      if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة 🪙.`, state);
      state.coins -= def.cost;
    }

    state.decorations[decoId] = true;
    HF.Audio.play('levelup', state.settings);
    return { ok: true, message: `تم تركيب "${def.name}" في مزرعتك!` };
  }

  function buyAnimal(state, animalTypeId) {
    const def = HF.Data.ANIMALS[animalTypeId];
    if (!def) return fail('حيوان غير معروف.', state);
    if (!HF.Data.isUnlocked(state, def.unlockLevel)) return fail(`يُفتح عند المستوى ${def.unlockLevel}.`, state);
    const cap = HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_ANIMALS);
    if (state.animals.length >= cap) {
      return fail(`المرعى ممتلئ! الحد الأقصى ${cap} حيوانات.`, state);
    }
    if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة لشراء ${def.name}.`, state);

    const inventoryCount = Object.values(state.animalInventory || {}).reduce((sum, n) => sum + n, 0);
    if (state.animals.length + inventoryCount >= cap) return fail('وصلت للحد الأقصى للحيوانات.', state);
    state.coins -= def.cost;
    state.animalInventory = state.animalInventory || {};
    state.animalInventory[animalTypeId] = (state.animalInventory[animalTypeId] || 0) + 1;
    state.ui.selectedAnimalId = animalTypeId;
    state.ui.activeTool = 'animal';
    state.stats.animalsBoughtCount += 1;
    HF.Audio.play('animal', state.settings);
    return { ok: true, message: 'تم شراء ' + def.name + '. ضعها داخل أرض المزرعة.' };
  }

  function placeAnimal(state, animalTypeId, x, y) {
    const def = HF.Data.ANIMALS[animalTypeId];
    const count = (state.animalInventory && state.animalInventory[animalTypeId]) || 0;
    if (!def || count <= 0) return fail('لا يوجد هذا الحيوان في المخزون.', state);
    if (state.animals.length >= HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_ANIMALS)) return fail('وصلت للحد الأقصى للحيوانات.', state);
    state.animalInventory[animalTypeId] = count - 1;
    state.animals.push({
      uid: 'ani_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      typeId: animalTypeId,
      x,
      y,
      status: 'hungry',
      progressSec: 0,
      feedStock: 0,
      outputStock: 0,
    });
    state.ui.contextTarget = null;
    HF.Audio.play('animal', state.settings);
    return { ok: true, message: 'تم وضع الحيوان داخل المزرعة.' };
  }

  function interactWithAnimal(state, animalUid) {
    const animal = state.animals.find((a) => a.uid === animalUid);
    if (!animal) return { ok: false };
    const def = HF.Data.ANIMALS[animal.typeId];
    if (!def) return { ok: false };
    const out = animal.outputStock || 0;
    const feed = animal.feedStock || 0;
    const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
    const outCap = HF.Data.GAME_CONFIG.ANIMAL_OUTPUT_CAPACITY || 3;
    if (out > 0 && (animal.status === 'ready' || out >= outCap)) {
      return collectAnimal(state, animalUid);
    }
    if (feed < feedCap) {
      return feedAnimal(state, animalUid);
    }
    const rem = Math.max(1, Math.ceil(def.produceSeconds - (animal.progressSec || 0)));
    return { ok: true, inspectOnly: true, remainingSec: rem };
  }

  function buyMachine(state, machineTypeId) {
    const def = HF.Data.MACHINES[machineTypeId];
    if (!def) return fail('آلة غير معروفة.', state);
    if (!HF.Data.isUnlocked(state, def.unlockLevel)) return fail(`تُفتح عند المستوى ${def.unlockLevel}.`, state);
    const cap = HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_MACHINES);
    state.machines = state.machines || [];
    const invCount = Object.values(state.machineInventory || {}).reduce((s, n) => s + n, 0);
    if (state.machines.length + invCount >= cap) return fail('وصلت للحد الأقصى للآلات.', state);
    if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة لشراء ${def.name}.`, state);
    state.coins -= def.cost;
    state.machineInventory = state.machineInventory || {};
    state.machineInventory[machineTypeId] = (state.machineInventory[machineTypeId] || 0) + 1;
    state.ui.selectedMachineId = machineTypeId;
    state.ui.activeTool = 'machine';
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: 'تم شراء ' + def.name + '. ضعها داخل أرض المزرعة.' };
  }

  function placeMachine(state, machineTypeId, x, y) {
    const def = HF.Data.MACHINES[machineTypeId];
    const count = (state.machineInventory && state.machineInventory[machineTypeId]) || 0;
    if (!def || count <= 0) return fail('لا توجد هذه الآلة في المخزون.', state);
    state.machines = state.machines || [];
    if (state.machines.length >= HF.Data.getCap(HF.Data.GAME_CONFIG.MAX_MACHINES)) return fail('وصلت للحد الأقصى للآلات.', state);
    state.machineInventory[machineTypeId] = count - 1;
    state.machines.push({
      uid: 'mch_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      typeId: machineTypeId,
      x,
      y,
      status: 'idle',
      recipeId: null,
      progressSec: 0,
      inputQueue: [],
      outputStock: [],
    });
    state.ui.contextTarget = null;
    HF.Audio.play('tap', state.settings);
    return { ok: true, message: `تم وضع ${def.name} في المزرعة!` };
  }

  function startMachineCraft(state, machineUid, recipeId) {
    const machine = (state.machines || []).find((m) => m.uid === machineUid);
    if (!machine) return fail('الآلة غير موجودة.', state);
    if (!Array.isArray(machine.inputQueue)) machine.inputQueue = [];
    if (!Array.isArray(machine.outputStock)) machine.outputStock = [];
    const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
    const outCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
    const currentLoad = machine.inputQueue.length + (machine.status === 'crafting' ? 1 : 0);
    if (currentLoad >= inCap) {
      return fail(`صندوق تشغيل الآلة ممتلئ (${inCap}/${inCap})!`, state);
    }
    const recipe = HF.Data.RECIPES[recipeId];
    if (!recipe) return fail('وصفة غير معروفة.', state);
    if (!HF.Data.isUnlocked(state, recipe.unlockLevel)) return fail(`تُفتح عند المستوى ${recipe.unlockLevel}.`, state);

    for (const [itemId, needed] of Object.entries(recipe.ingredients)) {
      if ((state.barn[itemId] || 0) < needed) {
        const info = HF.Data.getItemInfo(itemId);
        return fail(`ينقصك ${info ? info.name : itemId} (مطلوب ${needed}) في الحظيرة.`, state);
      }
    }
    for (const [itemId, needed] of Object.entries(recipe.ingredients)) {
      removeFromBarn(state, itemId, needed);
    }

    if (machine.status !== 'crafting' && machine.outputStock.length < outCap) {
      machine.status = 'crafting';
      machine.recipeId = recipeId;
      machine.progressSec = 0;
    } else {
      machine.inputQueue.push(recipeId);
    }
    const newLoad = machine.inputQueue.length + (machine.status === 'crafting' ? 1 : 0);
    HF.Audio.play('tap', state.settings);
    return {
      ok: true,
      message: `⚙️ تم تعبئة ${recipe.name} (${newLoad}/${inCap})`,
      effect: { x: machine.x, y: machine.y - 16, burstColor: '#fde68a', burstCount: 10, floatText: `⚙️ ${recipe.name} (${newLoad}/${inCap})`, floatColor: '#fde68a' },
    };
  }

  function collectMachine(state, machineUid, slotIndex) {
    const machine = (state.machines || []).find((m) => m.uid === machineUid);
    if (!machine) return { ok: false };
    if (!Array.isArray(machine.outputStock)) machine.outputStock = [];
    if (machine.outputStock.length === 0 && machine.status === 'ready' && machine.recipeId) {
      machine.outputStock.push(machine.recipeId);
    }
    if (machine.outputStock.length === 0) return { ok: false };

    const outCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
    const idx = (typeof slotIndex === 'number' && slotIndex >= 0 && slotIndex < machine.outputStock.length)
      ? slotIndex
      : 0;
    const collectedRecipeId = machine.outputStock.splice(idx, 1)[0];
    const r = HF.Data.RECIPES[collectedRecipeId];
    if (!r) return { ok: false };

    addToBarn(state, r.productId, 1);
    state.stats.craftedCount += 1;
    const xpResult = HF.State.addXp(state, r.xp);

    if (machine.status !== 'crafting') {
      if (Array.isArray(machine.inputQueue) && machine.inputQueue.length > 0 && machine.outputStock.length < outCap) {
        machine.recipeId = machine.inputQueue.shift();
        machine.status = 'crafting';
        machine.progressSec = 0;
      } else if (machine.outputStock.length > 0) {
        machine.status = 'ready';
        machine.recipeId = machine.outputStock[0];
        machine.progressSec = 0;
      } else {
        machine.status = 'idle';
        machine.recipeId = null;
        machine.progressSec = 0;
      }
    }

    const leftCount = machine.outputStock.length;
    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم استلام +1 ${r.name}${leftCount > 0 ? ` (متبقي ${leftCount})` : ''} (+${r.xp} XP)`,
      effect: {
        x: machine.x,
        y: machine.y - 18,
        burstColor: '#fbbf24',
        burstCount: 14,
        floatText: `+1 ${r.name}`,
        floatColor: '#fde047',
        leveledUp: xpResult.leveledUp,
        newLevel: xpResult.newLevel,
      },
    };
  }

  function interactWithMachine(state, machineUid) {
    const machine = (state.machines || []).find((m) => m.uid === machineUid);
    if (!machine) return { ok: false };
    const def = HF.Data.MACHINES[machine.typeId];
    if (!def) return { ok: false };
    const outCount = Array.isArray(machine.outputStock) ? machine.outputStock.length : 0;
    const inCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
    const outCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
    const curLoad = (Array.isArray(machine.inputQueue) ? machine.inputQueue.length : 0) + (machine.status === 'crafting' ? 1 : 0);
    if (outCount > 0 && (machine.status === 'ready' || outCount >= outCap)) {
      return collectMachine(state, machineUid);
    }
    if (curLoad < inCap) {
      if (def.recipes.length === 1) {
        return startMachineCraft(state, machineUid, def.recipes[0]);
      }
      return { ok: true, openMachineModal: machineUid };
    }
    if (machine.status === 'crafting') {
      const recipe = HF.Data.RECIPES[machine.recipeId];
      const rem = recipe ? Math.max(1, Math.ceil(recipe.craftSeconds - (machine.progressSec || 0))) : 1;
      return { ok: true, inspectOnly: true, remainingSec: rem };
    }
    return { ok: true, openMachineModal: machineUid };
  }

  function feedAnimal(state, animalUid) {
    const animal = state.animals.find((a) => a.uid === animalUid);
    if (!animal) return { ok: false };
    const def = HF.Data.ANIMALS[animal.typeId];
    if (!def) return { ok: false };
    const feedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
    const outCap = HF.Data.GAME_CONFIG.ANIMAL_OUTPUT_CAPACITY || 3;
    if (typeof animal.feedStock !== 'number') animal.feedStock = animal.status === 'producing' ? 1 : 0;
    if (typeof animal.outputStock !== 'number') animal.outputStock = animal.status === 'ready' ? (def.yieldAmount || 1) : 0;
    if (animal.feedStock >= feedCap) {
      return fail(`صندوق إطعام ${def.name} ممتلئ (${feedCap}/${feedCap})!`, state);
    }

    const feedCrop = HF.Data.CROPS[def.feedCropId];
    if (!removeFromBarn(state, def.feedCropId, def.feedAmount)) {
      if (Array.isArray(def.autoForageCrops)) {
        const hasForage = state.plots.some((p) =>
          (p.status === 'growing' || p.status === 'ready') && def.autoForageCrops.includes(p.cropId)
        );
        if (!hasForage) {
          return fail(`ازرع برسيم أو دوّار الشمس (أو وفّر ${feedCrop ? feedCrop.name : def.feedCropId} في الحظيرة)!`, state);
        }
      } else {
        return fail(`تحتاج ${def.feedAmount} ${feedCrop ? feedCrop.name : def.feedCropId} من الحظيرة لإطعام ${def.name}!`, state);
      }
    }

    animal.feedStock += 1;
    if (animal.status !== 'producing' && animal.outputStock < outCap) {
      animal.status = 'producing';
      animal.progressSec = 0;
    }
    HF.Audio.play('animal', state.settings);
    return {
      ok: true,
      message: `تم إطعام ${def.name} (${animal.feedStock}/${feedCap})`,
      effect: { x: animal.x, y: animal.y - 16, burstColor: '#86efac', burstCount: 10, floatText: `🌿 إطعام (${animal.feedStock}/${feedCap})`, floatColor: '#bbf7d0' },
    };
  }

  function collectAnimal(state, animalUid) {
    const animal = state.animals.find((a) => a.uid === animalUid);
    if (!animal) return { ok: false };
    const def = HF.Data.ANIMALS[animal.typeId];
    const prod = def && HF.Data.PRODUCTS[def.productId];
    if (!def || !prod) return { ok: false };

    const outCap = HF.Data.GAME_CONFIG.ANIMAL_OUTPUT_CAPACITY || 3;
    const yieldPerUnit = def.yieldAmount || 1;
    const currentOut = (animal.outputStock || 0) > 0
      ? animal.outputStock
      : (animal.status === 'ready' ? yieldPerUnit : 0);
    if (currentOut <= 0) return { ok: false };

    const takeQty = Math.min(yieldPerUnit, currentOut);
    addToBarn(state, prod.id, takeQty);
    const xpResult = HF.State.addXp(state, def.xp);
    animal.outputStock = Math.max(0, currentOut - takeQty);

    if (animal.status !== 'producing') {
      if ((animal.feedStock || 0) > 0 && animal.outputStock < outCap) {
        animal.status = 'producing';
        animal.progressSec = 0;
      } else if (animal.outputStock > 0) {
        animal.status = 'ready';
        animal.progressSec = 0;
      } else {
        animal.status = 'hungry';
        animal.progressSec = 0;
      }
    }

    const leftCount = animal.outputStock;
    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم جمع +${takeQty} ${prod.name}${leftCount > 0 ? ` (متبقي ${leftCount})` : ''} (+${def.xp} XP)`,
      effect: {
        x: animal.x,
        y: animal.y - 18,
        burstColor: '#fef08a',
        burstCount: 14,
        floatText: `+${takeQty} ${prod.name}`,
        floatColor: '#fff59d',
        leveledUp: xpResult.leveledUp,
        newLevel: xpResult.newLevel,
      },
    };
  }

  function startCraft(state, recipeId) {
    const recipe = HF.Data.RECIPES[recipeId];
    if (!recipe) return fail('وصفة غير معروفة.', state);
    if (!HF.Data.isUnlocked(state, recipe.unlockLevel)) return fail(`تُفتح عند المستوى ${recipe.unlockLevel}.`, state);
    if (state.kitchenQueue.length >= 4) return fail('المصنع ممتلئ (الحد الأقصى 4 طلبات).', state);

    for (const [itemId, needed] of Object.entries(recipe.ingredients)) {
      if ((state.barn[itemId] || 0) < needed) {
        const info = HF.Data.getItemInfo(itemId);
        return fail(`ينقصك ${info ? info.name : itemId} (مطلوب ${needed}).`, state);
      }
    }
    for (const [itemId, needed] of Object.entries(recipe.ingredients)) {
      removeFromBarn(state, itemId, needed);
    }

    state.kitchenQueue.push({
      uid: 'job_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      recipeId,
      status: 'crafting',
      progressSec: 0,
    });
    HF.Audio.play('tap', state.settings);
    return { ok: true, message: `بدأ تحضير ${recipe.name} في ${recipe.machine}!` };
  }

  function collectCraft(state, jobUid) {
    const idx = state.kitchenQueue.findIndex((j) => j.uid === jobUid);
    if (idx === -1) return { ok: false };
    const job = state.kitchenQueue[idx];
    if (job.status !== 'ready') return { ok: false };
    const recipe = HF.Data.RECIPES[job.recipeId];
    if (!recipe) return { ok: false };

    addToBarn(state, recipe.productId, 1);
    const xpResult = HF.State.addXp(state, recipe.xp);
    state.stats.craftedCount += 1;
    state.kitchenQueue.splice(idx, 1);

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم استلام ${recipe.name} (+${recipe.xp} XP)!`,
      effect: { leveledUp: xpResult.leveledUp, newLevel: xpResult.newLevel },
    };
  }

  function sellItem(state, itemId, qty) {
    const info = HF.Data.getItemInfo(itemId);
    if (!info) return fail('عنصر غير صالح.', state);
    const available = state.barn[itemId] || 0;
    const sellQty = Math.min(available, Math.max(1, qty || 1));
    if (sellQty <= 0) return fail('الكمية غير متوفرة في الحظيرة.', state);

    removeFromBarn(state, itemId, sellQty);
    const earned = info.sellPrice * sellQty;
    state.coins += earned;
    state.stats.soldItemsCount += sellQty;
    state.stats.totalCoinsEarned += earned;
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: `تم بيع ${sellQty} ${info.name} مقابل +${earned} 🪙!` };
  }

  function sellAllBarn(state) {
    const entries = Object.entries(state.barn || {}).filter(([, qty]) => qty > 0);
    if (entries.length === 0) return fail('الحظيرة فارغة بالفعل.', state);
    let totalEarned = 0;
    let totalQty = 0;
    for (const [id, qty] of entries) {
      const info = HF.Data.getItemInfo(id);
      if (!info) continue;
      totalEarned += info.sellPrice * qty;
      totalQty += qty;
    }
    state.barn = {};
    state.coins += totalEarned;
    state.stats.soldItemsCount += totalQty;
    state.stats.totalCoinsEarned += totalEarned;
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: `💰 تم بيع جميع محتويات الحظيرة (${totalQty} قطعة) مقابل +${totalEarned} 🪙!` };
  }

  function fulfillOrder(state, orderId) {
    const idx = state.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return fail('الطلب غير موجود.', state);
    const order = state.orders[idx];

    for (const [itemId, needed] of Object.entries(order.requirements)) {
      if ((state.barn[itemId] || 0) < needed) {
        const info = HF.Data.getItemInfo(itemId);
        return fail(`ينقصك ${info ? info.name : itemId} لإكمال الطلب.`, state);
      }
    }

    let totalUnits = 0;
    for (const [itemId, needed] of Object.entries(order.requirements)) {
      removeFromBarn(state, itemId, needed);
      totalUnits += needed;
    }

    state.coins += order.rewardCoins;
    state.stats.soldItemsCount += totalUnits;
    state.stats.ordersCompletedCount += 1;
    state.stats.totalCoinsEarned += order.rewardCoins;
    const xpResult = HF.State.addXp(state, order.rewardXp);

    state.orders.splice(idx, 1);
    HF.State.refillOrders(state);

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'coin', state.settings);
    return {
      ok: true,
      message: `تم توصيل الطلب! +${order.rewardCoins} 🪙 و +${order.rewardXp} XP`,
      effect: { leveledUp: xpResult.leveledUp, newLevel: xpResult.newLevel },
    };
  }

  function refreshOrder(state, orderId) {
    const idx = state.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return { ok: false };
    state.orders.splice(idx, 1);
    HF.State.refillOrders(state);
    HF.Audio.play('tap', state.settings);
    return { ok: true, message: 'تم تحديث الطلب بطلب جديد.' };
  }

  function claimQuest(state, questId) {
    if (state.claimedQuests[questId]) return { ok: false };
    const quest = HF.Data.QUESTS.find((q) => q.id === questId);
    if (!quest) return { ok: false };
    const progress = state.stats[quest.statKey] || 0;
    if (progress < quest.target) return fail('لم تكتمل المهمة بعد!', state);

    state.claimedQuests[questId] = true;
    state.coins += quest.rewardCoins;
    state.gems += quest.rewardGems || 0;
    state.stats.totalCoinsEarned += quest.rewardCoins;
    const xpResult = HF.State.addXp(state, quest.rewardXp);

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'coin', state.settings);
    return {
      ok: true,
      message: `مبروك! +${quest.rewardCoins} 🪙 و +${quest.rewardGems || 0} 💎 و +${quest.rewardXp} XP`,
      effect: { leveledUp: xpResult.leveledUp, newLevel: xpResult.newLevel },
    };
  }

  function claimDailyReward(state) {
    const now = Date.now();
    if (!HF.State.canClaimDailyReward(state, now)) {
      return fail('استلمت هدية اليوم بالفعل! عُد غداً.', state);
    }
    const today = HF.State.getLocalDayKey(now);
    const nextStreak = ((state.daily.streak || 0) % HF.Data.DAILY_REWARDS.length) + 1;
    const reward = HF.Data.DAILY_REWARDS[nextStreak - 1];

    state.daily.lastClaimDayKey = today;
    state.daily.streak = nextStreak;
    state.coins += reward.coins;
    state.gems += reward.gems;
    state.fertilizers.normal = (state.fertilizers.normal || 0) + reward.normalFert;
    state.stats.totalCoinsEarned += reward.coins;

    HF.Audio.play('levelup', state.settings);
    return {
      ok: true,
      message: `🎁 مكافأة اليوم ${nextStreak}: ${reward.label}!`,
    };
  }

  function visitNeighbor(state, neighborId, mode) {
    const neighbor = HF.Data.NEIGHBORS.find((n) => n.id === neighborId);
    if (!neighbor) return { ok: false };

    const now = Date.now();
    const cooldownMs = HF.Data.GAME_CONFIG.NEIGHBOR_COOLDOWN_MS;
    const entry = state.neighborCooldowns[neighborId] || { helpAt: 0, stealAt: 0 };
    const lastAt = mode === 'steal' ? entry.stealAt : entry.helpAt;

    if (now - lastAt < cooldownMs) {
      const rem = Math.ceil((cooldownMs - (now - lastAt)) / 1000);
      return fail(`يرجى الانتظار ${rem} ثانية قبل تكرار هذا الإجراء عند ${neighbor.name}.`, state);
    }

    state.neighborCooldowns[neighborId] = entry;
    state.stats.neighborVisitsCount += 1;

    if (mode === 'steal') {
      entry.stealAt = now;
      addToBarn(state, neighbor.stealItem, neighbor.stealQty);
      const info = HF.Data.getItemInfo(neighbor.stealItem);
      const xpRes = HF.State.addXp(state, 6);
      HF.Audio.play(xpRes.leveledUp ? 'levelup' : 'harvest', state.settings);
      return {
        ok: true,
        message: `😜 خطفت ${neighbor.stealQty}× ${info ? info.name : neighbor.stealItem} من ${neighbor.name} (+6 XP)!`,
        effect: { leveledUp: xpRes.leveledUp, newLevel: xpRes.newLevel },
      };
    }

    // Help mode: water / clean neighbor's crops
    entry.helpAt = now;
    state.coins += 18;
    state.stats.totalCoinsEarned += 18;
    const xpRes = HF.State.addXp(state, 10);
    HF.Audio.play(xpRes.leveledUp ? 'levelup' : 'coin', state.settings);
    return {
      ok: true,
      message: `🤝 ساعدت ${neighbor.name} بالسقي والتنظيف! +18 🪙 و +10 XP`,
      effect: { leveledUp: xpRes.leveledUp, newLevel: xpRes.newLevel },
    };
  }

  HF.Actions = {
    interactWithPlot,
    unlockPlot,
    getExpandableBlocks,
    getLandExpandCost,
    expandLand,
    isPointOnLand,
    buyFertilizer,
    placeSupply,
    applySupplyToPlot,
    buyTree,
    fertilizeTree,
    harvestTree,
    buyDecoration,
    buyPlacedDecor,
    placeDecor,
    buyAnimal,
    placeAnimal,
    feedAnimal,
    collectAnimal,
    interactWithAnimal,
    buyMachine,
    placeMachine,
    startMachineCraft,
    collectMachine,
    interactWithMachine,
    startCraft,
    collectCraft,
    sellItem,
    sellAllBarn,
    fulfillOrder,
    refreshOrder,
    claimQuest,
    claimDailyReward,
    visitNeighbor,
  };
})(window.HappyFarm = window.HappyFarm || {});
