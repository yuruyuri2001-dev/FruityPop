using System;
using System.Collections.Generic;

namespace SuikaDelivery.Core
{
    public readonly struct SpawnTierRange
    {
        public readonly int MinTier;
        public readonly int MaxTier;
        public readonly string Label;

        public SpawnTierRange(int minTier, int maxTier, string label)
        {
            MinTier = minTier;
            MaxTier = maxTier;
            Label = label ?? string.Empty;
        }
    }

    public enum BoardItemKind
    {
        Fruit = 0,
        GoldOrb = 1,
        BronzeOrb = 2
    }

    public readonly struct OrbsBoardSnapshot
    {
        public readonly int Id;
        public readonly BoardItemKind Kind;
        public readonly string ChainId;
        public readonly int Tier;
        public readonly float PositionY;
        public readonly long SpawnSequence;
        public readonly bool IsEligibleForOrder;
        public readonly bool IsMerging;

        public OrbsBoardSnapshot(
            int id,
            BoardItemKind kind,
            string chainId,
            int tier,
            float positionY,
            long spawnSequence,
            bool isEligibleForOrder = true,
            bool isMerging = false)
        {
            Id = id;
            Kind = kind;
            ChainId = chainId ?? string.Empty;
            Tier = tier;
            PositionY = positionY;
            SpawnSequence = spawnSequence;
            IsEligibleForOrder = isEligibleForOrder;
            IsMerging = isMerging;
        }
    }

    public readonly struct SingleOrderSpec
    {
        public readonly int OrderNumber;
        public readonly int TargetTier;
        public readonly int DropsBudget;

        public SingleOrderSpec(int orderNumber, int targetTier, int dropsBudget)
        {
            OrderNumber = orderNumber;
            TargetTier = targetTier;
            DropsBudget = dropsBudget;
        }
    }

    public readonly struct GoldBurstEvaluation
    {
        public readonly bool Triggered;
        public readonly int GoldOrbCount;
        public readonly int BronzeOrbCount;
        public readonly int[] GoldOrbIds;
        public readonly int? SmashedBronzeId;
        public readonly bool IsPerfectCleanse;

        public GoldBurstEvaluation(
            bool triggered,
            int goldOrbCount,
            int bronzeOrbCount,
            int[] goldOrbIds,
            int? smashedBronzeId,
            bool isPerfectCleanse)
        {
            Triggered = triggered;
            GoldOrbCount = goldOrbCount;
            BronzeOrbCount = bronzeOrbCount;
            GoldOrbIds = goldOrbIds ?? Array.Empty<int>();
            SmashedBronzeId = smashedBronzeId;
            IsPerfectCleanse = isPerfectCleanse;
        }
    }

    [Serializable]
    public class OrbsBestRecord
    {
        public int bestScore;
        public int bestOrders;

        public OrbsBestRecord Clone()
        {
            return new OrbsBestRecord
            {
                bestScore = bestScore,
                bestOrders = bestOrders
            };
        }
    }

    public readonly struct BestRecordCommitResult
    {
        public readonly OrbsBestRecord Record;
        public readonly bool IsNewBestScore;

        public BestRecordCommitResult(OrbsBestRecord record, bool isNewBestScore)
        {
            Record = record;
            IsNewBestScore = isNewBestScore;
        }
    }

    public readonly struct GoldOrbChargeResult
    {
        public readonly int GoldOrbsAfter;
        public readonly int BronzeChargesAfter;
        public readonly bool EarnedBronzeCharge;

        public GoldOrbChargeResult(int goldOrbsAfter, int bronzeChargesAfter, bool earnedBronzeCharge)
        {
            GoldOrbsAfter = goldOrbsAfter;
            BronzeChargesAfter = bronzeChargesAfter;
            EarnedBronzeCharge = earnedBronzeCharge;
        }
    }

    public readonly struct BronzeProgressResult
    {
        public readonly int ProgressAfter;
        public readonly int ChargesAfter;
        public readonly bool EarnedBronzeCharge;
        public readonly bool HitMaxCap;
        public readonly bool WasAlreadyAtMaxCap;

        public BronzeProgressResult(
            int progressAfter,
            int chargesAfter,
            bool earnedBronzeCharge,
            bool hitMaxCap,
            bool wasAlreadyAtMaxCap)
        {
            ProgressAfter = progressAfter;
            ChargesAfter = chargesAfter;
            EarnedBronzeCharge = earnedBronzeCharge;
            HitMaxCap = hitMaxCap;
            WasAlreadyAtMaxCap = wasAlreadyAtMaxCap;
        }
    }

    public class OrbsRunState
    {
        public int OrderNumber;
        public int TargetTier;
        public int DropsTotalInOrder;
        public int DropsLeftInOrder;
        public int Score;
        public int OrdersCompleted;
        public int OrdersFailed;
        public int GoldOrbsStored;
        public int BronzeProgress;
        public int BronzeCharges;
        public int BronzeSkillsUsed;
        public int GoldOrbsSpawned;
        public int BronzeOrbsSpawned;
        public int BronzeOrbsSmashed;
        public int BurstsTriggered;
        public int WatermelonsMade;
        public int MaxTierReached;
    }

    /// <summary>
    /// Logic lõi Suika Trái Cây (1 Đơn Hàng Duy Nhất · Bóng Vàng 6 Quả Nổ đập 1 Bóng Đồng · Trượt giữ nguyên đơn).
    /// Thuần C#, không phụ thuộc UnityEngine, không còn meta xây quán hay dâng sàn.
    /// </summary>
    public static class SingleOrderOrbsCore
    {
        public const int GoldOrbsForBurst = 6;
        public const int GoldOrbsForBronzeCharge = 6;
        public const int OrdersPerBronzeCharge = 3;
        public const int MaxBronzeCharges = 3;
        public const int BronzeSkillMinTier = 1;
        public const int BronzeSkillMaxTier = 5;
        public const float GoldOrbRadius = 0.28f;
        public const float GoldOrbDensity = 1.25f;
        public const float BronzeOrbRadius = 0.66f;
        public const float BronzeOrbDensity = 2.20f;

        public const float BaseOverflowGraceSeconds = 2.0f;
        public const float MinOverflowGraceSeconds = 1.4f;

        public const int WatermelonJackpotScore = 350;
        public const int BronzeSmashBonusScore = 100;
        public const int PerfectBurstBonusScore = 150;
        public const int MaxFruitTier = 14;
        public const int MaxDropsPerOrder = 12;
        public const float BoardAlertFillThreshold = 0.70f;

        private const float DepthBucketSize = 0.05f;

        /// <summary>
        /// Cửa sổ vòi thả khóa cứng trong phạm vi Lv1–Lv5 (khớp hoàn toàn phạm vi xóa của Bóng Đồng):
        /// - &lt; Lv7:  Lv1–4 (đầu game nhẹ, Đơn #1 dễ ăn Lv5)
        /// - Lv7+:   Lv1–5 (mở thêm Lv5 Xoài và khóa trần vĩnh viễn ở Lv5, không bao giờ thả Lv6–7)
        /// </summary>
        public static SpawnTierRange GetSpawnWindowByMaxTier(int maxTierReached)
        {
            if (maxTierReached >= 7) return new SpawnTierRange(1, 5, "Lv1–5");
            return new SpawnTierRange(1, 4, "Lv1–4");
        }

        public static int RollSpawnTierByMaxTier(Random rng, int maxTierReached)
        {
            SpawnTierRange range = GetSpawnWindowByMaxTier(maxTierReached);
            int count = range.MaxTier - range.MinTier + 1;
            if (rng == null || count <= 1)
            {
                return range.MinTier;
            }

            return range.MinTier + rng.Next(count);
        }

        // Legacy compatibility overload (maps orderNumber into Lv1–4 -> Lv1–5, capped at Lv5)
        public static SpawnTierRange GetSpawnWindow(int orderNumber)
        {
            int n = Math.Max(1, orderNumber);
            if (n <= 8) return new SpawnTierRange(1, 4, "Lv1–4");
            return new SpawnTierRange(1, 5, "Lv1–5");
        }

        public static int RollSpawnTier(Random rng, int orderNumber)
        {
            SpawnTierRange range = GetSpawnWindow(orderNumber);
            int count = range.MaxTier - range.MinTier + 1;
            if (rng == null || count <= 1)
            {
                return range.MinTier;
            }

            return range.MinTier + rng.Next(count);
        }

        /// <summary>
        /// Tiến trình 1 Đơn duy nhất bám theo bậc vòi thả hiện tại (MaxTierReached):
        /// Mục tiêu LUÔN cao hơn trần vòi thả (TargetTier &gt;= SpawnMaxTier + 1), ngân sách 8–12 lượt.
        /// </summary>
        public static SingleOrderSpec GetOrderSpec(int orderNumber, int maxTierReached)
        {
            int n = Math.Max(1, orderNumber);
            SpawnTierRange win = GetSpawnWindowByMaxTier(maxTierReached);

            if (n == 1 && win.MaxTier == 4)
            {
                return new SingleOrderSpec(n, 5, 8);
            }

            if (n <= 3 && win.MaxTier == 4)
            {
                return new SingleOrderSpec(n, 6, 10);
            }

            int targetTier = n % 2 == 0
                ? win.MaxTier + 2
                : win.MaxTier + 3;
            targetTier = Math.Min(MaxFruitTier - 1, Math.Max(win.MaxTier + 1, targetTier));

            int budget = n % 2 == 0 ? 9 : 12;
            return new SingleOrderSpec(n, targetTier, budget);
        }

        public static SingleOrderSpec GetOrderSpec(int orderNumber)
        {
            int simulatedMaxTier = orderNumber > 8 ? 7 : 0;
            return GetOrderSpec(orderNumber, simulatedMaxTier);
        }

        public static float GetOverflowGraceSeconds(int orderNumber)
        {
            int n = Math.Max(1, orderNumber);
            int stage = (n - 1) / 5;
            float grace = (float)Math.Round(BaseOverflowGraceSeconds - stage * 0.15, 2, MidpointRounding.AwayFromZero);
            return Math.Max(MinOverflowGraceSeconds, grace);
        }

        public static int ComputeSingleOrderScore(int targetTier, int orderNumber)
        {
            int baseScore;
            switch (targetTier)
            {
                case 5:
                    baseScore = 55;
                    break;
                case 6:
                    baseScore = 95;
                    break;
                case 7:
                    baseScore = 155;
                    break;
                case 8:
                    baseScore = 230;
                    break;
                case 9:
                    baseScore = 320;
                    break;
                case 10:
                    baseScore = 440;
                    break;
                default:
                    baseScore = targetTier >= 11 ? 580 : 95;
                    break;
            }

            double progressMult = 1.0 + (Math.Max(0, orderNumber - 1) / 4) * 0.15;
            int score = (int)Math.Round(baseScore * progressMult, MidpointRounding.AwayFromZero);
            return Math.Max(20, score);
        }

        public static int ComputeBurstBonusScore(bool smashedBronze, int burstCount)
        {
            int baseScore = smashedBronze ? BronzeSmashBonusScore : PerfectBurstBonusScore;
            double depthMult = 1.0 + Math.Max(0, burstCount - 1) * 0.20;
            return (int)Math.Round(baseScore * depthMult, MidpointRounding.AwayFromZero);
        }

        public static int ComputeWatermelonJackpotScore(int orderNumber)
        {
            double depthMult = 1.0 + (Math.Max(0, orderNumber - 1) / 4) * 0.20;
            return (int)Math.Round(WatermelonJackpotScore * depthMult, MidpointRounding.AwayFromZero);
        }

        public static OrbsBestRecord SanitizeBestRecord(OrbsBestRecord raw)
        {
            if (raw == null)
            {
                return new OrbsBestRecord();
            }

            return new OrbsBestRecord
            {
                bestScore = Math.Max(0, raw.bestScore),
                bestOrders = Math.Max(0, raw.bestOrders)
            };
        }

        public static BestRecordCommitResult CommitBestRecord(OrbsBestRecord current, OrbsRunState runState)
        {
            OrbsBestRecord safe = SanitizeBestRecord(current);
            if (runState == null)
            {
                return new BestRecordCommitResult(safe, false);
            }

            int runScore = Math.Max(0, runState.Score);
            int runOrders = Math.Max(0, runState.OrdersCompleted);
            bool isNewBest = runScore > safe.bestScore;

            OrbsBestRecord updated = new OrbsBestRecord
            {
                bestScore = Math.Max(safe.bestScore, runScore),
                bestOrders = Math.Max(safe.bestOrders, runOrders)
            };
            return new BestRecordCommitResult(updated, isNewBest);
        }

        /// <summary>
        /// Tìm quả trái cây hợp lệ nằm sâu nhất (Unity Y-up: PositionY nhỏ nhất) khớp đúng targetTier.
        /// Bỏ qua hoàn toàn Bóng Vàng, Bóng Đồng, quả chưa vào thùng hoặc đang gộp.
        /// </summary>
        public static OrbsBoardSnapshot? FindOrderMatch(
            int targetTier,
            IReadOnlyList<OrbsBoardSnapshot> boardItems)
        {
            if (targetTier <= 0 || boardItems == null || boardItems.Count == 0)
            {
                return null;
            }

            List<OrbsBoardSnapshot> eligible = new List<OrbsBoardSnapshot>();
            for (int i = 0; i < boardItems.Count; i++)
            {
                OrbsBoardSnapshot item = boardItems[i];
                if (item.Kind == BoardItemKind.Fruit &&
                    string.Equals(item.ChainId, "fruit", StringComparison.Ordinal) &&
                    item.Tier == targetTier &&
                    item.IsEligibleForOrder &&
                    !item.IsMerging)
                {
                    eligible.Add(item);
                }
            }

            if (eligible.Count == 0)
            {
                return null;
            }

            eligible.Sort(CompareDeepestFirst);
            return eligible[0];
        }

        /// <summary>
        /// Kiểm tra đủ 6 Bóng Vàng trên bàn -> nổ tiêu hủy 6 Bóng Vàng cũ nhất + đập tối đa 1 Bóng Đồng cũ nhất.
        /// TUYỆT ĐỐI không chạm vào bất kỳ quả trái cây nào.
        /// </summary>
        public static GoldBurstEvaluation EvaluateGoldOrbBurst(IReadOnlyList<OrbsBoardSnapshot> boardItems)
        {
            if (boardItems == null || boardItems.Count == 0)
            {
                return new GoldBurstEvaluation(false, 0, 0, Array.Empty<int>(), null, false);
            }

            List<OrbsBoardSnapshot> goldOrbs = new List<OrbsBoardSnapshot>();
            List<OrbsBoardSnapshot> bronzeOrbs = new List<OrbsBoardSnapshot>();

            for (int i = 0; i < boardItems.Count; i++)
            {
                OrbsBoardSnapshot item = boardItems[i];
                if (item.IsMerging)
                {
                    continue;
                }

                if (item.Kind == BoardItemKind.GoldOrb)
                {
                    goldOrbs.Add(item);
                }
                else if (item.Kind == BoardItemKind.BronzeOrb)
                {
                    bronzeOrbs.Add(item);
                }
            }

            if (goldOrbs.Count < GoldOrbsForBurst)
            {
                return new GoldBurstEvaluation(false, goldOrbs.Count, bronzeOrbs.Count, Array.Empty<int>(), null, false);
            }

            goldOrbs.Sort(CompareOldestFirst);
            bronzeOrbs.Sort(CompareOldestFirst);

            int[] goldIds = new int[GoldOrbsForBurst];
            for (int i = 0; i < GoldOrbsForBurst; i++)
            {
                goldIds[i] = goldOrbs[i].Id;
            }

            int? smashedBronzeId = bronzeOrbs.Count > 0 ? bronzeOrbs[0].Id : (int?)null;
            return new GoldBurstEvaluation(
                true,
                goldOrbs.Count,
                bronzeOrbs.Count,
                goldIds,
                smashedBronzeId,
                !smashedBronzeId.HasValue);
        }

        /// <summary>
        /// Chuyển sang đơn kế tiếp — CHỈ gọi khi người chơi HOÀN THÀNH đơn.
        /// </summary>
        public static SingleOrderSpec AdvanceToNextOrder(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            state.OrderNumber += 1;
            SingleOrderSpec spec = GetOrderSpec(state.OrderNumber, state.MaxTierReached);
            state.TargetTier = spec.TargetTier;
            state.DropsTotalInOrder = spec.DropsBudget;
            state.DropsLeftInOrder = spec.DropsBudget;
            return spec;
        }

        /// <summary>
        /// Cách 1 khi trượt đơn: giữ nguyên OrderNumber và TargetTier,
        /// chỉ nạp lại đủ lượt thả mới để không cướp mất quả đang nuôi dở (vd quả Lv.7 cho đơn Lv.8).
        /// </summary>
        public static SingleOrderSpec ResetOrderBudgetAfterFail(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            SingleOrderSpec spec = GetOrderSpec(state.OrderNumber, state.MaxTierReached);
            int budget = state.DropsTotalInOrder > 0 ? state.DropsTotalInOrder : spec.DropsBudget;
            state.DropsTotalInOrder = budget;
            state.DropsLeftInOrder = budget;
            return new SingleOrderSpec(state.OrderNumber, state.TargetTier, budget);
        }

        /// <summary>
        /// Cơ chế cân bằng chuẩn: hoàn thành 3 đơn hàng = +1 Bóng Đồng, túi chứa tối đa 3 quả (không bao giờ reset về 0 khi đầy).
        /// </summary>
        public static BronzeProgressResult AdvanceBronzeProgressForCompletedOrder(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            state.BronzeCharges = Math.Max(0, Math.Min(MaxBronzeCharges, state.BronzeCharges));
            state.BronzeProgress = Math.Max(0, state.BronzeProgress);

            if (state.BronzeCharges >= MaxBronzeCharges)
            {
                // Keep charges intact at 3/3 (NEVER reset to 0!) and cap progress at 2/3 until player spends one
                state.BronzeProgress = Math.Min(OrdersPerBronzeCharge - 1, state.BronzeProgress + 1);
                return new BronzeProgressResult(
                    state.BronzeProgress,
                    state.BronzeCharges,
                    earnedBronzeCharge: false,
                    hitMaxCap: true,
                    wasAlreadyAtMaxCap: true);
            }

            state.BronzeProgress += 1;
            if (state.BronzeProgress >= OrdersPerBronzeCharge)
            {
                state.BronzeProgress -= OrdersPerBronzeCharge;
                state.BronzeCharges = Math.Min(MaxBronzeCharges, state.BronzeCharges + 1);
                state.BurstsTriggered += 1;
                return new BronzeProgressResult(
                    state.BronzeProgress,
                    state.BronzeCharges,
                    earnedBronzeCharge: true,
                    hitMaxCap: state.BronzeCharges >= MaxBronzeCharges,
                    wasAlreadyAtMaxCap: false);
            }

            return new BronzeProgressResult(
                state.BronzeProgress,
                state.BronzeCharges,
                earnedBronzeCharge: false,
                hitMaxCap: false,
                wasAlreadyAtMaxCap: false);
        }

        /// <summary>
        /// Legacy direct 1-order helper kept for existing test compatibility.
        /// </summary>
        public static int GrantBronzeChargeForCompletedOrder(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            state.BronzeCharges = Math.Max(0, state.BronzeCharges) + 1;
            state.BurstsTriggered += 1;
            return state.BronzeCharges;
        }

        /// <summary>
        /// Cơ chế cũ (giữ tương thích test cũ): tích 6 Bóng Vàng đổi +1 Bóng Đồng.
        /// </summary>
        public static GoldOrbChargeResult GrantGoldOrbForCompletedOrder(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            state.GoldOrbsStored = Math.Max(0, state.GoldOrbsStored) + 1;
            state.GoldOrbsSpawned += 1;

            bool earnedBronze = false;
            if (state.GoldOrbsStored >= GoldOrbsForBronzeCharge)
            {
                state.GoldOrbsStored -= GoldOrbsForBronzeCharge;
                state.BronzeCharges = Math.Max(0, state.BronzeCharges) + 1;
                state.BurstsTriggered += 1;
                earnedBronze = true;
            }

            return new GoldOrbChargeResult(state.GoldOrbsStored, state.BronzeCharges, earnedBronze);
        }

        /// <summary>
        /// Trượt đơn (hết lượt): trừ 1 Bóng Vàng đang tích dở (tối thiểu 0), KHÔNG bao giờ trừ Bóng Đồng đã tích.
        /// </summary>
        public static int ApplyOrderFailGoldPenalty(OrbsRunState state)
        {
            if (state == null)
            {
                throw new ArgumentNullException(nameof(state));
            }

            int before = Math.Max(0, state.GoldOrbsStored);
            int after = Math.Max(0, before - 1);
            state.GoldOrbsStored = after;
            return before - after;
        }

        public static bool IsEligibleBronzeTarget(int tier)
        {
            return tier >= BronzeSkillMinTier && tier <= BronzeSkillMaxTier;
        }

        public static bool IsEligibleBronzeTarget(OrbsBoardSnapshot item)
        {
            return item.Kind == BoardItemKind.Fruit &&
                   !item.IsMerging &&
                   IsEligibleBronzeTarget(item.Tier);
        }

        public static List<int> GetAvailableBronzeTargetTiers(IReadOnlyList<OrbsBoardSnapshot> boardItems)
        {
            List<int> tiers = new List<int>(BronzeSkillMaxTier);
            if (boardItems == null || boardItems.Count == 0)
            {
                return tiers;
            }

            bool[] present = new bool[BronzeSkillMaxTier + 1];
            for (int i = 0; i < boardItems.Count; i++)
            {
                OrbsBoardSnapshot item = boardItems[i];
                if (IsEligibleBronzeTarget(item))
                {
                    present[item.Tier] = true;
                }
            }

            for (int t = BronzeSkillMinTier; t <= BronzeSkillMaxTier; t++)
            {
                if (present[t])
                {
                    tiers.Add(t);
                }
            }

            return tiers;
        }

        public static Dictionary<int, int> GetAvailableBronzeTargetCounts(IReadOnlyList<OrbsBoardSnapshot> boardItems)
        {
            Dictionary<int, int> counts = new Dictionary<int, int>();
            if (boardItems == null || boardItems.Count == 0)
            {
                return counts;
            }

            for (int i = 0; i < boardItems.Count; i++)
            {
                OrbsBoardSnapshot item = boardItems[i];
                if (IsEligibleBronzeTarget(item))
                {
                    counts.TryGetValue(item.Tier, out int existing);
                    counts[item.Tier] = existing + 1;
                }
            }

            return counts;
        }

        public static bool TryConsumeBronzeChargeForTarget(OrbsRunState state, OrbsBoardSnapshot target)
        {
            if (state == null || state.BronzeCharges <= 0 || !IsEligibleBronzeTarget(target))
            {
                return false;
            }

            state.BronzeCharges -= 1;
            state.BronzeSkillsUsed += 1;
            state.BronzeOrbsSmashed += 1;
            return true;
        }

        public static OrbsRunState CreateRunState(bool preloadFirstRunTutorialProgress = false)
        {
            SingleOrderSpec firstSpec = GetOrderSpec(1);

            return new OrbsRunState
            {
                OrderNumber = firstSpec.OrderNumber,
                TargetTier = firstSpec.TargetTier,
                DropsTotalInOrder = firstSpec.DropsBudget,
                DropsLeftInOrder = firstSpec.DropsBudget,
                Score = 0,
                OrdersCompleted = 0,
                OrdersFailed = 0,
                GoldOrbsStored = 0,
                BronzeProgress = preloadFirstRunTutorialProgress ? OrdersPerBronzeCharge - 1 : 0,
                BronzeCharges = 0,
                BronzeSkillsUsed = 0,
                GoldOrbsSpawned = 0,
                BronzeOrbsSpawned = 0,
                BronzeOrbsSmashed = 0,
                BurstsTriggered = 0,
                WatermelonsMade = 0,
                MaxTierReached = 0
            };
        }

        public static float ComputeBoardHeightFillRatio(
            float highestSettledTopY,
            float floorTopY,
            float overflowLineY)
        {
            float span = overflowLineY - floorTopY;
            if (span <= 0.001f || float.IsNaN(highestSettledTopY) || float.IsNegativeInfinity(highestSettledTopY))
            {
                return 0f;
            }

            float filled = highestSettledTopY - floorTopY;
            return filled <= 0f ? 0f : filled / span;
        }

        public static bool ShouldAlertBronzeSkill(
            float boardFillRatio,
            int bronzeCharges,
            bool hasEligibleBronzeTarget)
        {
            return bronzeCharges > 0 &&
                   hasEligibleBronzeTarget &&
                   boardFillRatio >= BoardAlertFillThreshold;
        }

        private static int CompareDeepestFirst(OrbsBoardSnapshot a, OrbsBoardSnapshot b)
        {
            int bucketA = (int)Math.Floor(a.PositionY / DepthBucketSize);
            int bucketB = (int)Math.Floor(b.PositionY / DepthBucketSize);

            int depthCompare = bucketA.CompareTo(bucketB);
            if (depthCompare != 0)
            {
                return depthCompare;
            }

            int ageCompare = a.SpawnSequence.CompareTo(b.SpawnSequence);
            return ageCompare != 0 ? ageCompare : a.Id.CompareTo(b.Id);
        }

        private static int CompareOldestFirst(OrbsBoardSnapshot a, OrbsBoardSnapshot b)
        {
            int ageCompare = a.SpawnSequence.CompareTo(b.SpawnSequence);
            return ageCompare != 0 ? ageCompare : a.Id.CompareTo(b.Id);
        }
    }
}
