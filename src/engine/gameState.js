/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Game State Model & Time Simulation (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Defines canonical `GameState` (v2) with crops, fruit trees, animals,
 *   kitchen queue, fertilizers, farm decorations, daily streak, and neighbors.
 * - `sanitizeState` seamlessly upgrades v1 saves to v2 without losing progress.
 * - `advanceSimulation` handles live 1-second ticks AND offline catch-up.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const CUSTOMER_NAMES = [
    'أبو خالد (الخبّاز)',
    'أم سارة (الجارة)',
    'سوق القرية',
    'مطعم الوادي',
    'العم سالم',
    'مقهى البستان',
  ];

  function getLocalDayKey(nowMs) {
    const d = new Date(nowMs || Date.now());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createPlot(index, unlocked) {
    return {
      index,
      unlocked: Boolean(unlocked),
      // 'empty' | 'plowed' | 'growing' | 'ready'
      status: 'empty',
      cropId: null,
      watered: false,
      issue: null, // null | 'weed' | 'bug'
      issueChecked: false,
      progressSec: 0,
    };
  }

  function generateOrder(level, uid, hasWindmill) {
    const { CROPS, PRODUCTS, GAME_CONFIG, getItemInfo } = HF.Data;
    const availableIds = [];

    Object.values(CROPS).forEach((c) => {
      if (c.unlockLevel <= level) availableIds.push(c.id);
    });
    Object.values(PRODUCTS).forEach((p) => {
      if (p.unlockLevel <= level) availableIds.push(p.id);
    });

    const itemCount = level >= 3 ? (Math.random() < 0.6 ? 2 : 1) : 1;
    const requirements = {};
    let baseValue = 0;

    for (let i = 0; i < itemCount; i++) {
      const pickedId = availableIds[Math.floor(Math.random() * availableIds.length)];
      const info = getItemInfo(pickedId);
      if (!info) continue;
      const qty = info.category === 'crop'
        ? Math.floor(Math.random() * 3) + 2
        : Math.floor(Math.random() * 2) + 1;
      requirements[pickedId] = (requirements[pickedId] || 0) + qty;
    }

    Object.entries(requirements).forEach(([id, qty]) => {
      const info = getItemInfo(id);
      if (info) baseValue += info.sellPrice * qty;
    });

    const windmillBoost = hasWindmill ? 1.15 : 1;
    const rewardCoins = Math.max(18, Math.round(baseValue * GAME_CONFIG.ORDER_BONUS_MULTIPLIER * windmillBoost));
    const rewardXp = Math.max(8, Math.round(baseValue * 0.45));
    const customer = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];

    return {
      id: 'ord_' + uid + '_' + Math.floor(Math.random() * 10000),
      customer,
      requirements,
      rewardCoins,
      rewardXp,
    };
  }

  function refillOrders(state) {
    if (!Array.isArray(state.orders)) state.orders = [];
    const target = HF.Data.GAME_CONFIG.ACTIVE_ORDERS_COUNT;
    const hasWindmill = Boolean(state.decorations && state.decorations.windmill);
    let counter = Date.now();
    while (state.orders.length < target) {
      state.orders.push(generateOrder(state.level, counter++, hasWindmill));
    }
  }

  function applyDevMode(state) {
    if (!state || !HF.Data.GAME_CONFIG.DEV_MODE) return state;
    const inf = HF.Data.GAME_CONFIG.DEV_INFINITE_AMOUNT || 999999999;
    state.coins = inf;
    state.gems = inf;
    state.autoOps = inf;
    state.fertilizers = state.fertilizers || {};
    state.fertilizers.normal = Math.max(99, state.fertilizers.normal || 0);
    state.fertilizers.super = Math.max(99, state.fertilizers.super || 0);
    state.fertilizers.tree_normal = Math.max(99, state.fertilizers.tree_normal || 0);
    state.fertilizers.tree_super = Math.max(99, state.fertilizers.tree_super || 0);
    return state;
  }

  function createStartLand() {
    const n = HF.Data.GAME_CONFIG.START_BLOCKS || 4;
    const blocks = [];
    for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) blocks.push(bx + ',' + by);
    return { blocks };
  }

  function createInitialState() {
    const {
      INITIAL_COINS,
      INITIAL_GEMS,
      SAVE_VERSION,
    } = HF.Data.GAME_CONFIG;

    // The farm begins as one continuous empty grass surface.
    // Individual plots are created only when the player chooses a position.
    const plots = [];
    const boardSize = HF.Data.GAME_CONFIG.BOARD_SIZE || 16;
    const farmSize = HF.Data.GAME_CONFIG.INITIAL_FARM_SIZE || 16;

    const state = {
      version: SAVE_VERSION,
      farmName: 'مزرعتي السعيدة',
      coins: INITIAL_COINS,
      gems: INITIAL_GEMS,
      autoOps: HF.Data.GAME_CONFIG.INITIAL_AUTO_OPS || 50,
      level: 1,
      xp: 0,
      plots,
      farmSize,
      boardSize,
      land: createStartLand(),
      origin: { x: HF.Data.GAME_CONFIG.ORIGIN_X, y: HF.Data.GAME_CONFIG.ORIGIN_Y },
      trees: [],
      treeInventory: {},
      animals: [],
      animalInventory: {},
      machines: [],
      machineInventory: {},
      placedDecors: [],
      decorInventory: {},
      supplies: [],
      kitchenQueue: [],
      barn: {
        clover: 2,
        wheat: 2,
      },
      fertilizers: {
        normal: 4,
        super: 1,
        tree_normal: 4,
        tree_super: 1,
      },
      decorations: {
        scarecrow: false,
        well: false,
        windmill: false,
        doghouse: false,
      },
      daily: {
        lastClaimDayKey: null,
        streak: 0,
      },
      neighborCooldowns: {},
      orders: [],
      claimedQuests: {},
      stats: {
        plowedCount: 0,
        plantedCount: 0,
        wateredCount: 0,
        harvestedCount: 0,
        cleanedCount: 0,
        fertilizedCount: 0,
        soldItemsCount: 0,
        ordersCompletedCount: 0,
        animalsBoughtCount: 0,
        treesBoughtCount: 0,
        neighborVisitsCount: 0,
        craftedCount: 0,
        totalCoinsEarned: 0,
      },
      ui: {
        activeTool: 'smart', // selected farm tool
        areaSide: 1, // legacy fallback
        smartAreaSide: 1, // 1=1x, 2=4x, 3=9x, 4=16x for Interact (Seed & Harvest)
        plowAreaSide: 1,  // 1=1x, 2=4x, 3=9x, 4=16x for Plow
        selectedSeedId: 'clover',
        selectedFertId: 'normal',
        shopTab: 'seeds',
      },
      settings: {
        soundEnabled: true,
        hapticsEnabled: true,
      },
      lastTickAt: Date.now(),
    };

    refillOrders(state);
    applyDevMode(state);
    return state;
  }

  function sanitizeState(loaded) {
    const base = createInitialState();
    if (!loaded || typeof loaded !== 'object') return base;

    const merged = Object.assign({}, base, loaded);
    merged.version = HF.Data.GAME_CONFIG.SAVE_VERSION;
    merged.barn = Object.assign({}, loaded.barn || {});
    merged.fertilizers = Object.assign({}, base.fertilizers, loaded.fertilizers || {});
    merged.decorations = Object.assign({}, base.decorations, loaded.decorations || {});
    merged.daily = Object.assign({}, base.daily, loaded.daily || {});
    merged.neighborCooldowns = Object.assign({}, loaded.neighborCooldowns || {});
    merged.claimedQuests = Object.assign({}, loaded.claimedQuests || {});
    merged.stats = Object.assign({}, base.stats, loaded.stats || {});
    merged.ui = Object.assign({}, base.ui, loaded.ui || {});
    const fallbackSide = [1, 2, 3, 4].includes(Number(merged.ui.areaSide)) ? Number(merged.ui.areaSide) : 1;
    merged.ui.areaSide = fallbackSide;
    merged.ui.smartAreaSide = [1, 2, 3, 4].includes(Number(merged.ui.smartAreaSide)) ? Number(merged.ui.smartAreaSide) : fallbackSide;
    merged.ui.plowAreaSide = [1, 2, 3, 4].includes(Number(merged.ui.plowAreaSide)) ? Number(merged.ui.plowAreaSide) : fallbackSide;
    merged.settings = Object.assign({}, base.settings, loaded.settings || {});

    const farmSize = Math.max(16, Number(loaded.farmSize) || 16);
    const boardSize = Math.max(16, Number(loaded.boardSize) || 16);
    const savedPlots = Array.isArray(loaded.plots) ? loaded.plots : [];
    // Keep only plots actually placed by the player, preserving their freeform
    // coordinates. Never regenerate a full grid when loading a save.
    merged.plots = savedPlots.map((plot, index) => Object.assign(
      createPlot(index, true),
      plot,
      { index, unlocked: true, issue: null, issueChecked: true }
    ));
    merged.farmSize = farmSize;
    merged.boardSize = boardSize;

    // Land: owned 4x4 blocks. Older saves (v<5) kept positions relative to the
    // top corner of a board; shift them to the fixed world origin.
    const loadedBlocks = loaded.land && Array.isArray(loaded.land.blocks) ? loaded.land.blocks : null;
    merged.land = { blocks: (loadedBlocks || createStartLand().blocks).filter((b) => /^\d+,\d+$/.test(b)) };
    if (!merged.land.blocks.length) merged.land = createStartLand();
    // Items are stored in world pixels. If the world origin changed (or the save is old),
    // shift everything by the difference so items keep their place relative to the land.
    {
      const { ORIGIN_X, ORIGIN_Y, TILE_W } = HF.Data.GAME_CONFIG;
      const v = Number(loaded.version) || 0;
      const saved = loaded.origin && Number.isFinite(loaded.origin.x)
        ? loaded.origin
        : (v < 5 ? { x: boardSize * (TILE_W / 2), y: 0 } : { x: 1200, y: 760 });
      const dx = ORIGIN_X - saved.x, dy = ORIGIN_Y - saved.y;
      if (dx || dy) {
        merged.plots.forEach((p) => { if (Number.isFinite(p.x)) { p.x += dx; p.y += dy; } });
        (Array.isArray(loaded.trees) ? loaded.trees : []).forEach((t) => { if (Number.isFinite(t.x)) { t.x += dx; t.y += dy; } });
        (Array.isArray(loaded.animals) ? loaded.animals : []).forEach((v) => { if (Number.isFinite(v.x)) { v.x += dx; v.y += dy; } });
        (Array.isArray(loaded.machines) ? loaded.machines : []).forEach((m) => { if (Number.isFinite(m.x)) { m.x += dx; m.y += dy; } });
        (Array.isArray(loaded.placedDecors) ? loaded.placedDecors : []).forEach((d) => { if (Number.isFinite(d.x)) { d.x += dx; d.y += dy; } });
        (Array.isArray(loaded.supplies) ? loaded.supplies : []).forEach((s) => { if (Number.isFinite(s.x)) { s.x += dx; s.y += dy; } });
      }
      merged.origin = { x: ORIGIN_X, y: ORIGIN_Y };
    }

    if (!Array.isArray(merged.trees)) merged.trees = [];
    merged.treeInventory = Object.assign({}, loaded.treeInventory || {});
    if (!Array.isArray(merged.animals)) merged.animals = [];
    merged.animals = merged.animals.map((a) => Object.assign({
      feedStock: a.status === 'producing' ? 1 : 0,
      outputStock: a.status === 'ready' ? 1 : 0,
      autoEnabled: false,
    }, a, {
      autoEnabled: Boolean(a.autoEnabled),
    }));
    merged.animalInventory = Object.assign({}, loaded.animalInventory || {});
    if (!Array.isArray(merged.machines)) merged.machines = [];
    merged.machines = merged.machines.map((m) => Object.assign({
      inputQueue: [],
      outputStock: (m.status === 'ready' && m.recipeId) ? [m.recipeId] : [],
      selectedRecipeId: null,
      autoEnabled: false,
    }, m, {
      inputQueue: Array.isArray(m.inputQueue) ? m.inputQueue : [],
      outputStock: Array.isArray(m.outputStock) ? m.outputStock : ((m.status === 'ready' && m.recipeId) ? [m.recipeId] : []),
      autoEnabled: Boolean(m.autoEnabled),
    }));
    merged.machineInventory = Object.assign({}, loaded.machineInventory || {});
    if (!Array.isArray(merged.placedDecors)) merged.placedDecors = [];
    merged.decorInventory = Object.assign({}, loaded.decorInventory || {});
    if (!Array.isArray(merged.supplies)) merged.supplies = [];
    if (!Array.isArray(merged.kitchenQueue)) merged.kitchenQueue = [];
    if (!Array.isArray(merged.orders)) merged.orders = [];
    if (typeof merged.gems !== 'number') merged.gems = base.gems;
    if (typeof merged.autoOps !== 'number') merged.autoOps = base.autoOps;
    if (typeof merged.lastTickAt !== 'number') merged.lastTickAt = Date.now();

    refillOrders(merged);
    applyDevMode(merged);
    return merged;
  }

  function addXp(state, amount) {
    if (!amount || amount <= 0) return { leveledUp: false, newLevel: state.level, bonusCoins: 0, bonusGems: 0 };
    const startLevel = state.level;
    let bonusCoins = 0;
    let bonusGems = 0;
    state.xp += amount;

    while (state.xp >= HF.Data.getXpForLevel(state.level + 1)) {
      state.level += 1;
      const lvlCoins = state.level * 20;
      state.coins += lvlCoins;
      state.gems += 1;
      bonusCoins += lvlCoins;
      bonusGems += 1;
    }

    return {
      leveledUp: state.level > startLevel,
      newLevel: state.level,
      bonusCoins,
      bonusGems,
    };
  }

  function getPlotSpeedMultiplier(plot) {
    return plot.watered ? HF.Data.GAME_CONFIG.WATER_SPEED_MULTIPLIER : 1;
  }

  function advanceSimulation(state, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const elapsedSec = Math.max(0, (now - state.lastTickAt) / 1000);
    state.lastTickAt = now;

    if (elapsedSec <= 0) return;

    const { CROPS, TREES, ANIMALS, RECIPES } = HF.Data;
    const hasScarecrow = Boolean(state.decorations && state.decorations.scarecrow);

    // 1. Growing crops + mild mid-growth weed/bug event
    for (let i = 0; i < state.plots.length; i++) {
      const plot = state.plots[i];
      if (plot.status === 'growing' && plot.cropId) {
        const crop = CROPS[plot.cropId];
        if (!crop) continue;
        const speed = getPlotSpeedMultiplier(plot);
        plot.progressSec = Math.min(crop.growSeconds, (plot.progressSec || 0) + elapsedSec * speed);


        if (plot.progressSec >= crop.growSeconds) {
          plot.status = 'ready';
          plot.issue = null;
        }
      }
    }

    // 2. Orchard fruit trees
    for (let i = 0; i < state.trees.length; i++) {
      const tree = state.trees[i];
      if (tree.status === 'growing') {
        const def = TREES[tree.typeId];
        if (!def) continue;
        tree.progressSec = Math.min(def.produceSeconds, (tree.progressSec || 0) + elapsedSec);
        if (tree.progressSec >= def.produceSeconds) {
          tree.status = 'ready';
        }
      }
    }

    // 3. Animals (with feed trough + output box: auto-continues while trough has feed and output box has room)
    const aniOutCap = HF.Data.GAME_CONFIG.ANIMAL_OUTPUT_CAPACITY || 3;
    for (let i = 0; i < state.animals.length; i++) {
      const animal = state.animals[i];
      const def = ANIMALS[animal.typeId];
      if (!def) continue;
      if (typeof animal.feedStock !== 'number') animal.feedStock = animal.status === 'producing' ? 1 : 0;
      if (typeof animal.outputStock !== 'number') animal.outputStock = animal.status === 'ready' ? (def.yieldAmount || 1) : 0;

      if (animal.feedStock <= 0 && animal.outputStock < aniOutCap && Array.isArray(def.autoForageCrops)) {
        const hasForage = state.plots.some((p) =>
          (p.status === 'growing' || p.status === 'ready') && def.autoForageCrops.includes(p.cropId)
        );
        if (hasForage) {
          animal.feedStock = 1;
        }
      }
      if (animal.status !== 'producing' && animal.feedStock > 0 && animal.outputStock < aniOutCap) {
        animal.status = 'producing';
        animal.progressSec = 0;
      }
      if (animal.status === 'producing') {
        animal.progressSec = (animal.progressSec || 0) + elapsedSec;
        while (animal.progressSec >= def.produceSeconds && animal.feedStock > 0 && animal.outputStock < aniOutCap) {
          animal.progressSec -= def.produceSeconds;
          animal.feedStock -= 1;
          animal.outputStock = Math.min(aniOutCap, animal.outputStock + (def.yieldAmount || 1));
          if (animal.feedStock <= 0 && animal.outputStock < aniOutCap && Array.isArray(def.autoForageCrops)) {
            const hasForage = state.plots.some((p) =>
              (p.status === 'growing' || p.status === 'ready') && def.autoForageCrops.includes(p.cropId)
            );
            if (hasForage) animal.feedStock = 1;
          }
        }
        if (animal.feedStock <= 0 || animal.outputStock >= aniOutCap) {
          animal.progressSec = 0;
          animal.status = animal.outputStock > 0 ? 'ready' : 'hungry';
        }
      }
    }

    // 4. On-farm placed machines (with input queue box + output product box)
    const mOutCap = HF.Data.GAME_CONFIG.MACHINE_OUTPUT_CAPACITY || 3;
    if (Array.isArray(state.machines)) {
      for (let i = 0; i < state.machines.length; i++) {
        const machine = state.machines[i];
        if (!Array.isArray(machine.inputQueue)) machine.inputQueue = [];
        if (!Array.isArray(machine.outputStock)) machine.outputStock = [];

        if (machine.status !== 'crafting' && machine.inputQueue.length > 0 && machine.outputStock.length < mOutCap) {
          machine.recipeId = machine.inputQueue.shift();
          machine.status = 'crafting';
          machine.progressSec = 0;
        }
        if (machine.status === 'crafting' && machine.recipeId) {
          machine.progressSec = (machine.progressSec || 0) + elapsedSec;
          while (machine.status === 'crafting' && machine.recipeId) {
            const recipe = RECIPES[machine.recipeId];
            if (!recipe) { machine.status = 'idle'; machine.recipeId = null; break; }
            if (machine.progressSec < recipe.craftSeconds) break;
            machine.progressSec -= recipe.craftSeconds;
            machine.outputStock.push(machine.recipeId);
            if (machine.inputQueue.length > 0 && machine.outputStock.length < mOutCap) {
              machine.recipeId = machine.inputQueue.shift();
            } else {
              machine.recipeId = null;
              machine.progressSec = 0;
              machine.status = machine.outputStock.length > 0 ? 'ready' : 'idle';
            }
          }
        }
      }
    }

    // 5. Legacy kitchen queue jobs
    for (let i = 0; i < state.kitchenQueue.length; i++) {
      const job = state.kitchenQueue[i];
      if (job.status === 'crafting') {
        const recipe = RECIPES[job.recipeId];
        if (!recipe) continue;
        job.progressSec = Math.min(recipe.craftSeconds, (job.progressSec || 0) + elapsedSec);
        if (job.progressSec >= recipe.craftSeconds) {
          job.status = 'ready';
        }
      }
    }

    // 6. Auto-Operate (⚡ OP) for enabled Animals & Machines ONLY (consumes 1 OP per automated action)
    const isDev = Boolean(HF.Data.GAME_CONFIG.DEV_MODE);
    const hasAutoOp = () => isDev || (state.autoOps || 0) >= 1;
    const consumeAutoOp = () => {
      if (!isDev) state.autoOps = Math.max(0, (state.autoOps || 0) - 1);
    };
    const aniFeedCap = HF.Data.GAME_CONFIG.ANIMAL_FEED_CAPACITY || 3;
    const mInCap = HF.Data.GAME_CONFIG.MACHINE_INPUT_CAPACITY || 3;
    const { MACHINES } = HF.Data;

    for (let i = 0; i < state.animals.length; i++) {
      const animal = state.animals[i];
      if (!animal.autoEnabled) continue;
      const def = ANIMALS[animal.typeId];
      if (!def) continue;
      // Auto-collect ready outputs (1 OP each)
      while ((animal.outputStock || 0) > 0 && hasAutoOp()) {
        animal.outputStock -= 1;
        state.barn[def.productId] = (state.barn[def.productId] || 0) + (def.yieldAmount || 1);
        addXp(state, def.xp || 8);
        consumeAutoOp();
        if (animal.outputStock <= 0 && animal.status === 'ready') {
          animal.status = (animal.feedStock || 0) > 0 ? 'producing' : 'hungry';
        }
      }
      // Auto-feed up to capacity (1 OP each)
      while ((animal.feedStock || 0) < aniFeedCap && hasAutoOp()) {
        const haveFeed = (state.barn && state.barn[def.feedCropId]) || 0;
        const needFeed = def.feedAmount || 1;
        if (haveFeed < needFeed) break;
        state.barn[def.feedCropId] = haveFeed - needFeed;
        if (state.barn[def.feedCropId] <= 0) delete state.barn[def.feedCropId];
        animal.feedStock = (animal.feedStock || 0) + 1;
        if (animal.status !== 'producing' && (animal.outputStock || 0) < aniOutCap) {
          animal.status = 'producing';
          animal.progressSec = 0;
        }
        consumeAutoOp();
      }
    }

    if (Array.isArray(state.machines)) {
      for (let i = 0; i < state.machines.length; i++) {
        const machine = state.machines[i];
        if (!machine.autoEnabled) continue;
        const mDef = MACHINES && MACHINES[machine.typeId];
        if (!mDef) continue;
        if (!Array.isArray(machine.inputQueue)) machine.inputQueue = [];
        if (!Array.isArray(machine.outputStock)) machine.outputStock = [];
        // Auto-collect ready products (1 OP each)
        while (machine.outputStock.length > 0 && hasAutoOp()) {
          const outRecId = machine.outputStock.shift();
          const outRec = RECIPES[outRecId];
          if (outRec) {
            state.barn[outRec.productId] = (state.barn[outRec.productId] || 0) + (outRec.yieldAmount || 1);
            addXp(state, outRec.xp || 10);
            state.stats.craftedCount = (state.stats.craftedCount || 0) + 1;
          }
          consumeAutoOp();
        }
        if (machine.outputStock.length === 0 && machine.status === 'ready') {
          machine.status = machine.inputQueue.length > 0 ? 'crafting' : 'idle';
        }
        // Auto-fill input trough using machine's active selected recipe (1 OP each)
        const chosenRecId = (machine.selectedRecipeId && mDef.recipes.includes(machine.selectedRecipeId))
          ? machine.selectedRecipeId
          : mDef.recipes[0];
        const chosenRec = RECIPES[chosenRecId];
        if (chosenRec && chosenRec.ingredients) {
          const getLoad = () => machine.inputQueue.length + (machine.status === 'crafting' ? 1 : 0);
          while (getLoad() < mInCap && hasAutoOp()) {
            const hasAll = Object.entries(chosenRec.ingredients).every(([id, qty]) => ((state.barn && state.barn[id]) || 0) >= qty);
            if (!hasAll) break;
            Object.entries(chosenRec.ingredients).forEach(([id, qty]) => {
              state.barn[id] -= qty;
              if (state.barn[id] <= 0) delete state.barn[id];
            });
            if (machine.status !== 'crafting' && machine.outputStock.length < mOutCap) {
              machine.recipeId = chosenRecId;
              machine.status = 'crafting';
              machine.progressSec = 0;
            } else {
              machine.inputQueue.push(chosenRecId);
            }
            consumeAutoOp();
          }
        }
      }
    }
  }

  function getPlotRemainingSeconds(plot) {
    if (!plot || plot.status !== 'growing' || !plot.cropId) return 0;
    const crop = HF.Data.CROPS[plot.cropId];
    if (!crop) return 0;
    const remainingProgress = Math.max(0, crop.growSeconds - (plot.progressSec || 0));
    const speed = getPlotSpeedMultiplier(plot);
    return Math.ceil(remainingProgress / speed);
  }

  function canClaimDailyReward(state, nowMs) {
    const today = getLocalDayKey(nowMs);
    return state.daily.lastClaimDayKey !== today;
  }

  HF.State = {
    getLocalDayKey,
    applyDevMode,
    createInitialState,
    sanitizeState,
    addXp,
    advanceSimulation,
    getPlotRemainingSeconds,
    generateOrder,
    refillOrders,
    canClaimDailyReward,
  };
})(window.HappyFarm = window.HappyFarm || {});
