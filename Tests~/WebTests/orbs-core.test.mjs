import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOLD_ORBS_FOR_BURST,
  GOLD_ORB_RADIUS,
  BRONZE_ORB_RADIUS,
  createDefaultMeta,
  getShopDerivedStats,
  getSpawnWindow,
  rollSpawnTier,
  getOrderSpec,
  computeSingleOrderReward,
  computeBurstBonusReward,
  findOrderMatch,
  evaluateGoldOrbBurst,
  advanceToNextOrder,
  resetOrderBudgetAfterFail,
  createDayRunState
} from '../../playable-v0.7-orbs/src/core.js';
import { PhysicsWorld } from '../../playable-v0.7-orbs/src/physics-engine.js';

test('v0.7 Single Order targetTier is ALWAYS strictly above the active Spawn Window (no free drops)', () => {
  for (let orderNum = 1; orderNum <= 16; orderNum += 1) {
    const spec = getOrderSpec(orderNum);
    const win = getSpawnWindow(orderNum);
    assert.ok(
      spec.targetTier > win.maxTier,
      `Order #${orderNum} target Lv.${spec.targetTier} must be > max spawn Lv.${win.maxTier}`
    );
    assert.ok(spec.dropsBudget >= 8 && spec.dropsBudget <= 12);
    for (const r of [0, 0.25, 0.5, 0.99]) {
      const rolled = rollSpawnTier(() => r, orderNum);
      assert.ok(rolled >= win.minTier && rolled <= win.maxTier);
    }
  }
  assert.deepEqual(getSpawnWindow(1), { minTier: 1, maxTier: 4 });
  assert.deepEqual(getSpawnWindow(8), { minTier: 1, maxTier: 4 });
  assert.deepEqual(getSpawnWindow(9), { minTier: 2, maxTier: 5 });
});

test('findOrderMatch picks deepest eligible fruit and strictly ignores Gold/Bronze Orbs and airborne fruits', () => {
  const items = [
    { id: 'g1', kind: 'gold_orb', chainId: 'gold_orb', tier: 0, y: 7.0, spawnSeq: 1, hasEnteredBucket: true, isMerging: false },
    { id: 'b1', kind: 'bronze_orb', chainId: 'bronze_orb', tier: 0, y: 7.0, spawnSeq: 2, hasEnteredBucket: true, isMerging: false },
    { id: 'f6-air', kind: 'fruit', chainId: 'fruit', tier: 6, y: 1.0, spawnSeq: 3, hasEnteredBucket: false, isMerging: false },
    { id: 'f6-top', kind: 'fruit', chainId: 'fruit', tier: 6, y: 5.0, spawnSeq: 4, hasEnteredBucket: true, isMerging: false },
    { id: 'f6-deep', kind: 'fruit', chainId: 'fruit', tier: 6, y: 6.8, spawnSeq: 5, hasEnteredBucket: true, isMerging: false }
  ];

  const match = findOrderMatch(6, items);
  assert.equal(match?.id, 'f6-deep');
  assert.equal(findOrderMatch(7, items), null);
});

test('evaluateGoldOrbBurst detonates 6 Gold Orbs + strictly 1 oldest Bronze Orb and NEVER touches fruits', () => {
  const baseFruits = [
    { id: 'f5', kind: 'fruit', chainId: 'fruit', tier: 5, spawnSeq: 1, isMerging: false },
    { id: 'f8', kind: 'fruit', chainId: 'fruit', tier: 8, spawnSeq: 2, isMerging: false }
  ];
  const makeGold = (i) => ({ id: `g${i}`, kind: 'gold_orb', chainId: 'gold_orb', tier: 0, spawnSeq: 10 + i, isMerging: false });
  const makeBronze = (i) => ({ id: `b${i}`, kind: 'bronze_orb', chainId: 'bronze_orb', tier: 0, spawnSeq: 30 + i, isMerging: false });

  // 5 Gold Orbs -> does NOT trigger
  const under = evaluateGoldOrbBurst([...baseFruits, makeGold(1), makeGold(2), makeGold(3), makeGold(4), makeGold(5), makeBronze(1)]);
  assert.equal(under.triggered, false);
  assert.equal(under.goldOrbCount, 5);
  assert.equal(under.bronzeOrbCount, 1);

  // 6 Gold Orbs + 2 Bronze Orbs -> destroys 6 Gold Orbs + ONLY oldest Bronze Orb (b1); b2 and fruits untouched
  const sixWithBronze = evaluateGoldOrbBurst([
    ...baseFruits,
    makeGold(1), makeGold(2), makeGold(3), makeGold(4), makeGold(5), makeGold(6),
    makeBronze(2), makeBronze(1)
  ]);
  assert.equal(sixWithBronze.triggered, true);
  assert.equal(sixWithBronze.goldOrbIds.length, GOLD_ORBS_FOR_BURST);
  assert.equal(sixWithBronze.smashedBronzeId, 'b1');
  assert.equal(sixWithBronze.isPerfectCleanse, false);
  assert.equal(sixWithBronze.goldOrbIds.includes('f5'), false);
  assert.equal(sixWithBronze.goldOrbIds.includes('f8'), false);

  // 6 Gold Orbs + 0 Bronze Orbs -> Perfect Cleanse bonus path
  const sixClean = evaluateGoldOrbBurst([
    ...baseFruits,
    makeGold(1), makeGold(2), makeGold(3), makeGold(4), makeGold(5), makeGold(6)
  ]);
  assert.equal(sixClean.triggered, true);
  assert.equal(sixClean.smashedBronzeId, null);
  assert.equal(sixClean.isPerfectCleanse, true);

  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  assert.ok(computeBurstBonusReward(false, 1, stats).coins > computeBurstBonusReward(true, 1, stats).coins);
  assert.ok(computeSingleOrderReward(6, 2, stats, true).coins > computeSingleOrderReward(6, 2, stats, false).coins);
});

test('v0.7 PhysicsWorld: Gold & Bronze Orbs have proper sizes/suppress guard and NEVER merge, while fruits merge normally', () => {
  const merges = [];
  const world = new PhysicsWorld((a, b, newTier) => merges.push({ a: a.id, b: b.id, newTier }));

  const g1 = world.spawnGoldOrb({ x: 2.0, y: 6.8 });
  const g2 = world.spawnGoldOrb({ x: 2.1, y: 6.8 });
  const b1 = world.spawnBronzeOrb({ x: 3.5, y: 1.0 });
  const b2 = world.spawnBronzeOrb({ x: 3.6, y: 1.0 });

  assert.equal(g1.radius, GOLD_ORB_RADIUS);
  assert.equal(b1.radius, BRONZE_ORB_RADIUS);
  assert.ok(b1.radius > g1.radius * 2);
  assert.ok(world.suppressTimer >= 0.85);

  for (let i = 0; i < 40; i += 1) world.step(1 / 60, false);
  assert.equal(merges.length, 0);

  // Two equal-tier fruits DO merge
  world.spawnFruit({ tier: 4, x: 1.0, y: 6.5, hasEnteredBucket: true });
  world.spawnFruit({ tier: 4, x: 1.2, y: 6.5, hasEnteredBucket: true });
  world.step(1 / 60, false);
  assert.equal(merges.length, 1);
  assert.equal(merges[0].newTier, 5);

  // Order progression helper advances cleanly
  const meta = createDefaultMeta();
  const stats = getShopDerivedStats(meta);
  const st = createDayRunState(meta, () => 0.9);
  assert.equal(st.orderNumber, 1);
  assert.equal(st.targetTier, 5);
  advanceToNextOrder(st, stats, () => 0.9);
  assert.equal(st.orderNumber, 2);
  assert.equal(st.targetTier, 6);
  assert.equal(st.dropsLeftInOrder, 10);
});

test('Regression: failing Order #9 (Lv.8) keeps target Lv.8 and refills budget so an existing Lv.7 fruit is NOT snatched', () => {
  const meta = createDefaultMeta();
  const st = createDayRunState(meta, () => 0.9);
  st.orderNumber = 9;
  st.targetTier = 8;
  st.dropsTotalInOrder = 12;
  st.dropsLeftInOrder = 0;
  st.orderPhase = 'SETTLING_FAIL';

  const boardWithLv7 = [
    { id: 'f7', kind: 'fruit', chainId: 'fruit', tier: 7, y: 6.4, spawnSeq: 10, hasEnteredBucket: true, isMerging: false }
  ];

  const kept = resetOrderBudgetAfterFail(st);
  assert.equal(kept.orderNumber, 9);
  assert.equal(kept.targetTier, 8);
  assert.equal(kept.dropsBudget, 12);
  assert.equal(st.orderNumber, 9);
  assert.equal(st.targetTier, 8);
  assert.equal(st.dropsLeftInOrder, 12);
  assert.equal(st.orderPhase, 'ACTIVE');
  assert.equal(findOrderMatch(st.targetTier, boardWithLv7), null);
});
