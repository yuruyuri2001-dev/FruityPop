using System;
using System.Collections.Generic;
using SuikaDelivery.Core;

namespace SuikaDelivery.Tests
{
    /// <summary>
    /// Bộ kiểm thử offline (không cần Unity Editor) cho logic đối chiếu đơn hàng OrderMatcher.
    /// Chạy bằng lệnh: dotnet run --project Tests~/CoreTests/CoreTests.csproj
    /// </summary>
    internal static class OrderMatcherTests
    {
        private static int _passed;

        private static void Main()
        {
            Test_DoodleFrameMath_CyclesFramesAndHandlesEdgeInputs();
            Test_SingleOrderOrbsCore_OrderSpecAlwaysAboveSpawnWindow();
            Test_SingleOrderOrbsCore_FindOrderMatchIgnoresOrbsAndPicksDeepest();
            Test_SingleOrderOrbsCore_EvaluateGoldBurstSmashesStrictlyOneBronzeNeverFruits();
            Test_SingleOrderOrbsCore_FailKeepsOrderAndRefillsBudgetNoLv7Snatch();
            Test_SingleOrderOrbsCore_ScoringAndBestRecordCommit();
            Test_SingleOrderOrbsCore_SixGoldOrbsConvertToStackableBronzeCharges();
            Test_SingleOrderOrbsCore_FailOrderSubtractsOneGoldClampedAtZeroKeepsBronze();
            Test_SingleOrderOrbsCore_BronzeSkillFiltersAndConsumesOnlyLv1To5Fruits();
            Test_SingleOrderOrbsCore_14TierMaxTierSpawnWindowsAndOrderInvariant();
            Test_SingleOrderOrbsCore_DirectBronzeRewardPerOrderAndNoFailPenalty();
            Test_SingleOrderOrbsCore_ThreeOrdersPerBronzeCapAtThreeNeverResets();
            Test_SingleOrderOrbsCore_BoardHeightFillRatioAnd70PercentBronzeAlert();

            Console.WriteLine($"ALL PASSED ({_passed}/13 tests)");
        }

        private static void Test_DoodleFrameMath_CyclesFramesAndHandlesEdgeInputs()
        {
            AssertEqual(-1, DoodleFrameMath.ComputeFrameIndex(0, 1.0f, 7f, 0), "Empty frame list should return -1.");
            AssertEqual(0, DoodleFrameMath.ComputeFrameIndex(3, 5.0f, 7f, 1), "Single frame must always return 0.");
            AssertEqual(2, DoodleFrameMath.ComputeFrameIndex(2, -1.0f, 7f, 4), "Negative elapsed must clamp to startOffset.");
            AssertEqual(1, DoodleFrameMath.ComputeFrameIndex(1, 3.0f, 0f, 4), "Zero fps must keep startOffset.");
            // 7 FPS, elapsed = 0.30s -> floor(2.1) = 2; startOffset=3, (3+2)%4 = 1
            AssertEqual(1, DoodleFrameMath.ComputeFrameIndex(3, 0.30f, 7f, 4), "Should wrap frame index cleanly.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_OrderSpecAlwaysAboveSpawnWindow()
        {
            Random rng = new Random(42);
            for (int orderNum = 1; orderNum <= 16; orderNum++)
            {
                SingleOrderSpec spec = SingleOrderOrbsCore.GetOrderSpec(orderNum);
                SpawnTierRange win = SingleOrderOrbsCore.GetSpawnWindow(orderNum);
                AssertTrue(
                    spec.TargetTier > win.MaxTier,
                    $"Order #{orderNum} target Lv.{spec.TargetTier} must be > spawn max Lv.{win.MaxTier}");
                AssertTrue(spec.DropsBudget >= 8 && spec.DropsBudget <= 12, "Drop budget must be 8..12.");

                for (int s = 0; s < 12; s++)
                {
                    int tier = SingleOrderOrbsCore.RollSpawnTier(rng, orderNum);
                    AssertTrue(tier >= win.MinTier && tier <= win.MaxTier, "Rolled tier within active spawn window.");
                }
            }

            AssertEqual(4, SingleOrderOrbsCore.GetSpawnWindow(8).MaxTier, "Order 8 still Lv1-4.");
            AssertEqual(1, SingleOrderOrbsCore.GetSpawnWindow(9).MinTier, "Order 9 stays min Lv1.");
            AssertEqual(5, SingleOrderOrbsCore.GetSpawnWindow(9).MaxTier, "Order 9 max is locked at Lv5.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_FindOrderMatchIgnoresOrbsAndPicksDeepest()
        {
            List<OrbsBoardSnapshot> board = new List<OrbsBoardSnapshot>
            {
                new OrbsBoardSnapshot(1, BoardItemKind.GoldOrb, "gold_orb", 0, positionY: -3.5f, spawnSequence: 1),
                new OrbsBoardSnapshot(2, BoardItemKind.BronzeOrb, "bronze_orb", 0, positionY: -3.5f, spawnSequence: 2),
                new OrbsBoardSnapshot(3, BoardItemKind.Fruit, "fruit", 6, positionY: 3.0f, spawnSequence: 3, isEligibleForOrder: false),
                new OrbsBoardSnapshot(4, BoardItemKind.Fruit, "fruit", 6, positionY: -1.0f, spawnSequence: 4),
                new OrbsBoardSnapshot(5, BoardItemKind.Fruit, "fruit", 6, positionY: -3.2f, spawnSequence: 5) // Unity Y-up: smaller Y = deeper
            };

            OrbsBoardSnapshot? match = SingleOrderOrbsCore.FindOrderMatch(6, board);
            AssertTrue(match.HasValue && match.Value.Id == 5, "Should pick deepest eligible Lv6 fruit (id=5).");
            AssertTrue(!SingleOrderOrbsCore.FindOrderMatch(7, board).HasValue, "Missing tier returns null.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_EvaluateGoldBurstSmashesStrictlyOneBronzeNeverFruits()
        {
            List<OrbsBoardSnapshot> board = new List<OrbsBoardSnapshot>
            {
                new OrbsBoardSnapshot(100, BoardItemKind.Fruit, "fruit", 5, -2.0f, 1),
                new OrbsBoardSnapshot(101, BoardItemKind.Fruit, "fruit", 8, -2.5f, 2),
                new OrbsBoardSnapshot(10, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 10),
                new OrbsBoardSnapshot(11, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 11),
                new OrbsBoardSnapshot(12, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 12),
                new OrbsBoardSnapshot(13, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 13),
                new OrbsBoardSnapshot(14, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 14),
                new OrbsBoardSnapshot(20, BoardItemKind.BronzeOrb, "bronze_orb", 0, -3.0f, 25),
                new OrbsBoardSnapshot(21, BoardItemKind.BronzeOrb, "bronze_orb", 0, -3.0f, 21) // oldest bronze
            };

            GoldBurstEvaluation five = SingleOrderOrbsCore.EvaluateGoldOrbBurst(board);
            AssertTrue(!five.Triggered && five.GoldOrbCount == 5, "5 Gold Orbs must NOT trigger burst.");

            board.Add(new OrbsBoardSnapshot(15, BoardItemKind.GoldOrb, "gold_orb", 0, -2.0f, 15));
            GoldBurstEvaluation six = SingleOrderOrbsCore.EvaluateGoldOrbBurst(board);
            AssertTrue(six.Triggered, "6 Gold Orbs must trigger burst.");
            AssertEqual(6, six.GoldOrbIds.Length, "Burst removes strictly 6 Gold Orbs.");
            AssertTrue(six.SmashedBronzeId.HasValue && six.SmashedBronzeId.Value == 21, "Smashes strictly 1 oldest Bronze Orb (21).");
            AssertTrue(!six.IsPerfectCleanse, "Not perfect cleanse when Bronze Orb existed.");
            for (int i = 0; i < six.GoldOrbIds.Length; i++)
            {
                AssertTrue(six.GoldOrbIds[i] != 100 && six.GoldOrbIds[i] != 101, "Burst must NEVER touch fruits.");
            }

            // Clean board (0 Bronze Orbs) -> Perfect Cleanse
            board.RemoveAll(it => it.Kind == BoardItemKind.BronzeOrb);
            GoldBurstEvaluation clean = SingleOrderOrbsCore.EvaluateGoldOrbBurst(board);
            AssertTrue(clean.Triggered && !clean.SmashedBronzeId.HasValue && clean.IsPerfectCleanse, "Clean board triggers Perfect Cleanse.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_FailKeepsOrderAndRefillsBudgetNoLv7Snatch()
        {
            OrbsRunState st = SingleOrderOrbsCore.CreateRunState();
            st.OrderNumber = 9;
            st.TargetTier = 8;
            st.DropsTotalInOrder = 12;
            st.DropsLeftInOrder = 0;

            SingleOrderSpec kept = SingleOrderOrbsCore.ResetOrderBudgetAfterFail(st);
            AssertEqual(9, kept.OrderNumber, "Order number stays 9 after fail.");
            AssertEqual(8, kept.TargetTier, "Target tier stays Lv.8 after fail.");
            AssertEqual(12, kept.DropsBudget, "Drop budget refills to 12.");
            AssertEqual(12, st.DropsLeftInOrder, "State drops left refilled.");

            List<OrbsBoardSnapshot> boardWithLv7 = new List<OrbsBoardSnapshot>
            {
                new OrbsBoardSnapshot(77, BoardItemKind.Fruit, "fruit", 7, -3.0f, 12)
            };
            AssertTrue(!SingleOrderOrbsCore.FindOrderMatch(st.TargetTier, boardWithLv7).HasValue, "Existing Lv.7 must NOT be snatched.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_ScoringAndBestRecordCommit()
        {
            AssertEqual(55, SingleOrderOrbsCore.ComputeSingleOrderScore(5, 1), "Order 1 Lv5 score.");
            AssertEqual(95, SingleOrderOrbsCore.ComputeSingleOrderScore(6, 2), "Order 2 Lv6 score.");
            AssertEqual(178, SingleOrderOrbsCore.ComputeSingleOrderScore(7, 5), "Order 5 Lv7 scales by 1.15x.");
            AssertEqual(100, SingleOrderOrbsCore.ComputeBurstBonusScore(true, 1), "First bronze-smash burst score.");
            AssertEqual(180, SingleOrderOrbsCore.ComputeBurstBonusScore(false, 2), "Second clean burst scales by 1.2x.");
            AssertEqual(420, SingleOrderOrbsCore.ComputeWatermelonJackpotScore(5), "Order 5 watermelon jackpot scales by 1.2x.");

            // Edge case: null & negative records sanitize cleanly
            OrbsBestRecord fromNull = SingleOrderOrbsCore.SanitizeBestRecord(null);
            AssertEqual(0, fromNull.bestScore, "Null record sanitizes bestScore to 0.");
            OrbsBestRecord fromNeg = SingleOrderOrbsCore.SanitizeBestRecord(new OrbsBestRecord { bestScore = -40, bestOrders = -3 });
            AssertEqual(0, fromNeg.bestScore, "Negative bestScore clamps to 0.");
            AssertEqual(0, fromNeg.bestOrders, "Negative bestOrders clamps to 0.");

            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            SingleOrderSpec next = SingleOrderOrbsCore.AdvanceToNextOrder(run);
            AssertEqual(2, next.OrderNumber, "AdvanceToNextOrder increments to 2.");
            AssertEqual(6, run.TargetTier, "Order 2 target tier is Lv.6.");

            run.Score = 320;
            run.OrdersCompleted = 4;
            BestRecordCommitResult firstCommit = SingleOrderOrbsCore.CommitBestRecord(fromNull, run);
            AssertTrue(firstCommit.IsNewBestScore, "First positive run beats 0 bestScore.");
            AssertEqual(320, firstCommit.Record.bestScore, "Best score updated to 320.");
            AssertEqual(4, firstCommit.Record.bestOrders, "Best orders updated to 4.");

            // Tie score must NOT flag IsNewBestScore, while higher orders still updates bestOrders
            run.Score = 320;
            run.OrdersCompleted = 6;
            BestRecordCommitResult tieCommit = SingleOrderOrbsCore.CommitBestRecord(firstCommit.Record, run);
            AssertTrue(!tieCommit.IsNewBestScore, "Equal score is not a new best score.");
            AssertEqual(320, tieCommit.Record.bestScore, "Best score stays 320.");
            AssertEqual(6, tieCommit.Record.bestOrders, "Best orders updates to 6.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_SixGoldOrbsConvertToStackableBronzeCharges()
        {
            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            AssertEqual(0, run.GoldOrbsStored, "Run starts with 0 GoldOrbsStored.");
            AssertEqual(0, run.BronzeCharges, "Run starts with 0 BronzeCharges.");

            for (int i = 1; i <= 5; i++)
            {
                GoldOrbChargeResult r = SingleOrderOrbsCore.GrantGoldOrbForCompletedOrder(run);
                AssertTrue(!r.EarnedBronzeCharge, $"Order #{i} should not earn Bronze yet.");
                AssertEqual(i, r.GoldOrbsAfter, $"GoldOrbsStored should be {i}.");
                AssertEqual(0, r.BronzeChargesAfter, "BronzeCharges stays 0 before 6th gold.");
            }

            GoldOrbChargeResult sixth = SingleOrderOrbsCore.GrantGoldOrbForCompletedOrder(run);
            AssertTrue(sixth.EarnedBronzeCharge, "6th Gold Orb converts into +1 Bronze charge.");
            AssertEqual(0, sixth.GoldOrbsAfter, "Gold tray resets to 0/6 after conversion.");
            AssertEqual(1, sixth.BronzeChargesAfter, "BronzeCharges becomes 1.");

            for (int i = 0; i < 6; i++)
            {
                SingleOrderOrbsCore.GrantGoldOrbForCompletedOrder(run);
            }
            AssertEqual(0, run.GoldOrbsStored, "Second cycle resets Gold tray to 0.");
            AssertEqual(2, run.BronzeCharges, "BronzeCharges stacks to 2.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_FailOrderSubtractsOneGoldClampedAtZeroKeepsBronze()
        {
            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            run.GoldOrbsStored = 2;
            run.BronzeCharges = 1;

            int lost1 = SingleOrderOrbsCore.ApplyOrderFailGoldPenalty(run);
            AssertEqual(1, lost1, "First fail subtracts 1 Gold Orb.");
            AssertEqual(1, run.GoldOrbsStored, "GoldOrbsStored drops from 2 to 1.");
            AssertEqual(1, run.BronzeCharges, "BronzeCharges must remain untouched.");

            int lost2 = SingleOrderOrbsCore.ApplyOrderFailGoldPenalty(run);
            AssertEqual(1, lost2, "Second fail subtracts 1 Gold Orb.");
            AssertEqual(0, run.GoldOrbsStored, "GoldOrbsStored drops from 1 to 0.");
            AssertEqual(1, run.BronzeCharges, "BronzeCharges still untouched.");

            int lost3 = SingleOrderOrbsCore.ApplyOrderFailGoldPenalty(run);
            AssertEqual(0, lost3, "Failing at 0 Gold Orbs loses 0.");
            AssertEqual(0, run.GoldOrbsStored, "GoldOrbsStored never goes negative.");
            AssertEqual(1, run.BronzeCharges, "BronzeCharges never deducted on order fail.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_BronzeSkillFiltersAndConsumesOnlyLv1To5Fruits()
        {
            List<OrbsBoardSnapshot> board = new List<OrbsBoardSnapshot>
            {
                new OrbsBoardSnapshot(1, BoardItemKind.Fruit, "fruit", 1, -3.0f, 1),
                new OrbsBoardSnapshot(2, BoardItemKind.Fruit, "fruit", 1, -2.5f, 2),
                new OrbsBoardSnapshot(3, BoardItemKind.Fruit, "fruit", 2, -2.0f, 3),
                new OrbsBoardSnapshot(4, BoardItemKind.Fruit, "fruit", 5, -1.5f, 4),
                new OrbsBoardSnapshot(5, BoardItemKind.Fruit, "fruit", 5, -1.0f, 5, isEligibleForOrder: true, isMerging: true),
                new OrbsBoardSnapshot(6, BoardItemKind.Fruit, "fruit", 6, -0.5f, 6),
                new OrbsBoardSnapshot(7, BoardItemKind.Fruit, "fruit", 11, 0.0f, 7)
            };

            List<int> tiers = SingleOrderOrbsCore.GetAvailableBronzeTargetTiers(board);
            AssertIntArrayEqual(new[] { 1, 2, 5 }, tiers.ToArray(), "Available tiers must strictly be sorted Lv1-5 non-merging fruits.");

            Dictionary<int, int> counts = SingleOrderOrbsCore.GetAvailableBronzeTargetCounts(board);
            AssertEqual(3, counts.Count, "Exactly 3 distinct Lv1-5 tiers on board.");
            AssertEqual(2, counts[1], "Tier 1 has 2 fruits.");
            AssertEqual(1, counts[2], "Tier 2 has 1 fruit.");
            AssertEqual(1, counts[5], "Tier 5 has 1 non-merging fruit.");

            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            AssertTrue(!SingleOrderOrbsCore.TryConsumeBronzeChargeForTarget(run, board[2]), "Cannot consume when BronzeCharges is 0.");

            run.BronzeCharges = 1;
            AssertTrue(!SingleOrderOrbsCore.TryConsumeBronzeChargeForTarget(run, board[5]), "Cannot delete Lv6 fruit.");
            AssertTrue(!SingleOrderOrbsCore.TryConsumeBronzeChargeForTarget(run, board[4]), "Cannot delete merging Lv5 fruit.");
            AssertEqual(1, run.BronzeCharges, "Failed target attempts must not consume BronzeCharges.");

            AssertTrue(SingleOrderOrbsCore.TryConsumeBronzeChargeForTarget(run, board[2]), "Valid Lv2 fruit succeeds.");
            AssertEqual(0, run.BronzeCharges, "Consuming skill decrements BronzeCharges to 0.");
            AssertEqual(1, run.BronzeSkillsUsed, "BronzeSkillsUsed increments to 1.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_14TierMaxTierSpawnWindowsAndOrderInvariant()
        {
            AssertEqual(14, SingleOrderOrbsCore.MaxFruitTier, "Chain must have 14 tiers.");

            // Verify Lv1-4 -> Lv1-5 progression with permanent Lv5 cap (never drops Lv6+)
            SpawnTierRange w0 = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(0);
            AssertEqual(1, w0.MinTier, "Start window min is Lv1.");
            AssertEqual(4, w0.MaxTier, "Start window max is Lv4.");

            SpawnTierRange w6 = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(6);
            AssertEqual(1, w6.MinTier, "Tier 6 still stays in Lv1-4.");
            AssertEqual(4, w6.MaxTier, "Tier 6 max is Lv4.");

            SpawnTierRange w7 = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(7);
            AssertEqual(1, w7.MinTier, "Reaching Lv7 keeps min at Lv1.");
            AssertEqual(5, w7.MaxTier, "Reaching Lv7 unlocks Lv5.");

            SpawnTierRange w10 = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(10);
            AssertEqual(1, w10.MinTier, "Reaching Lv10 keeps min at Lv1.");
            AssertEqual(5, w10.MaxTier, "Reaching Lv10 stays capped at Lv5.");

            SpawnTierRange w14 = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(14);
            AssertEqual(1, w14.MinTier, "Reaching Lv14 keeps min at Lv1.");
            AssertEqual(5, w14.MaxTier, "Reaching Lv14 stays capped at Lv5 (never Lv6+).");

            // Verify RollSpawnTierByMaxTier stays strictly within [1..5] across all thresholds
            Random rng = new Random(42);
            int[] thresholds = { 0, 6, 7, 10, 12, 14 };
            foreach (int maxT in thresholds)
            {
                SpawnTierRange win = SingleOrderOrbsCore.GetSpawnWindowByMaxTier(maxT);
                for (int i = 0; i < 60; i++)
                {
                    int rolled = SingleOrderOrbsCore.RollSpawnTierByMaxTier(rng, maxT);
                    AssertTrue(rolled >= win.MinTier && rolled <= win.MaxTier,
                        $"Rolled tier {rolled} out of [{win.MinTier},{win.MaxTier}] at maxTier={maxT}.");
                    AssertTrue(rolled >= 1 && rolled <= 5,
                        $"Rolled tier {rolled} must never leave Lv1..5 at maxTier={maxT}.");
                }

                // Verify Order Target invariant (strictly above SpawnMaxTier, and DropsBudget <= MaxDropsPerOrder)
                for (int orderNum = 1; orderNum <= 25; orderNum++)
                {
                    SingleOrderSpec spec = SingleOrderOrbsCore.GetOrderSpec(orderNum, maxT);
                    AssertTrue(spec.TargetTier > win.MaxTier,
                        $"Order #{orderNum} target Lv.{spec.TargetTier} must exceed spawn max Lv.{win.MaxTier} at maxTier={maxT}.");
                    AssertTrue(spec.TargetTier < SingleOrderOrbsCore.MaxFruitTier,
                        $"Order #{orderNum} target Lv.{spec.TargetTier} must be below MaxFruitTier.");
                    AssertTrue(spec.DropsBudget >= 8 && spec.DropsBudget <= SingleOrderOrbsCore.MaxDropsPerOrder,
                        $"Order #{orderNum} budget {spec.DropsBudget} must be in [8..{SingleOrderOrbsCore.MaxDropsPerOrder}].");
                }
            }

            // Order #1 at start remains an easy Lv5 target (8 drops); late orders target Lv7/Lv8
            SingleOrderSpec order1 = SingleOrderOrbsCore.GetOrderSpec(1, 0);
            AssertEqual(5, order1.TargetTier, "Order #1 at start must target Lv5.");
            AssertEqual(8, order1.DropsBudget, "Order #1 budget must be 8 drops.");

            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            run.MaxTierReached = 12;
            SingleOrderSpec lateSpec = SingleOrderOrbsCore.AdvanceToNextOrder(run);
            AssertTrue(lateSpec.TargetTier >= 7 && lateSpec.TargetTier <= 8,
                "Late order at MaxTierReached=12 with Lv1-5 spawner must target Lv7 or Lv8.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_DirectBronzeRewardPerOrderAndNoFailPenalty()
        {
            OrbsRunState run = SingleOrderOrbsCore.CreateRunState();
            AssertEqual(0, run.BronzeCharges, "Starts with 0 BronzeCharges.");

            for (int i = 1; i <= 5; i++)
            {
                int charges = SingleOrderOrbsCore.GrantBronzeChargeForCompletedOrder(run);
                AssertEqual(i, charges, $"Order #{i} directly grants +1 Bronze charge (total {i}).");
                AssertEqual(i, run.BronzeCharges, $"RunState.BronzeCharges stacks freely to {i}.");
            }

            // Failing an order keeps order & refills drops with ZERO penalty to BronzeCharges
            int targetBefore = run.TargetTier;
            run.DropsLeftInOrder = 0;
            SingleOrderSpec kept = SingleOrderOrbsCore.ResetOrderBudgetAfterFail(run);
            AssertEqual(targetBefore, kept.TargetTier, "Fail keeps same order target.");
            AssertEqual(5, run.BronzeCharges, "Fail does not deduct BronzeCharges.");
            AssertTrue(run.DropsLeftInOrder > 0, "Fail refills drops budget.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_ThreeOrdersPerBronzeCapAtThreeNeverResets()
        {
            // First run before tutorial done: starts preloaded at 2/3 so Order #1 immediately grants 1st Bronze Orb
            OrbsRunState firstRun = SingleOrderOrbsCore.CreateRunState(preloadFirstRunTutorialProgress: true);
            AssertEqual(2, firstRun.BronzeProgress, "First tutorial run starts preloaded at 2/3 progress.");
            AssertEqual(0, firstRun.BronzeCharges, "Starts with 0 BronzeCharges.");

            BronzeProgressResult r1 = SingleOrderOrbsCore.AdvanceBronzeProgressForCompletedOrder(firstRun);
            AssertTrue(r1.EarnedBronzeCharge, "Order #1 on first run earns 1st Bronze Orb.");
            AssertEqual(1, firstRun.BronzeCharges, "BronzeCharges becomes 1/3.");
            AssertEqual(0, firstRun.BronzeProgress, "Progress resets cleanly to 0/3 after earning.");

            // Normal subsequent run: starts at 0/3, requires 3 orders per charge, caps at 3/3 (NEVER resets to 0!)
            OrbsRunState run = SingleOrderOrbsCore.CreateRunState(preloadFirstRunTutorialProgress: false);
            AssertEqual(0, run.BronzeProgress, "Subsequent run starts at 0/3.");

            // Complete 9 orders -> reaches 3/3 cap cleanly
            for (int i = 1; i <= 9; i++)
            {
                BronzeProgressResult res = SingleOrderOrbsCore.AdvanceBronzeProgressForCompletedOrder(run);
                bool expectedEarn = (i % 3 == 0);
                AssertTrue(res.EarnedBronzeCharge == expectedEarn, $"Order #{i} earn flag mismatch.");
                AssertEqual(i / 3, run.BronzeCharges, $"Order #{i} charges mismatch.");
            }
            AssertEqual(3, run.BronzeCharges, "Reaches max cap 3/3.");
            AssertEqual(0, run.BronzeProgress, "Progress is 0/3 right upon reaching 3/3.");

            // Completing extra orders while ALREADY at 3/3 NEVER resets BronzeCharges to 0!
            BronzeProgressResult extra1 = SingleOrderOrbsCore.AdvanceBronzeProgressForCompletedOrder(run);
            AssertTrue(!extra1.EarnedBronzeCharge && extra1.WasAlreadyAtMaxCap && extra1.HitMaxCap, "Extra order at cap flags WasAlreadyAtMaxCap.");
            AssertEqual(3, run.BronzeCharges, "BronzeCharges MUST stay at 3/3, never reset to 0.");
            AssertEqual(1, run.BronzeProgress, "Progress stores up to 1/3 while full.");

            BronzeProgressResult extra2 = SingleOrderOrbsCore.AdvanceBronzeProgressForCompletedOrder(run);
            AssertEqual(3, run.BronzeCharges, "BronzeCharges still stays at 3/3.");
            AssertEqual(2, run.BronzeProgress, "Progress stores up to 2/3 while full.");

            BronzeProgressResult extra3 = SingleOrderOrbsCore.AdvanceBronzeProgressForCompletedOrder(run);
            AssertEqual(3, run.BronzeCharges, "BronzeCharges still stays at 3/3 on 3rd extra order.");
            AssertEqual(2, run.BronzeProgress, "Progress caps at 2/3 while full.");
            _passed++;
        }

        private static void Test_SingleOrderOrbsCore_BoardHeightFillRatioAnd70PercentBronzeAlert()
        {
            const float floorTopY = -5.0406f;
            const float overflowLineY = 2.35f;
            float span = overflowLineY - floorTopY;

            // Empty board or below floor -> 0% and no alert
            AssertFloatEqual(0f, SingleOrderOrbsCore.ComputeBoardHeightFillRatio(float.NegativeInfinity, floorTopY, overflowLineY), 0.0001f, "Empty board fill ratio is 0.");
            AssertFloatEqual(0f, SingleOrderOrbsCore.ComputeBoardHeightFillRatio(floorTopY - 0.5f, floorTopY, overflowLineY), 0.0001f, "Below floor clamps to 0.");
            AssertFloatEqual(0f, SingleOrderOrbsCore.ComputeBoardHeightFillRatio(0f, 2f, 2f), 0.0001f, "Degenerate span returns 0 safely.");

            // Just under 70% -> no alert even with Bronze charges ready
            float ratio69 = SingleOrderOrbsCore.ComputeBoardHeightFillRatio(floorTopY + span * 0.69f, floorTopY, overflowLineY);
            AssertFloatEqual(0.69f, ratio69, 0.001f, "69% height computes accurately.");
            AssertTrue(!SingleOrderOrbsCore.ShouldAlertBronzeSkill(ratio69, bronzeCharges: 2, hasEligibleBronzeTarget: true),
                "Board under 70% must NOT trigger Bronze blink alert.");

            // At and above 70% -> alert ONLY when charges >= 1 AND eligible Lv1-5 target exists
            float ratio70 = SingleOrderOrbsCore.ComputeBoardHeightFillRatio(floorTopY + span * 0.70f, floorTopY, overflowLineY);
            AssertFloatEqual(0.70f, ratio70, 0.001f, "70% height computes accurately.");
            AssertTrue(SingleOrderOrbsCore.ShouldAlertBronzeSkill(ratio70, bronzeCharges: 1, hasEligibleBronzeTarget: true),
                "Board >= 70% with x1 Bronze & Lv1-5 target MUST trigger Bronze blink alert.");
            AssertTrue(!SingleOrderOrbsCore.ShouldAlertBronzeSkill(ratio70, bronzeCharges: 0, hasEligibleBronzeTarget: true),
                "Board >= 70% with x0 Bronze must NOT trigger alert.");
            AssertTrue(!SingleOrderOrbsCore.ShouldAlertBronzeSkill(ratio70, bronzeCharges: 3, hasEligibleBronzeTarget: false),
                "Board >= 70% without any Lv1-5 fruit must NOT trigger alert.");
            _passed++;
        }

        private static void AssertTrue(bool condition, string message)
        {
            if (!condition)
            {
                throw new InvalidOperationException("Assertion failed: " + message);
            }
        }

        private static void AssertEqual(int expected, int actual, string message)
        {
            if (expected != actual)
            {
                throw new InvalidOperationException($"Assertion failed: {message} (expected {expected}, got {actual})");
            }
        }

        private static void AssertFloatEqual(float expected, float actual, float tolerance, string message)
        {
            if (Math.Abs(expected - actual) > tolerance)
            {
                throw new InvalidOperationException($"Assertion failed: {message} (expected {expected}, got {actual})");
            }
        }

        private static void AssertIntArrayEqual(int[] expected, int[] actual, string message)
        {
            if (expected == null || actual == null || expected.Length != actual.Length)
            {
                throw new InvalidOperationException($"Assertion failed: {message} (array length mismatch)");
            }

            for (int i = 0; i < expected.Length; i++)
            {
                if (expected[i] != actual[i])
                {
                    throw new InvalidOperationException(
                        $"Assertion failed: {message} (at index {i}: expected {expected[i]}, got {actual[i]})");
                }
            }
        }
    }
}
