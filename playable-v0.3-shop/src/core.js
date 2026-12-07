/**
 * Suika Delivery v0.3-shop — Core Rules, Delivery-Bag Wave Economy & Restaurant Meta
 *
 * Design pillars locked via /grill-me:
 * 1. "1 Run = 1 Shop Day" Endless Suika + Permanent Restaurant Meta (never lost on overflow).
 * 2. Packing 1 order compresses matched fruit(s) into 1 small Delivery Bag (r = 0.32, non-mergeable).
 *    Completing all orders in a Wave triggers Combo Burst -> clears all bags + grants Wave Coin Bonus.
 * 3. Single Fruit chain in 1 bucket, NO auto Rescue Order, STRICT exact-tier matching (no allowHigher),
 *    escalating Wave quotas (4 -> 5 -> 6 orders/wave) and tightening overflow grace (2.0s -> 1.5s).
 * 4. Over-merged Lv9-Lv10 stay as heavy Suika weight; forming Lv11 Watermelon triggers Jackpot Coins & pops.
 * 5. Restaurant upgrades give visual transformation, VIP/Coin bonuses, and hard-capped 1 Shake + 1 Remove / day.
 */

export const DELIVERY_BAG_RADIUS = 0.32;
export const BASE_OVERFLOW_GRACE_SECONDS = 2.0;
export const MIN_OVERFLOW_GRACE_SECONDS = 1.5;
export const WATERMELON_JACKPOT_COINS = 300;
export const VIP_COIN_MULTIPLIER = 1.5;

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
    dishes: ['Nước ép tươi', 'Trái cây dầm', 'Sinh tố ly', 'Cốc lắc muối'],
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
    dishes: ['Trà chanh giã tay', 'Trà đào cam sả', 'Trà vải mát lạnh', 'Matcha trái cây'],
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
    dishes: ['Bingsu xoài sữa', 'Kem dâu tuyết', 'Soda kem tươi', 'Gelato trái cây'],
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
    dishes: ['Trà sữa hoàng kim', 'Sữa tươi trân châu', 'Flan kem trứng', 'Ô long kem cheese'],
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
      'Cấp 1: +15% Xu cho mọi đơn hàng',
      'Cấp 2: +30% Xu cho mọi đơn hàng',
      'Cấp 3: +45% Xu cho mọi đơn hàng'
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
      'Cấp 1: Mở Tool Lắc Quầy (tối đa 1 lần/ngày)',
      'Cấp 2: +10% Xu thưởng nổ cụm cuối Đợt',
      'Cấp 3: +20% Xu thưởng nổ cụm cuối Đợt'
    ]
  },
  {
    id: 'bin',
    name: 'Kệ Dọn Quầy Thông Minh',
    maxLevel: 3,
    costs: [180, 380, 700],
    descByLevel: [
      'Cấp 1: Mở Tool Xóa 1 Quả (tối đa 1 lần/ngày)',
      'Cấp 2: +12% Xu thưởng nổ cụm cuối Đợt',
      'Cấp 3: +24% Xu thưởng nổ cụm cuối Đợt'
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

const WAVE_DEFINITIONS = [
  // Wave 1 (index 0): 4 orders — gentle Day-1 onboarding, guarantees Day-1 upgrade reachability
  {
    label: 'Sáng Mở Quán',
    coinMult: 1.0,
    orders: [
      [{ chainId: 'fruit', tier: 5, qty: 1 }],
      [{ chainId: 'fruit', tier: 6, qty: 1 }],
      [{ chainId: 'fruit', tier: 5, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }],
      [{ chainId: 'fruit', tier: 6, qty: 1 }, { chainId: 'fruit', tier: 2, qty: 1 }]
    ]
  },
  // Wave 2 (index 1): 4 orders — introduces Lv7 + mid-tier pair
  {
    label: 'Khách Lai Rai',
    coinMult: 1.4,
    orders: [
      [{ chainId: 'fruit', tier: 6, qty: 1 }],
      [{ chainId: 'fruit', tier: 6, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }],
      [{ chainId: 'fruit', tier: 6, qty: 1 }, { chainId: 'fruit', tier: 4, qty: 1 }]
    ]
  },
  // Wave 3 (index 2): 5 orders — up to 4 Delivery Bags rolling simultaneously + first Lv8
  {
    label: 'Đông Khách Trưa',
    coinMult: 1.9,
    orders: [
      [{ chainId: 'fruit', tier: 6, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 4, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }]
    ]
  },
  // Wave 4 (index 3): 5 orders — heavier combos + dual Lv8 pressure
  {
    label: 'Chiều Đắt Khách',
    coinMult: 2.5,
    orders: [
      [{ chainId: 'fruit', tier: 7, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 5, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }]
    ]
  },
  // Wave 5 (index 4): 6 orders — Rush Hour! Up to 5 Delivery Bags + first Lv9
  {
    label: 'Giờ Cao Điểm',
    coinMult: 3.2,
    orders: [
      [{ chainId: 'fruit', tier: 7, qty: 1 }],
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 4, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }, { chainId: 'fruit', tier: 5, qty: 1 }],
      [{ chainId: 'fruit', tier: 9, qty: 1 }]
    ]
  },
  // Wave 6+ (index 5+): 6 orders — Overload Peak!
  {
    label: 'Quá Tải Đêm Muộn',
    coinMult: 4.0,
    orders: [
      [{ chainId: 'fruit', tier: 7, qty: 1 }, { chainId: 'fruit', tier: 4, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }, { chainId: 'fruit', tier: 4, qty: 1 }],
      [{ chainId: 'fruit', tier: 8, qty: 1 }, { chainId: 'fruit', tier: 5, qty: 1 }],
      [{ chainId: 'fruit', tier: 9, qty: 1 }],
      [{ chainId: 'fruit', tier: 9, qty: 1 }, { chainId: 'fruit', tier: 3, qty: 1 }]
    ]
  }
];

let _nextOrderUid = 1;

export function createDefaultMeta() {
  return {
    coins: 0,
    dayNumber: 1,
    bestDayCoins: 0,
    bestWave: 1,
    totalOrdersDelivered: 0,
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
  base.bestDayCoins = Math.max(0, Math.floor(Number(raw.bestDayCoins) || 0));
  base.bestWave = Math.max(1, Math.floor(Number(raw.bestWave) || 1));
  base.totalOrdersDelivered = Math.max(0, Math.floor(Number(raw.totalOrdersDelivered) || 0));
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
  // Hard cap: max 1 Shake and max 1 Remove per day regardless of upgrade level!
  const maxShakePerDay = blender >= 1 ? 1 : 0;
  const maxRemovePerDay = bin >= 1 ? 1 : 0;
  const waveBurstMult = Math.round(
    (1 + Math.max(0, blender - 1) * 0.10 + Math.max(0, bin - 1) * 0.12) * 100
  ) / 100;
  const theme = getShopTheme(decor);

  return {
    orderCoinMult,
    vipChance,
    maxShakePerDay,
    maxRemovePerDay,
    waveBurstMult,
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
  if (max <= 0) return 0;
  return Math.round((current / max) * 100);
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

  const updated = {
    ...safe,
    coins: safe.coins - cost,
    upgrades: {
      ...safe.upgrades,
      [upgradeId]: lvl + 1
    }
  };
  return { ok: true, cost, newLevel: lvl + 1, meta: updated };
}

export function getTierVisual(tier, decorLevel = 0) {
  const chain = CHAINS.fruit;
  const idx = Math.max(0, Math.min(chain.maxTier - 1, (tier || 1) - 1));
  const base = chain.tiers[idx];
  const theme = getShopTheme(decorLevel);
  const override = theme.palette?.[idx];
  if (!override) {
    return { ...base, chainId: 'fruit' };
  }
  return {
    ...base,
    chainId: 'fruit',
    color: override.color,
    accent: override.accent
  };
}

export function getWaveSpec(waveIndex = 0) {
  const safeIdx = Math.max(0, Math.floor(waveIndex));
  if (safeIdx < WAVE_DEFINITIONS.length) {
    return WAVE_DEFINITIONS[safeIdx];
  }
  const last = WAVE_DEFINITIONS[WAVE_DEFINITIONS.length - 1];
  const extra = safeIdx - (WAVE_DEFINITIONS.length - 1);
  return {
    label: `Quá Tải +${extra}`,
    coinMult: Math.round((last.coinMult + extra * 0.8) * 100) / 100,
    orders: last.orders
  };
}

export function getWaveOrderQuota(waveIndex = 0) {
  return getWaveSpec(waveIndex).orders.length;
}

export function getWaveCoinMultiplier(waveIndex = 0) {
  return getWaveSpec(waveIndex).coinMult;
}

/**
 * Overflow grace: 2.0s for Wave 1-2, tightening smoothly down to 1.5s from Wave 6+.
 */
export function getOverflowGraceSeconds(waveIndex = 0) {
  const safeIdx = Math.max(0, Math.floor(waveIndex));
  if (safeIdx <= 1) return BASE_OVERFLOW_GRACE_SECONDS;
  return Math.max(
    MIN_OVERFLOW_GRACE_SECONDS,
    Math.round((BASE_OVERFLOW_GRACE_SECONDS - (safeIdx - 1) * 0.125) * 100) / 100
  );
}

/**
 * Original Suika drop table: strictly uniform 20% across T1-T5.
 */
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
  const candidates = getSpawnTable();
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let roll = rng() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll < 0) return c.tier;
  }
  return candidates[candidates.length - 1].tier;
}

export function computeOrderBaseCoins(requirements) {
  if (!Array.isArray(requirements) || requirements.length === 0) return 0;
  let sum = 0;
  for (const req of requirements) {
    const t = Math.max(1, req.tier || 1);
    const tierCoins = t * 5 + (t >= 6 ? (t - 5) * 8 : 0);
    sum += tierCoins * Math.max(1, req.qty ?? 1);
  }
  if (requirements.length > 1) {
    sum += 8; // Small combo bonus for 2-item orders
  }
  return sum;
}

export function computeOrderCoins(order, waveIndex = 0, shopStats = null) {
  const base = computeOrderBaseCoins(order?.requirements);
  const waveMult = getWaveCoinMultiplier(waveIndex);
  const vipMult = order?.isVip ? VIP_COIN_MULTIPLIER : 1.0;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.max(10, Math.round(base * waveMult * vipMult * counterMult));
}

export function computeWaveBurstCoins(waveIndex = 0, shopStats = null) {
  const waveMult = getWaveCoinMultiplier(waveIndex);
  const burstMult = shopStats?.waveBurstMult ?? 1.0;
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.max(40, Math.round(55 * waveMult * burstMult * counterMult));
}

export function computeWatermelonJackpotCoins(waveIndex = 0, shopStats = null) {
  const waveMult = getWaveCoinMultiplier(waveIndex);
  const counterMult = shopStats?.orderCoinMult ?? 1.0;
  return Math.round(WATERMELON_JACKPOT_COINS * waveMult * counterMult);
}

export function generateWaveOrders(waveIndex = 0, shopStats = null, rng = Math.random) {
  const spec = getWaveSpec(waveIndex);
  const vipChance = shopStats?.vipChance ?? 0.10;
  const theme = shopStats?.theme ?? SHOP_THEMES[0];
  const dishes = theme.dishes || SHOP_THEMES[0].dishes;

  return spec.orders.map((reqs, idx) => {
    const isVip = rng() < vipChance;
    const dishTitle = dishes[(waveIndex + idx) % dishes.length];
    const order = {
      id: `ord-${_nextOrderUid++}`,
      waveIndex,
      slotIndex: idx,
      dishTitle,
      isVip,
      packed: false,
      bagId: null,
      requirements: reqs.map((r) => ({ chainId: 'fruit', tier: r.tier, qty: r.qty ?? 1 }))
    };
    order.coinReward = computeOrderCoins(order, waveIndex, shopStats);
    return order;
  });
}

function getEligibleFruits(boardItems) {
  if (!Array.isArray(boardItems)) return [];
  return boardItems.filter((item) => {
    if (!item || item.isBag || item.chainId !== 'fruit') return false;
    if (item.eligible !== undefined) return item.eligible === true;
    return item.hasEnteredBucket === true && !item.isMerging;
  });
}

function sortPoolForMatch(items) {
  return items.slice().sort((a, b) => {
    const bucketA = Math.floor((a.y ?? 0) / 0.05);
    const bucketB = Math.floor((b.y ?? 0) / 0.05);
    if (bucketB !== bucketA) return bucketB - bucketA;
    if ((a.spawnSeq ?? 0) !== (b.spawnSeq ?? 0)) return (a.spawnSeq ?? 0) - (b.spawnSeq ?? 0);
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}

/**
 * STRICT exact-tier order matcher:
 * - Never matches Delivery Bags.
 * - Never accepts higher-tier fruits (allowHigher is permanently disabled).
 * - Picks deepest fruit first (largest Y in Canvas 2D), tie-breaking by spawnSeq ASC.
 */
export function matchOrder(requirements, boardItems) {
  if (!Array.isArray(requirements) || requirements.length === 0 || !Array.isArray(boardItems)) {
    return { isReady: false, matchedIds: [], flags: [] };
  }

  const sorted = sortPoolForMatch(getEligibleFruits(boardItems));
  const usedIds = new Set();
  const matchedIds = [];
  const flags = new Array(requirements.length).fill(false);
  let allMet = true;

  for (let i = 0; i < requirements.length; i += 1) {
    const req = requirements[i];
    const needed = req.qty ?? 1;
    const candidates = sorted.filter(
      (item) => !usedIds.has(item.id) && item.chainId === 'fruit' && item.tier === req.tier
    );

    if (candidates.length >= needed) {
      flags[i] = true;
      for (let k = 0; k < needed; k += 1) {
        usedIds.add(candidates[k].id);
        matchedIds.push(candidates[k].id);
      }
    } else {
      allMet = false;
    }
  }

  return {
    isReady: allMet,
    matchedIds: allMet ? matchedIds : [],
    flags
  };
}

export function createDayRunState(meta, rng = Math.random) {
  const safeMeta = sanitizeMeta(meta);
  const shopStats = getShopDerivedStats(safeMeta);
  return {
    phase: 'PLAYING',
    dayNumber: safeMeta.dayNumber,
    waveIndex: 0,
    dayCoins: 0,
    ordersPackedInWave: 0,
    totalOrdersPacked: 0,
    wavesCleared: 0,
    watermelonsMade: 0,
    maxTierReached: 0,
    currentFruitTier: rollSpawnTier(rng),
    nextFruitTier: rollSpawnTier(rng),
    activeOrders: generateWaveOrders(0, shopStats, rng),
    toolsLeft: {
      shake: shopStats.maxShakePerDay,
      remove: shopStats.maxRemovePerDay
    },
    activeTool: null // null | 'remove'
  };
}
