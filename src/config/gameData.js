/**
 * ============================================================================
 * Happy Farm (المزرعة السعيدة) — Game Balance & Content Catalog (v2)
 * ============================================================================
 * DEVELOPER HANDOFF NOTES:
 * - Written using an IIFE namespace (`window.HappyFarm`) so the game runs
 *   directly from `file://` (double-clicking index.html), GitHub Pages, or
 *   inside a Capacitor Android WebView without requiring a build step.
 * - Single source of truth for crops, fruit trees, animals, artisan products,
 *   kitchen/factory recipes, fertilizers, decorations, neighbors, quests, and
 *   daily rewards.
 * - EXTENSION POINT: Add new items to any catalog object below and add matching
 *   SVG artwork in `src/ui/svgArt.js`.
 * ============================================================================
 */
(function (HF) {
  'use strict';

  const GAME_CONFIG = {
    BOARD_SIZE: 16,
    INITIAL_FARM_SIZE: 16,
    TOTAL_PLOTS: 256,
    INITIAL_UNLOCKED_PLOTS: 256,
    MAX_ANIMALS: 8,
    MAX_TREES: 6,
    MAX_MACHINES: 8,
    MAX_PLACED_DECORS: 24,
    ANIMAL_FEED_CAPACITY: 3,
    ANIMAL_OUTPUT_CAPACITY: 3,
    MACHINE_INPUT_CAPACITY: 3,
    MACHINE_OUTPUT_CAPACITY: 3,
    PLOW_COST: 15,
    WATER_SPEED_MULTIPLIER: 2,
    WEED_SLOW_MULTIPLIER: 0.7,
    ENABLE_WEEDS_AND_WATER: false, // Classic Family Farm: no weeds/bugs or mandatory watering; use fertilizer to speed up
    DEV_MODE: true,
    DEV_INFINITE_AMOUNT: 999999999,
    INITIAL_COINS: 250,
    INITIAL_GEMS: 10,
    INITIAL_AUTO_OPS: 50,
    ACTIVE_ORDERS_COUNT: 3,
    ORDER_BONUS_MULTIPLIER: 1.4,
    AUTOSAVE_INTERVAL_MS: 5000,
    SAVE_VERSION: 6,
    // World geometry (isometric, fixed). One soil tile = 56x32 px. The top corner
    // of the farm land never moves, so existing items keep their position when
    // the land expands toward the bottom / bottom-right / bottom-left.
    TILE_W: 56,
    TILE_H: 32,
    TREE_BASE_SCALE: 1 / 3, // linear 1/3 -> ground base area is always 1/9 of a soil plot
    WORLD_W: 3325,
    WORLD_H: 1900,
    ORIGIN_X: 1662,
    ORIGIN_Y: 760,
    BLOCK_TILES: 4,        // each expansion opens a 4x4 tile block
    START_BLOCKS: 4,       // starting land = 4x4 blocks = 16x16 tiles
    MAX_BLOCKS_PER_SIDE: 8,
    LAND_EXPAND_BASE: 500,
    LAND_EXPAND_STEP: 150,
    NEIGHBOR_COOLDOWN_MS: 90 * 1000, // 90 seconds per neighbor visit action
  };

  const PLOT_UNLOCK_COSTS = [
    0, 0, 0, 0, 0, 0, 0, 0, 0,
    60, 90, 130, 180, 240, 320, 420, 540, 680, 850, 1050,
  ];

  const LEVEL_XP_TABLE = [
    0,    // unused
    0,    // Level 1
    40,   // Level 2
    110,  // Level 3
    220,  // Level 4
    380,  // Level 5
    600,  // Level 6
    900,  // Level 7
    1300, // Level 8
    1800, // Level 9
    2400, // Level 10
  ];

  function getXpForLevel(level) {
    if (level <= 1) return 0;
    if (level < LEVEL_XP_TABLE.length) return LEVEL_XP_TABLE[level];
    const extra = level - (LEVEL_XP_TABLE.length - 1);
    return 2400 + extra * 750 + extra * extra * 120;
  }

  function isUnlocked(state, unlockLevel) {
    if (GAME_CONFIG.DEV_MODE) return true;
    return ((state && state.level) || 1) >= (unlockLevel || 1);
  }

  function getCap(normalMax) {
    return GAME_CONFIG.DEV_MODE ? 999 : normalMax;
  }

  /** Crops catalog (Classic Family Farm — المزرعة السعيدة) */
  const CROPS = {
    clover: {
      id: 'clover',
      name: 'برسيم',
      unlockLevel: 1,
      seedCost: 6,
      growSeconds: 18,
      harvestYield: 2,
      sellPrice: 8,
      xp: 4,
      color: '#52b848',
    },
    wheat: {
      id: 'wheat',
      name: 'قمح',
      unlockLevel: 1,
      seedCost: 5,
      growSeconds: 15,
      harvestYield: 2,
      sellPrice: 6,
      xp: 4,
      color: '#e5b842',
    },
    corn: {
      id: 'corn',
      name: 'ذرة',
      unlockLevel: 1,
      seedCost: 10,
      growSeconds: 30,
      harvestYield: 2,
      sellPrice: 11,
      xp: 8,
      color: '#f2c94c',
    },
    carrot: {
      id: 'carrot',
      name: 'جزر',
      unlockLevel: 2,
      seedCost: 15,
      growSeconds: 45,
      harvestYield: 3,
      sellPrice: 11,
      xp: 12,
      color: '#f27d24',
    },
    tomato: {
      id: 'tomato',
      name: 'طماطم',
      unlockLevel: 2,
      seedCost: 22,
      growSeconds: 60,
      harvestYield: 3,
      sellPrice: 15,
      xp: 16,
      color: '#e04f3e',
    },
    strawberry: {
      id: 'strawberry',
      name: 'فراولة',
      unlockLevel: 3,
      seedCost: 35,
      growSeconds: 90,
      harvestYield: 4,
      sellPrice: 18,
      xp: 24,
      color: '#e83e61',
    },
    eggplant: {
      id: 'eggplant',
      name: 'باذنجان',
      unlockLevel: 3,
      seedCost: 42,
      growSeconds: 105,
      harvestYield: 3,
      sellPrice: 28,
      xp: 28,
      color: '#7e3ca8',
    },
    sunflower: {
      id: 'sunflower',
      name: 'دوّار الشمس',
      unlockLevel: 4,
      seedCost: 50,
      growSeconds: 120,
      harvestYield: 3,
      sellPrice: 34,
      xp: 34,
      color: '#f7b731',
    },
    grapes: {
      id: 'grapes',
      name: 'عنب',
      unlockLevel: 4,
      seedCost: 62,
      growSeconds: 140,
      harvestYield: 3,
      sellPrice: 44,
      xp: 40,
      color: '#7e22ce',
    },
    pumpkin: {
      id: 'pumpkin',
      name: 'يقطين',
      unlockLevel: 5,
      seedCost: 75,
      growSeconds: 180,
      harvestYield: 2,
      sellPrice: 80,
      xp: 50,
      color: '#e67e22',
    },
    watermelon: {
      id: 'watermelon',
      name: 'بطيخ',
      unlockLevel: 6,
      seedCost: 110,
      growSeconds: 240,
      harvestYield: 2,
      sellPrice: 120,
      xp: 70,
      color: '#2ecc71',
    },
  };

  /** Fruit trees (permanent orchard trees that bear fruit repeatedly) */
  const TREES = {
    apple_tree: {
      id: 'apple_tree',
      name: 'شجرة تفاح',
      unlockLevel: 2,
      cost: 120,
      produceSeconds: 60,
      productId: 'apple',
      yieldAmount: 2,
      xp: 14,
    },
    orange_tree: {
      id: 'orange_tree',
      name: 'شجرة برتقال',
      unlockLevel: 3,
      cost: 200,
      produceSeconds: 80,
      productId: 'orange',
      yieldAmount: 2,
      xp: 22,
    },
    lemon_tree: {
      id: 'lemon_tree',
      name: 'شجرة ليمون',
      unlockLevel: 4,
      cost: 280,
      produceSeconds: 95,
      productId: 'lemon',
      yieldAmount: 2,
      xp: 28,
    },
    olive_tree: {
      id: 'olive_tree',
      name: 'شجرة زيتون',
      unlockLevel: 5,
      cost: 360,
      produceSeconds: 110,
      productId: 'olive',
      yieldAmount: 3,
      xp: 36,
    },
  };

  /** Animal products, orchard fruits & crafted artisan goods */
  const PRODUCTS = {
    egg: { id: 'egg', name: 'بيض طازج', sellPrice: 22, unlockLevel: 2, category: 'animal' },
    milk: { id: 'milk', name: 'حليب طازج', sellPrice: 44, unlockLevel: 3, category: 'animal' },
    wool: { id: 'wool', name: 'صوف ناعم', sellPrice: 68, unlockLevel: 4, category: 'animal' },
    feather: { id: 'feather', name: 'ريش أبيض', sellPrice: 78, unlockLevel: 2, category: 'animal' },
    goat_milk: { id: 'goat_milk', name: 'حليب ماعز', sellPrice: 95, unlockLevel: 3, category: 'animal' },
    honey: { id: 'honey', name: 'عسل طبيعي', sellPrice: 115, unlockLevel: 5, category: 'animal' },

    apple: { id: 'apple', name: 'تفاح أحمر', sellPrice: 24, unlockLevel: 2, category: 'fruit' },
    orange: { id: 'orange', name: 'برتقال', sellPrice: 36, unlockLevel: 3, category: 'fruit' },
    lemon: { id: 'lemon', name: 'ليمون طازج', sellPrice: 46, unlockLevel: 4, category: 'fruit' },
    olive: { id: 'olive', name: 'زيتون', sellPrice: 42, unlockLevel: 5, category: 'fruit' },

    flour: { id: 'flour', name: 'طحين ناعم', sellPrice: 24, unlockLevel: 1, category: 'crafted' },
    bread: { id: 'bread', name: 'خبز ريفي', sellPrice: 48, unlockLevel: 2, category: 'crafted' },
    cornbread: { id: 'cornbread', name: 'خبز الذرة', sellPrice: 65, unlockLevel: 3, category: 'crafted' },
    cheese: { id: 'cheese', name: 'جبن بلدي', sellPrice: 125, unlockLevel: 3, category: 'crafted' },
    apple_pie: { id: 'apple_pie', name: 'فطيرة تفاح', sellPrice: 115, unlockLevel: 3, category: 'crafted' },
    orange_juice: { id: 'orange_juice', name: 'عصير برتقال', sellPrice: 110, unlockLevel: 3, category: 'crafted' },
    strawberry_jam: { id: 'strawberry_jam', name: 'مربى الفراولة', sellPrice: 225, unlockLevel: 4, category: 'crafted' },
    lemonade: { id: 'lemonade', name: 'عصير ليمون بالعسل', sellPrice: 220, unlockLevel: 5, category: 'crafted' },
    olive_oil: { id: 'olive_oil', name: 'زيت زيتون بكر', sellPrice: 195, unlockLevel: 5, category: 'crafted' },
    pumpkin_pie: { id: 'pumpkin_pie', name: 'فطيرة اليقطين', sellPrice: 185, unlockLevel: 5, category: 'crafted' },
    scarf: { id: 'scarf', name: 'وشاح صوف', sellPrice: 245, unlockLevel: 3, category: 'crafted' },
  };

  /** Animals catalog (Classic Family Farm feed chains) */
  const ANIMALS = {
    cow: {
      id: 'cow',
      name: 'بقرة هولشتاين',
      unlockLevel: 1,
      cost: 150,
      feedCropId: 'clover',
      feedAmount: 1,
      produceSeconds: 50,
      productId: 'milk',
      yieldAmount: 1,
      xp: 14,
    },
    chicken: {
      id: 'chicken',
      name: 'قن الدجاج',
      unlockLevel: 2,
      cost: 90,
      feedCropId: 'corn',
      feedAmount: 1,
      produceSeconds: 40,
      productId: 'egg',
      yieldAmount: 1,
      xp: 10,
    },
    sheep: {
      id: 'sheep',
      name: 'خروف',
      unlockLevel: 3,
      cost: 240,
      feedCropId: 'clover',
      feedAmount: 1,
      produceSeconds: 80,
      productId: 'wool',
      yieldAmount: 1,
      xp: 22,
    },
    duck: {
      id: 'duck',
      name: 'بطة البحيرة',
      unlockLevel: 2,
      cost: 185,
      feedCropId: 'wheat',
      feedAmount: 1,
      produceSeconds: 55,
      productId: 'feather',
      yieldAmount: 1,
      xp: 16,
    },
    goat: {
      id: 'goat',
      name: 'ماعز الجبل',
      unlockLevel: 3,
      cost: 260,
      feedCropId: 'corn',
      feedAmount: 1,
      produceSeconds: 70,
      productId: 'goat_milk',
      yieldAmount: 1,
      xp: 24,
    },
    bee: {
      id: 'bee',
      name: 'خلية نحل',
      unlockLevel: 4,
      cost: 350,
      feedCropId: 'sunflower',
      feedAmount: 1,
      autoForageCrops: ['clover', 'sunflower'],
      produceSeconds: 95,
      productId: 'honey',
      yieldAmount: 1,
      xp: 32,
    },
  };

  /** On-Farm Machines catalog (placed directly on the farm land) */
  const MACHINES = {
    mill: {
      id: 'mill',
      name: 'مطحنة الطحين',
      unlockLevel: 1,
      cost: 220,
      recipes: ['flour'],
      description: 'تطحن القمح إلى طحين ناعم للمخبز.',
    },
    cheese_maker: {
      id: 'cheese_maker',
      name: 'آلة الجبن',
      unlockLevel: 2,
      cost: 300,
      recipes: ['cheese'],
      description: 'تحوّل الحليب الطازج إلى جبن بلدي.',
    },
    bakery: {
      id: 'bakery',
      name: 'المخبز الريفي',
      unlockLevel: 2,
      cost: 420,
      recipes: ['bread', 'cornbread', 'apple_pie', 'pumpkin_pie'],
      description: 'يخبز الطحين والبيض والفواكه إلى خبز وفطائر.',
    },
    juicer: {
      id: 'juicer',
      name: 'آلة العصير والمربى',
      unlockLevel: 3,
      cost: 380,
      recipes: ['orange_juice', 'strawberry_jam', 'lemonade', 'olive_oil'],
      description: 'تعصر الفواكه والزيتون إلى عصائر ومربى وزيت.',
    },
    loom: {
      id: 'loom',
      name: 'معمل النسيج',
      unlockLevel: 3,
      cost: 410,
      recipes: ['scarf'],
      description: 'ينسج الصوف الناعم إلى أوشحة ريفية فاخرة.',
    },
  };

  /** Kitchen & Farm Machines Recipes */
  const RECIPES = {
    flour: {
      id: 'flour',
      productId: 'flour',
      machineId: 'mill',
      machine: 'مطحنة الطحين',
      name: 'طحين ناعم',
      unlockLevel: 1,
      craftSeconds: 20,
      ingredients: { wheat: 2 },
      xp: 10,
    },
    bread: {
      id: 'bread',
      productId: 'bread',
      machineId: 'bakery',
      machine: 'المخبز الريفي',
      name: 'خبز ريفي',
      unlockLevel: 2,
      craftSeconds: 25,
      ingredients: { flour: 1, egg: 1 },
      xp: 16,
    },
    cornbread: {
      id: 'cornbread',
      productId: 'cornbread',
      machineId: 'bakery',
      machine: 'المخبز الريفي',
      name: 'خبز الذرة',
      unlockLevel: 3,
      craftSeconds: 35,
      ingredients: { corn: 2, egg: 1 },
      xp: 24,
    },
    cheese: {
      id: 'cheese',
      productId: 'cheese',
      machineId: 'cheese_maker',
      machine: 'آلة الجبن',
      name: 'جبن بلدي',
      unlockLevel: 2,
      craftSeconds: 40,
      ingredients: { milk: 1 },
      xp: 26,
    },
    apple_pie: {
      id: 'apple_pie',
      productId: 'apple_pie',
      machineId: 'bakery',
      machine: 'المخبز الريفي',
      name: 'فطيرة تفاح',
      unlockLevel: 3,
      craftSeconds: 45,
      ingredients: { apple: 2, flour: 1, egg: 1 },
      xp: 34,
    },
    orange_juice: {
      id: 'orange_juice',
      productId: 'orange_juice',
      machineId: 'juicer',
      machine: 'آلة العصير والمربى',
      name: 'عصير برتقال',
      unlockLevel: 3,
      craftSeconds: 35,
      ingredients: { orange: 2 },
      xp: 26,
    },
    strawberry_jam: {
      id: 'strawberry_jam',
      productId: 'strawberry_jam',
      machineId: 'juicer',
      machine: 'آلة العصير والمربى',
      name: 'مربى الفراولة',
      unlockLevel: 4,
      craftSeconds: 55,
      ingredients: { strawberry: 3, honey: 1 },
      xp: 48,
    },
    lemonade: {
      id: 'lemonade',
      productId: 'lemonade',
      machineId: 'juicer',
      machine: 'آلة العصير والمربى',
      name: 'عصير ليمون بالعسل',
      unlockLevel: 5,
      craftSeconds: 50,
      ingredients: { lemon: 2, honey: 1 },
      xp: 46,
    },
    olive_oil: {
      id: 'olive_oil',
      productId: 'olive_oil',
      machineId: 'juicer',
      machine: 'آلة العصير والمربى',
      name: 'زيت زيتون بكر',
      unlockLevel: 5,
      craftSeconds: 60,
      ingredients: { olive: 3 },
      xp: 50,
    },
    pumpkin_pie: {
      id: 'pumpkin_pie',
      productId: 'pumpkin_pie',
      machineId: 'bakery',
      machine: 'المخبز الريفي',
      name: 'فطيرة اليقطين',
      unlockLevel: 5,
      craftSeconds: 70,
      ingredients: { pumpkin: 1, flour: 1, egg: 1 },
      xp: 55,
    },
    scarf: {
      id: 'scarf',
      productId: 'scarf',
      machineId: 'loom',
      machine: 'معمل النسيج',
      name: 'وشاح صوف',
      unlockLevel: 3,
      craftSeconds: 45,
      ingredients: { wool: 2 },
      xp: 36,
    },
  };

  /** Fertilizers & Tree Watering Cans (placeable small on-farm supplies) */
  const FERTILIZERS = {
    normal: {
      id: 'normal',
      target: 'crop',
      tier: 'normal',
      boostRatio: 0.25,
      name: 'سماد تربة عادي',
      shortName: 'سماد +25%',
      description: 'للمحاصيل فقط: يسرّع النمو بنسبة 25% (4 مرات = 100%).',
      coinCost: 15,
      gemCost: 0,
    },
    super: {
      id: 'super',
      target: 'crop',
      tier: 'super',
      boostRatio: 1,
      name: 'سماد تربة خارق',
      shortName: 'سماد 100%',
      description: 'للمحاصيل فقط: ينضج المحصول 100% من مرة واحدة!',
      coinCost: 0,
      gemCost: 1,
    },
    tree_normal: {
      id: 'tree_normal',
      target: 'tree',
      tier: 'normal',
      boostRatio: 0.25,
      name: 'دلو سقاية أشجار عادي',
      shortName: 'سقاية +25%',
      description: 'للأشجار فقط: يسرّع نمو الشجرة بنسبة 25% (4 مرات = 100%).',
      coinCost: 20,
      gemCost: 0,
    },
    tree_super: {
      id: 'tree_super',
      target: 'tree',
      tier: 'super',
      boostRatio: 1,
      name: 'دلو سقاية أشجار خارق',
      shortName: 'سقاية 100%',
      description: 'للأشجار فقط: ينضج الشجرة 100% من مرة واحدة!',
      coinCost: 0,
      gemCost: 1,
    },
  };

  /** Farm Yard Decorations with passive gameplay perks */
  const DECORATIONS = {
    scarecrow: {
      id: 'scarecrow',
      name: 'فزّاعة الحقل',
      unlockLevel: 2,
      cost: 110,
      currency: 'coins',
      perkText: 'تقلل ظهور الأعشاب والآفات بنسبة 60%',
    },
    well: {
      id: 'well',
      name: 'بئر ماء عذب',
      unlockLevel: 2,
      cost: 160,
      currency: 'coins',
      perkText: 'يزيد مكافأة السقاية (+2 XP عند السقي)',
    },
    windmill: {
      id: 'windmill',
      name: 'طاحونة القمح',
      unlockLevel: 3,
      cost: 320,
      currency: 'coins',
      perkText: 'تزيد أرباح لوحة الطلبات بنسبة +15%',
    },
    doghouse: {
      id: 'doghouse',
      name: 'كلب الحراسة (رعد)',
      unlockLevel: 4,
      cost: 3,
      currency: 'gems',
      perkText: 'يمنح +2 عملة و +1 XP إضافية عند كل حصاد',
    },
  };

  /** Placeable On-Farm Decorations (placed & moved freely on the farm land) */
  const PLACED_DECORS = {
    flower_bed: {
      id: 'flower_bed',
      name: 'حوض زهور ريفي',
      unlockLevel: 1,
      cost: 35,
      xp: 6,
      description: 'باقة زهور ملونة تزيّن ممرات المزرعة.',
    },
    hay_bale: {
      id: 'hay_bale',
      name: 'كومة قش ذهبية',
      unlockLevel: 1,
      cost: 45,
      xp: 8,
      description: 'بالة قش كلاسيكية بجانب الحظيرة والحيوانات.',
    },
    stone_well: {
      id: 'stone_well',
      name: 'بئر ماء حجري',
      unlockLevel: 1,
      cost: 120,
      xp: 16,
      description: 'بئر حجري ريفي بسقف خشبي ودلو ماء.',
    },
    village_fountain: {
      id: 'village_fountain',
      name: 'نافورة القرية',
      unlockLevel: 2,
      cost: 180,
      xp: 24,
      description: 'نافورة حجرية بمياه متدفقة متحركة في قلب المزرعة.',
    },
  };

  /** Friendly Neighbor Farms (classic Happy Farm social loop) */
  const NEIGHBORS = [
    {
      id: 'salem',
      name: 'مزرعة العم سالم',
      avatar: '👨‍🌾',
      level: 4,
      specialty: 'wheat',
      stealItem: 'wheat',
      stealQty: 2,
    },
    {
      id: 'sara',
      name: 'مزرعة أم سارة',
      avatar: '👩‍🌾',
      level: 6,
      specialty: 'strawberry',
      stealItem: 'strawberry',
      stealQty: 2,
    },
    {
      id: 'khalid',
      name: 'مزرعة أبو خالد',
      avatar: '🧑‍🌾',
      level: 8,
      specialty: 'apple',
      stealItem: 'egg',
      stealQty: 1,
    },
  ];

  /** Daily Gift Streak (1..7 days) */
  const DAILY_REWARDS = [
    { day: 1, coins: 40, gems: 1, normalFert: 1, label: '40 عملة + 1 جوهرة + سماد' },
    { day: 2, coins: 65, gems: 1, normalFert: 2, label: '65 عملة + 1 جوهرة + 2 سماد' },
    { day: 3, coins: 90, gems: 2, normalFert: 2, label: '90 عملة + 2 جوهرة + 2 سماد' },
    { day: 4, coins: 120, gems: 2, normalFert: 3, label: '120 عملة + 2 جوهرة + 3 سماد' },
    { day: 5, coins: 160, gems: 3, normalFert: 3, label: '160 عملة + 3 جواهر + 3 سماد' },
    { day: 6, coins: 220, gems: 3, normalFert: 4, label: '220 عملة + 3 جواهر + 4 سماد' },
    { day: 7, coins: 350, gems: 5, normalFert: 5, label: '350 عملة + 5 جواهر + 5 سماد!' },
  ];

  function getItemInfo(itemId) {
    if (CROPS[itemId]) {
      return Object.assign({}, CROPS[itemId], { category: 'crop' });
    }
    if (PRODUCTS[itemId]) {
      return PRODUCTS[itemId];
    }
    return null;
  }

  const QUESTS = [
    {
      id: 'q_plow_3',
      title: 'تجهيز التربة',
      description: 'احرث 3 قطع أرض باستخدام أداة المحراث.',
      statKey: 'plowedCount',
      target: 3,
      rewardCoins: 35,
      rewardGems: 1,
      rewardXp: 15,
    },
    {
      id: 'q_water_4',
      title: 'رعاية وسقاية',
      description: 'اسقِ 4 محاصيل لتسريع نموها للضعف.',
      statKey: 'wateredCount',
      target: 4,
      rewardCoins: 50,
      rewardGems: 1,
      rewardXp: 20,
    },
    {
      id: 'q_harvest_5',
      title: 'أول حصاد وفير',
      description: 'احصد 5 محاصيل ناضجة من أرضك.',
      statKey: 'harvestedCount',
      target: 5,
      rewardCoins: 60,
      rewardGems: 1,
      rewardXp: 25,
    },
    {
      id: 'q_clean_2',
      title: 'مزارع نظيف',
      description: 'نظّف الأعشاب أو الآفات من الحقول مرتين.',
      statKey: 'cleanedCount',
      target: 2,
      rewardCoins: 55,
      rewardGems: 1,
      rewardXp: 25,
    },
    {
      id: 'q_sell_12',
      title: 'تاجر القرية',
      description: 'بِع 12 منتجاً أو محصولاً عبر الحظيرة أو الطلبات.',
      statKey: 'soldItemsCount',
      target: 12,
      rewardCoins: 95,
      rewardGems: 2,
      rewardXp: 40,
    },
    {
      id: 'q_animal_1',
      title: 'أصدقاء المزرعة',
      description: 'اشترِ أول حيوان من المتجر واعتنِ به.',
      statKey: 'animalsBoughtCount',
      target: 1,
      rewardCoins: 90,
      rewardGems: 2,
      rewardXp: 35,
    },
    {
      id: 'q_tree_1',
      title: 'بستان الفواكه',
      description: 'اغرس شجرة مثمرة في البستان.',
      statKey: 'treesBoughtCount',
      target: 1,
      rewardCoins: 110,
      rewardGems: 2,
      rewardXp: 40,
    },
    {
      id: 'q_neighbor_2',
      title: 'جار ودود (أو مشاغب!)',
      description: 'زُر مزارع الجيران مرتين للمساعدة أو القطف.',
      statKey: 'neighborVisitsCount',
      target: 2,
      rewardCoins: 80,
      rewardGems: 2,
      rewardXp: 35,
    },
    {
      id: 'q_orders_3',
      title: 'توصيل سريع',
      description: 'أكمل 3 طلبات من لوحة الطلبات.',
      statKey: 'ordersCompletedCount',
      target: 3,
      rewardCoins: 150,
      rewardGems: 3,
      rewardXp: 55,
    },
  ];

  HF.Data = {
    GAME_CONFIG,
    PLOT_UNLOCK_COSTS,
    LEVEL_XP_TABLE,
    getXpForLevel,
    isUnlocked,
    getCap,
    CROPS,
    TREES,
    PRODUCTS,
    ANIMALS,
    MACHINES,
    RECIPES,
    FERTILIZERS,
    DECORATIONS,
    PLACED_DECORS,
    NEIGHBORS,
    DAILY_REWARDS,
    QUESTS,
    getItemInfo,
  };
})(window.HappyFarm = window.HappyFarm || {});
