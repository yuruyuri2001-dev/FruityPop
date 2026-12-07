import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicsWorld, WORLD } from '../../playable-v0.1/src/physics-engine.js';
import {
  CHAINS,
  ORDER_SLOTS,
  BASE_WAVE_ORDER_QUOTA,
  WAVE_ORDER_STEP,
  WATER_UNLOCK_STAGE_LEVEL,
  MILESTONE_START_STAGE_LEVEL,
  MILESTONE_START_TIER,
  RESCUE_COOLDOWN_SECONDS,
  FEVER_DURATION_DROPS,
  FEVER_EXTEND_PER_ORDER,
  FEVER_MAX_DROPS,
  FEVER_MULTIPLIER,
  FEVER_COMBO_STEP_BONUS,
  FEVER_SHOCKWAVE_MAX_CLEAR,
  BOOSTER_TIER_PALETTES,
  isWaterUnlocked,
  getEffectiveScoreMultiplier,
  getOverflowGraceSeconds,
  getPrestigeReward,
  getRewardFruitTier,
  getTierVisual,
  getSpawnTableForWave,
  rollSpawnTier,
  isItemCovered,
  partitionBoardItemsByCover,
  shouldTriggerRescueOrder,
  generateRescueOrder,
  matchOrder,
  getRequirementMatchFlags,
  decideAutoBoardSwitch,
  computeFeverCharge,
  selectShockwaveClearIds,
  getBoosterPhaseInfo,
  getPhaseOrderQuota,
  getStageMainTargetTier,
  getWaveSpawnBounds,
  generateMilestoneOrder,
  generateBoosterOrder,
  generatePhaseOrders,
  generateManualWaveOrders,
  computeMergeScore,
  computeOrderScore,
  createBoosterGameState
} from '../../playable-v0.1/src/core.js';

test('matchOrder picks deepest item (largest Y in Canvas 2D) first', () => {
  const items = [
    { id: 'shallow', chainId: 'fruit', tier: 2, y: 2.1, spawnSeq: 1, eligible: true },
    { id: 'deep', chainId: 'fruit', tier: 2, y: 6.8, spawnSeq: 5, eligible: true },
    { id: 'mid', chainId: 'fruit', tier: 2, y: 4.5, spawnSeq: 2, eligible: true }
  ];

  const res = matchOrder([{ chainId: 'fruit', tier: 2, qty: 2 }], items);
  assert.equal(res.isReady, true);
  assert.deepEqual(res.matchedIds, ['deep', 'mid']);
});

test('matchOrder tie-breaks by spawnSeq ASC then id ASC within same 0.05 Y bucket', () => {
  const items = [
    { id: 'b-late', chainId: 'fruit', tier: 1, y: 5.04, spawnSeq: 10, eligible: true },
    { id: 'a-early', chainId: 'fruit', tier: 1, y: 5.01, spawnSeq: 3, eligible: true },
    { id: 'c-tie-seq', chainId: 'fruit', tier: 1, y: 5.02, spawnSeq: 3, eligible: true }
  ];

  const res = matchOrder([{ chainId: 'fruit', tier: 1, qty: 2 }], items);
  assert.equal(res.isReady, true);
  assert.deepEqual(res.matchedIds, ['a-early', 'c-tie-seq']);
});

test('matchOrder returns not ready for partial 2x T3 order', () => {
  const items = [
    { id: 'f3', chainId: 'fruit', tier: 3, y: 6.0, spawnSeq: 1, eligible: true }
  ];

  const res = matchOrder([{ chainId: 'fruit', tier: 3, qty: 2 }], items);
  assert.equal(res.isReady, false);
  assert.deepEqual(res.matchedIds, []);
});

test('matchOrder ignores ineligible items', () => {
  const items = [
    { id: 'inelig', chainId: 'fruit', tier: 3, y: 7.0, spawnSeq: 1, eligible: false },
    { id: 'elig', chainId: 'fruit', tier: 3, y: 3.0, spawnSeq: 2, eligible: true }
  ];

  const res1 = matchOrder([{ chainId: 'fruit', tier: 3, qty: 1 }], items);
  assert.equal(res1.isReady, true);
  assert.deepEqual(res1.matchedIds, ['elig']);
});

test('Suika 11-tier chain scales from r=0.20 to r=1.72 with original uniform 20% T1-T5 Fruit and uniform W1-W3 Water drops', () => {
  assert.equal(CHAINS.fruit.maxTier, 11);
  assert.equal(CHAINS.fruit.popAtMaxTier, true);
  assert.equal(CHAINS.fruit.tiers[0].radius, 0.20);
  assert.equal(CHAINS.fruit.tiers[10].radius, 1.72);
  for (let i = 1; i < CHAINS.fruit.tiers.length; i += 1) {
    assert.ok(CHAINS.fruit.tiers[i].radius > CHAINS.fruit.tiers[i - 1].radius);
  }

  for (const w of [0, 5, 8, 12, 14]) {
    const fruitTable = getSpawnTableForWave(w, 'fruit');
    assert.equal(fruitTable.length, 5);
    assert.deepEqual(fruitTable.map((e) => e.tier), [1, 2, 3, 4, 5]);
    assert.deepEqual(fruitTable.map((e) => e.weight), [20, 20, 20, 20, 20]);
    assert.deepEqual(getWaveSpawnBounds(w, 'fruit'), { minTier: 1, maxTier: 5 });

    const waterTable = getSpawnTableForWave(w, 'water');
    assert.equal(waterTable.length, 3);
    assert.deepEqual(waterTable.map((e) => e.tier), [1, 2, 3]);
    assert.deepEqual(getWaveSpawnBounds(w, 'water'), { minTier: 1, maxTier: 3 });
  }

  assert.equal(rollSpawnTier('fruit', () => 0.0, 0), 1);
  assert.equal(rollSpawnTier('fruit', () => 0.25, 0), 2);
  assert.equal(rollSpawnTier('fruit', () => 0.45, 0), 3);
  assert.equal(rollSpawnTier('fruit', () => 0.65, 0), 4);
  assert.equal(rollSpawnTier('fruit', () => 0.99, 5), 5);
  assert.equal(rollSpawnTier('fruit', () => 0.99, 14), 5);

  assert.equal(rollSpawnTier('water', () => 0.0, 4), 1);
  assert.equal(rollSpawnTier('water', () => 0.5, 4), 2);
  assert.equal(rollSpawnTier('water', () => 0.99, 14), 3);

  assert.equal(getRewardFruitTier(0), 5);
  assert.equal(getRewardFruitTier(4), 5);
  assert.equal(getRewardFruitTier(5), 6);
  assert.equal(getRewardFruitTier(14), 6);
});

test('15-Stage curve uses fixed 4-order quota, tightens overflow grace, and starts at T6+ / W4+', () => {
  assert.equal(ORDER_SLOTS, 1);
  assert.equal(BASE_WAVE_ORDER_QUOTA, 4);
  assert.equal(WAVE_ORDER_STEP, 0);
  for (const w of [0, 1, 5, 9, 14]) {
    assert.equal(getPhaseOrderQuota(w), 4);
  }

  assert.equal(getOverflowGraceSeconds(0), 2.0);
  assert.equal(getOverflowGraceSeconds(2), 2.0);
  assert.ok(getOverflowGraceSeconds(3) < 2.0);
  assert.ok(getOverflowGraceSeconds(9) < 1.8);
  assert.equal(getOverflowGraceSeconds(14), 1.5);

  const p0 = getBoosterPhaseInfo(0);
  const p1 = getBoosterPhaseInfo(1);
  assert.equal(p0.id, 'fruit');
  assert.equal(p1.id, 'milk');
  assert.equal(p1.multiplier, 1.5);

  // Stage 1 starts at T6+, Stage 4 uses [fruit 7+, 4]; Stage 5+ unlocks Water (1 Fruit T6+..T10+ + 1 Water W4+..W6+)
  assert.equal(WATER_UNLOCK_STAGE_LEVEL, 4);
  assert.equal(isWaterUnlocked(3), false);
  assert.equal(isWaterUnlocked(4), true);

  const stage4 = generateBoosterOrder(3, 0, () => 0.5);
  assert.deepEqual(stage4.requirements.map((r) => [r.chainId, r.tier]), [['fruit', 7], ['fruit', 4]]);
  assert.equal(stage4.requirements[0].allowHigher, true);
  assert.equal(Boolean(stage4.requirements[1].allowHigher), false);

  const stage6 = generateBoosterOrder(5, 0, () => 0.5);
  assert.deepEqual(stage6.requirements.map((r) => [r.chainId, r.tier]), [['fruit', 7], ['water', 4]]);
  const stage10 = generateBoosterOrder(9, 0, () => 0.5);
  assert.deepEqual(stage10.requirements.map((r) => [r.chainId, r.tier]), [['fruit', 8], ['water', 5]]);
  const stage15 = generateBoosterOrder(14, 0, () => 0.5);
  assert.deepEqual(stage15.requirements.map((r) => [r.chainId, r.tier]), [['fruit', 10], ['water', 6]]);
  assert.equal(getStageMainTargetTier(0), 6);
  assert.equal(getStageMainTargetTier(3), 7);
  assert.equal(getStageMainTargetTier(14), 10);

  // Cross-board Over-tier absorption: T8 Bưởi on fruit board + W5 Ca lớn on water board clears Stage 6 (T7+ & W4+)
  // while Prestige T9 Dứa is protected from being stolen by T7+ orders!
  const crossBoardMap = {
    fruit: [
      { id: 'fruit-9', chainId: 'fruit', tier: 9, x: 1.5, y: 6.4, radius: 1.26, spawnSeq: 1, eligible: true },
      { id: 'fruit-8', chainId: 'fruit', tier: 8, x: 3.5, y: 6.4, radius: 1.06, spawnSeq: 2, eligible: true }
    ],
    water: [{ id: 'water-5', chainId: 'water', tier: 5, x: 3.5, y: 6.8, radius: 0.66, spawnSeq: 3, eligible: true }]
  };
  const overMatch = matchOrder(stage6.requirements, crossBoardMap);
  assert.equal(overMatch.isReady, true);
  assert.equal(overMatch.hasOverTier, true);
  assert.equal(overMatch.maxMatchedTier, 8);
  assert.deepEqual(overMatch.matchedTiers, [8, 5]);
  assert.deepEqual(overMatch.matchedIds, ['fruit-8', 'water-5']);

  // Pure T9 alone must NOT be consumed by a smaller T7+ order
  const protectedOnlyT9 = {
    fruit: [{ id: 'fruit-9', chainId: 'fruit', tier: 9, x: 1.5, y: 6.4, radius: 1.26, spawnSeq: 1, eligible: true }],
    water: [{ id: 'water-5', chainId: 'water', tier: 5, x: 3.5, y: 6.8, radius: 0.66, spawnSeq: 2, eligible: true }]
  };
  assert.equal(matchOrder(stage6.requirements, protectedOnlyT9).isReady, false);

  // Prestige reward table covers T9 (+1 order), T10 (+2 orders), T11 (clearStage)
  assert.equal(getPrestigeReward(8), null);
  assert.equal(getPrestigeReward(9).orderProgress, 1);
  assert.equal(getPrestigeReward(10).orderProgress, 2);
  assert.equal(getPrestigeReward(11).clearStage, true);
  assert.ok(
    computeOrderScore(stage6, 5, 1.0, overMatch.hasOverTier, overMatch.matchedTiers) >
    computeOrderScore(stage6, 5, 1.0)
  );

  for (let w = 0; w <= 14; w += 1) {
    const ord = generateBoosterOrder(w, 0, () => 0.5);
    assert.equal(ord.isMilestone, false);
    for (const req of ord.requirements) {
      assert.ok(req.tier <= 10, `Normal main order at level ${w} exceeded T10: T${req.tier}`);
    }
  }
});

test('Milestone generator, Fever + Combo multiplier, and Rescue Order triggers behave cleanly', () => {
  assert.equal(MILESTONE_START_STAGE_LEVEL, 8);
  assert.equal(MILESTONE_START_TIER, 10);
  const m10 = generateMilestoneOrder(8, MILESTONE_START_TIER, () => 0.5);
  assert.equal(m10.isMilestone, true);
  assert.equal(m10.requirements[0].tier, 10);
  assert.equal(computeFeverCharge(m10), 100);

  const m11 = generateMilestoneOrder(10, 11, () => 0.2);
  assert.equal(m11.requirements[0].tier, 11);

  assert.equal(FEVER_COMBO_STEP_BONUS, 0.15);
  assert.equal(getEffectiveScoreMultiplier(1.5, 0, 3), 1.5);
  assert.equal(getEffectiveScoreMultiplier(1.5, 5, 0), 3.0);
  assert.equal(getEffectiveScoreMultiplier(1.5, 5, 2), 3.9);

  const normalOrder = generateBoosterOrder(0, 0, () => 0.0);
  assert.ok(computeFeverCharge(normalOrder) >= 20 && computeFeverCharge(normalOrder) < 100);

  // Rescue Order trigger checks (cooldown 25s, >=72% height threshold <= 2.1 in 7.5 world)
  assert.equal(RESCUE_COOLDOWN_SECONDS, 25);
  const mainOrderStage4 = generateBoosterOrder(3, 0, () => 0.5);
  const midBoard = [
    { id: 's1', chainId: 'fruit', tier: 1, x: 2.0, y: 2.8, radius: 0.2, eligible: true },
    { id: 's2', chainId: 'fruit', tier: 2, x: 3.0, y: 3.1, radius: 0.27, eligible: true }
  ];
  assert.equal(shouldTriggerRescueOrder(midBoard, mainOrderStage4, 0, 7.5, 0), false);

  const highBoard = [
    { id: 's1', chainId: 'fruit', tier: 1, x: 2.0, y: 2.1, radius: 0.2, eligible: true },
    { id: 's2', chainId: 'fruit', tier: 2, x: 3.0, y: 2.2, radius: 0.27, eligible: true }
  ];
  assert.equal(shouldTriggerRescueOrder(highBoard, mainOrderStage4, 0, 7.5, RESCUE_COOLDOWN_SECONDS), false);
  assert.equal(shouldTriggerRescueOrder(highBoard, mainOrderStage4, 0, 7.5, 0), true);

  // Rescue strictly asks ONLY for tiers already open on the board (never adds missing T3)
  const rescue = generateRescueOrder(highBoard, 3, 0);
  assert.equal(rescue.isRescue, true);
  assert.deepEqual(rescue.requirements.map((r) => r.tier), [1, 2]);
  assert.equal(matchOrder(rescue.requirements, highBoard).isReady, true);

  assert.equal(FEVER_SHOCKWAVE_MAX_CLEAR, 0);
  const board = [
    { id: 't3', chainId: 'fruit', tier: 3, y: 7.0, spawnSeq: 1, eligible: true },
    { id: 't1-top', chainId: 'fruit', tier: 1, y: 3.0, spawnSeq: 2, eligible: true },
    { id: 't1-deep', chainId: 'fruit', tier: 1, y: 7.1, spawnSeq: 3, eligible: true },
    { id: 't2-deep', chainId: 'fruit', tier: 2, y: 6.8, spawnSeq: 4, eligible: true },
    { id: 't2-mid', chainId: 'fruit', tier: 2, y: 5.0, spawnSeq: 5, eligible: true },
    { id: 't2-top', chainId: 'fruit', tier: 2, y: 2.0, spawnSeq: 6, eligible: true }
  ];
  assert.deepEqual(selectShockwaveClearIds(board), []);
  assert.deepEqual(selectShockwaveClearIds(board, 4, 2), ['t1-deep', 't1-top', 't2-deep', 't2-mid']);
});

test('Covered fruits are deliverable by default in both builds (no cover lock)', () => {
  const target = { id: 't5-bottom', chainId: 'fruit', tier: 5, x: 2.75, y: 6.0, radius: 0.58, spawnSeq: 1, eligible: true };
  const cap = { id: 't1-cap', chainId: 'fruit', tier: 1, x: 2.75, y: 5.22, radius: 0.20, spawnSeq: 2, eligible: true };
  const side = { id: 't2-side', chainId: 'fruit', tier: 2, x: 3.65, y: 5.85, radius: 0.27, spawnSeq: 3, eligible: true };

  // Even when physically covered from above, default matcher delivers it cleanly
  const coveredBoard = [target, cap];
  assert.equal(isItemCovered(target, coveredBoard), true);
  assert.equal(isItemCovered(cap, coveredBoard), false);
  const { coveredIds } = partitionBoardItemsByCover(coveredBoard);
  assert.equal(coveredIds.has('t5-bottom'), true);

  assert.deepEqual(getRequirementMatchFlags([{ chainId: 'fruit', tier: 5, qty: 1 }], coveredBoard), [true]);
  assert.equal(matchOrder([{ chainId: 'fruit', tier: 5, qty: 1 }], coveredBoard).isReady, true);
  assert.equal(
    matchOrder([{ chainId: 'fruit', tier: 5, qty: 1 }], coveredBoard, { allowCovered: false }).isReady,
    false
  );

  const openBoard = [target, side];
  assert.equal(isItemCovered(target, openBoard), false);
  assert.equal(matchOrder([{ chainId: 'fruit', tier: 5, qty: 1 }], openBoard).isReady, true);
});

test('Orders never require 2x of the same tier and Stage 2+ uses signature combos', () => {
  const rolls = [0.0, 0.2, 0.4, 0.6, 0.8, 0.99];
  for (let w = 0; w <= 14; w += 1) {
    for (const r of rolls) {
      const ord = generateBoosterOrder(w, 0, () => r);
      const seenTiers = new Set();
      for (const req of ord.requirements) {
        assert.equal(req.qty, 1, `Expected qty=1 at wave ${w}`);
        assert.equal(seenTiers.has(req.tier), false, `Duplicate tier T${req.tier} at wave ${w}`);
        seenTiers.add(req.tier);
      }
    }
  }

  const wave0Orders = generatePhaseOrders(0, () => 0.99);
  assert.equal(wave0Orders.length, 1);
  assert.equal(wave0Orders[0].requirements.length, 1);
  assert.equal(wave0Orders[0].requirements[0].tier, 6);

  assert.equal(generateBoosterOrder(1, 0, () => 0.5).requirements.length, 2);
  assert.equal(generateBoosterOrder(14, 0, () => 0.5).requirements.length, 2);
});

test('generateManualWaveOrders produces 4 distinct diverse orders per Stage (Fruit-only S1-S4, Fruit+Water S5+)', () => {
  for (const lvl of [0, 2, 4, 8, 11, 14]) {
    const wave = generateManualWaveOrders(lvl, () => 0.5);
    assert.equal(wave.length, 4, `Expected 4 cards at level ${lvl}`);
    const sigs = new Set();
    for (const ord of wave) {
      assert.equal(ord.delivered, false);
      const sig = ord.requirements.map((r) => `${r.chainId}:${r.tier}:${Boolean(r.allowHigher)}`).join('|');
      assert.equal(sigs.has(sig), false, `Duplicate manual order signature ${sig} at level ${lvl}`);
      sigs.add(sig);
      if (isWaterUnlocked(lvl)) {
        assert.equal(ord.requirements.length, 2);
        assert.equal(ord.requirements[0].chainId, 'fruit');
        assert.equal(ord.requirements[1].chainId, 'water');
        assert.ok(ord.requirements[1].tier >= 4);
      } else {
        assert.ok(ord.requirements.every((r) => r.chainId === 'fruit'));
        assert.ok(ord.requirements[0].tier >= 6);
      }
    }
  }
});

test('getRequirementMatchFlags highlights partial ingredients accurately', () => {
  const reqs = [
    { chainId: 'fruit', tier: 2, qty: 1 },
    { chainId: 'fruit', tier: 4, qty: 1 }
  ];
  const board = [
    { id: 'a', chainId: 'fruit', tier: 2, y: 5.0, spawnSeq: 1, eligible: true }
  ];
  assert.deepEqual(getRequirementMatchFlags(reqs, board), [true, false]);
});

test('getTierVisual shifts material style, bucket backdrop, and palette across all 4 Boosters', () => {
  const fruitT3 = getTierVisual(3, 0);
  const milkT3 = getTierVisual(3, 1);
  const iceT3 = getTierVisual(3, 2);
  const teaT3 = getTierVisual(3, 3);
  const stage5T3 = getTierVisual(3, 4);

  assert.equal(fruitT3.material, 'fruit');
  assert.equal(milkT3.material, 'milk');
  assert.equal(iceT3.material, 'gem');
  assert.equal(teaT3.material, 'tea');
  assert.equal(stage5T3.material, 'fruit');

  assert.notEqual(fruitT3.color, milkT3.color);
  assert.notEqual(milkT3.color, iceT3.color);
  assert.notEqual(iceT3.color, teaT3.color);
  assert.equal(fruitT3.radius, milkT3.radius);
  assert.equal(milkT3.code, '3');

  const b0 = getBoosterPhaseInfo(0);
  const b2 = getBoosterPhaseInfo(2);
  assert.notEqual(b0.bucketBg, b2.bucketBg);
  assert.notEqual(b0.bucketBorder, b2.bucketBorder);

  for (const key of ['milk', 'icecream', 'tea']) {
    assert.equal(BOOSTER_TIER_PALETTES[key].length, CHAINS.fruit.maxTier);
  }
});

test('createBoosterGameState and score helpers initialize single focused order cleanly', () => {
  const state = createBoosterGameState(() => 0.1);
  assert.equal(state.phase, 'PLAYING');
  assert.equal(state.boosterLevel, 0);
  assert.equal(state.scoreMultiplier, 1.0);
  assert.equal(state.activeOrders.length, 1);
  assert.equal(state.rescueCooldown, 0);
  assert.equal(state.savedMainOrder, null);
  assert.equal(state.maxTierReached, 0);
  assert.equal(state.nextMilestoneTier, MILESTONE_START_TIER);
  assert.equal(state.feverCharge, 0);
  assert.equal(state.feverDropsLeft, 0);
  assert.equal(state.feverComboCount, 0);
  assert.equal(FEVER_DURATION_DROPS, 7);
  assert.equal(FEVER_EXTEND_PER_ORDER, 2);
  assert.equal(FEVER_MAX_DROPS, 10);
  assert.equal(FEVER_MULTIPLIER, 2);
  assert.equal(state.activeBoard, 'fruit');
  assert.equal(state.waterUnlockedShown, false);
  assert.ok(state.currentFruitTier >= 1 && state.currentFruitTier <= 5);
  assert.ok(state.nextFruitTier >= 1 && state.nextFruitTier <= 5);
  assert.ok(state.waterCurrentTier >= 1 && state.waterCurrentTier <= 3);
  assert.ok(state.waterNextTier >= 1 && state.waterNextTier <= 3);
  assert.deepEqual(state.prestigeCounts, { 9: 0, 10: 0, 11: 0 });

  const ord = generateBoosterOrder(1, 1, () => 0.2);
  assert.ok(computeOrderScore(ord, 1, 1.5) > computeOrderScore(ord, 0, 1.0));
  assert.ok(computeMergeScore(11, 2.0) > computeMergeScore(4, 1.0));
});

test('Water chain supports 7 Sloshing Blob tiers, unique IDs, liquid drift physics, and Water Rescue Order', () => {
  assert.equal(CHAINS.water.maxTier, 7);
  assert.equal(CHAINS.water.popAtMaxTier, true);
  assert.equal(getRewardFruitTier(5, 'water'), 3);
  assert.equal(getTierVisual(3, 5, 'water').material, 'water');

  const pwWater = new PhysicsWorld(null, { isLiquid: true, idPrefix: 'water' });
  assert.equal(pwWater.isLiquid, true);
  assert.ok(pwWater.friction < 0.05 && pwWater.bounce > 0.25);

  const wBase = pwWater.spawnItem({ chainId: 'water', tier: 4, x: WORLD.width * 0.5, y: WORLD.height - 0.52, hasEnteredBucket: true });
  const wDrop = pwWater.spawnItem({ chainId: 'water', tier: 2, x: WORLD.width * 0.5, y: WORLD.height - 1.4, hasEnteredBucket: true });
  assert.ok(wBase.id.startsWith('water-'));

  for (let i = 0; i < 60; i += 1) {
    pwWater.step(1 / 60, false);
  }
  assert.ok(Math.abs(wDrop.x - wBase.x) > 0.15, 'Expected liquid blob to slide laterally');

  const waterHighBoard = [
    { id: 'water-10', chainId: 'water', tier: 1, x: 2.0, y: 2.0, radius: 0.22, eligible: true },
    { id: 'water-11', chainId: 'water', tier: 3, x: 3.1, y: 2.2, radius: 0.40, eligible: true }
  ];
  assert.equal(shouldTriggerRescueOrder(waterHighBoard, null, 0, 7.5, 0, 'water'), true);
  const wRescue = generateRescueOrder(waterHighBoard, 5, 0, Math.random, 'water');
  assert.equal(wRescue.isRescue, true);
  assert.deepEqual(wRescue.requirements.map((r) => [r.chainId, r.tier]), [['water', 1], ['water', 3]]);
});

test('PhysicsWorld raises overflow line to 1.25, prevents mid-air/wall false overflow, and rolls fruits laterally', () => {
  assert.equal(WORLD.overflowY, 1.25);

  // Regression: rapid wall-hugging drops above the line must NEVER cause false overflow
  const pwAir = new PhysicsWorld();
  for (let drop = 0; drop < 10; drop += 1) {
    pwAir.spawnItem({ chainId: 'fruit', tier: 1, x: 0.2, y: WORLD.spawnY, hasEnteredBucket: false });
    for (let f = 0; f < 15; f += 1) {
      const res = pwAir.step(1 / 60, true, 2.0);
      assert.equal(res.overflowTriggered, false, 'Rapid edge drops in empty bucket must not trigger overflow');
    }
  }
  assert.equal(pwAir.overflowElapsed, 0);

  // Settled fruit poking above WORLD.overflowY MUST mark isOverflowingItem and trigger overflow after grace
  const pwFull = new PhysicsWorld();
  const stuck = pwFull.spawnItem({ chainId: 'fruit', tier: 6, x: 2.75, y: 1.5, hasEnteredBucket: true });
  stuck.vy = 0;
  let triggered = false;
  for (let f = 0; f < 130; f += 1) {
    stuck.y = 1.5; // keep pinned high above overflowY (1.5 - 0.72 = 0.78 < 1.25)
    stuck.vy = 0;
    const res = pwFull.step(1 / 60, true, 2.0);
    if (res.overflowTriggered) {
      triggered = true;
      break;
    }
  }
  assert.equal(triggered, true, 'Settled fruit above overflow line must trigger overflow after grace');
  assert.equal(stuck.isOverflowingItem, true);

  const pw = new PhysicsWorld();
  const base = pw.spawnItem({ chainId: 'fruit', tier: 5, x: WORLD.width * 0.5, y: WORLD.height - 0.58, hasEnteredBucket: true });
  const top = pw.spawnItem({ chainId: 'fruit', tier: 2, x: WORLD.width * 0.5, y: WORLD.height - 1.5, hasEnteredBucket: true });

  for (let i = 0; i < 90; i += 1) {
    pw.step(1 / 60, false);
  }

  assert.ok(
    Math.abs(top.x - base.x) > 0.2,
    `Expected top fruit to roll laterally off base dome, dx=${Math.abs(top.x - base.x)}`
  );
  assert.ok(
    Math.abs(top.angle) > 0.05 || Math.abs(base.angle) > 0.01,
    'Expected visible rotation angle from rolling physics'
  );
});

test('decideAutoBoardSwitch switches cleanly and prevents Stage 5+ 4-card ping-pong deadlock', () => {
  const wave5 = generateManualWaveOrders(4, () => 0.5); // #1 T6+W4, #2 T6+W5, #3 T7+W4, #4 T7+W5
  const onlyT6 = {
    fruit: [{ id: 'f6', chainId: 'fruit', tier: 6, y: 6.0, spawnSeq: 1, eligible: true }],
    water: []
  };
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'fruit', activeOrders: wave5, boardMap: onlyT6, waterUnlocked: false }), null);
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'fruit', activeOrders: wave5, boardMap: onlyT6, waterUnlocked: true }), 'water');
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'water', activeOrders: wave5, boardMap: onlyT6, waterUnlocked: true }), null);

  const onlyW4 = {
    fruit: [],
    water: [{ id: 'w4', chainId: 'water', tier: 4, y: 6.0, spawnSeq: 1, eligible: true }]
  };
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'water', activeOrders: wave5, boardMap: onlyW4, waterUnlocked: true }), 'fruit');

  // If any order is already complete (#1 T6+W4), never auto-switch
  const readyPair = { fruit: onlyT6.fruit, water: onlyW4.water };
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'fruit', activeOrders: wave5, boardMap: readyPair, waterUnlocked: true }), null);

  // Regression: after #1 (T6+W4) is delivered, having T6 (#2 partial) + W4 (#3 partial) must NOT ping-pong
  wave5[0].delivered = true;
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'fruit', activeOrders: wave5, boardMap: readyPair, waterUnlocked: true }), null);
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'water', activeOrders: wave5, boardMap: readyPair, waterUnlocked: true }), null);

  // Active Rescue order blocks Auto-Switch
  const withRescue = [{ ...wave5[1], isRescue: true, delivered: false }];
  assert.equal(decideAutoBoardSwitch({ activeBoard: 'fruit', activeOrders: withRescue, boardMap: onlyT6, waterUnlocked: true }), null);
});
