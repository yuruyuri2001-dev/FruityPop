import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DROPS_PER_TRIP,
  MAX_PHYSICAL_SHELF_ROWS,
  MIN_FRUIT_SCALE,
  MAX_FRUIT_SCALE,
  SCALE_DELTA_TABLES,
  TRIP_RANK_BY_COUNT,
  createDefaultMeta,
  getShopDerivedStats,
  getSpawnWindow,
  getSpawnTable,
  rollSpawnTier,
  getDropsPerTrip,
  getOverflowGraceSeconds,
  computeTargetFloorY,
  getTripTargetTiers,
  computeTripRewardCoins,
  evaluateTripTargets,
  previewTripScaleDelta,
  applyTripScaleOutcome,
  applyWatermelonFloorDrop,
  recordPackedBoxOnShelf,
  startNextCookingTrip,
  createDayRunState
} from '../../playable-v0.5-rhythm/src/core.js';
import { PhysicsWorld } from '../../playable-v0.5-rhythm/src/physics-engine.js';

test('v0.5.1 uses 12 drops/trip, Lv1-Lv4 uniform drops, and smooth shelf-escalating 3 targets', () => {
  assert.equal(DROPS_PER_TRIP, 12);
  const table = getSpawnTable();
  assert.deepEqual(table.map((e) => e.tier), [1, 2, 3, 4]);
  assert.deepEqual(table.map((e) => e.weight), [25, 25, 25, 25]);
  for (const r of [0.0, 0.25, 0.5, 0.99]) {
    const t = rollSpawnTier(() => r);
    assert.ok(t >= 1 && t <= 4);
  }

  assert.deepEqual(getTripTargetTiers(0), [4, 5, 6]);
  assert.deepEqual(getTripTargetTiers(1), [5, 6, 7]);
  assert.deepEqual(getTripTargetTiers(2), [5, 7, 8]);
  assert.deepEqual(getTripTargetTiers(3), [6, 7, 8]);
  assert.deepEqual(getTripTargetTiers(5), [6, 7, 8]);
});

test('evaluateTripTargets ranks 0/3 miss, 1/3 Bronze, 2/3 Silver, 3/3 Gold accurately without double-counting', () => {
  const targets = [4, 5, 6];

  // 0/3 empty
  const r0 = evaluateTripTargets(targets, [
    { id: 'f3', chainId: 'fruit', tier: 3, y: 6.5, spawnSeq: 1, eligible: true },
    { id: 'f4-air', chainId: 'fruit', tier: 4, y: 1.0, spawnSeq: 2, eligible: false }
  ]);
  assert.equal(r0.matchedCount, 0);
  assert.equal(r0.rankSpec, null);

  // 1/3 -> Bronze (picks deepest Lv4, ignores duplicate extra Lv4)
  const r1 = evaluateTripTargets(targets, [
    { id: 'f4-top', chainId: 'fruit', tier: 4, y: 4.0, spawnSeq: 1, eligible: true },
    { id: 'f4-deep', chainId: 'fruit', tier: 4, y: 6.9, spawnSeq: 2, eligible: true }
  ]);
  assert.equal(r1.matchedCount, 1);
  assert.equal(r1.rankSpec.id, 'bronze');
  assert.deepEqual(r1.matchedIds, ['f4-deep']);
  assert.deepEqual(r1.flags, [true, false, false]);

  // 2/3 -> Silver
  const r2 = evaluateTripTargets(targets, [
    { id: 'f4', chainId: 'fruit', tier: 4, y: 6.5, spawnSeq: 1, eligible: true },
    { id: 'f6', chainId: 'fruit', tier: 6, y: 6.1, spawnSeq: 2, eligible: true }
  ]);
  assert.equal(r2.matchedCount, 2);
  assert.equal(r2.rankSpec.id, 'silver');
  assert.deepEqual(r2.flags, [true, false, true]);

  // 3/3 -> Gold (leaves Lv9/Lv10 untouched!)
  const r3 = evaluateTripTargets(targets, [
    { id: 'f4', chainId: 'fruit', tier: 4, y: 6.5, spawnSeq: 1, eligible: true },
    { id: 'f5', chainId: 'fruit', tier: 5, y: 6.3, spawnSeq: 2, eligible: true },
    { id: 'f6', chainId: 'fruit', tier: 6, y: 6.1, spawnSeq: 3, eligible: true },
    { id: 'f9-keep', chainId: 'fruit', tier: 9, y: 5.8, spawnSeq: 4, eligible: true }
  ]);
  assert.equal(r3.matchedCount, 3);
  assert.equal(r3.rankSpec.id, 'gold');
  assert.deepEqual(r3.matchedIds, ['f4', 'f5', 'f6']);
  assert.equal(r3.matchedIds.includes('f9-keep'), false);
});

test('Trip rewards scale with Rank, Shelf Multiplier, and VIP; Gold streak shrinks -4/-6/-8% to 80% then cleanup', () => {
  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const st = createDayRunState(meta, () => 0.9);

  assert.equal(computeTripRewardCoins(0, 0, stats, false), 0);
  assert.equal(computeTripRewardCoins(1, 0, stats, false), TRIP_RANK_BY_COUNT[1].baseCoins);
  assert.equal(computeTripRewardCoins(2, 1, stats, false), Math.round(TRIP_RANK_BY_COUNT[2].baseCoins * 1.3));
  assert.equal(computeTripRewardCoins(3, 3, stats, true), Math.round(TRIP_RANK_BY_COUNT[3].baseCoins * 2.0 * 1.5));

  const expectedScales = [0.96, 0.90, 0.82, 0.80];
  for (let i = 0; i < expectedScales.length; i += 1) {
    const res = recordPackedBoxOnShelf(st, { colId: 'gold', matchCount: 3, stars: 8, coinReward: 220, isVip: false }, stats);
    assert.equal(res.goldPerk, 'shrink');
    assert.equal(st.fruitScale, expectedScales[i]);
    assert.equal(st.goldStreak, i + 1);
    assert.equal(st.penaltyStreak, 0);
    assert.equal(st.lastTripRank, 'gold');
  }
  assert.equal(st.fruitScale, MIN_FRUIT_SCALE);

  const fifth = recordPackedBoxOnShelf(st, { colId: 'gold', matchCount: 3, stars: 8, coinReward: 220, isVip: false }, stats);
  assert.equal(fifth.goldPerk, 'cleanup');
  assert.equal(st.fruitScale, MIN_FRUIT_SCALE);

  // 6th crate locks Shelf 1 -> startNextCookingTrip automatically escalates targets to [5, 6, 7]
  const sixth = recordPackedBoxOnShelf(st, { colId: 'bronze', matchCount: 1, stars: 1, coinReward: 25, isVip: false }, stats);
  assert.equal(sixth.rowCompleted, true);
  assert.equal(st.completedRows.length, 1);
  assert.equal(st.fruitScale, 0.83);
  assert.equal(st.penaltyStreak, 1);
  assert.equal(st.goldStreak, 0);

  startNextCookingTrip(st, stats, () => 0.9);
  assert.equal(st.tripNumber, 2);
  assert.equal(st.dropsLeftInTrip, DROPS_PER_TRIP);
  assert.deepEqual(st.targetTiers, [5, 6, 7]);
});

test('v0.5.2 Scale Tug-of-War: Bronze/Miss escalate and clamp at 120%, Silver resets streaks at 0%', () => {
  assert.deepEqual(SCALE_DELTA_TABLES.miss, [0.06, 0.08, 0.10]);
  assert.deepEqual(SCALE_DELTA_TABLES.bronze, [0.03, 0.05, 0.07]);
  assert.deepEqual(SCALE_DELTA_TABLES.silver, [0]);
  assert.deepEqual(SCALE_DELTA_TABLES.gold, [-0.04, -0.06, -0.08]);

  assert.equal(previewTripScaleDelta(0, 0, 0), 0.06);
  assert.equal(previewTripScaleDelta(0, 1, 0), 0.08);
  assert.equal(previewTripScaleDelta(0, 4, 0), 0.10);
  assert.equal(previewTripScaleDelta(1, 0, 0), 0.03);
  assert.equal(previewTripScaleDelta(1, 1, 0), 0.05);
  assert.equal(previewTripScaleDelta(1, 3, 0), 0.07);
  assert.equal(previewTripScaleDelta(2, 3, 2), 0);
  assert.equal(previewTripScaleDelta(3, 0, 0), -0.04);
  assert.equal(previewTripScaleDelta(3, 0, 1), -0.06);
  assert.equal(previewTripScaleDelta(3, 0, 2), -0.08);

  const meta = createDefaultMeta();
  const st = createDayRunState(meta, () => 0.9);

  // Bronze #1 (+3%) -> 1.03
  const b1 = applyTripScaleOutcome(st, 1);
  assert.equal(b1.newFruitScale, 1.03);
  assert.equal(b1.penaltyStreak, 1);
  assert.equal(b1.lastTripRank, 'bronze');

  // Bronze #2 (+5%) -> 1.08
  const b2 = applyTripScaleOutcome(st, 1);
  assert.equal(b2.newFruitScale, 1.08);
  assert.equal(b2.penaltyStreak, 2);

  // Miss #3 (+10%) -> 1.18
  const m3 = applyTripScaleOutcome(st, 0);
  assert.equal(m3.newFruitScale, 1.18);
  assert.equal(m3.penaltyStreak, 3);
  assert.equal(m3.lastTripRank, 'miss');

  // Bronze #4 (+7%, clamped at 1.20)
  const b4 = applyTripScaleOutcome(st, 1);
  assert.equal(b4.newFruitScale, MAX_FRUIT_SCALE);
  assert.equal(b4.actualDelta, 0.02);
  assert.equal(b4.penaltyStreak, 4);

  // Silver resets both streaks with 0% scale delta
  const s = applyTripScaleOutcome(st, 2);
  assert.equal(s.newFruitScale, MAX_FRUIT_SCALE);
  assert.equal(s.actualDelta, 0);
  assert.equal(s.penaltyStreak, 0);
  assert.equal(s.goldStreak, 0);
  assert.equal(s.lastTripRank, 'silver');

  // Subsequent Gold starts at -4% (1.20 -> 1.16)
  const g1 = applyTripScaleOutcome(st, 3);
  assert.equal(g1.newFruitScale, 1.16);
  assert.equal(g1.goldStreak, 1);
  assert.equal(g1.goldPerk, 'shrink');
});

test('PhysicsWorld.setFruitScale inflates fruits smoothly and protects against instant overflow', () => {
  const world = new PhysicsWorld({ floorY: 7.5 });
  const item = world.spawnItem({ chainId: 'fruit', tier: 4, x: 2.75, y: 6.0, hasEnteredBucket: true });
  assert.equal(item.radius, 0.46);

  world.setFruitScale(1.15);
  assert.equal(world.targetFruitScale, 1.15);
  assert.ok(world.suppressTimer >= 0.85);
  assert.equal(item.targetRadius, 0.529);

  for (let i = 0; i < 60; i += 1) {
    world.step(1 / 60, true);
  }
  assert.ok(Math.abs(item.radius - 0.529) < 0.005);
});

test('v0.5.3 Endless High-Skill: Sliding Spawn Window, Overtime Rush, Safe Floor Cap (6), and Lv11 Floor Drop', () => {
  // Sliding Spawn Window maintains ~80% supply-to-Gold ratio across shelves
  assert.deepEqual(getSpawnWindow(0), { minTier: 1, maxTier: 4 });
  assert.deepEqual(getSpawnWindow(1), { minTier: 2, maxTier: 5 });
  assert.deepEqual(getSpawnWindow(2), { minTier: 3, maxTier: 6 });
  assert.deepEqual(getSpawnWindow(6), { minTier: 3, maxTier: 6 });
  assert.deepEqual(getSpawnTable(1).map((e) => e.tier), [2, 3, 4, 5]);
  assert.deepEqual(getSpawnTable(3).map((e) => e.tier), [3, 4, 5, 6]);
  for (const r of [0, 0.3, 0.6, 0.99]) {
    const t = rollSpawnTier(() => r, 2);
    assert.ok(t >= 3 && t <= 6);
  }

  // Overtime Rush shrinks drops/trip (12 -> 11 -> 10 -> 9) and grace (2.0 -> 1.2s)
  assert.equal(getDropsPerTrip(0), 12);
  assert.equal(getDropsPerTrip(3), 12);
  assert.equal(getDropsPerTrip(4), 11);
  assert.equal(getDropsPerTrip(6), 10);
  assert.equal(getDropsPerTrip(8), 9);
  assert.equal(getOverflowGraceSeconds(0), 2.0);
  assert.equal(getOverflowGraceSeconds(4), 1.5);
  assert.equal(getOverflowGraceSeconds(6), 1.35);
  assert.equal(getOverflowGraceSeconds(8), 1.2);

  // Safe physical floor ceiling at 6 rows (floorY = 4.20 -> clearance 2.95 fits Lv10 diameter 2.37 at 80%)
  assert.equal(MAX_PHYSICAL_SHELF_ROWS, 6);
  assert.equal(computeTargetFloorY(6), 4.2);
  assert.equal(computeTargetFloorY(10), 4.2);
  assert.ok(computeTargetFloorY(6) - 1.25 >= 2.85);

  // Lv11 Watermelon lowers activeFloorRows without reducing peakShelfRows
  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const st = createDayRunState(meta, () => 0.9);
  st.peakShelfRows = 4;
  st.activeFloorRows = 3;

  const drop1 = applyWatermelonFloorDrop(st);
  assert.equal(drop1.floorLowered, true);
  assert.equal(st.activeFloorRows, 2);
  assert.equal(st.peakShelfRows, 4);
  assert.equal(st.watermelonsMade, 1);

  // Edge case: lowering at floor 0 stays at 0 safely
  st.activeFloorRows = 0;
  const dropZero = applyWatermelonFloorDrop(st);
  assert.equal(dropZero.floorLowered, false);
  assert.equal(st.activeFloorRows, 0);

  // Next trip uses peakShelfRows (4 -> Overtime 11 drops) even though activeFloorRows is 0
  startNextCookingTrip(st, stats, () => 0.9);
  assert.equal(st.tripTotalDrops, 11);
  assert.equal(st.dropsLeftInTrip, 11);

  // PhysicsWorld smoothly lowers floorY when activeFloorRows drops
  const world = new PhysicsWorld();
  world.setCompletedShelfRows(3);
  for (let i = 0; i < 120; i += 1) world.step(1 / 60, false);
  assert.ok(Math.abs(world.floorY - computeTargetFloorY(3)) < 0.01);

  world.setCompletedShelfRows(2);
  assert.equal(world.targetFloorY, computeTargetFloorY(2));
  assert.ok(world.suppressTimer >= 0.85);
  for (let i = 0; i < 60; i += 1) world.step(1 / 60, false);
  assert.ok(Math.abs(world.floorY - computeTargetFloorY(2)) < 0.01);
});
