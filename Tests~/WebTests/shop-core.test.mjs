import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAINS,
  DELIVERY_BAG_RADIUS,
  SHOP_UPGRADES,
  WATERMELON_JACKPOT_COINS,
  createDefaultMeta,
  sanitizeMeta,
  getShopDerivedStats,
  getShopCompletionPercent,
  getUpgradeNextCost,
  buyShopUpgrade,
  getWaveOrderQuota,
  getWaveCoinMultiplier,
  getOverflowGraceSeconds,
  computeOrderCoins,
  computeWaveBurstCoins,
  computeWatermelonJackpotCoins,
  generateWaveOrders,
  matchOrder,
  createDayRunState
} from '../../playable-v0.3-shop/src/core.js';
import { PhysicsWorld, WORLD } from '../../playable-v0.3-shop/src/physics-engine.js';

test('matchOrder enforces strict exact-tier matching and ignores Delivery Bags', () => {
  const board = [
    { id: 'bag-1', chainId: 'bag', isBag: true, tier: 0, y: 7.0, spawnSeq: 1, eligible: true },
    { id: 'f7', chainId: 'fruit', isBag: false, tier: 7, y: 6.5, spawnSeq: 2, eligible: true },
    { id: 'f6-shallow', chainId: 'fruit', isBag: false, tier: 6, y: 4.0, spawnSeq: 3, eligible: true },
    { id: 'f6-deep', chainId: 'fruit', isBag: false, tier: 6, y: 6.9, spawnSeq: 4, eligible: true }
  ];

  // Higher tier (Lv7) must NEVER satisfy a Lv6 requirement when Lv6 is absent
  const onlyHigher = [board[0], board[1]];
  const failHigher = matchOrder([{ chainId: 'fruit', tier: 6, qty: 1 }], onlyHigher);
  assert.equal(failHigher.isReady, false);
  assert.deepEqual(failHigher.matchedIds, []);

  // Exact tier matches deepest fruit first
  const ok = matchOrder([{ chainId: 'fruit', tier: 6, qty: 1 }], board);
  assert.equal(ok.isReady, true);
  assert.deepEqual(ok.matchedIds, ['f6-deep']);

  // Ineligible (still falling) fruits are ignored
  const falling = [{ id: 'f5-air', chainId: 'fruit', isBag: false, tier: 5, y: 2.0, spawnSeq: 1, eligible: false }];
  assert.equal(matchOrder([{ chainId: 'fruit', tier: 5, qty: 1 }], falling).isReady, false);
});

test('Wave difficulty escalates 4 -> 5 -> 6 orders, multiplies coins, and tightens overflow grace', () => {
  assert.equal(getWaveOrderQuota(0), 4);
  assert.equal(getWaveOrderQuota(1), 4);
  assert.equal(getWaveOrderQuota(2), 5);
  assert.equal(getWaveOrderQuota(3), 5);
  assert.equal(getWaveOrderQuota(4), 6);
  assert.equal(getWaveOrderQuota(5), 6);

  assert.equal(getWaveCoinMultiplier(0), 1.0);
  assert.ok(getWaveCoinMultiplier(2) > getWaveCoinMultiplier(1));
  assert.ok(getWaveCoinMultiplier(4) >= 3.0);
  assert.ok(getWaveCoinMultiplier(7) > getWaveCoinMultiplier(5));

  assert.equal(getOverflowGraceSeconds(0), 2.0);
  assert.equal(getOverflowGraceSeconds(1), 2.0);
  assert.ok(getOverflowGraceSeconds(3) < 2.0);
  assert.equal(getOverflowGraceSeconds(6), 1.5);

  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const w1 = generateWaveOrders(0, stats, () => 0.9);
  assert.equal(w1.length, 4);
  assert.ok(w1.every((o) => !o.packed && o.coinReward > 0));

  // Tripwire #2 sanity check: completing 3 orders in Wave 1 earns >= 80 coins (first upgrade cost!)
  const threeOrdersSum = w1[0].coinReward + w1[1].coinReward + w1[2].coinReward;
  assert.ok(threeOrdersSum >= SHOP_UPGRADES[0].costs[0], `Expected >= 80 coins from 3 Wave-1 orders, got ${threeOrdersSum}`);

  // Wave Burst & Watermelon Jackpot scale with wave multiplier and counter upgrades
  assert.ok(computeWaveBurstCoins(3, stats) > computeWaveBurstCoins(0, stats));
  assert.equal(computeWatermelonJackpotCoins(0, stats), WATERMELON_JACKPOT_COINS);
  assert.ok(computeWatermelonJackpotCoins(4, stats) > WATERMELON_JACKPOT_COINS * 3);
});

test('Restaurant Meta upgrades persist rules, reject invalid/underfunded buys, and hard-cap daily tools at 1', () => {
  let meta = createDefaultMeta();
  assert.equal(getShopCompletionPercent(meta), 0);

  // Day 1 starts with 0 tools until unlocked
  let stats = getShopDerivedStats(meta);
  assert.equal(stats.maxShakePerDay, 0);
  assert.equal(stats.maxRemovePerDay, 0);

  // Underfunded purchase fails cleanly without mutating coins
  const failBuy = buyShopUpgrade(meta, 'counter');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_coins');
  assert.equal(failBuy.meta.coins, 0);

  // Give coins and max out Blender & Bin to Lv3 -> hard cap MUST still be 1 tool/day!
  meta.coins = 5000;
  for (let i = 0; i < 3; i += 1) {
    const b = buyShopUpgrade(meta, 'blender');
    assert.equal(b.ok, true);
    meta = b.meta;
    const r = buyShopUpgrade(meta, 'bin');
    assert.equal(r.ok, true);
    meta = r.meta;
  }
  assert.equal(meta.upgrades.blender, 3);
  assert.equal(meta.upgrades.bin, 3);
  assert.equal(getUpgradeNextCost(meta, 'blender'), null);
  assert.equal(buyShopUpgrade(meta, 'blender').reason, 'max_level');

  stats = getShopDerivedStats(meta);
  assert.equal(stats.maxShakePerDay, 1, 'Shake tool MUST be hard-capped at 1/day even at Lv3');
  assert.equal(stats.maxRemovePerDay, 1, 'Remove tool MUST be hard-capped at 1/day even at Lv3');
  assert.ok(stats.waveBurstMult > 1.4);

  const dayState = createDayRunState(meta, () => 0.5);
  assert.deepEqual(dayState.toolsLeft, { shake: 1, remove: 1 });
  assert.equal(dayState.activeOrders.length, 4);

  // sanitizeMeta clamps corrupted/negative storage values safely
  const clamped = sanitizeMeta({ coins: -50, dayNumber: 0, upgrades: { counter: 99, decor: -2 } });
  assert.equal(clamped.coins, 0);
  assert.equal(clamped.dayNumber, 1);
  assert.equal(clamped.upgrades.counter, 3);
  assert.equal(clamped.upgrades.decor, 0);
});

test('PhysicsWorld Delivery Bags never merge, act as rolling blockers, and clear cleanly on removeAllBags', () => {
  let mergeCalls = 0;
  const pw = new PhysicsWorld(() => { mergeCalls += 1; });

  const b1 = pw.spawnDeliveryBag({ x: 2.5, y: WORLD.height - 0.5, label: '#1' });
  const b2 = pw.spawnDeliveryBag({ x: 2.6, y: WORLD.height - 0.5, label: '#2', isVip: true });
  const f3 = pw.spawnItem({ chainId: 'fruit', tier: 3, x: 2.55, y: WORLD.height - 1.2, hasEnteredBucket: true });

  assert.equal(b1.isBag, true);
  assert.equal(b1.radius, DELIVERY_BAG_RADIUS);
  assert.equal(pw.getBags().length, 2);

  for (let i = 0; i < 60; i += 1) {
    pw.step(1 / 60, false);
  }
  assert.equal(mergeCalls, 0, 'Delivery bags must never merge with each other or fruits');

  // findFruitAt ignores bags so Remove tool cannot delete Delivery Bags
  assert.equal(pw.findFruitAt(b1.x, b1.y), null);
  assert.equal(pw.findFruitAt(f3.x, f3.y)?.id, f3.id);

  // Wave Combo Burst removes only bags, preserving remaining fruits on the board
  const removed = pw.removeAllBags();
  assert.equal(removed.length, 2);
  assert.equal(pw.getBags().length, 0);
  assert.equal(pw.items.length, 1);
  assert.equal(pw.items[0].id, f3.id);

  // VIP order earns 1.5x coins over non-VIP order
  const normalOrd = { requirements: [{ chainId: 'fruit', tier: 6, qty: 1 }], isVip: false };
  const vipOrd = { requirements: [{ chainId: 'fruit', tier: 6, qty: 1 }], isVip: true };
  assert.equal(computeOrderCoins(vipOrd, 0), Math.round(computeOrderCoins(normalOrd, 0) * 1.5));
  assert.equal(CHAINS.fruit.maxTier, 11);
});
