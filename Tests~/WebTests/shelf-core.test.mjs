import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHELF_COLS,
  SHELF_ROW_HEIGHT,
  ORDER_COLUMN_MAP,
  WATERMELON_JACKPOT_COINS,
  WATERMELON_JACKPOT_STARS,
  MIN_FRUIT_SCALE,
  GOLD_SHRINK_STEP,
  createDefaultMeta,
  getShopDerivedStats,
  buyShopUpgrade,
  computeTargetFloorY,
  getOverflowGraceSeconds,
  getShelfCoinMultiplier,
  getOrderEffectiveCoins,
  computeFruitScaleForGoldCount,
  selectSmallestFruitIds,
  createColumnSlot,
  advanceColumnSlot,
  computeShelfRowBonus,
  computeWatermelonJackpotCoins,
  matchSingleTierOrder,
  recordPackedBoxOnShelf,
  createDayRunState
} from '../../playable-v0.4-shelf/src/core.js';
import { PhysicsWorld, WORLD } from '../../playable-v0.4-shelf/src/physics-engine.js';

test('3 Fixed Columns alternate predictably (Bronze 4<->5, Silver 6<->7, Gold 8<->9) with visible Next preview', () => {
  const stats = getShopDerivedStats(createDefaultMeta());

  let bronze = createColumnSlot('bronze', stats, () => 0.9);
  assert.equal(bronze.current.tier, 4);
  assert.equal(bronze.next.tier, 5);
  assert.equal(bronze.current.stars, 1);

  bronze = advanceColumnSlot(bronze, stats, () => 0.9);
  assert.equal(bronze.current.tier, 5);
  assert.equal(bronze.next.tier, 4);

  const silver = createColumnSlot('silver', stats, () => 0.9);
  assert.equal(silver.current.tier, 6);
  assert.equal(silver.next.tier, 7);
  assert.equal(silver.current.stars, 3);

  const gold = createColumnSlot('gold', stats, () => 0.9);
  assert.equal(gold.current.tier, 8);
  assert.equal(gold.next.tier, 9);
  assert.equal(gold.current.stars, 8);

  // Gold gives 8x the stars and >8x the coins of Bronze on the exact same 1 shelf slot!
  assert.equal(gold.current.stars / bronze.current.stars, 8);
  assert.ok(gold.current.coinReward >= ORDER_COLUMN_MAP.bronze.baseCoins * 8);
});

test('matchSingleTierOrder enforces strict exact-tier matching and picks deepest eligible fruit', () => {
  const items = [
    { id: 'f7', chainId: 'fruit', tier: 7, y: 7.0, spawnSeq: 1, eligible: true },
    { id: 'f6-air', chainId: 'fruit', tier: 6, y: 1.5, spawnSeq: 2, eligible: false },
    { id: 'f6-top', chainId: 'fruit', tier: 6, y: 4.5, spawnSeq: 3, eligible: true },
    { id: 'f6-deep', chainId: 'fruit', tier: 6, y: 6.8, spawnSeq: 4, eligible: true }
  ];

  // Higher tier Lv7 must NOT satisfy Lv5
  assert.equal(matchSingleTierOrder(5, items).isReady, false);

  // Exact Lv6 ignores ineligible air item and picks deepest settled fruit
  const res = matchSingleTierOrder(6, items);
  assert.equal(res.isReady, true);
  assert.equal(res.matchedId, 'f6-deep');
});

test('6-slot Loading Rack locks permanent Shelf Rows, scales Row Bonus by stars, and raises PhysicsWorld floorY', () => {
  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const state = createDayRunState(meta, () => 0.9);

  // Pack 5 Bronze boxes -> activeRow = 5, completedRows = 0
  for (let i = 0; i < SHELF_COLS - 1; i += 1) {
    const r = recordPackedBoxOnShelf(state, { colId: 'bronze', tier: 4, stars: 1, coinReward: 20, isVip: false }, stats);
    assert.equal(r.rowCompleted, false);
    assert.equal(r.rowBonus, 0);
  }
  assert.equal(state.activeRow.length, 5);
  assert.equal(state.completedRows.length, 0);

  // 6th box (Gold!) locks Row 1 -> completedRows = 1, activeRow resets to 0, Row Bonus awarded
  const lockRes = recordPackedBoxOnShelf(state, { colId: 'gold', tier: 8, stars: 8, coinReward: 180, isVip: false }, stats);
  assert.equal(lockRes.rowCompleted, true);
  assert.equal(lockRes.completedRowNumber, 1);
  assert.equal(state.completedRows.length, 1);
  assert.equal(state.activeRow.length, 0);
  assert.equal(state.totalOrdersPacked, 6);
  assert.equal(state.dayStars, 13); // 5*1 + 8
  assert.equal(state.countsByRank.bronze, 5);
  assert.equal(state.countsByRank.gold, 1);
  assert.ok(lockRes.rowBonus >= 70);

  // High-star Gold row earns dramatically more Row Bonus than all-Bronze row
  const allBronze = Array.from({ length: 6 }, () => ({ stars: 1 }));
  const allGold = Array.from({ length: 6 }, () => ({ stars: 8 }));
  assert.ok(computeShelfRowBonus(allGold, 1, stats) > computeShelfRowBonus(allBronze, 1, stats) * 6);

  // PhysicsWorld smoothly raises flat floorY by SHELF_ROW_HEIGHT per completed shelf & lifts settled fruits cleanly
  const pw = new PhysicsWorld();
  const f = pw.spawnItem({ chainId: 'fruit', tier: 4, x: 2.75, y: WORLD.height - 0.46, hasEnteredBucket: true });
  assert.equal(pw.floorY, WORLD.height);

  pw.setCompletedShelfRows(2);
  const expectedFloor = computeTargetFloorY(2, WORLD.height, WORLD.overflowY);
  assert.equal(expectedFloor, WORLD.height - 2 * SHELF_ROW_HEIGHT);
  assert.ok(pw.suppressTimer >= 0.9, 'Floor lift must temporarily suppress false overflow');

  for (let i = 0; i < 60; i += 1) {
    pw.step(1 / 60, true, getOverflowGraceSeconds(2));
  }
  assert.equal(pw.floorY, expectedFloor);
  assert.ok(f.y + f.radius <= pw.floorY + 0.02, 'Fruit must rest cleanly above raised flat floor');
});

test('Overflow grace tightens with shelves, Watermelon Jackpot scales, and Shop Tools stay hard-capped at 1/day', () => {
  assert.equal(getOverflowGraceSeconds(0), 2.0);
  assert.equal(getOverflowGraceSeconds(1), 2.0);
  assert.ok(getOverflowGraceSeconds(2) < 2.0);
  assert.equal(getOverflowGraceSeconds(5), 1.5);

  let meta = createDefaultMeta();
  meta.coins = 5000;
  for (let i = 0; i < 3; i += 1) {
    meta = buyShopUpgrade(meta, 'blender').meta;
    meta = buyShopUpgrade(meta, 'bin').meta;
  }
  const stats = getShopDerivedStats(meta);
  assert.equal(stats.maxShakePerDay, 1);
  assert.equal(stats.maxRemovePerDay, 1);
  assert.equal(WATERMELON_JACKPOT_STARS, 12);
  assert.equal(computeWatermelonJackpotCoins(0, stats), WATERMELON_JACKPOT_COINS);
  assert.ok(computeWatermelonJackpotCoins(3, stats) > WATERMELON_JACKPOT_COINS);
});

test('v0.4.1 Shelf Multiplier scales coins, Gold orders shrink fruits -5% down to 0.80x floor, and Gold #5+ triggers 2-fruit cleanup', () => {
  assert.equal(GOLD_SHRINK_STEP, 0.05);
  assert.equal(MIN_FRUIT_SCALE, 0.80);

  // Shelf Coin Multiplier: 1.0 -> 1.3 -> 1.6 -> 2.0 -> 2.4
  assert.equal(getShelfCoinMultiplier(0), 1.0);
  assert.equal(getShelfCoinMultiplier(1), 1.3);
  assert.equal(getShelfCoinMultiplier(2), 1.6);
  assert.equal(getShelfCoinMultiplier(3), 2.0);
  assert.equal(getShelfCoinMultiplier(4), 2.4);

  const sampleOrd = { coinReward: 100 };
  assert.equal(getOrderEffectiveCoins(sampleOrd, 0), 100);
  assert.equal(getOrderEffectiveCoins(sampleOrd, 1), 130);
  assert.equal(getOrderEffectiveCoins(sampleOrd, 3), 200);

  // Gold Shrink progression: 1.0 -> 0.95 -> 0.90 -> 0.85 -> 0.80 (clamped)
  assert.equal(computeFruitScaleForGoldCount(0), 1.0);
  assert.equal(computeFruitScaleForGoldCount(1), 0.95);
  assert.equal(computeFruitScaleForGoldCount(2), 0.90);
  assert.equal(computeFruitScaleForGoldCount(4), 0.80);
  assert.equal(computeFruitScaleForGoldCount(7), 0.80);

  // First 4 Gold packs return 'shrink', 5th Gold pack returns 'cleanup'
  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const st = createDayRunState(meta, () => 0.9);
  for (let i = 1; i <= 4; i += 1) {
    const res = recordPackedBoxOnShelf(st, { colId: 'gold', tier: 8, stars: 8, coinReward: 180, isVip: false }, stats);
    assert.equal(res.goldPerk, 'shrink');
    assert.equal(res.newFruitScale, computeFruitScaleForGoldCount(i));
  }
  const fifth = recordPackedBoxOnShelf(st, { colId: 'gold', tier: 8, stars: 8, coinReward: 180, isVip: false }, stats);
  assert.equal(fifth.goldPerk, 'cleanup');
  assert.equal(fifth.newFruitScale, 0.80);

  // selectSmallestFruitIds picks lowest tiers first (tie-break highest/shallowest Y first)
  const board = [
    { id: 't5', chainId: 'fruit', tier: 5, y: 6.0, spawnSeq: 1, eligible: true },
    { id: 't1-deep', chainId: 'fruit', tier: 1, y: 6.8, spawnSeq: 2, eligible: true },
    { id: 't1-top', chainId: 'fruit', tier: 1, y: 2.4, spawnSeq: 3, eligible: true },
    { id: 't2-mid', chainId: 'fruit', tier: 2, y: 4.5, spawnSeq: 4, eligible: true },
    { id: 't1-air', chainId: 'fruit', tier: 1, y: 0.8, spawnSeq: 5, eligible: false }
  ];
  assert.deepEqual(selectSmallestFruitIds(board, 2), ['t1-top', 't1-deep']);

  // PhysicsWorld.setFruitScale shrinks existing & newly spawned fruits smoothly to 0.80x
  const pw = new PhysicsWorld();
  const existing = pw.spawnItem({ chainId: 'fruit', tier: 8, x: 2.75, y: 5.0, hasEnteredBucket: true });
  const baseR = existing.baseRadius;
  pw.setFruitScale(0.80);
  for (let f = 0; f < 90; f += 1) pw.step(1 / 60, false);
  assert.ok(Math.abs(existing.radius - baseR * 0.80) < 0.01, `Expected shrunk radius ~${baseR * 0.80}, got ${existing.radius}`);

  const newlySpawned = pw.spawnItem({ chainId: 'fruit', tier: 5, x: 2.75, y: 2.0, hasEnteredBucket: true });
  assert.ok(Math.abs(newlySpawned.radius - newlySpawned.baseRadius * 0.80) < 0.005);
});
