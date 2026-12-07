/**
 * Suika Quán Ăn v0.5.3 — Endless High-Skill (Sliding Spawn Window · Lv11 Floor Relief · Overtime Rush)
 *
 * Locked design rules:
 * 1. Sliding Spawn Window synced to peakShelfRows (keeps ~80% supply-to-Gold cost across shelves):
 *    - Peak 0: Lv1-Lv4 (45 units) -> Targets [4, 5, 6] (56 units)
 *    - Peak 1: Lv2-Lv5 (90 units) -> Targets [5, 6, 7] (112 units)
 *    - Peak 2: Lv3-Lv6 (180 units) -> Targets [5, 7, 8] (208 units)
 *    - Peak 3+: Lv3-Lv6 (180 units) -> Targets [6, 7, 8] (224 units)
 * 2. Scale Tug-of-War (80% <-> 120%):
 *    - 0/3 Miss: +6/+8/+10% (cap 120%), increments penaltyStreak.
 *    - 1/3 Bronze: +3/+5/+7% (cap 120%), increments penaltyStreak.
 *    - 2/3 Silver: 0% neutral, resets both penaltyStreak and goldStreak.
 *    - 3/3 Gold: -4/-6/-8% (floor 80%), increments goldStreak; at 80% triggers 2-fruit cleanup.
 * 3. Safe Floor Cap + Lv11 Watermelon Survival Loop:
 *    - Physical floor caps at MAX_PHYSICAL_SHELF_ROWS = 6 (height 2.95, fits Lv10 @ 80% = 2.37).
 *    - Popping Lv11 Watermelon awards Jackpot (+12★ & +350 Xu x depth x counter) AND lowers activeFloorRows by 1
 *      without reducing peakShelfRows (income multiplier & progression stay intact).
 * 4. Anti-Immortality Overtime Rush:
 *    - Peak 0-3: 12 drops/trip | Peak 4-5: 11 drops (grace 1.5s) | Peak 6-7: 10 drops (1.35s) | Peak 8+: 9 drops (1.2s).
 */

export const DROPS_PER_TRIP = 12;
export const SHELF_COLS = 6;
export const MAX_PHYSICAL_SHELF_ROWS = 6;
export const SHELF_ROW_HEIGHT = 0.55;
export const BASE_OVERFLOW_GRACE_SECONDS = 2.0;
export const MIN_OVERFLOW_GRACE_SECONDS = 1.2;
export const WATERMELON_JACKPOT_COINS = 350;
export const WATERMELON_JACKPOT_STARS = 12;
export const VIP_COIN_MULTIPLIER = 1.5;
export const MIN_FRUIT_SCALE = 0.80;
export const MAX_FRUIT_SCALE = 1.20;
export const GOLD_MAX_CLEANUP_COUNT = 2;

export const SCALE_DELTA_TABLES = {
  miss: [0.06, 0.08, 0.10],    // 0/3 Trắng tay: +6% / +8% / +10%
  bronze: [0.03, 0.05, 0.07],  // 1/3 Đồng:      +3% / +5% / +7%
  silver: [0],                 // 2/3 Bạc:        0% (neutral + resets streaks)
  gold: [-0.04, -0.06, -0.08]  // 3/3 Vàng:      -4% / -6% / -8%
};

export const TRIP_RANK_BY_COUNT = {
  1: {
    id: 'bronze',
    matchCount: 1,
    rankName: 'ĐỒNG',
    stars: 1,
    baseCoins: 25,
    accentColor: '#cd8b52',
    boxFill: '#b8763e',
    boxBorder: '#f3c699'
  },
  2: {
    id: 'silver',
    matchCount: 2,
    rankName: 'BẠC',
    stars: 3,
    baseCoins: 80,
    accentColor: '#9fb4c7',
    boxFill: '#7a91a6',
    boxBorder: '#dbeafe'
  },
  3: {
    id: 'gold',
    matchCount: 3,
    rankName: 'VÀNG',
    stars: 8,
    baseCoins: 220,
    accentColor: '#f5c451',
    boxFill: '#d99f26',
    boxBorder: '#fef08a'
  }
};

export const ORDER_COLUMN_MAP = {
  bronze: TRIP_RANK_BY_COUNT[1],
  silver: TRIP_RANK_BY_COUNT[2],
  gold: TRIP_RANK_BY_COUNT[3]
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
      { tier: 1, code: '1', name: 'Vải', radius: 0.20, color: '#d92648', accent: '#991630', spawnWeight: 25 },
      { tier: 2, code: '2', name: 'Chôm chôm', radius: 0.27, color: '#f04e1f', accent: '#ad320f', spawnWeight: 25 },
      { tier: 3, code: '3', name: 'Măng cụt', radius: 0.36, color: '#6b2ca8', accent: '#441670', spawnWeight: 25 },
      { tier: 4, code: '4', name: 'Táo ta', radius: 0.46, color: '#53b828', accent: '#337a14', spawnWeight: 25 },
      { tier: 5, code: '5', name: 'Xoài', radius: 0.58, color: '#e6a312', accent: '#a37108', spawnWeight: 0 },
      { tier: 6, code: '6', name: 'Thanh long', radius: 0.72, color: '#eb287a', accent: '#a31450', spawnWeight: 0 },
      { tier: 7, code: '7', name: 'Mít', radius: 0.88, color: '#949e22', accent: '#626911', spawnWeight: 0 },
      { tier: 8, code: '8', name: 'Bưởi', radius: 1.06, color: '#2ca87a', accent: '#1a6b4d', spawnWeight: 0 },
      { tier: 9, code: '9', name: 'Dứa', radius: 1.26, color: '#d98a16', accent: '#fef08a', spawnWeight: 0, isHeavy: true },
      { tier: 10, code: '10', name: 'Dưa lưới', radius: 1.48, color: '#7c3aed', accent: '#ddd6fe', spawnWeight: 0, isHeavy: true },
      { tier: 11, code: '11', name: 'Dưa hấu', radius: 1.72, color: '#219653', accent: '#fef08a', spawnWeight: 0, isJackpot: true }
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
    badgeColor: '#dfb024',
    awningPrimary: '#2f855a',
    awningSecondary: '#fef3c7',
    bucketBg: '#141a14',
    bucketBorder: '#35472f',
    palette: [
      { color: '#b8324f', accent: '#fbd5dc' },
      { color: '#c45a28', accent: '#fde2d2' },
      { color: '#5c3c8c', accent: '#e7dcf7' },
      { color: '#467d38', accent: '#dcedd6' },
      { color: '#bf851b', accent: '#faecc8' },
      { color: '#b53168', accent: '#fad7e6' },
      { color: '#757d26', accent: '#eef2cc' },
      { color: '#1e6e58', accent: '#ccfbf1' },
      { color: '#b57b1b', accent: '#fef3c7' },
      { color: '#674ea7', accent: '#ddd6fe' },
      { color: '#1f6f9e', accent: '#fef08a' }
    ]
  },
  {
    level: 2,
    id: 'bingsu',
    name: 'Tiệm Kem Bingsu',
    shortName: 'Kem Bingsu',
    badgeColor: '#d95c8e',
    awningPrimary: '#2b6cb0',
    awningSecondary: '#ebf8ff',
    bucketBg: '#131922',
    bucketBorder: '#2c3d55',
    palette: [
      { color: '#e03e6b', accent: '#ffd6e4' },
      { color: '#e86a42', accent: '#ffe1d6' },
      { color: '#6b48b8', accent: '#e4d9ff' },
      { color: '#1b9e82', accent: '#ccfbf1' },
      { color: '#eb9c15', accent: '#fef3c7' },
      { color: '#db2b83', accent: '#fce7f3' },
      { color: '#7ca321', accent: '#ecfccb' },
      { color: '#0e7490', accent: '#cffafe' },
      { color: '#d97706', accent: '#fef9c3' },
      { color: '#7c3aed', accent: '#ede9fe' },
      { color: '#0284c7', accent: '#fef08a' }
    ]
  },
  {
    level: 3,
    id: 'milktea',
    name: 'Quán Trà Sữa Hoàng Kim',
    shortName: 'Trà Sữa VIP',
    badgeColor: '#c98c53',
    awningPrimary: '#9c4221',
    awningSecondary: '#ffedd5',
    bucketBg: '#1d1815',
    bucketBorder: '#4e3c30',
    palette: [
      { color: '#c44569', accent: '#ffe4ec' },
      { color: '#d97254', accent: '#ffeadb' },
      { color: '#7b5fa8', accent: '#ede4ff' },
      { color: '#58a878', accent: '#dffce9' },
      { color: '#d49a35', accent: '#fff4d1' },
      { color: '#c9578c', accent: '#ffe0f0' },
      { color: '#8e9e42', accent: '#f3f8d4' },
      { color: '#2b8a6e', accent: '#d1fae5' },
      { color: '#c98e2c', accent: '#fef3c7' },
      { color: '#7e6bc4', accent: '#ede9fe' },
      { color: '#3888b8', accent: '#fef08a' }
    ]
  }
];

export const SHOP_UPGRADES = [
  {
    id: 'counter',
    name: 'Quầy Pha Chế',
    maxLevel: 3,
    costs: [80, 220, 480],
    descByLevel: [
      'Cấp 1: +15% Xu cho mọi chuyến xe',
      'Cấp 2: +30% Xu cho mọi chuyến xe',
      'Cấp 3: +45% Xu cho mọi chuyến xe'
    ]
  },
  {
    id: 'neon',
    name: 'Biển Hiệu Đèn Neon',
    maxLevel: 3,
    costs: [110, 280, 560],
    descByLevel: [
      'Cấp 1: Tỉ lệ Chuyến VIP (×1.5 Xu) lên 22%',
      'Cấp 2: Tỉ lệ Chuyến VIP (×1.5 Xu) lên 34%',
      'Cấp 3: Tỉ lệ Chuyến VIP (×1.5 Xu) lên 46%'
    ]
  },
  {
    id: 'blender',
    name: 'Máy Xay Siêu Tốc',
    maxLevel: 3,
    costs: [140, 320, 620],
    descByLevel: [
      'Cấp 1: Mở Tool Lắc Quầy (trần 1 lần/ngày)',
      'Cấp 2: +15% Xu thưởng chốt Tầng Kệ (6/6 ô)',
      'Cấp 3: +30% Xu thưởng chốt Tầng Kệ (6/6 ô)'
    ]
  },
  {
    id: 'bin',
    name: 'Kệ Dọn Quầy Thông Minh',
    maxLevel: 3,
    costs: [180, 380, 700],
    descByLevel: [
      'Cấp 1: Mở Tool Xóa 1 Quả (trần 1 lần/ngày)',
      'Cấp 2: +15% Xu thưởng chốt Tầng Kệ (6/6 ô)',
      'Cấp 3: +30% Xu thưởng chốt Tầng Kệ (6/6 ô)'
    ]
  },
  {
    id: 'decor',
    name: 'Thực Đơn & Trang Trí Quán',
    maxLevel: 3,
    costs: [120, 300, 650],
    descByLevel: [
      'Cấp 1: Nâng lên Quán Trà Chanh Phố Cổ',
      'Cấp 2: Nâng lên Tiệm Kem Bingsu',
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
    totalOrdersPacked: 0,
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
  base.totalOrdersPacked = Math.max(0, Math.floor(Number(raw.totalOrdersPacked) || 0));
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
    shelfBonusMult: Math.round(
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

export function getOverflowGraceSeconds(peakRows = 0) {
  const r = Math.max(0, Math.floor(peakRows));
  if (r <= 1) return BASE_OVERFLOW_GRACE_SECONDS;
  if (r === 2) return 1.83;
  if (r === 3) return 1.66;
  if (r <= 5) return 1.5;
  if (r <= 7) return 1.35;
  return MIN_OVERFLOW_GRACE_SECONDS;
}

export function getDropsPerTrip(peakRows = 0) {
  const r = Math.max(0, Math.floor(peakRows));
  if (r <= 3) return DROPS_PER_TRIP;
  if (r <= 5) return 11;
  if (r <= 7) return 10;
  return 9;
}

export function computeTargetFloorY(activeFloorRows = 0, worldHeight = 7.5, overflowY = 1.25) {
  const rows = Math.max(0, Math.min(MAX_PHYSICAL_SHELF_ROWS, Math.floor(activeFloorRows)));
  const minFloorY = overflowY + 2.95; // 4.20 at overflowY=1.25 -> keeps 2.95 headroom for Lv10 (2.37 @ 80%)
  return Math.max(minFloorY, Math.round((worldHeight - rows * SHELF_ROW_HEIGHT) * 1000) / 1000);
}

export function getShelfCoinMultiplier(completedRows = 0) {
  const r = Math.max(0, Math.floor(completedRows));
  if (r === 0) return 1.0;
  if (r === 1) return 1.3;
  if (r === 2) return 1.6;
  return Math.round((2.0 + (r - 3) * 0.4) * 100) / 100;
}

/**
 * 3 Target Fruit Tiers per Trip, scaling smoothly with completed shelves:
 * Shelf 0: [4, 5, 6] -> Shelf 1: [5, 6, 7] -> Shelf 2: [5, 7, 8] -> Shelf 3+: [6, 7, 8].
 */
export function getTripTargetTiers(completedRows = 0) {
  const r = Math.max(0, Math.floor(completedRows));
  if (r === 0) return [4, 5, 6];
  if (r === 1) return [5, 6, 7];
  if (r === 2) return [5, 7, 8];
  return [6, 7, 8];
}

export function computeTripRewardCoins(matchCount, completedRows = 0, shopStats = null, isVipTrip = false) {
  const spec = TRIP_RANK_BY_COUNT[matchCount];
  if (!spec) return 0;
  const shelfMult = getShelfCoinMultiplier(completedRows);
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  const vipMult = isVipTrip ? VIP_COIN_MULTIPLIER : 1.0;
  return Math.max(10, Math.round(spec.baseCoins * shelfMult * counterMult * vipMult));
}

export function previewTripScaleDelta(matchCount, penaltyStreak = 0, goldStreak = 0) {
  if (matchCount === 0) {
    const idx = Math.min(SCALE_DELTA_TABLES.miss.length - 1, Math.max(0, Math.floor(penaltyStreak)));
    return SCALE_DELTA_TABLES.miss[idx];
  }
  if (matchCount === 1) {
    const idx = Math.min(SCALE_DELTA_TABLES.bronze.length - 1, Math.max(0, Math.floor(penaltyStreak)));
    return SCALE_DELTA_TABLES.bronze[idx];
  }
  if (matchCount === 2) {
    return 0;
  }
  if (matchCount === 3) {
    const idx = Math.min(SCALE_DELTA_TABLES.gold.length - 1, Math.max(0, Math.floor(goldStreak)));
    return SCALE_DELTA_TABLES.gold[idx];
  }
  return 0;
}

/**
 * Apply Scale Tug-of-War outcome for a finished trip (0=miss, 1=bronze, 2=silver, 3=gold).
 * Mutates state.fruitScale, state.penaltyStreak, state.goldStreak, state.lastTripRank.
 */
export function applyTripScaleOutcome(state, matchCount) {
  const prevScale = state.fruitScale ?? 1.0;
  const delta = previewTripScaleDelta(matchCount, state.penaltyStreak || 0, state.goldStreak || 0);
  let nextScale = prevScale;
  let goldPerk = null;

  if (matchCount === 0) {
    state.penaltyStreak = (state.penaltyStreak || 0) + 1;
    state.goldStreak = 0;
    state.lastTripRank = 'miss';
    nextScale = Math.min(MAX_FRUIT_SCALE, Math.round((prevScale + delta) * 100) / 100);
  } else if (matchCount === 1) {
    state.penaltyStreak = (state.penaltyStreak || 0) + 1;
    state.goldStreak = 0;
    state.lastTripRank = 'bronze';
    nextScale = Math.min(MAX_FRUIT_SCALE, Math.round((prevScale + delta) * 100) / 100);
  } else if (matchCount === 2) {
    state.penaltyStreak = 0;
    state.goldStreak = 0;
    state.lastTripRank = 'silver';
    nextScale = prevScale;
  } else if (matchCount === 3) {
    state.goldStreak = (state.goldStreak || 0) + 1;
    state.penaltyStreak = 0;
    state.lastTripRank = 'gold';
    if (prevScale <= MIN_FRUIT_SCALE + 1e-6) {
      nextScale = MIN_FRUIT_SCALE;
      goldPerk = 'cleanup';
    } else {
      nextScale = Math.max(MIN_FRUIT_SCALE, Math.round((prevScale + delta) * 100) / 100);
      goldPerk = 'shrink';
    }
  }

  state.fruitScale = nextScale;
  const actualDelta = Math.round((nextScale - prevScale) * 100) / 100;
  return {
    prevScale,
    newFruitScale: nextScale,
    requestedDelta: delta,
    actualDelta,
    goldPerk,
    penaltyStreak: state.penaltyStreak,
    goldStreak: state.goldStreak,
    lastTripRank: state.lastTripRank
  };
}

export function selectSmallestFruitIds(boardItems, maxCount = GOLD_MAX_CLEANUP_COUNT) {
  if (!Array.isArray(boardItems) || maxCount <= 0) return [];
  const eligible = boardItems.filter((item) => {
    if (!item || item.chainId !== 'fruit') return false;
    if (item.eligible !== undefined) return item.eligible === true;
    return item.hasEnteredBucket === true && !item.isMerging;
  });
  eligible.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    const ay = a.y ?? 0;
    const by = b.y ?? 0;
    if (Math.abs(ay - by) > 0.01) return ay - by;
    return (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0);
  });
  return eligible.slice(0, maxCount).map((it) => it.id);
}

export function getSpawnTierRange(peakRows = 0) {
  const r = Math.max(0, Math.floor(peakRows));
  if (r === 0) return { minTier: 1, maxTier: 4, label: 'Lv1–4' };
  if (r === 1) return { minTier: 2, maxTier: 5, label: 'Lv2–5' };
  return { minTier: 3, maxTier: 6, label: 'Lv3–6' };
}

export function getSpawnTable(peakRows = 0) {
  const { minTier, maxTier } = getSpawnTierRange(peakRows);
  const table = [];
  for (let tier = minTier; tier <= maxTier; tier += 1) {
    table.push({ tier, weight: 25 });
  }
  return table;
}

export function rollSpawnTier(rng = Math.random, peakRows = 0) {
  const table = getSpawnTable(peakRows);
  const total = table.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of table) {
    r -= e.weight;
    if (r < 0) return e.tier;
  }
  return table[table.length - 1].tier;
}

export function applyWatermelonFloorRelief(state) {
  const prev = Math.max(0, Math.floor(state.activeFloorRows || 0));
  const next = Math.max(0, prev - 1);
  state.activeFloorRows = next;
  return {
    lowered: next < prev,
    prevFloorRows: prev,
    activeFloorRows: next
  };
}

export function computeShelfRowBonus(rowBoxes, completedRowNumber = 1, shopStats = null) {
  if (!Array.isArray(rowBoxes) || rowBoxes.length === 0) return 0;
  const rowStars = rowBoxes.reduce((sum, b) => sum + (b?.stars || 0), 0);
  const depthMult = 1 + Math.max(0, completedRowNumber - 1) * 0.25;
  const shelfMult = shopStats?.shelfBonusMult ?? 1.0;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.max(25, Math.round(rowStars * 6 * depthMult * shelfMult * counterMult));
}

export function computeWatermelonJackpotCoins(completedRows = 0, shopStats = null) {
  const depthMult = 1 + Math.max(0, completedRows) * 0.25;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.round(WATERMELON_JACKPOT_COINS * depthMult * counterMult);
}

/**
 * Evaluate the 3 Trip Targets against eligible settled fruits on the board.
 * Strictly exact-tier matching, deepest fruit first, never double-counting one fruit.
 */
export function evaluateTripTargets(targetTiers, boardItems) {
  const safeTargets = Array.isArray(targetTiers) ? targetTiers : [];
  if (!Array.isArray(boardItems) || safeTargets.length === 0) {
    return {
      matchedCount: 0,
      flags: safeTargets.map(() => false),
      matchedIds: [],
      matchedBySlot: safeTargets.map(() => null),
      rankSpec: null
    };
  }

  const eligible = boardItems
    .filter((item) => {
      if (!item || item.chainId !== 'fruit') return false;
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

  const usedIds = new Set();
  const flags = [];
  const matchedIds = [];
  const matchedBySlot = [];

  for (const tier of safeTargets) {
    const found = eligible.find((it) => !usedIds.has(it.id) && it.tier === tier);
    if (found) {
      usedIds.add(found.id);
      flags.push(true);
      matchedIds.push(found.id);
      matchedBySlot.push(found.id);
    } else {
      flags.push(false);
      matchedBySlot.push(null);
    }
  }

  const matchedCount = matchedIds.length;
  return {
    matchedCount,
    flags,
    matchedIds,
    matchedBySlot,
    rankSpec: TRIP_RANK_BY_COUNT[matchedCount] || null
  };
}

export function recordPackedBoxOnShelf(state, box, shopStats = null) {
  state.activeRow.push(box);
  state.totalOrdersPacked += 1;
  state.countsByRank[box.colId] = (state.countsByRank[box.colId] || 0) + 1;
  state.dayStars += box.stars;
  state.dayCoins += box.coinReward;

  const scaleRes = applyTripScaleOutcome(state, box.matchCount ?? (box.colId === 'gold' ? 3 : (box.colId === 'silver' ? 2 : 1)));

  if (state.activeRow.length >= SHELF_COLS) {
    const lockedRow = state.activeRow.slice();
    state.completedRows.push(lockedRow);
    state.peakShelfRows = Math.max(state.peakShelfRows || 0, state.completedRows.length);
    state.activeFloorRows = Math.min(MAX_PHYSICAL_SHELF_ROWS, (state.activeFloorRows || 0) + 1);
    state.activeRow = [];
    const rowBonus = computeShelfRowBonus(lockedRow, state.peakShelfRows, shopStats);
    state.dayCoins += rowBonus;
    return {
      rowCompleted: true,
      completedRowNumber: state.peakShelfRows,
      peakShelfRows: state.peakShelfRows,
      activeFloorRows: state.activeFloorRows,
      floorAtCap: state.activeFloorRows >= MAX_PHYSICAL_SHELF_ROWS,
      rowBonus,
      lockedRow,
      ...scaleRes
    };
  }

  return {
    rowCompleted: false,
    completedRowNumber: state.peakShelfRows || state.completedRows.length,
    peakShelfRows: state.peakShelfRows || state.completedRows.length,
    activeFloorRows: state.activeFloorRows || 0,
    floorAtCap: (state.activeFloorRows || 0) >= MAX_PHYSICAL_SHELF_ROWS,
    rowBonus: 0,
    lockedRow: null,
    ...scaleRes
  };
}

export function startNextCookingTrip(state, shopStats = null, rng = Math.random) {
  const peak = state.peakShelfRows ?? state.completedRows.length;
  const drops = getDropsPerTrip(peak);
  state.tripNumber += 1;
  state.tripPhase = 'COOKING';
  state.dropsTotalInTrip = drops;
  state.dropsLeftInTrip = drops;
  state.targetTiers = getTripTargetTiers(peak);
  state.isVipTrip = rng() < (shopStats?.vipChance ?? 0.10);
}

export function createDayRunState(meta, rng = Math.random) {
  const safeMeta = sanitizeMeta(meta);
  const shopStats = getShopDerivedStats(safeMeta);
  const initialDrops = getDropsPerTrip(0);
  return {
    phase: 'PLAYING',
    tripPhase: 'COOKING', // 'COOKING' | 'SETTLING' | 'SWEEPING'
    tripNumber: 1,
    dropsTotalInTrip: initialDrops,
    dropsLeftInTrip: initialDrops,
    targetTiers: getTripTargetTiers(0),
    isVipTrip: rng() < shopStats.vipChance,
    dayNumber: safeMeta.dayNumber,
    dayCoins: 0,
    dayStars: 0,
    totalOrdersPacked: 0,
    countsByRank: { bronze: 0, silver: 0, gold: 0 },
    watermelonsMade: 0,
    maxTierReached: 0,
    fruitScale: 1.0,
    penaltyStreak: 0,
    goldStreak: 0,
    lastTripRank: null, // null | 'miss' | 'bronze' | 'silver' | 'gold'
    peakShelfRows: 0,
    activeFloorRows: 0,
    completedRows: [],
    activeRow: [],
    currentFruitTier: rollSpawnTier(rng, 0),
    nextFruitTier: rollSpawnTier(rng, 0),
    toolsLeft: {
      shake: shopStats.maxShakePerDay,
      remove: shopStats.maxRemovePerDay
    },
    activeTool: null
  };
}
