/**
 * Suika Quán Ăn v0.4-shelf — 3-Column Strategic Orders & Rising Bottom Warehouse Shelf
 *
 * Locked design rules:
 * 1. 3 Fixed Order Columns with predictable alternating tiers + visible Next preview:
 *    - Bronze (Nhẹ):   Lv4 <-> Lv5  | 1★ | 20 base coins
 *    - Silver (Vừa):   Lv6 <-> Lv7  | 3★ | 65 base coins
 *    - Gold   (Lớn):   Lv8 <-> Lv9  | 8★ | 180 base coins
 * 2. Exact-tier matching only (no allowHigher, no auto Rescue Order).
 * 3. Every packed order becomes a permanent Bronze/Silver/Gold box placed into the 6-slot
 *    Loading Rack at the bottom. Completing 6/6 slots locks the Shelf Row, grants a Row
 *    Completion Coin Bonus (scaled by total ★ in that row), and raises the flat bucket floor
 *    by SHELF_ROW_HEIGHT (0.55 units), visibly stacking completed rows inside the bucket.
 * 4. Lv11 Watermelon triggers Jackpot (+12★ & +350 coins) and pops itself cleanly.
 * 5. Permanent Restaurant Hub (5 upgrades, hard-capped 1 Shake + 1 Remove/day) persists across days.
 */

export const SHELF_COLS = 6;
export const SHELF_ROW_HEIGHT = 0.55;
export const BASE_OVERFLOW_GRACE_SECONDS = 2.0;
export const MIN_OVERFLOW_GRACE_SECONDS = 1.5;
export const WATERMELON_JACKPOT_COINS = 350;
export const WATERMELON_JACKPOT_STARS = 12;
export const VIP_COIN_MULTIPLIER = 1.5;
export const GOLD_SHRINK_STEP = 0.05;
export const MIN_FRUIT_SCALE = 0.80;
export const GOLD_MAX_CLEANUP_COUNT = 2;

export const ORDER_COLUMNS = [
  {
    id: 'bronze',
    rankName: 'ĐỒNG',
    subtitle: 'Nhẹ • Cứu chỗ',
    stars: 1,
    baseCoins: 20,
    tierCycle: [4, 5],
    accentColor: '#cd8b52',
    bgTint: 'rgba(205, 139, 82, 0.14)',
    boxFill: '#b8763e',
    boxBorder: '#f3c699'
  },
  {
    id: 'silver',
    rankName: 'BẠC',
    subtitle: 'Vừa • Ổn định',
    stars: 3,
    baseCoins: 65,
    tierCycle: [6, 7],
    accentColor: '#9fb4c7',
    bgTint: 'rgba(159, 180, 199, 0.14)',
    boxFill: '#7a91a6',
    boxBorder: '#dbeafe'
  },
  {
    id: 'gold',
    rankName: 'VÀNG',
    subtitle: 'Lớn • Siêu lời',
    stars: 8,
    baseCoins: 180,
    tierCycle: [8, 9],
    accentColor: '#f5c451',
    bgTint: 'rgba(245, 196, 81, 0.14)',
    boxFill: '#d99f26',
    boxBorder: '#fef08a'
  }
];

export const ORDER_COLUMN_MAP = Object.fromEntries(ORDER_COLUMNS.map((c) => [c.id, c]));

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
      'Cấp 1: +15% Xu cho mọi đơn đóng hộp',
      'Cấp 2: +30% Xu cho mọi đơn đóng hộp',
      'Cấp 3: +45% Xu cho mọi đơn đóng hộp'
    ]
  },
  {
    id: 'neon',
    name: 'Biển Hiệu Đèn Neon',
    maxLevel: 3,
    costs: [110, 280, 560],
    descByLevel: [
      'Cấp 1: Tỉ lệ Khách VIP (×1.5 Xu) lên 22%',
      'Cấp 2: Tỉ lệ Khách VIP (×1.5 Xu) lên 34%',
      'Cấp 3: Tỉ lệ Khách VIP (×1.5 Xu) lên 46%'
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
    upgrades: {
      counter: 0,
      neon: 0,
      blender: 0,
      bin: 0,
      decor: 0
    }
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
  const orderCoinMult = Math.round((1 + counter * 0.15) * 100) / 100;
  const vipChance = Math.round((0.10 + neon * 0.12) * 100) / 100;
  // Hard cap: max 1 Shake and max 1 Remove per day
  const maxShakePerDay = blender >= 1 ? 1 : 0;
  const maxRemovePerDay = bin >= 1 ? 1 : 0;
  const shelfBonusMult = Math.round(
    (1 + Math.max(0, blender - 1) * 0.15 + Math.max(0, bin - 1) * 0.15) * 100
  ) / 100;
  const theme = getShopTheme(decor);

  return {
    orderCoinMult,
    vipChance,
    maxShakePerDay,
    maxRemovePerDay,
    shelfBonusMult,
    theme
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
  if (lvl >= spec.maxLevel) return null;
  return spec.costs[lvl];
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
      upgrades: {
        ...safe.upgrades,
        [upgradeId]: lvl + 1
      }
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
  return {
    ...base,
    chainId: 'fruit',
    color: override.color,
    accent: override.accent
  };
}

/**
 * Overflow grace tightens gently as completed shelves rise (2.0s -> 1.5s at Shelf 4+).
 */
export function getOverflowGraceSeconds(completedRows = 0) {
  const r = Math.max(0, Math.floor(completedRows));
  if (r <= 1) return BASE_OVERFLOW_GRACE_SECONDS;
  return Math.max(
    MIN_OVERFLOW_GRACE_SECONDS,
    Math.round((BASE_OVERFLOW_GRACE_SECONDS - (r - 1) * 0.17) * 100) / 100
  );
}

/**
 * Target bucket floor Y given number of locked 6-box warehouse shelves.
 * Playable floor rises by SHELF_ROW_HEIGHT per completed shelf.
 */
export function computeTargetFloorY(completedRows = 0, worldHeight = 7.5, overflowY = 1.25) {
  const rows = Math.max(0, Math.floor(completedRows));
  const minFloorY = overflowY + 1.65; // Safety guard so floor never touches overflow line
  return Math.max(minFloorY, Math.round((worldHeight - rows * SHELF_ROW_HEIGHT) * 1000) / 1000);
}

/**
 * Rising Floor Coin Multiplier: gives players a clear incentive to push higher shelves!
 * Row 0: x1.0 -> Row 1: x1.3 -> Row 2: x1.6 -> Row 3: x2.0 -> Row 4+: +0.4 per row.
 */
export function getShelfCoinMultiplier(completedRows = 0) {
  const r = Math.max(0, Math.floor(completedRows));
  if (r === 0) return 1.0;
  if (r === 1) return 1.3;
  if (r === 2) return 1.6;
  return Math.round((2.0 + (r - 3) * 0.4) * 100) / 100;
}

export function getOrderEffectiveCoins(order, completedRows = 0) {
  if (!order) return 0;
  return Math.max(10, Math.round((order.coinReward || 0) * getShelfCoinMultiplier(completedRows)));
}

/**
 * Gold Order Perk #1..#4: shrinks all fruit radii by -5% per Gold order down to 0.80x floor.
 */
export function computeFruitScaleForGoldCount(goldOrdersCount = 0) {
  const count = Math.max(0, Math.floor(goldOrdersCount));
  return Math.max(
    MIN_FRUIT_SCALE,
    Math.round((1.0 - count * GOLD_SHRINK_STEP) * 100) / 100
  );
}

/**
 * Gold Order Perk #5+ (once fruitScale hits 0.80x floor): clears up to 2 smallest fruits on board
 * (tie-breaking by highest/shallowest Y first to relieve top overflow pressure).
 */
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

export function getSpawnTable() {
  return [
    { tier: 1, weight: 20 },
    { tier: 2, weight: 20 },
    { tier: 3, weight: 20 },
    { tier: 4, weight: 20 },
    { tier: 5, weight: 20 }
  ];
}

export function rollSpawnTier(rng = Math.random) {
  const table = getSpawnTable();
  const total = table.reduce((s, e) => s + e.weight, 0);
  let r = rng() * total;
  for (const e of table) {
    r -= e.weight;
    if (r < 0) return e.tier;
  }
  return table[table.length - 1].tier;
}

export function buildColumnOrder(colId, stepIndex, shopStats = null, rng = Math.random) {
  const col = ORDER_COLUMN_MAP[colId];
  if (!col) throw new Error(`Unknown column: ${colId}`);
  const tier = col.tierCycle[stepIndex % col.tierCycle.length];
  const vipChance = shopStats?.vipChance ?? 0.10;
  const isVip = rng() < vipChance;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  // Slightly higher payout for the upper tier in each column (e.g. Lv5 > Lv4, Lv7 > Lv6, Lv9 > Lv8)
  const tierBump = (stepIndex % col.tierCycle.length === 1) ? 1.15 : 1.0;
  const coinReward = Math.round(col.baseCoins * tierBump * (isVip ? VIP_COIN_MULTIPLIER : 1.0) * counterMult);

  return {
    colId,
    stepIndex,
    tier,
    stars: col.stars,
    isVip,
    coinReward
  };
}

export function createColumnSlot(colId, shopStats = null, rng = Math.random) {
  return {
    colId,
    current: buildColumnOrder(colId, 0, shopStats, rng),
    next: buildColumnOrder(colId, 1, shopStats, rng)
  };
}

export function advanceColumnSlot(slot, shopStats = null, rng = Math.random) {
  const nextStep = slot.next.stepIndex + 1;
  return {
    colId: slot.colId,
    current: slot.next,
    next: buildColumnOrder(slot.colId, nextStep, shopStats, rng)
  };
}

/**
 * Row Completion Bonus: rewards filling a 6-box shelf with high-rank (Silver/Gold) boxes!
 * e.g. 6 Bronze (6★) -> +36 Xu; 3 Silver + 3 Gold (33★) -> +198 Xu (before shop bonuses).
 */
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
 * STRICT exact-tier fruit matcher (deepest fruit first, tie-break spawnSeq ASC).
 */
export function matchSingleTierOrder(requiredTier, boardItems) {
  if (!Array.isArray(boardItems)) {
    return { isReady: false, matchedId: null };
  }
  const eligible = boardItems.filter((item) => {
    if (!item || item.chainId !== 'fruit') return false;
    if (item.tier !== requiredTier) return false;
    if (item.eligible !== undefined) return item.eligible === true;
    return item.hasEnteredBucket === true && !item.isMerging;
  });

  if (eligible.length === 0) {
    return { isReady: false, matchedId: null };
  }

  eligible.sort((a, b) => {
    const bucketA = Math.floor((a.y ?? 0) / 0.05);
    const bucketB = Math.floor((b.y ?? 0) / 0.05);
    if (bucketB !== bucketA) return bucketB - bucketA;
    if ((a.spawnSeq ?? 0) !== (b.spawnSeq ?? 0)) return (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0);
    return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
  });

  return { isReady: true, matchedId: eligible[0].id };
}

/**
 * Push a packed box into the active 6-slot loading rack.
 * When the 6th box lands, locks the row into completedRows and returns rowCompleted=true!
 */
export function recordPackedBoxOnShelf(state, box, shopStats = null) {
  state.activeRow.push(box);
  state.totalOrdersPacked += 1;
  state.countsByRank[box.colId] = (state.countsByRank[box.colId] || 0) + 1;
  state.dayStars += box.stars;
  state.dayCoins += box.coinReward;

  let goldPerk = null;
  if (box.colId === 'gold') {
    const prevScale = state.fruitScale ?? 1.0;
    const nextScale = computeFruitScaleForGoldCount(state.countsByRank.gold);
    if (nextScale < prevScale - 1e-6) {
      state.fruitScale = nextScale;
      goldPerk = 'shrink';
    } else {
      state.fruitScale = MIN_FRUIT_SCALE;
      goldPerk = 'cleanup';
    }
  }

  if (state.activeRow.length >= SHELF_COLS) {
    const lockedRow = state.activeRow.slice();
    state.completedRows.push(lockedRow);
    state.activeRow = [];
    const rowBonus = computeShelfRowBonus(lockedRow, state.completedRows.length, shopStats);
    state.dayCoins += rowBonus;
    return {
      rowCompleted: true,
      completedRowNumber: state.completedRows.length,
      rowBonus,
      lockedRow,
      goldPerk,
      newFruitScale: state.fruitScale ?? 1.0
    };
  }

  return {
    rowCompleted: false,
    completedRowNumber: state.completedRows.length,
    rowBonus: 0,
    lockedRow: null,
    goldPerk,
    newFruitScale: state.fruitScale ?? 1.0
  };
}

export function createDayRunState(meta, rng = Math.random) {
  const safeMeta = sanitizeMeta(meta);
  const shopStats = getShopDerivedStats(safeMeta);
  return {
    phase: 'PLAYING',
    dayNumber: safeMeta.dayNumber,
    dayCoins: 0,
    dayStars: 0,
    totalOrdersPacked: 0,
    countsByRank: { bronze: 0, silver: 0, gold: 0 },
    watermelonsMade: 0,
    maxTierReached: 0,
    fruitScale: 1.0,
    completedRows: [], // Array of 6-box arrays stacked permanently from bottom up
    activeRow: [],     // 0..5 boxes currently filling the loading rack
    columns: {
      bronze: createColumnSlot('bronze', shopStats, rng),
      silver: createColumnSlot('silver', shopStats, rng),
      gold: createColumnSlot('gold', shopStats, rng)
    },
    currentFruitTier: rollSpawnTier(rng),
    nextFruitTier: rollSpawnTier(rng),
    toolsLeft: {
      shake: shopStats.maxShakePerDay,
      remove: shopStats.maxRemovePerDay
    },
    activeTool: null // null | 'remove'
  };
}
