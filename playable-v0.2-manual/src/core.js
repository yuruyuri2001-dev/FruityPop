/**
 * Core game data, Suika 11-Tier Golden Ratio Chain (r = 0.20 -> 1.72),
 * Original Suika Spawn Table (20% uniform T1-T5 for Fruit, uniform W1-W3 for Water),
 * 15-Stage Order Curve (T6+ / W4+ start), Manual 4-Order Waves, and Persistent-Board Progression.
 */

export const ORDER_SLOTS = 1;
export const BASE_WAVE_ORDER_QUOTA = 4;
export const WAVE_ORDER_STEP = 0;
export const WATER_UNLOCK_STAGE_LEVEL = 4; // Stage 5 (0-indexed level 4)
export const MILESTONE_START_STAGE_LEVEL = 8; // Stage 9+
export const MILESTONE_START_TIER = 10;     // Prestige T10-T11 peaks
export const RESCUE_COOLDOWN_SECONDS = 25;
export const OVER_TIER_BONUS_MULT = 1.25;
export const JACKPOT_WATER_POP_POINTS = 3500;
export const FEVER_DURATION_DROPS = 7;
export const FEVER_EXTEND_PER_ORDER = 2;
export const FEVER_MAX_DROPS = 10;
export const FEVER_MULTIPLIER = 2;
export const FEVER_COMBO_STEP_BONUS = 0.15;
export const FEVER_SHOCKWAVE_MAX_CLEAR = 0;
export const FEVER_SHOCKWAVE_MAX_TIER = 2;
export const BASE_OVERFLOW_GRACE_SECONDS = 2.0;
export const MIN_OVERFLOW_GRACE_SECONDS = 1.5;
export const BOARD_CLEAR_BONUS_POINTS = 500;
export const JACKPOT_MAX_FRUIT_POP_POINTS = 5000;
export const PRESTIGE_MIN_TIER = 9;
export const PRESTIGE_TIER_BONUS_POINTS = 1200;

export function getPrestigeReward(tier) {
  if (tier === 9) {
    return { tier: 9, points: 1200, orderProgress: 1, clearStage: false, label: 'DỨA LV9' };
  }
  if (tier === 10) {
    return { tier: 10, points: 2500, orderProgress: 2, clearStage: false, label: 'DƯA LƯỚI LV10' };
  }
  if (tier === 11) {
    return { tier: 11, points: 5000, orderProgress: 4, clearStage: true, label: 'DƯA HẤU LV11' };
  }
  return null;
}

export const CHAINS = {
  fruit: {
    id: 'fruit',
    name: 'Trái Cây',
    shape: 'circle',
    maxTier: 11,
    popAtMaxTier: true,
    density: 1.0,
    friction: 0.14,
    bounciness: 0.22,
    tiers: [
      { tier: 1, code: '1', name: 'Vải', radius: 0.20, color: '#d92648', accent: '#991630', spawnWeight: 20 },
      { tier: 2, code: '2', name: 'Chôm chôm', radius: 0.27, color: '#f04e1f', accent: '#ad320f', spawnWeight: 20 },
      { tier: 3, code: '3', name: 'Măng cụt', radius: 0.36, color: '#6b2ca8', accent: '#441670', spawnWeight: 20 },
      { tier: 4, code: '4', name: 'Táo ta', radius: 0.46, color: '#53b828', accent: '#337a14', spawnWeight: 20 },
      { tier: 5, code: '5', name: 'Xoài', radius: 0.58, color: '#e6a312', accent: '#a37108', spawnWeight: 20 },
      { tier: 6, code: '6', name: 'Thanh long', radius: 0.72, color: '#eb287a', accent: '#a31450', spawnWeight: 0 },
      { tier: 7, code: '7', name: 'Mít', radius: 0.88, color: '#949e22', accent: '#626911', spawnWeight: 0 },
      { tier: 8, code: '8', name: 'Bưởi', radius: 1.06, color: '#2ca87a', accent: '#1a6b4d', spawnWeight: 0 },
      { tier: 9, code: '9', name: 'Dứa', radius: 1.26, color: '#d98a16', accent: '#fef08a', spawnWeight: 0, isPrestige: true },
      { tier: 10, code: '10', name: 'Dưa lưới', radius: 1.48, color: '#7c3aed', accent: '#ddd6fe', spawnWeight: 0, isPrestige: true },
      { tier: 11, code: '11', name: 'Dưa hấu', radius: 1.72, color: '#219653', accent: '#fef08a', spawnWeight: 0, isPrestige: true }
    ]
  },
  water: {
    id: 'water',
    name: 'Nước Lỏng',
    shape: 'blob',
    maxTier: 7,
    popAtMaxTier: true,
    density: 0.9,
    friction: 0.018,
    bounciness: 0.34,
    tiers: [
      { tier: 1, code: '1', name: 'Giọt sương', radius: 0.22, color: '#38bdf8', accent: '#e0f2fe', spawnWeight: 33 },
      { tier: 2, code: '2', name: 'Tách trà', radius: 0.30, color: '#06b6d4', accent: '#cffafe', spawnWeight: 33 },
      { tier: 3, code: '3', name: 'Ly đá', radius: 0.40, color: '#2563eb', accent: '#dbeafe', spawnWeight: 34 },
      { tier: 4, code: '4', name: 'Bình nước', radius: 0.52, color: '#4f46e5', accent: '#e0e7ff', spawnWeight: 0 },
      { tier: 5, code: '5', name: 'Ca lớn', radius: 0.66, color: '#0d9488', accent: '#ccfbf1', spawnWeight: 0 },
      { tier: 6, code: '6', name: 'Xô nước', radius: 0.82, color: '#7c3aed', accent: '#ede9fe', spawnWeight: 0, isPrestige: true },
      { tier: 7, code: '7', name: 'Bể sóng', radius: 1.02, color: '#0284c7', accent: '#fef08a', spawnWeight: 0, isPrestige: true }
    ]
  }
};

export const BOOSTER_THEMES = [
  {
    id: 'fruit',
    name: 'Trái Cây Tươi',
    shortName: 'Trái Cây',
    badgeColor: '#53b828',
    material: 'fruit',
    bucketBg: '#181614',
    bucketBorder: '#352e27',
    dishes: []
  },
  {
    id: 'milk',
    name: 'Booster: Sữa Kem',
    shortName: 'Sữa',
    badgeColor: '#64a6d6',
    material: 'milk',
    bucketBg: '#1d1918',
    bucketBorder: '#4a3d37',
    dishes: [
      { key: 'drink_01_suachua', title: 'Sữa chua hoa quả', color: '#64a6d6' },
      { key: 'drink_04_banhflan', title: 'Bánh flan sữa', color: '#cc8931' },
      { key: 'drink_06_caphe', title: 'Cà phê sữa', color: '#8c522a' },
      { key: 'drink_11_trasua', title: 'Trà sữa', color: '#c98c53' }
    ]
  },
  {
    id: 'icecream',
    name: 'Booster: Thạch Pha Lê',
    shortName: 'Kem',
    badgeColor: '#d95c8e',
    material: 'gem',
    bucketBg: '#131922',
    bucketBorder: '#2c3d55',
    dishes: [
      { key: 'drink_07_hoaquadam', title: 'Kem hoa quả', color: '#439799' },
      { key: 'drink_08_kemsoda', title: 'Kem soda', color: '#227ce8' },
      { key: 'drink_09_sinhto', title: 'Kem mặn', color: '#d95c8e' },
      { key: 'drink_10_bingsu', title: 'Kem Bingsu', color: '#bd84d9' }
    ]
  },
  {
    id: 'tea',
    name: 'Booster: Trà Hoàng Kim',
    shortName: 'Trà',
    badgeColor: '#dfb024',
    material: 'tea',
    bucketBg: '#141a14',
    bucketBorder: '#35472f',
    dishes: [
      { key: 'drink_02_trachanh', title: 'Trà chanh', color: '#dfb024' },
      { key: 'drink_03_tradao', title: 'Trà đào', color: '#eb8b2d' },
      { key: 'drink_05_matcha', title: 'Matcha trái cây', color: '#5a8f3d' }
    ]
  }
];

// Per-Booster visual color skins for Tiers 1..11 (simulating graphic changes per Booster)
export const BOOSTER_TIER_PALETTES = {
  milk: [
    { color: '#c44569', accent: '#ffe4ec' }, // T1 Strawberry Milk
    { color: '#d97254', accent: '#ffeadb' }, // T2 Peach Milk
    { color: '#7b5fa8', accent: '#ede4ff' }, // T3 Taro Milk
    { color: '#58a878', accent: '#dffce9' }, // T4 Melon Milk
    { color: '#d49a35', accent: '#fff4d1' }, // T5 Mango Milk
    { color: '#c9578c', accent: '#ffe0f0' }, // T6 Dragonfruit Milk
    { color: '#8e9e42', accent: '#f3f8d4' }, // T7 Jackfruit Milk
    { color: '#2b8a6e', accent: '#d1fae5' }, // T8 Honeydew Milk
    { color: '#c98e2c', accent: '#fef3c7' }, // T9 Pineapple Cream
    { color: '#7e6bc4', accent: '#ede9fe' }, // T10 Taro Melon
    { color: '#3888b8', accent: '#fef08a' }  // T11 Milk Melon Supreme
  ],
  icecream: [
    { color: '#e03e6b', accent: '#ffd6e4' }, // T1 Berry Sorbet
    { color: '#e86a42', accent: '#ffe1d6' }, // T2 Mandarin Gelato
    { color: '#6b48b8', accent: '#e4d9ff' }, // T3 Grape Gelato
    { color: '#1b9e82', accent: '#ccfbf1' }, // T4 Mint Scoop
    { color: '#eb9c15', accent: '#fef3c7' }, // T5 Vanilla Mango
    { color: '#db2b83', accent: '#fce7f3' }, // T6 Berry Swirl
    { color: '#7ca321', accent: '#ecfccb' }, // T7 Pistachio Scoop
    { color: '#0e7490', accent: '#cffafe' }, // T8 Blue Sorbet
    { color: '#d97706', accent: '#fef9c3' }, // T9 Waffle Gold
    { color: '#7c3aed', accent: '#ede9fe' }, // T10 Berry Gelato
    { color: '#0284c7', accent: '#fef08a' }  // T11 Frost Watermelon
  ],
  tea: [
    { color: '#b8324f', accent: '#fbd5dc' }, // T1 Hibiscus Tea
    { color: '#c45a28', accent: '#fde2d2' }, // T2 Thai Tea
    { color: '#5c3c8c', accent: '#e7dcf7' }, // T3 Butterfly Pea
    { color: '#467d38', accent: '#dcedd6' }, // T4 Matcha Green
    { color: '#bf851b', accent: '#faecc8' }, // T5 Honey Oolong
    { color: '#b53168', accent: '#fad7e6' }, // T6 Rose Berry Tea
    { color: '#757d26', accent: '#eef2cc' }, // T7 Jasmine Gold
    { color: '#1e6e58', accent: '#ccfbf1' }, // T8 Oolong Jade
    { color: '#b57b1b', accent: '#fef3c7' }, // T9 Amber Tea
    { color: '#674ea7', accent: '#ddd6fe' }, // T10 Lavender Tea
    { color: '#1f6f9e', accent: '#fef08a' }  // T11 Royal Tea Melon
  ]
};

// Fixed 15-Stage main order curve (calibrated for original Suika T1-T5 fruit drops & W1-W3 water drops):
// - Stage 1-4: single-board Fruit orders starting at T6+ (must merge beyond T5 drop pool)
// - Stage 5+: unlocks Liquid Water Board; every main order demands 1 Fruit (T6+..T10+) + 1 Water (W4+..W6+)
const STAGE_MAIN_PATTERNS = [
  { mult: 1.0,  reqs: [{ chainId: 'fruit', tier: 6, qty: 1, allowHigher: true }] }, // Stage 1
  { mult: 1.15, reqs: [{ chainId: 'fruit', tier: 6, qty: 1, allowHigher: true }, { chainId: 'fruit', tier: 3, qty: 1 }] }, // Stage 2
  { mult: 1.25, reqs: [{ chainId: 'fruit', tier: 7, qty: 1, allowHigher: true }] }, // Stage 3
  { mult: 1.35, reqs: [{ chainId: 'fruit', tier: 7, qty: 1, allowHigher: true }, { chainId: 'fruit', tier: 4, qty: 1 }] }, // Stage 4
  { mult: 1.55, reqs: [{ chainId: 'fruit', tier: 6, qty: 1, allowHigher: true }, { chainId: 'water', tier: 4, qty: 1, allowHigher: true }] }, // Stage 5
  { mult: 1.65, reqs: [{ chainId: 'fruit', tier: 7, qty: 1, allowHigher: true }, { chainId: 'water', tier: 4, qty: 1, allowHigher: true }] }, // Stage 6
  { mult: 1.75, reqs: [{ chainId: 'fruit', tier: 7, qty: 1, allowHigher: true }, { chainId: 'water', tier: 5, qty: 1, allowHigher: true }] }, // Stage 7
  { mult: 1.85, reqs: [{ chainId: 'fruit', tier: 8, qty: 1, allowHigher: true }, { chainId: 'water', tier: 4, qty: 1, allowHigher: true }] }, // Stage 8
  { mult: 1.95, reqs: [{ chainId: 'fruit', tier: 8, qty: 1, allowHigher: true }, { chainId: 'water', tier: 5, qty: 1, allowHigher: true }] }, // Stage 9
  { mult: 2.05, reqs: [{ chainId: 'fruit', tier: 8, qty: 1, allowHigher: true }, { chainId: 'water', tier: 5, qty: 1, allowHigher: true }] }, // Stage 10
  { mult: 2.15, reqs: [{ chainId: 'fruit', tier: 9, qty: 1, allowHigher: true }, { chainId: 'water', tier: 5, qty: 1, allowHigher: true }] }, // Stage 11
  { mult: 2.25, reqs: [{ chainId: 'fruit', tier: 9, qty: 1, allowHigher: true }, { chainId: 'water', tier: 6, qty: 1, allowHigher: true }] }, // Stage 12
  { mult: 2.35, reqs: [{ chainId: 'fruit', tier: 9, qty: 1, allowHigher: true }, { chainId: 'water', tier: 6, qty: 1, allowHigher: true }] }, // Stage 13
  { mult: 2.45, reqs: [{ chainId: 'fruit', tier: 10, qty: 1, allowHigher: true }, { chainId: 'water', tier: 6, qty: 1, allowHigher: true }] }, // Stage 14
  { mult: 2.6,  reqs: [{ chainId: 'fruit', tier: 10, qty: 1, allowHigher: true }, { chainId: 'water', tier: 6, qty: 1, allowHigher: true }] }  // Stage 15+
];

let _nextOrderUid = 1;

function randInt(maxExclusive, rng) {
  return Math.min(maxExclusive - 1, Math.floor(rng() * maxExclusive));
}

export function isWaterUnlocked(boosterLevel = 0) {
  return Math.max(0, Math.floor(boosterLevel)) >= WATER_UNLOCK_STAGE_LEVEL;
}

export function getTierVisual(tier, boosterLevel = 0, chainId = 'fruit') {
  const chain = CHAINS[chainId] || CHAINS.fruit;
  const idx = Math.max(0, Math.min(chain.maxTier - 1, (tier || 1) - 1));
  const base = chain.tiers[idx];
  if (chainId === 'water') {
    return {
      ...base,
      chainId: 'water',
      material: 'water'
    };
  }
  const phase = getBoosterPhaseInfo(boosterLevel);
  const palette = BOOSTER_TIER_PALETTES[phase.id];
  const override = palette?.[idx];
  if (!override) {
    return {
      ...base,
      chainId: 'fruit',
      material: phase.material
    };
  }
  return {
    ...base,
    chainId: 'fruit',
    color: override.color,
    accent: override.accent,
    material: phase.material
  };
}

/**
 * Fixed 4-order Stage quota (no progressive quota escalation).
 */
export function getPhaseOrderQuota(_boosterLevel = 0) {
  return BASE_WAVE_ORDER_QUOTA;
}

/**
 * Stage 1-3 hold a 2.0s overflow grace; Stage 4-15+ tighten smoothly down to 1.5s.
 */
export function getOverflowGraceSeconds(boosterLevel = 0) {
  const safeLevel = Math.max(0, Math.floor(boosterLevel));
  if (safeLevel <= 2) return BASE_OVERFLOW_GRACE_SECONDS;
  return Math.max(
    MIN_OVERFLOW_GRACE_SECONDS,
    Math.round((BASE_OVERFLOW_GRACE_SECONDS - (safeLevel - 2) * 0.045) * 100) / 100
  );
}

/**
 * Original Suika drop table:
 * - Fruit: strictly uniform 20% across T1-T5 at all stages.
 * - Water: uniform ~33.3% across W1-W3 at all stages.
 */
export function getSpawnTableForWave(_waveLevel = 0, chainId = 'fruit') {
  if (chainId === 'water') {
    return [
      { tier: 1, weight: 1 },
      { tier: 2, weight: 1 },
      { tier: 3, weight: 1 }
    ];
  }
  return [
    { tier: 1, weight: 20 },
    { tier: 2, weight: 20 },
    { tier: 3, weight: 20 },
    { tier: 4, weight: 20 },
    { tier: 5, weight: 20 }
  ];
}

export function getRewardFruitTier(boosterLevel = 0, chainId = 'fruit') {
  if (chainId === 'water') {
    return 3; // W3 Ly đá starter drop for Liquid board
  }
  const safeLevel = Math.max(0, Math.floor(boosterLevel));
  if (safeLevel <= 4) return 5; // Stage 1-5: T5 Xoài
  return 6;                      // Stage 6+: T6 Thanh long
}

export function getWaveSpawnBounds(waveLevel = 0, chainId = 'fruit') {
  const table = getSpawnTableForWave(waveLevel, chainId);
  return {
    minTier: table[0].tier,
    maxTier: table[table.length - 1].tier
  };
}

function getStageMainPattern(waveLevel = 0) {
  const w = Math.max(0, Math.min(STAGE_MAIN_PATTERNS.length - 1, Math.floor(waveLevel)));
  return STAGE_MAIN_PATTERNS[w];
}

export function getStageMainTargetTier(waveLevel = 0) {
  return getStageMainPattern(waveLevel).reqs[0].tier;
}

export function getBoosterPhaseInfo(boosterLevel = 0) {
  const safeLevel = Math.max(0, Math.floor(boosterLevel));
  const themeIdx = safeLevel % BOOSTER_THEMES.length;
  const theme = BOOSTER_THEMES[themeIdx];
  const multiplier = Math.round((1.0 + safeLevel * 0.5) * 100) / 100;
  return {
    level: safeLevel,
    id: theme.id,
    name: theme.name,
    shortName: theme.shortName,
    badgeColor: theme.badgeColor,
    material: theme.material || 'fruit',
    bucketBg: theme.bucketBg || '#181614',
    bucketBorder: theme.bucketBorder || '#352e27',
    dishes: theme.dishes,
    multiplier
  };
}

export function getEffectiveScoreMultiplier(baseMultiplier = 1.0, feverDropsLeft = 0, feverComboCount = 0) {
  const safeBase = Math.max(1.0, baseMultiplier);
  if (feverDropsLeft <= 0) return safeBase;
  const comboFactor = 1 + Math.max(0, feverComboCount) * FEVER_COMBO_STEP_BONUS;
  return Math.round(safeBase * FEVER_MULTIPLIER * comboFactor * 100) / 100;
}

function buildOrderFromPattern(pattern, phase, rng, { isMilestone = false, isRescue = false, customTitle = '', customColor = '' } = {}) {
  let resultTitle = customTitle || (isMilestone ? 'Mốc Đỉnh' : '');
  let resultColor = customColor || phase.badgeColor;
  let resultKey = '';

  if (!customTitle && phase.dishes.length > 0) {
    const dish = phase.dishes[randInt(phase.dishes.length, rng)];
    resultTitle = dish.title;
    resultColor = dish.color;
    resultKey = dish.key;
  }

  return {
    id: `ord-${_nextOrderUid++}`,
    boosterLevel: phase.level,
    isMilestone,
    isRescue,
    resultTitle,
    resultColor,
    resultKey,
    difficultyMultiplier: pattern.mult,
    requirements: pattern.reqs.map((r) => ({ ...r }))
  };
}

/**
 * Generate a non-consuming Milestone Order (T10 -> T11) when inspecting Prestige peaks.
 */
export function generateMilestoneOrder(boosterLevel = 8, milestoneTier = MILESTONE_START_TIER, rng = Math.random) {
  const clampedTier = Math.max(MILESTONE_START_TIER, Math.min(CHAINS.fruit.maxTier, Math.floor(milestoneTier)));
  const phase = getBoosterPhaseInfo(boosterLevel);
  const mult = Math.round((2.4 + (clampedTier - MILESTONE_START_TIER) * 0.4) * 100) / 100;
  const pattern = { mult, reqs: [{ chainId: 'fruit', tier: clampedTier, qty: 1 }] };
  return buildOrderFromPattern(pattern, phase, rng, { isMilestone: true });
}

/**
 * Generate the single signature Main Order for the active Stage.
 */
export function generateBoosterOrder(boosterLevel = 0, _deliveredInPhase = 0, rng = Math.random) {
  const phase = getBoosterPhaseInfo(boosterLevel);
  const chosen = getStageMainPattern(phase.level);
  return buildOrderFromPattern(chosen, phase, rng);
}

export function generatePhaseOrders(boosterLevel = 0, rng = Math.random) {
  return [generateBoosterOrder(boosterLevel, 0, rng)];
}

/**
 * Generate 4 diverse simultaneous orders for a Manual-Deliver Wave (light -> heavy),
 * guaranteeing distinct requirements across all 4 slots so players can choose strategy.
 */
export function generateManualWaveOrders(boosterLevel = 0, rng = Math.random) {
  const phase = getBoosterPhaseInfo(boosterLevel);
  const basePattern = getStageMainPattern(phase.level);
  const baseFruit = basePattern.reqs[0]?.tier ?? 6;
  const baseMult = basePattern.mult;
  const waterActive = isWaterUnlocked(phase.level);

  let patterns;
  if (!waterActive) {
    const helperLow = phase.level >= 2 ? 3 : 2;
    const helperMid = phase.level >= 2 ? 5 : 4;
    const highFruit = Math.min(10, baseFruit + 1);
    patterns = [
      { mult: Math.round(baseMult * 100) / 100, reqs: [{ chainId: 'fruit', tier: baseFruit, qty: 1, allowHigher: true }] },
      { mult: Math.round((baseMult + 0.1) * 100) / 100, reqs: [{ chainId: 'fruit', tier: baseFruit, qty: 1, allowHigher: true }, { chainId: 'fruit', tier: helperLow, qty: 1 }] },
      { mult: Math.round((baseMult + 0.2) * 100) / 100, reqs: [{ chainId: 'fruit', tier: highFruit, qty: 1, allowHigher: true }] },
      { mult: Math.round((baseMult + 0.3) * 100) / 100, reqs: [{ chainId: 'fruit', tier: baseFruit, qty: 1, allowHigher: true }, { chainId: 'fruit', tier: helperMid, qty: 1 }] }
    ];
  } else {
    const baseWater = Math.max(4, basePattern.reqs[1]?.tier ?? 4);
    const altWater = baseWater < 6 ? baseWater + 1 : 5;
    const highFruit = Math.min(10, baseFruit + 1);
    const lowFruit = highFruit === baseFruit ? Math.max(6, baseFruit - 1) : baseFruit;
    patterns = [
      { mult: Math.round(baseMult * 100) / 100, reqs: [{ chainId: 'fruit', tier: lowFruit, qty: 1, allowHigher: true }, { chainId: 'water', tier: Math.min(baseWater, altWater), qty: 1, allowHigher: true }] },
      { mult: Math.round((baseMult + 0.1) * 100) / 100, reqs: [{ chainId: 'fruit', tier: lowFruit, qty: 1, allowHigher: true }, { chainId: 'water', tier: Math.max(baseWater, altWater), qty: 1, allowHigher: true }] },
      { mult: Math.round((baseMult + 0.2) * 100) / 100, reqs: [{ chainId: 'fruit', tier: highFruit, qty: 1, allowHigher: true }, { chainId: 'water', tier: Math.min(baseWater, altWater), qty: 1, allowHigher: true }] },
      { mult: Math.round((baseMult + 0.35) * 100) / 100, reqs: [{ chainId: 'fruit', tier: highFruit, qty: 1, allowHigher: true }, { chainId: 'water', tier: Math.max(baseWater, altWater), qty: 1, allowHigher: true }] }
    ];
  }

  return patterns.map((pattern) => {
    const order = buildOrderFromPattern(pattern, phase, rng);
    order.delivered = false;
    return order;
  });
}

/**
 * Trigger Rescue Order only in true high-stack danger (>=72% height or active overflow)
 * after its 25s cooldown expires, with >=2 uncovered small items (tier 1-3) on the active board.
 */
export function shouldTriggerRescueOrder(
  boardItems,
  _mainOrder,
  overflowElapsed = 0,
  worldHeight = 7.5,
  rescueCooldown = 0,
  chainId = 'fruit'
) {
  if (rescueCooldown > 0 || !Array.isArray(boardItems)) return false;
  const eligible = getEligibleBoardItems(boardItems);
  const smallItems = eligible.filter((it) => it.chainId === chainId && it.tier <= 3);
  if (smallItems.length < 2) return false;

  const highThresholdY = worldHeight * 0.28; // >= 72% filled from bottom
  return (
    overflowElapsed > 0.1 ||
    eligible.some((it) => (it.y - getItemRadius(it)) <= highThresholdY)
  );
}

/**
 * Build a Rescue Order strictly from small items (1-3) ALREADY on the active board (covered or open).
 */
export function generateRescueOrder(
  boardItems,
  boosterLevel = 0,
  _overflowElapsed = 0,
  rng = Math.random,
  chainId = 'fruit'
) {
  const eligible = getEligibleBoardItems(boardItems);
  const openSmall = eligible
    .filter((it) => it.chainId === chainId && it.tier <= 3)
    .sort((a, b) => b.y - a.y);

  if (openSmall.length < 2) return null;

  const tierCounts = new Map();
  const presentTiers = [];
  for (const it of openSmall) {
    tierCounts.set(it.tier, (tierCounts.get(it.tier) || 0) + 1);
    if (!presentTiers.includes(it.tier)) {
      presentTiers.push(it.tier);
    }
  }

  let reqs;
  if (presentTiers.length >= 2) {
    reqs = presentTiers
      .slice(0, 3)
      .sort((a, b) => a - b)
      .map((tier) => ({ chainId, tier, qty: 1 }));
  } else {
    const onlyTier = presentTiers[0];
    if ((tierCounts.get(onlyTier) || 0) < 2) return null;
    reqs = [{ chainId, tier: onlyTier, qty: 2 }];
  }

  const phase = getBoosterPhaseInfo(boosterLevel);
  const isWater = chainId === 'water';
  const pattern = { mult: 1.15, reqs };
  const order = buildOrderFromPattern(pattern, phase, rng, {
    isRescue: true,
    customTitle: isWater ? 'Xả Bàn Nước Cứu Nguy' : 'Dọn Bàn Cứu Nguy',
    customColor: isWater ? '#06b6d4' : '#f97316'
  });
  order.rescueChainId = chainId;
  return order;
}

export function computeFeverCharge(order) {
  if (!order || !Array.isArray(order.requirements) || order.requirements.length === 0) {
    return 0;
  }
  if (order.isMilestone) {
    return 100;
  }
  let maxTier = 1;
  for (const req of order.requirements) {
    if (req.tier > maxTier) maxTier = req.tier;
  }
  const comboBonus = order.requirements.length > 1 ? 8 : 0;
  if (maxTier >= 6) return 44 + comboBonus;
  if (maxTier === 5) return 34 + comboBonus;
  return 22 + comboBonus;
}

export function getItemPointValue(tier) {
  const clamped = Math.max(1, Math.min(CHAINS.fruit.maxTier, tier));
  return 10 * (1 << (clamped - 1));
}

export function computeMergeScore(resultingTier, scoreMultiplier = 1.0) {
  const safeMult = Math.max(1.0, scoreMultiplier);
  return Math.max(10, Math.round(getItemPointValue(resultingTier) * safeMult));
}

export function computeOrderScore(order, boosterLevel = 0, scoreMultiplier = 1.0, hasOverTier = false, maxActualOrTiers = 0) {
  if (!order || !Array.isArray(order.requirements) || order.requirements.length === 0) {
    return 0;
  }

  let baseSum = 0;
  for (let i = 0; i < order.requirements.length; i += 1) {
    const req = order.requirements[i];
    const matchedTier = Array.isArray(maxActualOrTiers)
      ? (maxActualOrTiers[i] || req.tier)
      : (i === 0 && maxActualOrTiers > req.tier ? maxActualOrTiers : req.tier);
    const effectiveTier = Math.max(req.tier, matchedTier);
    const chainWeight = req.chainId === 'water' ? 1.5 : 1.0;
    baseSum += getItemPointValue(effectiveTier) * chainWeight * Math.max(1, req.qty ?? 1);
  }

  const safeMult = Math.max(1.0, scoreMultiplier);
  const diffMult = order.difficultyMultiplier > 0 ? order.difficultyMultiplier : 1;
  const phaseBonus = 1 + Math.max(0, boosterLevel) * 0.1;
  const overMult = hasOverTier ? OVER_TIER_BONUS_MULT : 1;
  return Math.max(10, Math.round(baseSum * diffMult * phaseBonus * safeMult * overMult));
}

/**
 * Roll a spawnable tier for the given chainId and current Wave level.
 */
export function rollSpawnTier(chainId = 'fruit', rng = Math.random, waveLevel = 0) {
  const chain = CHAINS[chainId];
  if (!chain) {
    throw new Error(`Unknown chainId: ${chainId}`);
  }
  const candidates = getSpawnTableForWave(waveLevel, chainId);
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight <= 0) {
    return candidates[0].tier;
  }
  let roll = rng() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll < 0) {
      return c.tier;
    }
  }
  return candidates[candidates.length - 1].tier;
}

function getEligibleBoardItems(boardItems) {
  if (!Array.isArray(boardItems)) return [];
  return boardItems.filter((item) => {
    if (!item) return false;
    if (item.eligible !== undefined) {
      return item.eligible === true;
    }
    return item.hasEnteredBucket === true && !item.isMerging;
  });
}

function getItemRadius(item) {
  if (typeof item?.radius === 'number' && item.radius > 0) return item.radius;
  const tiers = CHAINS[item?.chainId || 'fruit']?.tiers;
  const idx = Math.max(0, (item?.tier || 1) - 1);
  return tiers?.[idx]?.radius ?? 0.2;
}

/**
 * Check if item is physically blocked from above by another settled fruit in the bucket.
 * Items without 2D x coordinates (synthetic 1D unit tests) are treated as uncovered.
 */
export function isItemCovered(item, eligibleItems) {
  if (!item || typeof item.x !== 'number' || typeof item.y !== 'number') return false;
  const rA = getItemRadius(item);
  for (const other of eligibleItems) {
    if (!other || other.id === item.id) continue;
    if (typeof other.x !== 'number' || typeof other.y !== 'number') continue;
    if (other.y >= item.y - rA * 0.35) continue;
    const rB = getItemRadius(other);
    const dx = Math.abs(other.x - item.x);
    if (dx > rA * 0.75 + rB * 0.5) continue;
    const dy = item.y - other.y;
    const maxDist = (rA + rB) * 1.08;
    if (dx * dx + dy * dy <= maxDist * maxDist) {
      return true;
    }
  }
  return false;
}

export function partitionBoardItemsByCover(boardItems) {
  const eligible = getEligibleBoardItems(boardItems);
  const coveredIds = new Set();
  const openItems = [];
  for (const item of eligible) {
    if (isItemCovered(item, eligible)) {
      coveredIds.add(item.id);
    } else {
      openItems.push(item);
    }
  }
  return { eligible, openItems, coveredIds };
}

function sortPoolForMatch(items) {
  return items.slice().sort((a, b) => {
    const bucketA = Math.floor(a.y / 0.05);
    const bucketB = Math.floor(b.y / 0.05);
    if (bucketB !== bucketA) {
      return bucketB - bucketA;
    }
    if (a.spawnSeq !== b.spawnSeq) {
      return a.spawnSeq - b.spawnSeq;
    }
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}

function itemSatisfiesReq(item, req) {
  if (item.chainId !== req.chainId) return false;
  if (!req.allowHigher) return item.tier === req.tier;
  // Protect Prestige fruits (T9-T11) from being consumed by smaller flexible orders (T6+..T8+)
  if (req.chainId === 'fruit' && req.tier < PRESTIGE_MIN_TIER && item.tier >= PRESTIGE_MIN_TIER) {
    return false;
  }
  return item.tier >= req.tier;
}

function resolveOrderMatches(requirements, boardOrMap, { allowCovered = true } = {}) {
  if (!Array.isArray(requirements) || requirements.length === 0 || !boardOrMap) {
    return { isReady: false, matchedIds: [], flags: [], hasOverTier: false, maxMatchedTier: 0, matchedTiers: [] };
  }

  const isArrayBoard = Array.isArray(boardOrMap);
  const poolsByChain = new Map();
  const getChainPool = (chainId) => {
    const key = isArrayBoard ? '__single__' : chainId;
    if (!poolsByChain.has(key)) {
      const rawItems = isArrayBoard ? boardOrMap : (boardOrMap[chainId] || []);
      const { eligible, openItems } = partitionBoardItemsByCover(rawItems);
      poolsByChain.set(key, sortPoolForMatch(allowCovered ? eligible : openItems));
    }
    return poolsByChain.get(key);
  };

  // Evaluate exact-tier requirements before flexible allowHigher slots so flexible slots never steal exact items
  const evalIndices = requirements
    .map((req, idx) => ({ idx, flexible: Boolean(req.allowHigher) }))
    .sort((a, b) => Number(a.flexible) - Number(b.flexible))
    .map((entry) => entry.idx);

  const usedIds = new Set();
  const matchedIds = [];
  const flags = new Array(requirements.length).fill(false);
  const matchedTiers = requirements.map((r) => r.tier);
  let allMet = true;
  let hasOverTier = false;
  let maxMatchedTier = 0;

  for (const idx of evalIndices) {
    const req = requirements[idx];
    const needed = req.qty ?? 1;
    const sorted = getChainPool(req.chainId);
    let candidates = sorted.filter((item) => !usedIds.has(item.id) && itemSatisfiesReq(item, req));
    if (req.allowHigher) {
      candidates = candidates.slice().sort((a, b) => a.tier - b.tier);
    }

    if (candidates.length >= needed) {
      flags[idx] = true;
      let highestForReq = req.tier;
      for (let k = 0; k < needed; k += 1) {
        const picked = candidates[k];
        usedIds.add(picked.id);
        matchedIds.push(picked.id);
        if (picked.tier > req.tier) hasOverTier = true;
        if (picked.tier > maxMatchedTier) maxMatchedTier = picked.tier;
        if (picked.tier > highestForReq) highestForReq = picked.tier;
      }
      matchedTiers[idx] = highestForReq;
    } else {
      allMet = false;
    }
  }

  return {
    isReady: allMet,
    matchedIds: allMet ? matchedIds : [],
    flags,
    hasOverTier: allMet && hasOverTier,
    maxMatchedTier: allMet ? maxMatchedTier : 0,
    matchedTiers: allMet ? matchedTiers : requirements.map((r) => r.tier)
  };
}

/**
 * Return per-requirement fulfillment flags so order cards can light up individual chips.
 */
export function getRequirementMatchFlags(requirements, boardItems, { allowCovered = true } = {}) {
  return resolveOrderMatches(requirements, boardItems, { allowCovered }).flags;
}

/**
 * Full-Order Burst matcher across one array or { fruit, water } board map.
 */
export function matchOrder(requirements, boardItems, { allowCovered = true } = {}) {
  const res = resolveOrderMatches(requirements, boardItems, { allowCovered });
  return {
    isReady: res.isReady,
    matchedIds: res.matchedIds,
    hasOverTier: res.hasOverTier,
    maxMatchedTier: res.maxMatchedTier,
    matchedTiers: res.matchedTiers
  };
}

/**
 * Decide whether Auto-Switch should move between Fruit and Water boards.
 * Returns 'water' | 'fruit' | null.
 * Guarantees no infinite ping-pong when multiple cards have partial ingredients on both boards.
 */
export function decideAutoBoardSwitch({ activeBoard, activeOrders, boardMap, waterUnlocked }) {
  if (!waterUnlocked || !Array.isArray(activeOrders) || !boardMap) return null;

  const hasActiveRescue = activeOrders.some((o) => o && !o.delivered && o.isRescue);
  if (hasActiveRescue) return null;

  let needsWaterWhenFruitReady = false;
  let needsFruitWhenWaterReady = false;

  for (const order of activeOrders) {
    if (!order || order.delivered || order.isRescue || order.isMilestone) continue;
    const match = matchOrder(order.requirements, boardMap, { allowCovered: true });
    if (match.isReady) {
      return null;
    }
    const flags = getRequirementMatchFlags(order.requirements, boardMap, { allowCovered: true });
    let needsFruit = false;
    let needsWater = false;
    let fruitReady = false;
    let waterReady = false;
    order.requirements.forEach((req, idx) => {
      if (req.chainId === 'fruit') {
        needsFruit = true;
        if (flags[idx]) fruitReady = true;
      } else if (req.chainId === 'water') {
        needsWater = true;
        if (flags[idx]) waterReady = true;
      }
    });
    if (needsWater && fruitReady && !waterReady) {
      needsWaterWhenFruitReady = true;
    }
    if (needsFruit && waterReady && !fruitReady) {
      needsFruitWhenWaterReady = true;
    }
  }

  // Anti-ping-pong guard: if both boards already satisfy a partial leg of different orders,
  // stay on the active board so the player can upgrade their current side uninterrupted.
  if (needsWaterWhenFruitReady && needsFruitWhenWaterReady) {
    return null;
  }

  if (activeBoard === 'fruit' && needsWaterWhenFruitReady) {
    return 'water';
  }
  if (activeBoard === 'water' && needsFruitWhenWaterReady) {
    return 'fruit';
  }
  return null;
}

/**
 * Select up to maxCount smallest (tier <= maxTier) settled items, deepest Y first (trapped at bottom),
 * to clear during the Fever Shockwave reward.
 */
export function selectShockwaveClearIds(
  boardItems,
  maxCount = FEVER_SHOCKWAVE_MAX_CLEAR,
  maxTier = FEVER_SHOCKWAVE_MAX_TIER
) {
  const candidates = getEligibleBoardItems(boardItems).filter((item) => item.tier <= maxTier);
  candidates.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (b.y !== a.y) return b.y - a.y;
    return (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0);
  });
  return candidates.slice(0, Math.max(0, maxCount)).map((it) => it.id);
}

/**
 * Create initial runtime state for Endless Waves + Fever + Milestones mode.
 */
export function createBoosterGameState(rng = Math.random) {
  _nextOrderUid = 1;
  const phaseInfo = getBoosterPhaseInfo(0);
  const currentFruitTier = rollSpawnTier('fruit', rng, 0);
  return {
    phase: 'PLAYING',
    score: 0,
    boosterLevel: 0,
    scoreMultiplier: phaseInfo.multiplier,
    deliveredInPhase: 0,
    totalDelivered: 0,
    boardClears: 0,
    maxTierReached: 0,
    prestigeCounts: { 9: 0, 10: 0, 11: 0 },
    nextMilestoneTier: MILESTONE_START_TIER,
    feverCharge: 0,
    feverDropsLeft: 0,
    feverComboCount: 0,
    rescueCooldown: 0,
    savedMainOrder: null,
    activeBoard: 'fruit',
    waterUnlockedShown: false,
    currentFruitTier,
    nextFruitTier: rollSpawnTier('fruit', rng, 0),
    waterCurrentTier: rollSpawnTier('water', rng, 0),
    waterNextTier: rollSpawnTier('water', rng, 0),
    waterMaxTierReached: 0,
    activeOrders: generatePhaseOrders(0, rng)
  };
}
