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

  function getField(state, id) {
    return state.plots.find((p) => p.id === id);
  }

  function getFieldAt(state, gx, gy) {
    return state.plots.find((p) => p.gx === gx && p.gy === gy);
  }

  function isOnLand(gx, gy) {
    const size = HF.Data.GAME_CONFIG.LAND_SIZE;
    return gx >= 0 && gy >= 0 && gx < size && gy < size;
  }

  /** Coins needed for the next field (0 while the player still has free slots). */
  function getNextFieldCost(state) {
    const count = state.plots.length;
    if (count < state.paidSlots) return 0;
    return HF.Data.PLOT_UNLOCK_COSTS[count] || 500;
  }

  function placeField(state, gx, gy) {
    if (!isOnLand(gx, gy) || getFieldAt(state, gx, gy)) return { ok: false };
    if (state.plots.length >= HF.Data.GAME_CONFIG.MAX_FIELDS) {
      return fail(`وصلت الحد الأقصى (${HF.Data.GAME_CONFIG.MAX_FIELDS} حقل).`, state);
    }
    const cost = getNextFieldCost(state);
    if (state.coins < cost) return fail(`تحتاج ${cost} عملة لحرث حقل جديد.`, state);

    state.coins -= cost;
    const id = state.plots.reduce((max, p) => Math.max(max, p.id), 0) + 1;
    state.plots.push(HF.State.createField(id, gx, gy));
    state.paidSlots = Math.max(state.paidSlots, state.plots.length);
    state.stats.plowedCount += 1;
    HF.Audio.play('plow', state.settings);
    return { ok: true, effect: { type: 'plow', plotId: id, label: cost ? `-${cost} عملة` : 'تم الحرث' } };
  }

  function moveField(state, id, gx, gy) {
    const field = getField(state, id);
    if (!field || !isOnLand(gx, gy)) return { ok: false };
    if (getFieldAt(state, gx, gy)) return fail('المكان مشغول، اختر مكاناً فاضياً.', state);
    field.gx = gx;
    field.gy = gy;
    HF.Audio.play('tap', state.settings);
    return { ok: true };
  }

  function interactWithPlot(state, plotId, tool, silentIfNoop) {
    const plot = getField(state, plotId);
    if (!plot) return { ok: false };
    const resolvedTool = tool;

    switch (resolvedTool) {
      case 'seed': {
        if (plot.status !== 'plowed') {
          return silentIfNoop ? { ok: false } : fail('هذا الحقل مزروع بالفعل.', state);
        }
        const seedId = state.ui.selectedSeedId || 'wheat';
        const crop = HF.Data.CROPS[seedId];
        if (!crop) return { ok: false };
        if (state.level < crop.unlockLevel) {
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
            plotId,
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
            plotId,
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
            plotId,
            label: (wasBug ? '🐛 تمت الإزالة' : '🌿 نُظّفت') + ' +4🪙 +3XP',
            leveledUp: xpRes.leveledUp,
            newLevel: xpRes.newLevel,
          },
        };
      }

      case 'fertilizer': {
        if (plot.status !== 'growing' || !plot.cropId) {
          return silentIfNoop ? { ok: false } : fail('السماد يُستخدم للمحاصيل التي تنمو فقط.', state);
        }
        const fertType = state.ui.selectedFertId || 'normal';
        const count = state.fertilizers[fertType] || 0;
        if (count <= 0) {
          return silentIfNoop ? { ok: false } : fail('لا تملك هذا النوع من السماد! اشترِ من المتجر.', state);
        }
        const crop = HF.Data.CROPS[plot.cropId];
        if (!crop) return { ok: false };

        state.fertilizers[fertType] -= 1;
        state.stats.fertilizedCount += 1;

        if (fertType === 'super') {
          plot.progressSec = crop.growSeconds;
          plot.status = 'ready';
          plot.issue = null;
          HF.Audio.play('harvest', state.settings);
          return {
            ok: true,
            effect: { type: 'fertilizer', plotId, label: '✨ نضج فوري!' },
          };
        }

        const remaining = Math.max(0, crop.growSeconds - (plot.progressSec || 0));
        plot.progressSec = Math.min(crop.growSeconds, (plot.progressSec || 0) + remaining * 0.5);
        if (plot.progressSec >= crop.growSeconds) {
          plot.status = 'ready';
          plot.issue = null;
        }
        HF.Audio.play('plant', state.settings);
        return {
          ok: true,
          effect: { type: 'fertilizer', plotId, label: '🧪 تسريع 50%' },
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
            plotId,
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

  function buyFertilizer(state, fertId) {
    const def = HF.Data.FERTILIZERS[fertId];
    if (!def) return fail('سماد غير معروف.', state);
    if (def.coinCost > 0) {
      if (state.coins < def.coinCost) return fail(`تحتاج ${def.coinCost} عملة.`, state);
      state.coins -= def.coinCost;
    } else if (def.gemCost > 0) {
      if (state.gems < def.gemCost) return fail(`تحتاج ${def.gemCost} جوهرة 💎.`, state);
      state.gems -= def.gemCost;
    }
    state.fertilizers[fertId] = (state.fertilizers[fertId] || 0) + 1;
    HF.Audio.play('coin', state.settings);
    return { ok: true, message: `تم شراء 1× ${def.name}!` };
  }

  function buyTree(state, treeTypeId) {
    const def = HF.Data.TREES[treeTypeId];
    if (!def) return fail('شجرة غير معروفة.', state);
    if (state.level < def.unlockLevel) {
      return fail(`تُفتح عند المستوى ${def.unlockLevel}.`, state);
    }
    if (state.trees.length >= HF.Data.GAME_CONFIG.MAX_TREES) {
      return fail(`البستان ممتلئ! الحد الأقصى ${HF.Data.GAME_CONFIG.MAX_TREES} أشجار.`, state);
    }
    if (state.coins < def.cost) {
      return fail(`تحتاج ${def.cost} عملة لغرس ${def.name}.`, state);
    }
    state.coins -= def.cost;
    state.trees.push({
      uid: 'tree_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      typeId: treeTypeId,
      status: 'growing',
      progressSec: 0,
    });
    state.stats.treesBoughtCount += 1;
    HF.Audio.play('plant', state.settings);
    return { ok: true, message: `تم غرس ${def.name} في البستان!` };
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

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم قطف +${def.yieldAmount} ${prod.name} (+${def.xp} XP)`,
      effect: { leveledUp: xpResult.leveledUp, newLevel: xpResult.newLevel },
    };
  }

  function buyDecoration(state, decoId) {
    const def = HF.Data.DECORATIONS[decoId];
    if (!def) return fail('ديكور غير معروف.', state);
    if (state.decorations[decoId]) return fail('تمتلك هذا الديكور بالفعل!', state);
    if (state.level < def.unlockLevel) return fail(`يُفتح عند المستوى ${def.unlockLevel}.`, state);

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
    if (state.level < def.unlockLevel) return fail(`يُفتح عند المستوى ${def.unlockLevel}.`, state);
    if (state.animals.length >= HF.Data.GAME_CONFIG.MAX_ANIMALS) {
      return fail('المرعى ممتلئ! الحد الأقصى 8 حيوانات.', state);
    }
    if (state.coins < def.cost) return fail(`تحتاج ${def.cost} عملة لشراء ${def.name}.`, state);

    state.coins -= def.cost;
    state.animals.push({
      uid: 'ani_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      typeId: animalTypeId,
      status: 'hungry',
      progressSec: 0,
    });
    state.stats.animalsBoughtCount += 1;
    HF.Audio.play('animal', state.settings);
    return { ok: true, message: `تم شراء ${def.name} وإضافتها للمرعى!` };
  }

  function feedAnimal(state, animalUid) {
    const animal = state.animals.find((a) => a.uid === animalUid);
    if (!animal) return { ok: false };
    const def = HF.Data.ANIMALS[animal.typeId];
    if (!def) return { ok: false };
    if (animal.status !== 'hungry') return fail('هذا الحيوان ليس جائعاً الآن.', state);

    const feedCrop = HF.Data.CROPS[def.feedCropId];
    if (!removeFromBarn(state, def.feedCropId, def.feedAmount)) {
      return fail(`تحتاج ${def.feedAmount} ${feedCrop ? feedCrop.name : def.feedCropId} من الحظيرة لإطعامه!`, state);
    }

    animal.status = 'producing';
    animal.progressSec = 0;
    HF.Audio.play('animal', state.settings);
    return { ok: true, message: `تم إطعام ${def.name}!` };
  }

  function collectAnimal(state, animalUid) {
    const animal = state.animals.find((a) => a.uid === animalUid);
    if (!animal || animal.status !== 'ready') return { ok: false };
    const def = HF.Data.ANIMALS[animal.typeId];
    const prod = HF.Data.PRODUCTS[def.productId];
    if (!def || !prod) return { ok: false };

    addToBarn(state, prod.id, def.yieldAmount);
    const xpResult = HF.State.addXp(state, def.xp);
    animal.status = 'hungry';
    animal.progressSec = 0;

    HF.Audio.play(xpResult.leveledUp ? 'levelup' : 'harvest', state.settings);
    return {
      ok: true,
      message: `تم جمع +${def.yieldAmount} ${prod.name} (+${def.xp} XP)`,
      effect: { leveledUp: xpResult.leveledUp, newLevel: xpResult.newLevel },
    };
  }

  function startCraft(state, recipeId) {
    const recipe = HF.Data.RECIPES[recipeId];
    if (!recipe) return fail('وصفة غير معروفة.', state);
    if (state.level < recipe.unlockLevel) return fail(`تُفتح عند المستوى ${recipe.unlockLevel}.`, state);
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
    const nextStreak = HF.State.getNextDailyDay(state, now);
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

    if (mode === 'steal') {
      const item = HF.Data.getItemInfo(neighbor.stealItem);
      if (item && state.level < item.unlockLevel) {
        return fail(`تقدر تخطف ${item.name} من المستوى ${item.unlockLevel}.`, state);
      }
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
    placeField,
    moveField,
    getFieldAt,
    getNextFieldCost,
    buyFertilizer,
    buyTree,
    harvestTree,
    buyDecoration,
    buyAnimal,
    feedAnimal,
    collectAnimal,
    startCraft,
    collectCraft,
    sellItem,
    fulfillOrder,
    refreshOrder,
    claimQuest,
    claimDailyReward,
    visitNeighbor,
  };
})(window.HappyFarm = window.HappyFarm || {});
