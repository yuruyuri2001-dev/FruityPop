/**
 * Suika Quán Ăn v0.7 — Single-Order Gold & Bronze Orbs
 *
 * Locked design rules:
 * 1. Pure Suika bucket (no rising bottom shelf, no % fruit scaling).
 * 2. Single binary Order with drop budget N (target ALWAYS >= Lv5, never inside spawn window):
 *    - Orders 1-3  (Spawn Lv1-4): Lv5 (8 drops), Lv6 (10), Lv6 (10)
 *    - Orders 4-8  (Spawn Lv1-4): alternating Lv6 (9 drops) / Lv7 (12 drops)
 *    - Orders 9+   (Spawn Lv2-5): alternating Lv7 (9 drops) / Lv8 (12 drops)
 * 3. Instant Complete (Success within N drops):
 *    - Matched fruit vanishes immediately and morphs in-place into 1 small GOLD ORB (r = 0.28, frees ~85% area!).
 *    - Advances directly to the next Order with a fresh drop budget.
 * 4. 6 Gold Orbs Burst (6/6 on board):
 *    - All 6 Gold Orbs detonate and vanish to free space.
 *    - Smashes strictly 1 BRONZE ORB (oldest first) if present — NEVER destroys player fruits!
 *    - If 0 Bronze Orbs exist on board -> awards Perfect Cleanse bonus (+150 Xu & +6★).
 * 5. Failed Order (0 drops left + settle without target fruit):
 *    - No fruit is removed; drops 1 heavy permanent BRONZE ORB (r = 0.66, density 2.2) into the bucket.
 * 6. Lv11 Watermelon still explodes immediately for Jackpot (+12★ & +350 Xu x progression x counter).
 */

export const GOLD_ORBS_FOR_BURST = 6;
export const GOLD_ORB_RADIUS = 0.28;
export const GOLD_ORB_DENSITY = 1.25;
export const BRONZE_ORB_RADIUS = 0.66;
export const BRONZE_ORB_DENSITY = 2.2;

export const BASE_OVERFLOW_GRACE_SECONDS = 2.0;
export const MIN_OVERFLOW_GRACE_SECONDS = 1.4;
export const VIP_COIN_MULTIPLIER = 1.5;

export const WATERMELON_JACKPOT_COINS = 350;
export const WATERMELON_JACKPOT_STARS = 12;
export const BRONZE_SMASH_BONUS_COINS = 100;
export const BRONZE_SMASH_BONUS_STARS = 5;
export const PERFECT_BURST_BONUS_COINS = 150;
export const PERFECT_BURST_BONUS_STARS = 6;

const ORDER_BASE_REWARDS = {
  5: { coins: 55, stars: 2 },
  6: { coins: 95, stars: 3 },
  7: { coins: 155, stars: 5 },
  8: { coins: 230, stars: 8 }
};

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
      { tier: 1, code: '1', name: 'Vải', radius: 0.20, color: '#d92648', accent: '#991630' },
      { tier: 2, code: '2', name: 'Chôm chôm', radius: 0.27, color: '#f04e1f', accent: '#ad320f' },
      { tier: 3, code: '3', name: 'Măng cụt', radius: 0.36, color: '#6b2ca8', accent: '#441670' },
      { tier: 4, code: '4', name: 'Táo ta', radius: 0.46, color: '#53b828', accent: '#337a14' },
      { tier: 5, code: '5', name: 'Xoài', radius: 0.58, color: '#e6a312', accent: '#a37108' },
      { tier: 6, code: '6', name: 'Thanh long', radius: 0.72, color: '#eb287a', accent: '#a31450' },
      { tier: 7, code: '7', name: 'Mít', radius: 0.88, color: '#949e22', accent: '#626911' },
      { tier: 8, code: '8', name: 'Bưởi', radius: 1.06, color: '#2ca87a', accent: '#1a6b4d' },
      { tier: 9, code: '9', name: 'Dứa', radius: 1.26, color: '#d98a16', accent: '#fef08a', isHeavy: true },
      { tier: 10, code: '10', name: 'Dưa lưới', radius: 1.48, color: '#7c3aed', accent: '#ddd6fe', isHeavy: true },
      { tier: 11, code: '11', name: 'Dưa hấu', radius: 1.72, color: '#219653', accent: '#fef08a', isJackpot: true }
    ]
  }
};

export const SHOP_THEMES = [
  {
    level: 0,
    id: 'street',
    name: 'Xe Trái Cây Vỉa Hè',
    shortName: 'Xe Vỉa Hè',
    badgeColor: '#53b828',
    awningPrimary: '#d9534f',
    awningSecondary: '#f7efe3',
    bucketBg: '#181614',
    bucketBorder: '#352e27',
    palette: null
  },
  {
    level: 1,
    id: 'tea',
    name: 'Quán Trà Chanh Phố Cổ',
    shortName: 'Trà Chanh',
    badgeColor: '#2ca87a',
    awningPrimary: '#2ca87a',
    awningSecondary: '#fef3c7',
    bucketBg: '#131d1a',
    bucketBorder: '#285245',
    palette: [
      { color: '#ef4444', accent: '#991b1b' },
      { color: '#fb923c', accent: '#c2410c' },
      { color: '#8b5cf6', accent: '#5b21b6' },
      { color: '#84cc16', accent: '#4d7c0f' },
      { color: '#facc15', accent: '#a16207' },
      { color: '#ec4899', accent: '#9d174d' },
      { color: '#14b8a6', accent: '#115e59' },
      { color: '#10b981', accent: '#065f46' },
      { color: '#f59e0b', accent: '#fef08a' },
      { color: '#a855f7', accent: '#ede9fe' },
      { color: '#22c55e', accent: '#fef08a' }
    ]
  },
  {
    level: 2,
    id: 'bingsu',
    name: 'Tiệm Kem Bingsu Tuyết',
    shortName: 'Kem Bingsu',
    badgeColor: '#3b82f6',
    awningPrimary: '#3b82f6',
    awningSecondary: '#e0f2fe',
    bucketBg: '#131926',
    bucketBorder: '#2a4169',
    palette: [
      { color: '#fb7185', accent: '#be123c' },
      { color: '#fdba74', accent: '#c2410c' },
      { color: '#c084fc', accent: '#7e22ce' },
      { color: '#4ade80', accent: '#15803d' },
      { color: '#fde047', accent: '#ca8a04' },
      { color: '#f472b6', accent: '#be185d' },
      { color: '#38bdf8', accent: '#0369a1' },
      { color: '#2dd4bf', accent: '#0f766e' },
      { color: '#fbbf24', accent: '#fef08a' },
      { color: '#818cf8', accent: '#e0e7ff' },
      { color: '#34d399', accent: '#fef08a' }
    ]
  },
  {
    level: 3,
    id: 'royal',
    name: 'Quán Trà Sữa Hoàng Kim',
    shortName: 'Hoàng Kim',
    badgeColor: '#d99f26',
    awningPrimary: '#d99f26',
    awningSecondary: '#2d241b',
    bucketBg: '#1d1812',
    bucketBorder: '#6e5225',
    palette: [
      { color: '#f43f5e', accent: '#9f1239' },
      { color: '#f97316', accent: '#9a3412' },
      { color: '#a855f7', accent: '#6b21a8' },
      { color: '#65a30d', accent: '#3f6212' },
      { color: '#eab308', accent: '#854d0e' },
      { color: '#db2777', accent: '#831843' },
      { color: '#0d9488', accent: '#134e4a' },
      { color: '#059669', accent: '#064e3b' },
      { color: '#f59e0b', accent: '#fef08a' },
      { color: '#9333ea', accent: '#f3e8ff' },
      { color: '#16a34a', accent: '#fef08a' }
    ]
  }
];

export const SHOP_UPGRADES = [
  {
    id: 'counter',
    name: 'Quầy Pha Chế Cao Cấp',
    maxLevel: 3,
    costs: [100, 260, 520],
    descByLevel: [
      '+15% Xu mọi đơn hoàn thành & Nổ 6 Bóng Vàng',
      '+30% Xu mọi đơn hoàn thành & Nổ 6 Bóng Vàng',
      '+45% Xu mọi đơn hoàn thành & Nổ 6 Bóng Vàng'
    ]
  },
  {
    id: 'neon',
    name: 'Biển Hiệu LED Hút Khách VIP',
    maxLevel: 3,
    costs: [120, 280, 560],
    descByLevel: [
      '22% tỉ lệ ra Đơn VIP (×1.5 Xu)',
      '34% tỉ lệ ra Đơn VIP (×1.5 Xu)',
      '46% tỉ lệ ra Đơn VIP (×1.5 Xu)'
    ]
  },
  {
    id: 'blender',
    name: 'Máy Xay Siêu Tốc',
    maxLevel: 3,
    costs: [150, 340, 640],
    descByLevel: [
      'Cấp 1: Mở Tool Lắc Quầy (trần 1 lần/ngày)',
      'Cấp 2: +15% Xu thưởng khi Nổ 6 Bóng Vàng',
      'Cấp 3: +30% Xu thưởng khi Nổ 6 Bóng Vàng'
    ]
  },
  {
    id: 'bin',
    name: 'Kệ Dọn Quầy Thông Minh',
    maxLevel: 3,
    costs: [180, 380, 700],
    descByLevel: [
      'Cấp 1: Mở Tool Xóa 1 Quả Trái Cây (trần 1 lần/ngày)',
      'Cấp 2: +15% Xu thưởng khi Nổ 6 Bóng Vàng',
      'Cấp 3: +30% Xu thưởng khi Nổ 6 Bóng Vàng'
    ]
  },
  {
    id: 'decor',
    name: 'Thực Đơn & Trang Trí Quán',
    maxLevel: 3,
    costs: [120, 300, 650],
    descByLevel: [
      'Cấp 1: Nâng lên Quán Trà Chanh Phố Cổ',
      'Cấp 2: Nâng lên Tiệm Kem Bingsu Tuyết',
      'Cấp 3: Nâng lên Quán Trà Sữa Hoàng Kim'
    ]
  }
];

export function createDefaultMeta() {
  return {
    coins: 0,
    dayNumber: 1,
    bestDayStars: 0,
    bestDayOrders: 0,
    bestDayCoins: 0,
    totalOrdersCompleted: 0,
    totalBursts: 0,
    totalWatermelons: 0,
    upgrades: { counter: 0, neon: 0, blender: 0, bin: 0, decor: 0 }
  };
}

export function sanitizeMeta(raw) {
  const base = createDefaultMeta();
  if (!raw || typeof raw !== 'object') return base;
  base.coins = Math.max(0, Math.floor(Number(raw.coins) || 0));
  base.dayNumber = Math.max(1, Math.floor(Number(raw.dayNumber) || 1));
  base.bestDayStars = Math.max(0, Math.floor(Number(raw.bestDayStars) || 0));
  base.bestDayOrders = Math.max(0, Math.floor(Number(raw.bestDayOrders) || 0));
  base.bestDayCoins = Math.max(0, Math.floor(Number(raw.bestDayCoins) || 0));
  base.totalOrdersCompleted = Math.max(0, Math.floor(Number(raw.totalOrdersCompleted) || 0));
  base.totalBursts = Math.max(0, Math.floor(Number(raw.totalBursts) || 0));
  base.totalWatermelons = Math.max(0, Math.floor(Number(raw.totalWatermelons) || 0));
  for (const up of SHOP_UPGRADES) {
    const val = Math.floor(Number(raw.upgrades?.[up.id]) || 0);
    base.upgrades[up.id] = Math.max(0, Math.min(up.maxLevel, val));
  }
  return base;
}

export function getShopTheme(decorLevel = 0) {
  const idx = Math.max(0, Math.min(SHOP_THEMES.length - 1, Math.floor(decorLevel || 0)));
  return SHOP_THEMES[idx];
}

export function getShopDerivedStats(meta) {
  const safe = sanitizeMeta(meta);
  const { counter, neon, blender, bin, decor } = safe.upgrades;
  return {
    orderCoinMult: Math.round((1 + counter * 0.15) * 100) / 100,
    vipChance: Math.round((0.10 + neon * 0.12) * 100) / 100,
    maxShakePerDay: blender >= 1 ? 1 : 0,
    maxRemovePerDay: bin >= 1 ? 1 : 0,
    burstBonusMult: Math.round(
      (1 + Math.max(0, blender - 1) * 0.15 + Math.max(0, bin - 1) * 0.15) * 100
    ) / 100,
    theme: getShopTheme(decor)
  };
}

export function getShopCompletionPercent(meta) {
  const safe = sanitizeMeta(meta);
  let current = 0;
  let max = 0;
  for (const up of SHOP_UPGRADES) {
    current += safe.upgrades[up.id] || 0;
    max += up.maxLevel;
  }
  return max > 0 ? Math.round((current / max) * 100) : 0;
}

export function getUpgradeNextCost(meta, upgradeId) {
  const safe = sanitizeMeta(meta);
  const spec = SHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!spec) return null;
  const lvl = safe.upgrades[upgradeId] || 0;
  return lvl >= spec.maxLevel ? null : spec.costs[lvl];
}

export function buyShopUpgrade(meta, upgradeId) {
  const safe = sanitizeMeta(meta);
  const spec = SHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!spec) return { ok: false, reason: 'invalid_upgrade', meta: safe };
  const lvl = safe.upgrades[upgradeId] || 0;
  if (lvl >= spec.maxLevel) return { ok: false, reason: 'max_level', meta: safe };
  const cost = spec.costs[lvl];
  if (safe.coins < cost) return { ok: false, reason: 'insufficient_coins', cost, meta: safe };

  return {
    ok: true,
    cost,
    newLevel: lvl + 1,
    meta: {
      ...safe,
      coins: safe.coins - cost,
      upgrades: { ...safe.upgrades, [upgradeId]: lvl + 1 }
    }
  };
}

export function getTierVisual(tier, decorLevel = 0) {
  const chain = CHAINS.fruit;
  const idx = Math.max(0, Math.min(chain.maxTier - 1, (tier || 1) - 1));
  const base = chain.tiers[idx];
  const theme = getShopTheme(decorLevel);
  const override = theme.palette?.[idx];
  if (!override) return { ...base, chainId: 'fruit' };
  return { ...base, chainId: 'fruit', color: override.color, accent: override.accent };
}

/**
 * Spawn Window scales smoothly at Order 9+ so Lv7/Lv8 targets remain achievable with skill,
 * while strictly staying BELOW the active order target tier (never free drops!).
 */
export function getSpawnWindow(orderNumber = 1) {
  const n = Math.max(1, Math.floor(orderNumber));
  if (n <= 8) return { minTier: 1, maxTier: 4 };
  return { minTier: 2, maxTier: 5 };
}

export function getSpawnTable(orderNumber = 1) {
  const { minTier, maxTier } = getSpawnWindow(orderNumber);
  const table = [];
  for (let tier = minTier; tier <= maxTier; tier += 1) {
    table.push({ tier, weight: 25 });
  }
  return table;
}

export function rollSpawnTier(rng = Math.random, orderNumber = 1) {
  const table = getSpawnTable(orderNumber);
  const total = table.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of table) {
    r -= e.weight;
    if (r < 0) return e.tier;
  }
  return table[table.length - 1].tier;
}

/**
 * Single Order Progression:
 * - Order 1:    Lv5 (8 drops)  — crisp warm-up above Lv1-4 spawn window
 * - Orders 2-3: Lv6 (10 drops) — tight (~37.5 supply vs 32 cost)
 * - Orders 4-8: even -> Lv6 (9 drops), odd -> Lv7 (12 drops)
 * - Orders 9+:  Spawn shifts to Lv2-5; even -> Lv7 (9 drops), odd -> Lv8 (12 drops)
 */
export function getOrderSpec(orderNumber = 1) {
  const n = Math.max(1, Math.floor(orderNumber));
  if (n === 1) return { orderNumber: n, targetTier: 5, dropsBudget: 8 };
  if (n <= 3) return { orderNumber: n, targetTier: 6, dropsBudget: 10 };
  if (n <= 8) {
    return n % 2 === 0
      ? { orderNumber: n, targetTier: 6, dropsBudget: 9 }
      : { orderNumber: n, targetTier: 7, dropsBudget: 12 };
  }
  return n % 2 === 0
    ? { orderNumber: n, targetTier: 7, dropsBudget: 9 }
    : { orderNumber: n, targetTier: 8, dropsBudget: 12 };
}

export function getOverflowGraceSeconds(orderNumber = 1) {
  const n = Math.max(1, Math.floor(orderNumber));
  const stage = Math.floor((n - 1) / 5);
  return Math.max(
    MIN_OVERFLOW_GRACE_SECONDS,
    Math.round((BASE_OVERFLOW_GRACE_SECONDS - stage * 0.15) * 100) / 100
  );
}

export function computeSingleOrderReward(targetTier, orderNumber = 1, shopStats = null, isVip = false) {
  const base = ORDER_BASE_REWARDS[targetTier] || ORDER_BASE_REWARDS[6];
  const progressMult = 1 + Math.floor(Math.max(0, orderNumber - 1) / 4) * 0.15;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  const vipMult = isVip ? VIP_COIN_MULTIPLIER : 1.0;
  return {
    coins: Math.max(20, Math.round(base.coins * progressMult * counterMult * vipMult)),
    stars: base.stars
  };
}

export function computeBurstBonusReward(smashedBronze, burstCount = 1, shopStats = null) {
  const baseCoins = smashedBronze ? BRONZE_SMASH_BONUS_COINS : PERFECT_BURST_BONUS_COINS;
  const baseStars = smashedBronze ? BRONZE_SMASH_BONUS_STARS : PERFECT_BURST_BONUS_STARS;
  const depthMult = 1 + Math.max(0, burstCount - 1) * 0.2;
  const burstMult = shopStats?.burstBonusMult ?? 1.0;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return {
    coins: Math.round(baseCoins * depthMult * burstMult * counterMult),
    stars: baseStars
  };
}

export function computeWatermelonJackpotCoins(orderNumber = 1, shopStats = null) {
  const depthMult = 1 + Math.floor(Math.max(0, orderNumber - 1) / 4) * 0.2;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.round(WATERMELON_JACKPOT_COINS * depthMult * counterMult);
}

/**
 * Find the deepest eligible settled fruit matching the active single-order targetTier.
 * Strictly ignores gold_orb, bronze_orb, un-entered, and merging items.
 */
export function findOrderMatch(targetTier, boardItems) {
  if (!Array.isArray(boardItems) || !targetTier) return null;
  const eligible = boardItems
    .filter((item) => {
      if (!item || (item.kind && item.kind !== 'fruit') || item.chainId !== 'fruit') return false;
      if (item.tier !== targetTier) return false;
      if (item.eligible !== undefined) return item.eligible === true;
      return item.hasEnteredBucket === true && !item.isMerging;
    })
    .slice()
    .sort((a, b) => {
      const bucketA = Math.floor((a.y ?? 0) / 0.05);
      const bucketB = Math.floor((b.y ?? 0) / 0.05);
      if (bucketB !== bucketA) return bucketB - bucketA;
      if ((a.spawnSeq ?? 0) !== (b.spawnSeq ?? 0)) return (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0);
      return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
    });
  return eligible[0] || null;
}

/**
 * Evaluate whether 6 Gold Orbs are on the board to trigger the Gold Detonation.
 * Strictly destroys the 6 oldest Gold Orbs + at most 1 oldest Bronze Orb — NEVER touches fruits!
 */
export function evaluateGoldOrbBurst(boardItems) {
  if (!Array.isArray(boardItems)) {
    return { triggered: false, goldOrbCount: 0, bronzeOrbCount: 0, goldOrbIds: [], smashedBronzeId: null, isPerfectCleanse: false };
  }
  const goldOrbs = boardItems
    .filter((it) => it && it.kind === 'gold_orb' && !it.isMerging)
    .slice()
    .sort((a, b) => (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0));
  const bronzeOrbs = boardItems
    .filter((it) => it && it.kind === 'bronze_orb' && !it.isMerging)
    .slice()
    .sort((a, b) => (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0));

  if (goldOrbs.length < GOLD_ORBS_FOR_BURST) {
    return {
      triggered: false,
      goldOrbCount: goldOrbs.length,
      bronzeOrbCount: bronzeOrbs.length,
      goldOrbIds: [],
      smashedBronzeId: null,
      isPerfectCleanse: false
    };
  }

  const goldOrbIds = goldOrbs.slice(0, GOLD_ORBS_FOR_BURST).map((it) => it.id);
  const smashedBronzeId = bronzeOrbs.length > 0 ? bronzeOrbs[0].id : null;
  return {
    triggered: true,
    goldOrbCount: goldOrbs.length,
    bronzeOrbCount: bronzeOrbs.length,
    goldOrbIds,
    smashedBronzeId,
    isPerfectCleanse: smashedBronzeId === null
  };
}

export function advanceToNextOrder(state, shopStats = null, rng = Math.random) {
  state.orderNumber += 1;
  const spec = getOrderSpec(state.orderNumber);
  state.orderPhase = 'ACTIVE'; // 'ACTIVE' | 'COMPLETING' | 'SETTLING_FAIL'
  state.targetTier = spec.targetTier;
  state.dropsTotalInOrder = spec.dropsBudget;
  state.dropsLeftInOrder = spec.dropsBudget;
  state.isVipOrder = rng() < (shopStats?.vipChance ?? 0.10);
  return spec;
}

/**
 * On a failed order: keep the exact same orderNumber & targetTier so fruits being
 * built toward the current order (e.g. a Lv.7 while aiming for Lv.8) are NEVER
 * unexpectedly snatched by a sudden tier change; simply refill the drop budget.
 */
export function resetOrderBudgetAfterFail(state) {
  const spec = getOrderSpec(state.orderNumber);
  const budget = state.dropsTotalInOrder || spec.dropsBudget;
  state.orderPhase = 'ACTIVE';
  state.dropsTotalInOrder = budget;
  state.dropsLeftInOrder = budget;
  return {
    orderNumber: state.orderNumber,
    targetTier: state.targetTier,
    dropsBudget: budget
  };
}

export function createDayRunState(meta, rng = Math.random) {
  const safeMeta = sanitizeMeta(meta);
  const shopStats = getShopDerivedStats(safeMeta);
  const firstSpec = getOrderSpec(1);
  return {
    phase: 'PLAYING',
    orderPhase: 'ACTIVE', // 'ACTIVE' | 'COMPLETING' | 'SETTLING_FAIL'
    orderNumber: 1,
    targetTier: firstSpec.targetTier,
    dropsTotalInOrder: firstSpec.dropsBudget,
    dropsLeftInOrder: firstSpec.dropsBudget,
    isVipOrder: rng() < shopStats.vipChance,
    dayNumber: safeMeta.dayNumber,
    dayCoins: 0,
    dayStars: 0,
    ordersCompleted: 0,
    ordersFailed: 0,
    goldOrbsSpawned: 0,
    bronzeOrbsSpawned: 0,
    bronzeOrbsSmashed: 0,
    burstsTriggered: 0,
    watermelonsMade: 0,
    maxTierReached: 0,
    currentFruitTier: rollSpawnTier(rng, 1),
    nextFruitTier: rollSpawnTier(rng, 1),
    toolsLeft: {
      shake: shopStats.maxShakePerDay,
      remove: shopStats.maxRemovePerDay
    },
    activeTool: null
  };
}
