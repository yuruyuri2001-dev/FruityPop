using System;
using System.Collections;
using System.Collections.Generic;
using SuikaDelivery.Data;
using SuikaDelivery.Gameplay;
using SuikaDelivery.UI;
using UnityEngine;

namespace SuikaDelivery.Core
{
    public enum GamePhase
    {
        Title = 0,
        Active = 1,
        Completing = 2,
        SettlingFail = 3,
        Bursting = 4,
        GameOver = 5,
        SelectingBronzeTarget = 6
    }

    public enum BronzeTutorialStep
    {
        None = 0,
        TapBronzeButton = 1,
        TapFruitOnBoard = 2
    }

    /// <summary>
    /// Điều phối vòng lặp Suika Trái Cây 14 cấp (1 Đơn Hàng Duy Nhất · Tích 6 Bóng Vàng -> +1 Bóng Đồng chủ động xóa 1 quả Lv1–5).
    /// </summary>
    public class GameStateManager : MonoBehaviour
    {
        public const string BestRecordPrefKey = "suika_orbs_best_v8";
        public const string BronzeTutorialDonePrefKey = "suika_bronze_tutorial_done_v2";

        [Header("Core References")]
        [SerializeField] private ChainConfigSO fruitChain;
        [SerializeField] private FruitItem fruitPrefab;
        [SerializeField] private Transform itemsContainer;
        [SerializeField] private Transform bucketRootTransform;
        [SerializeField] private BucketOverflowSensor overflowSensor;
        [SerializeField] private SpawnerController spawnerController;
        [SerializeField] private OrderBarUI orderBarUI;
        [SerializeField] private DoodleVFXController vfxController;
        [SerializeField] private SoundEffectsManager soundFX;
        [SerializeField] private Sprite bronzeOrbProjectileSprite;
        [SerializeField] private Material projectileSpriteMaterial;

        [Header("Timing & Tuning")]
        [SerializeField, Min(0.15f)] private float instantCompleteDelaySeconds = 0.26f;
        [SerializeField, Min(0.25f)] private float failSettleDurationSeconds = 0.68f;
        [SerializeField, Min(0.20f)] private float burstTelegraphSeconds = 0.36f;
        [SerializeField, Min(0.20f)] private float bronzeDropSuppressSeconds = 0.85f;
        [SerializeField, Min(0.18f)] private float bronzeThrowDurationSeconds = 0.34f;

        private static readonly Color GoldAccentColor = new Color(0.96f, 0.77f, 0.28f, 1f);
        private static readonly Color BronzeAccentColor = new Color(0.80f, 0.54f, 0.32f, 1f);
        private static readonly Color BurstAccentColor = new Color(1.0f, 0.88f, 0.28f, 1f);

        private readonly System.Random _rng = new System.Random();
        private readonly List<FruitItem> _boardItems = new List<FruitItem>();
        private readonly List<OrbsBoardSnapshot> _snapshotBuffer = new List<OrbsBoardSnapshot>(64);

        private long _spawnSequenceCounter;
        private float _statusHintClearTime = -1f;
        private float _liveCheckTimer;
        private float _failSettleRemaining;
        private int _lastGoldCount = -1;
        private int _lastBronzeCount = -1;
        private bool _lastBronzeAlertState;
        private int _bronzeFilterTier;
        private BronzeTutorialStep _bronzeTutorialStep = BronzeTutorialStep.None;
        private bool _isBronzeTutorialDone;
        private Coroutine _activeTransitionCoroutine;
        private GameObject _activeThrowProjectile;
        private Vector3 _bucketRestPos;
        private bool _bucketRestPosCaptured;

        public GamePhase Phase { get; private set; } = GamePhase.Title;
        public OrbsBestRecord BestRecord { get; private set; }
        public OrbsRunState RunState { get; private set; }
        public bool IsNewBestScore { get; private set; }
        public int BoardGoldOrbCount { get; private set; }
        public int BoardBronzeOrbCount { get; private set; }
        public int GoldOrbsStored => RunState != null ? RunState.GoldOrbsStored : 0;
        public int BronzeProgress => RunState != null ? RunState.BronzeProgress : 0;
        public int BronzeCharges => RunState != null ? RunState.BronzeCharges : 0;
        public bool IsSelectingBronzeTarget => Phase == GamePhase.SelectingBronzeTarget;
        public int BronzeFilterTier => _bronzeFilterTier;
        public BronzeTutorialStep BronzeTutorial => _bronzeTutorialStep;
        public bool IsBronzeTutorialActive => _bronzeTutorialStep != BronzeTutorialStep.None;
        public float BoardFillRatio { get; private set; }
        public bool ShouldAlertBronzeButton { get; private set; }

        public ChainConfigSO FruitChain => fruitChain;
        public SoundEffectsManager SoundFX => soundFX;
        public bool CanDrop => Phase == GamePhase.Active && _bronzeTutorialStep == BronzeTutorialStep.None && RunState != null && RunState.DropsLeftInOrder > 0;
        public bool IsOverflowMonitoringActive => (Phase == GamePhase.Active || Phase == GamePhase.SettlingFail) && _bronzeTutorialStep == BronzeTutorialStep.None;

        private void Awake()
        {
            LoadBestRecord();
            _isBronzeTutorialDone = PlayerPrefs.GetInt(BronzeTutorialDonePrefKey, 0) == 1;
            if (bucketRootTransform != null)
            {
                _bucketRestPos = bucketRootTransform.localPosition;
                _bucketRestPosCaptured = true;
            }
        }

        private void Start()
        {
            OpenTitleScreen();
        }

        private void OnDestroy()
        {
            StopActiveTransition();
        }

        public void OpenTitleScreen()
        {
            StopActiveTransition();
            ClearBoardItems();
            Phase = GamePhase.Title;
            IsNewBestScore = false;
            _bronzeFilterTier = 0;
            _bronzeTutorialStep = BronzeTutorialStep.None;
            BoardFillRatio = 0f;
            ShouldAlertBronzeButton = false;
            _lastBronzeAlertState = false;

            if (overflowSensor != null)
            {
                overflowSensor.ResetSensor();
            }

            if (orderBarUI != null)
            {
                orderBarUI.SetHudVisible(false);
                orderBarUI.SetEndPanelVisible(false);
                orderBarUI.ShowStartPanel(BestRecord);
            }
            else
            {
                StartNewRun();
            }
        }

        public void StartNewRun()
        {
            StopActiveTransition();
            ClearBoardItems();

            _isBronzeTutorialDone = PlayerPrefs.GetInt(BronzeTutorialDonePrefKey, 0) == 1;
            RunState = SingleOrderOrbsCore.CreateRunState();
            Phase = GamePhase.Active;
            IsNewBestScore = false;
            _spawnSequenceCounter = 0;
            _statusHintClearTime = -1f;
            _failSettleRemaining = 0f;
            _lastGoldCount = -1;
            _lastBronzeCount = -1;
            _bronzeFilterTier = 0;
            _bronzeTutorialStep = BronzeTutorialStep.None;
            BoardFillRatio = 0f;
            ShouldAlertBronzeButton = false;
            _lastBronzeAlertState = false;

            if (overflowSensor != null)
            {
                overflowSensor.ResetSensor();
                overflowSensor.SetGraceSeconds(SingleOrderOrbsCore.GetOverflowGraceSeconds(RunState.OrderNumber));
            }

            if (spawnerController != null)
            {
                spawnerController.InitializeForOrbsMode(fruitChain, 0);
            }

            if (orderBarUI != null)
            {
                orderBarUI.SetStartPanelVisible(false);
                orderBarUI.SetHudVisible(true);
                orderBarUI.SetEndPanelVisible(false);
                orderBarUI.SetStatusHint(string.Empty);
            }

            if (soundFX != null)
            {
                soundFX.PlayClick();
            }

            ShowTemporaryHint($"Đơn #1: Ghép đúng Lv.{RunState.TargetTier} trong {RunState.DropsTotalInOrder} lượt → Bóng Vàng!", 3.0f);
            RefreshBoardAndUI(forceUI: true);
        }

        public void ToggleMute()
        {
            if (soundFX != null)
            {
                soundFX.ToggleMute();
            }

            if (orderBarUI != null)
            {
                orderBarUI.RefreshMuteVisual(soundFX != null && soundFX.IsMuted);
            }
        }

        public long NextSpawnSequence()
        {
            return ++_spawnSequenceCounter;
        }

        public void RegisterBoardItem(FruitItem item)
        {
            if (item != null && !_boardItems.Contains(item))
            {
                _boardItems.Add(item);
            }
        }

        public void OnItemDropped()
        {
            if (Phase != GamePhase.Active || RunState == null)
            {
                return;
            }

            if (soundFX != null)
            {
                soundFX.PlayDrop();
            }

            RunState.DropsLeftInOrder = Mathf.Max(0, RunState.DropsLeftInOrder - 1);

            if (RunState.DropsLeftInOrder > 0 && RunState.DropsLeftInOrder <= 3 && soundFX != null)
            {
                soundFX.PlayCountdownTick(RunState.DropsLeftInOrder);
            }

            if (RunState.DropsLeftInOrder <= 0)
            {
                Phase = GamePhase.SettlingFail;
                _failSettleRemaining = failSettleDurationSeconds;
            }

            RefreshBoardAndUI(forceUI: true);
        }

        public void HandleMergeRequested(FruitItem first, FruitItem second)
        {
            if (Phase == GamePhase.Title || Phase == GamePhase.GameOver || RunState == null)
            {
                return;
            }

            if (first == null || second == null || fruitChain == null)
            {
                return;
            }

            if (first.Kind != BoardItemKind.Fruit || second.Kind != BoardItemKind.Fruit)
            {
                return;
            }

            int nextTier = first.Tier + 1;
            if (nextTier <= fruitChain.MaxTier && fruitPrefab == null)
            {
                Debug.LogError("[GameStateManager] Chưa gắn fruitPrefab nên không thể gộp quả.", this);
                return;
            }

            Vector3 mergePos = (first.transform.position + second.transform.position) * 0.5f;
            RemoveAndDestroyItem(first);
            RemoveAndDestroyItem(second);

            if (Phase == GamePhase.SettlingFail)
            {
                _failSettleRemaining = Mathf.Max(_failSettleRemaining, 0.45f);
            }

            float burstRadius = 0.7f;
            Color burstColor = Color.white;
            if (fruitChain.TryGetTier(Mathf.Min(nextTier, fruitChain.MaxTier), out ChainTierEntry burstTier))
            {
                burstRadius = burstTier.radius;
                burstColor = burstTier.tint;
            }

            if (nextTier <= fruitChain.MaxTier)
            {
                FruitItem merged = Instantiate(fruitPrefab, mergePos, Quaternion.identity, itemsContainer);
                merged.Initialize(fruitChain, nextTier, NextSpawnSequence(), true, HandleMergeRequested);
                RegisterBoardItem(merged);

                RunState.MaxTierReached = Mathf.Max(RunState.MaxTierReached, nextTier);
                if (spawnerController != null)
                {
                    spawnerController.SetMaxTierReached(RunState.MaxTierReached);
                }

                if (soundFX != null)
                {
                    soundFX.PlayMerge(nextTier);
                }

                if (vfxController != null)
                {
                    vfxController.PlayMergeBurst(mergePos, burstRadius, burstColor);
                }

                // Instant Complete right on merge (also saves player during SettlingFail!)
                if ((Phase == GamePhase.Active || Phase == GamePhase.SettlingFail) && merged.Tier == RunState.TargetTier)
                {
                    BeginOrderCompletion(merged);
                    return;
                }
            }
            else if (fruitChain.popAtMaxTier)
            {
                // Lv14 Rainbow Boss Jackpot!
                RunState.WatermelonsMade += 1;
                RunState.MaxTierReached = Mathf.Max(RunState.MaxTierReached, SingleOrderOrbsCore.MaxFruitTier);

                int jackpotScore = SingleOrderOrbsCore.ComputeWatermelonJackpotScore(RunState.OrderNumber);
                RunState.Score += jackpotScore;

                if (soundFX != null)
                {
                    soundFX.PlayJackpot();
                }

                if (vfxController != null)
                {
                    vfxController.PlayOrderCompletedBurst(mergePos);
                }

                string sub = $"+{jackpotScore:N0} điểm";
                ShowCallout("JACKPOT TRÙM CẦU VỒNG!", sub, new Color(0.78f, 0.29f, 0.95f, 1f));
                ShowTemporaryHint($"Nổ Trùm Cầu Vồng Lv14! {sub}", 3.2f);
            }

            RefreshBoardAndUI(forceUI: true);
        }

        public void TriggerOverflowLoss()
        {
            if ((Phase != GamePhase.Active && Phase != GamePhase.SettlingFail) || RunState == null)
            {
                return;
            }

            StopActiveTransition();
            Phase = GamePhase.GameOver;

            BestRecordCommitResult commit = SingleOrderOrbsCore.CommitBestRecord(BestRecord, RunState);
            BestRecord = commit.Record;
            IsNewBestScore = commit.IsNewBestScore;
            SaveBestRecord();

            if (soundFX != null)
            {
                soundFX.PlayLose();
            }

            RefreshBoardAndUI(forceUI: true);
            if (orderBarUI != null)
            {
                orderBarUI.RenderGameOverOverlay(this);
            }
        }

        private void Update()
        {
            if (_statusHintClearTime > 0f && Time.time >= _statusHintClearTime)
            {
                _statusHintClearTime = -1f;
                if (orderBarUI != null)
                {
                    orderBarUI.SetStatusHint(string.Empty);
                }
            }

            if (RunState == null || Phase == GamePhase.Title || Phase == GamePhase.GameOver)
            {
                return;
            }

            if (Phase == GamePhase.Active || Phase == GamePhase.SettlingFail)
            {
                if (Phase == GamePhase.SettlingFail)
                {
                    _failSettleRemaining -= Time.deltaTime;
                    if (_failSettleRemaining <= 0f)
                    {
                        ExecuteOrderFail();
                    }
                }

                _liveCheckTimer += Time.deltaTime;
                if (_liveCheckTimer >= 0.15f)
                {
                    _liveCheckTimer = 0f;
                    EvaluateBoardFillAndBronzeAlert();
                    if (ShouldAlertBronzeButton != _lastBronzeAlertState)
                    {
                        RefreshBoardAndUI(forceUI: true);
                    }
                }
            }
            else if (Phase == GamePhase.SelectingBronzeTarget)
            {
                _liveCheckTimer += Time.deltaTime;
                if (_liveCheckTimer >= 0.15f)
                {
                    _liveCheckTimer = 0f;
                    RefreshBoardAndUI(forceUI: true);
                }
            }
        }

        private void BeginOrderCompletion(FruitItem matchedItem)
        {
            if (RunState == null || matchedItem == null || Phase == GamePhase.Completing || Phase == GamePhase.Bursting)
            {
                return;
            }

            StopActiveTransition();
            Phase = GamePhase.Completing;
            _failSettleRemaining = 0f;
            matchedItem.SetHighlightState(true, GoldAccentColor);
            RefreshBoardAndUI(forceUI: true);
            _activeTransitionCoroutine = StartCoroutine(CompleteOrderRoutine(matchedItem.GetInstanceID()));
        }

        private IEnumerator CompleteOrderRoutine(int matchedItemId)
        {
            yield return new WaitForSeconds(instantCompleteDelaySeconds);

            if (Phase != GamePhase.Completing || RunState == null)
            {
                yield break;
            }

            FruitItem targetItem = FindBoardItemById(matchedItemId);
            Vector3 celebratePos = targetItem != null ? targetItem.transform.position : Vector3.zero;
            if (targetItem != null)
            {
                // Keep the completed fruit inside the bucket so the player can keep merging toward Watermelon!
                targetItem.SetHighlightState(false, GoldAccentColor);
            }

            int completedOrderNum = RunState.OrderNumber;
            int completedTier = RunState.TargetTier;
            int orderScore = SingleOrderOrbsCore.ComputeSingleOrderScore(completedTier, completedOrderNum);

            RunState.Score += orderScore;
            RunState.OrdersCompleted += 1;

            // Restored rule: every completed order directly grants +1 stackable Bronze Orb!
            SingleOrderOrbsCore.GrantBronzeChargeForCompletedOrder(RunState);

            if (vfxController != null)
            {
                vfxController.PlayDeliveryItemBurst(celebratePos, GoldAccentColor);
                vfxController.PlayOrderCompletedBurst(celebratePos);
            }

            if (soundFX != null)
            {
                soundFX.PlayGoldBurst();
            }

            // Advance order ONLY on completion
            SingleOrderOrbsCore.AdvanceToNextOrder(RunState);

            if (spawnerController != null)
            {
                spawnerController.SetMaxTierReached(RunState.MaxTierReached);
            }

            if (overflowSensor != null)
            {
                overflowSensor.SetGraceSeconds(SingleOrderOrbsCore.GetOverflowGraceSeconds(RunState.OrderNumber));
            }

            if (orderBarUI != null)
            {
                orderBarUI.NotifyBronzeChargeEarned();
                orderBarUI.PlayBravoEffect();
            }

            Phase = GamePhase.Active;
            _activeTransitionCoroutine = null;
            RefreshBoardAndUI(forceUI: true);
        }

        private void ExecuteOrderFail()
        {
            if (RunState == null)
            {
                return;
            }

            RunState.OrdersFailed += 1;

            // Zero penalty on order fail: keep same order, refill drop budget, keep all stored Bronze Charges intact
            SingleOrderOrbsCore.ResetOrderBudgetAfterFail(RunState);

            if (soundFX != null)
            {
                soundFX.PlayBronzeDrop();
            }

            Phase = GamePhase.Active;
            _failSettleRemaining = 0f;

            RefreshBoardAndUI(forceUI: true);
        }

        public void ToggleBronzeSkillMode()
        {
            if (RunState == null)
            {
                return;
            }

            if (Phase == GamePhase.SelectingBronzeTarget)
            {
                if (_bronzeTutorialStep == BronzeTutorialStep.TapFruitOnBoard)
                {
                    return;
                }
                CancelBronzeSkillMode();
                return;
            }

            if (Phase != GamePhase.Active || RunState.BronzeCharges <= 0)
            {
                if (orderBarUI != null)
                {
                    orderBarUI.PulseBronzeButtonDenied();
                }
                return;
            }

            Dictionary<int, int> available = GetAvailableBronzeTargetCounts();
            if (available.Count == 0)
            {
                if (orderBarUI != null)
                {
                    orderBarUI.PulseBronzeButtonDenied();
                }
                return;
            }

            Phase = GamePhase.SelectingBronzeTarget;
            _bronzeFilterTier = 0;
            if (_bronzeTutorialStep == BronzeTutorialStep.TapBronzeButton)
            {
                _bronzeTutorialStep = BronzeTutorialStep.TapFruitOnBoard;
            }

            if (soundFX != null)
            {
                soundFX.PlayClick();
            }

            RefreshBoardAndUI(forceUI: true);
        }

        public void CancelBronzeSkillMode()
        {
            if (Phase != GamePhase.SelectingBronzeTarget || _bronzeTutorialStep == BronzeTutorialStep.TapFruitOnBoard)
            {
                return;
            }

            Phase = GamePhase.Active;
            _bronzeFilterTier = 0;

            if (soundFX != null)
            {
                soundFX.PlayClick();
            }

            RefreshBoardAndUI(forceUI: true);
        }

        public FruitItem GetTutorialSuggestedFruit()
        {
            _boardItems.RemoveAll(item => item == null);
            FruitItem best = null;
            float bestY = float.NegativeInfinity;
            for (int i = 0; i < _boardItems.Count; i++)
            {
                FruitItem item = _boardItems[i];
                if (item == null || item.Kind != BoardItemKind.Fruit || item.IsMerging)
                {
                    continue;
                }
                if (!SingleOrderOrbsCore.IsEligibleBronzeTarget(item.Tier))
                {
                    continue;
                }
                if (_bronzeFilterTier > 0 && item.Tier != _bronzeFilterTier)
                {
                    continue;
                }
                if (best == null || item.transform.position.y > bestY)
                {
                    best = item;
                    bestY = item.transform.position.y;
                }
            }
            return best;
        }

        public void ToggleBronzeFilterTier(int tier)
        {
            if (Phase != GamePhase.SelectingBronzeTarget || !SingleOrderOrbsCore.IsEligibleBronzeTarget(tier))
            {
                return;
            }

            _bronzeFilterTier = _bronzeFilterTier == tier ? 0 : tier;
            if (soundFX != null)
            {
                soundFX.PlayClick();
            }

            RefreshBoardAndUI(forceUI: true);
        }

        public Dictionary<int, int> GetAvailableBronzeTargetCounts()
        {
            BuildBoardSnapshots(_snapshotBuffer);
            return SingleOrderOrbsCore.GetAvailableBronzeTargetCounts(_snapshotBuffer);
        }

        public bool TryDeleteFruitWithBronzeSkill(FruitItem target)
        {
            if (Phase != GamePhase.SelectingBronzeTarget || RunState == null || target == null || target.IsMerging)
            {
                return false;
            }

            OrbsBoardSnapshot snap = new OrbsBoardSnapshot(
                target.GetInstanceID(),
                target.Kind,
                target.ChainId,
                target.Tier,
                target.transform.position.y,
                target.SpawnSequence,
                target.IsEligibleForDelivery,
                target.IsMerging);

            if (!SingleOrderOrbsCore.TryConsumeBronzeChargeForTarget(RunState, snap))
            {
                return false;
            }

            // Complete and persist Hard Spotlight tutorial as soon as the player fires the first throw
            if (_bronzeTutorialStep != BronzeTutorialStep.None)
            {
                _bronzeTutorialStep = BronzeTutorialStep.None;
                _isBronzeTutorialDone = true;
                PlayerPrefs.SetInt(BronzeTutorialDonePrefKey, 1);
                PlayerPrefs.Save();
            }

            // Lock targeted fruit immediately so it cannot merge away mid-flight
            target.MarkConsumedByMerge();
            target.SetHighlightState(true, BurstAccentColor);

            StopActiveTransition();
            Phase = GamePhase.Bursting;
            _bronzeFilterTier = 0;

            if (soundFX != null)
            {
                soundFX.PlayDrop();
            }

            RefreshBoardAndUI(forceUI: true);
            _activeTransitionCoroutine = StartCoroutine(ThrowBronzeOrbRoutine(target));
            return true;
        }

        private IEnumerator ThrowBronzeOrbRoutine(FruitItem target)
        {
            Camera cam = Camera.main;
            Vector3 startPos = orderBarUI != null && cam != null
                ? orderBarUI.GetBronzeButtonWorldPosition(cam)
                : new Vector3(2.1f, -5.5f, -1f);
            startPos.z = -1f;

            Vector3 lastTargetPos = target != null ? target.transform.position : Vector3.zero;
            lastTargetPos.z = -1f;

            float popRadius = 0.55f;
            Color popColor = BronzeAccentColor;
            if (target != null && fruitChain != null && fruitChain.TryGetTier(target.Tier, out ChainTierEntry tierEntry))
            {
                popRadius = tierEntry.radius;
                popColor = tierEntry.tint;
            }

            // Spawn flying Bronze/Grey Orb projectile (pure visual, zero physics collisions)
            GameObject projGo = new GameObject("BronzeThrowOrb");
            _activeThrowProjectile = projGo;
            projGo.transform.position = startPos;
            SpriteRenderer projSr = projGo.AddComponent<SpriteRenderer>();
            projSr.sprite = bronzeOrbProjectileSprite;
            if (projectileSpriteMaterial != null)
            {
                projSr.sharedMaterial = projectileSpriteMaterial;
            }
            projSr.color = Color.white;
            projSr.sortingOrder = 25;

            float baseOrbScale = 0.92f;
            projGo.transform.localScale = new Vector3(baseOrbScale * 0.55f, baseOrbScale * 0.55f, 1f);

            float duration = Mathf.Max(0.18f, bronzeThrowDurationSeconds);
            float dist = Vector3.Distance(startPos, lastTargetPos);
            float arcHeight = Mathf.Clamp(dist * 0.24f, 0.85f, 1.95f);
            float elapsed = 0f;
            bool midTrailSpawned = false;

            while (elapsed < duration)
            {
                elapsed += Time.deltaTime;
                float rawT = Mathf.Clamp01(elapsed / duration);
                // Snappy launch accelerating cleanly into impact
                float t = Mathf.Pow(rawT, 0.90f);

                if (target != null)
                {
                    Vector3 livePos = target.transform.position;
                    lastTargetPos = new Vector3(livePos.x, livePos.y, -1f);
                }

                Vector3 pos = Vector3.Lerp(startPos, lastTargetPos, t);
                pos.y += 4f * arcHeight * t * (1f - t);
                pos.z = -1f;
                projGo.transform.position = pos;
                projGo.transform.Rotate(0f, 0f, -780f * Time.deltaTime);

                float scaleArc = Mathf.Lerp(0.58f, 1.05f, rawT) + Mathf.Sin(rawT * Mathf.PI) * 0.24f;
                projGo.transform.localScale = new Vector3(baseOrbScale * scaleArc, baseOrbScale * scaleArc, 1f);

                if (!midTrailSpawned && rawT >= 0.45f)
                {
                    midTrailSpawned = true;
                    if (vfxController != null)
                    {
                        vfxController.PlayDeliveryItemBurst(pos, BronzeAccentColor);
                    }
                }

                // Anticipation squash right before impact
                if (rawT >= 0.82f && target != null)
                {
                    float sq = Mathf.InverseLerp(0.82f, 1f, rawT);
                    target.transform.localScale *= (1f - sq * 0.04f);
                }

                yield return null;
            }

            if (_activeThrowProjectile != null)
            {
                Destroy(_activeThrowProjectile);
                _activeThrowProjectile = null;
            }

            Vector3 impactPos = new Vector3(lastTargetPos.x, lastTargetPos.y, 0f);
            if (target != null)
            {
                impactPos = target.transform.position;
                RemoveAndDestroyItem(target);
            }

            if (overflowSensor != null)
            {
                overflowSensor.SuppressChecksFor(0.65f);
            }

            if (vfxController != null)
            {
                vfxController.PlayMergeBurst(impactPos, popRadius, popColor);
                vfxController.PlayDeliveryItemBurst(impactPos, BronzeAccentColor);
                vfxController.PlayOrderCompletedBurst(impactPos);
            }

            if (soundFX != null)
            {
                soundFX.PlayGoldBurst();
            }

            // Crisp micro-shake on the wooden crate for tactile smash feel
            if (bucketRootTransform != null)
            {
                if (!_bucketRestPosCaptured)
                {
                    _bucketRestPos = bucketRootTransform.localPosition;
                    _bucketRestPosCaptured = true;
                }

                float shakeDur = 0.12f;
                float shakeElapsed = 0f;
                while (shakeElapsed < shakeDur)
                {
                    shakeElapsed += Time.deltaTime;
                    float damper = 1f - Mathf.Clamp01(shakeElapsed / shakeDur);
                    float ox = Mathf.Sin(shakeElapsed * 95f) * 0.10f * damper;
                    float oy = Mathf.Cos(shakeElapsed * 120f) * 0.07f * damper;
                    bucketRootTransform.localPosition = _bucketRestPos + new Vector3(ox, oy, 0f);
                    yield return null;
                }
                bucketRootTransform.localPosition = _bucketRestPos;
            }

            // Multi-destroy continuous mode: stay in Bronze targeting as long as charges > 0 AND eligible Lv1-5 fruits remain!
            bool canContinueBronze = RunState != null &&
                                     RunState.BronzeCharges > 0 &&
                                     GetAvailableBronzeTargetCounts().Count > 0;
            Phase = canContinueBronze ? GamePhase.SelectingBronzeTarget : GamePhase.Active;
            if (!canContinueBronze)
            {
                _bronzeFilterTier = 0;
            }
            _activeTransitionCoroutine = null;
            RefreshBoardAndUI(forceUI: true);
        }

        private void RefreshBoardAndUI(bool forceUI)
        {
            if (RunState == null)
            {
                return;
            }

            _boardItems.RemoveAll(item => item == null);

            // Auto-cancel Bronze selection (and safely pause tutorial without marking done) if all Lv1-5 fruits disappeared
            if (Phase == GamePhase.SelectingBronzeTarget)
            {
                Dictionary<int, int> counts = GetAvailableBronzeTargetCounts();
                if (counts.Count == 0)
                {
                    Phase = GamePhase.Active;
                    _bronzeFilterTier = 0;
                    if (_bronzeTutorialStep == BronzeTutorialStep.TapFruitOnBoard)
                    {
                        _bronzeTutorialStep = BronzeTutorialStep.None;
                    }
                }
                else if (_bronzeFilterTier > 0 && !counts.ContainsKey(_bronzeFilterTier))
                {
                    _bronzeFilterTier = 0;
                }
            }
            else if (Phase == GamePhase.Active &&
                     !_isBronzeTutorialDone &&
                     _bronzeTutorialStep == BronzeTutorialStep.None &&
                     RunState.BronzeCharges > 0)
            {
                // Auto-trigger Hard Spotlight Tutorial once on the very first Bronze charge earned (only when Lv1-5 target exists!)
                if (GetAvailableBronzeTargetCounts().Count > 0)
                {
                    _bronzeTutorialStep = BronzeTutorialStep.TapBronzeButton;
                    forceUI = true;
                }
            }

            EvaluateBoardFillAndBronzeAlert();

            int goldCount = RunState.GoldOrbsStored;
            int bronzeCount = RunState.BronzeCharges;
            BoardGoldOrbCount = goldCount;
            BoardBronzeOrbCount = bronzeCount;

            bool isSelecting = Phase == GamePhase.SelectingBronzeTarget;
            bool hasFilter = _bronzeFilterTier > 0;
            for (int i = 0; i < _boardItems.Count; i++)
            {
                FruitItem item = _boardItems[i];
                if (item == null) continue;

                if (item.Kind == BoardItemKind.Fruit)
                {
                    bool eligible = SingleOrderOrbsCore.IsEligibleBronzeTarget(item.Tier);
                    bool focused = !hasFilter || item.Tier == _bronzeFilterTier;
                    item.SetBronzeSelectionVisual(isSelecting, eligible, focused, hasFilter);
                }
            }

            if (forceUI || goldCount != _lastGoldCount || bronzeCount != _lastBronzeCount || ShouldAlertBronzeButton != _lastBronzeAlertState)
            {
                _lastGoldCount = goldCount;
                _lastBronzeCount = bronzeCount;
                _lastBronzeAlertState = ShouldAlertBronzeButton;
                if (orderBarUI != null)
                {
                    orderBarUI.RenderOrbsState(this);
                }
            }
        }

        private void EvaluateBoardFillAndBronzeAlert()
        {
            if (RunState == null || Phase == GamePhase.Title || Phase == GamePhase.GameOver)
            {
                BoardFillRatio = 0f;
                ShouldAlertBronzeButton = false;
                return;
            }

            float floorTopY = spawnerController != null ? spawnerController.BucketFloorY : -5.0406f;
            float overflowLineY = overflowSensor != null ? overflowSensor.transform.position.y : 2.35f;

            float highestSettledTopY = float.NegativeInfinity;
            bool hasEligibleBronzeTarget = false;

            _boardItems.RemoveAll(item => item == null);
            for (int i = 0; i < _boardItems.Count; i++)
            {
                FruitItem item = _boardItems[i];
                if (item == null || item.Kind != BoardItemKind.Fruit || item.IsMerging)
                {
                    continue;
                }

                if (SingleOrderOrbsCore.IsEligibleBronzeTarget(item.Tier))
                {
                    hasEligibleBronzeTarget = true;
                }

                // Ignore newly dropped fruits still falling from the spawner so height alerts never false-trigger
                if (!item.HasEnteredBucket || item.Age < 0.65f)
                {
                    continue;
                }
                if (item.Rb != null && item.Rb.linearVelocity.y < -1.2f)
                {
                    continue;
                }

                float radius = 0.35f;
                if (fruitChain != null && fruitChain.TryGetTier(item.Tier, out ChainTierEntry entry))
                {
                    radius = entry.radius;
                }

                float topY = item.transform.position.y + radius;
                if (topY > highestSettledTopY)
                {
                    highestSettledTopY = topY;
                }
            }

            BoardFillRatio = SingleOrderOrbsCore.ComputeBoardHeightFillRatio(highestSettledTopY, floorTopY, overflowLineY);
            ShouldAlertBronzeButton = Phase == GamePhase.Active &&
                                      _bronzeTutorialStep == BronzeTutorialStep.None &&
                                      SingleOrderOrbsCore.ShouldAlertBronzeSkill(BoardFillRatio, RunState.BronzeCharges, hasEligibleBronzeTarget);
        }

        private void BuildBoardSnapshots(List<OrbsBoardSnapshot> output)
        {
            output.Clear();
            _boardItems.RemoveAll(item => item == null);
            for (int i = 0; i < _boardItems.Count; i++)
            {
                FruitItem item = _boardItems[i];
                output.Add(new OrbsBoardSnapshot(
                    item.GetInstanceID(),
                    item.Kind,
                    item.ChainId,
                    item.Tier,
                    item.transform.position.y,
                    item.SpawnSequence,
                    item.IsEligibleForDelivery,
                    item.IsMerging));
            }
        }

        private FruitItem FindBoardItemById(int instanceId)
        {
            for (int i = 0; i < _boardItems.Count; i++)
            {
                FruitItem item = _boardItems[i];
                if (item != null && item.GetInstanceID() == instanceId)
                {
                    return item;
                }
            }

            return null;
        }

        private void StopActiveTransition()
        {
            if (_activeTransitionCoroutine != null)
            {
                StopCoroutine(_activeTransitionCoroutine);
                _activeTransitionCoroutine = null;
            }

            if (_activeThrowProjectile != null)
            {
                Destroy(_activeThrowProjectile);
                _activeThrowProjectile = null;
            }

            if (bucketRootTransform != null && _bucketRestPosCaptured)
            {
                bucketRootTransform.localPosition = _bucketRestPos;
            }
        }

        private void ShowTemporaryHint(string hint, float durationSeconds)
        {
            if (orderBarUI != null)
            {
                orderBarUI.SetStatusHint(hint);
            }

            _statusHintClearTime = string.IsNullOrEmpty(hint) ? -1f : Time.time + Mathf.Max(0.4f, durationSeconds);
        }

        private void ShowCallout(string title, string subtitle, Color accent)
        {
            if (orderBarUI != null)
            {
                orderBarUI.ShowCenterCallout(title, subtitle, accent);
            }
        }

        private void LoadBestRecord()
        {
            string rawJson = PlayerPrefs.GetString(BestRecordPrefKey, string.Empty);
            if (!string.IsNullOrEmpty(rawJson))
            {
                try
                {
                    OrbsBestRecord loaded = JsonUtility.FromJson<OrbsBestRecord>(rawJson);
                    BestRecord = SingleOrderOrbsCore.SanitizeBestRecord(loaded);
                }
                catch
                {
                    BestRecord = new OrbsBestRecord();
                }
            }
            else
            {
                BestRecord = new OrbsBestRecord();
            }
        }

        private void SaveBestRecord()
        {
            if (BestRecord == null)
            {
                return;
            }

            string json = JsonUtility.ToJson(BestRecord);
            PlayerPrefs.SetString(BestRecordPrefKey, json);
            PlayerPrefs.Save();
        }

        private void ClearBoardItems()
        {
            for (int i = _boardItems.Count - 1; i >= 0; i--)
            {
                if (_boardItems[i] != null)
                {
                    Destroy(_boardItems[i].gameObject);
                }
            }

            _boardItems.Clear();
            BoardGoldOrbCount = 0;
            BoardBronzeOrbCount = 0;
        }

        private void RemoveAndDestroyItem(FruitItem item)
        {
            _boardItems.Remove(item);
            if (item != null)
            {
                item.MarkConsumedByMerge();
                Destroy(item.gameObject);
            }
        }
    }
}
