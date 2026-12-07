using System.Collections.Generic;
using SuikaDelivery.Core;
using SuikaDelivery.Data;
using SuikaDelivery.Gameplay;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace SuikaDelivery.UI
{
    public class OrderBarUI : MonoBehaviour
    {
        [Header("Core Links")]
        [SerializeField] private GameStateManager gameStateManager;
        [SerializeField] private SpawnerController spawnerController;
        [SerializeField] private Sprite fallbackCircleSprite;

        [Header("HUD Root")]
        [SerializeField] private GameObject hudRoot;

        [Header("Top Utility Strip")]
        [SerializeField] private TMP_Text scoreText;
        [SerializeField] private TMP_Text bestScoreText;
        [SerializeField] private Button restartButton;
        [SerializeField] private Button muteButton;
        [SerializeField] private Image muteButtonImage;
        [SerializeField] private Sprite soundOnSprite;
        [SerializeField] private Sprite soundOffSprite;

        [Header("Delivery Truck Track & Order Station")]
        [SerializeField] private RectTransform truckTrackArea;
        [SerializeField] private RectTransform truckRect;
        [SerializeField] private Sprite stepDotSpentSprite;
        [SerializeField] private Sprite stepDotActiveSprite;
        [SerializeField] private Sprite stepDotDangerSprite;
        [SerializeField] private List<Image> rhythmPips = new List<Image>();
        [SerializeField] private Image singleOrderCardBg;
        [SerializeField] private Image singleOrderIcon;

        [Header("Next Fruit, Evolution Bar & Bronze Skill")]
        [SerializeField] private Image nextPreviewIcon;
        [SerializeField] private Image burstCardBg;
        [SerializeField] private Sprite goldOrbSocketSprite;
        [SerializeField] private Sprite evoSlotLockedSprite;
        [SerializeField] private Sprite evoSlotUnlockedSprite;
        [SerializeField] private List<Image> burstDots = new List<Image>();
        [SerializeField] private List<Image> evolutionSlotBgs = new List<Image>();
        [SerializeField] private List<Image> evolutionFruitIcons = new List<Image>();
        [SerializeField] private List<Image> evolutionQuestionIcons = new List<Image>();
        [SerializeField] private List<Image> evolutionTargetRings = new List<Image>();
        [SerializeField] private Button bronzeSkillButton;
        [SerializeField] private Image bronzeSkillIcon;
        [SerializeField] private Image bronzeSkillActiveRing;
        [SerializeField] private Image bronzeSkillBadgeBg;
        [SerializeField] private TMP_Text bronzeSkillCountText;
        [SerializeField] private List<Image> bronzeChargeDots = new List<Image>();
        [SerializeField] private GameObject bronzeHintBar;
        [SerializeField] private GameObject bronzeExitHintTile;
        [SerializeField] private Button bronzeCancelButton;
        [SerializeField] private List<Button> bronzeHintButtons = new List<Button>();
        [SerializeField] private List<Image> bronzeHintIcons = new List<Image>();
        [SerializeField] private List<Image> bronzeHintHighlights = new List<Image>();
        [SerializeField] private List<TMP_Text> bronzeHintCountTexts = new List<TMP_Text>();

        [Header("Order Completion Bravo Effect")]
        [SerializeField] private RectTransform bravoBannerRect;
        [SerializeField] private CanvasGroup bravoCanvasGroup;

        [Header("Zero-Text Bronze Hard Spotlight Tutorial")]
        [SerializeField] private GameObject bronzeTutorialDimmer;
        [SerializeField] private Canvas bronzeButtonSpotlightCanvas;
        [SerializeField] private RectTransform bronzeTutorialOverlayRoot;
        [SerializeField] private RectTransform bronzeTutorialPointer;
        [SerializeField] private List<RectTransform> bronzeTutorialArcDots = new List<RectTransform>();

        [Header("Start Title Overlay")]
        [SerializeField] private GameObject startPanel;
        [SerializeField] private CanvasGroup startCanvasGroup;
        [SerializeField] private RectTransform startLogoRect;
        [SerializeField] private RectTransform startHeroTruckRect;
        [SerializeField] private RectTransform startPlayButtonRect;
        [SerializeField] private Button startMuteButton;
        [SerializeField] private Image startMuteButtonImage;
        [SerializeField] private List<RectTransform> startSparkleRects = new List<RectTransform>();
        [SerializeField] private Button startPlayButton;

        [Header("Game-Over Summary Overlay")]
        [SerializeField] private GameObject endPanel;
        [SerializeField] private TMP_Text endTitleText;
        [SerializeField] private TMP_Text endRankCountsText;
        [SerializeField] private TMP_Text endStatsText;
        [SerializeField] private Button endRestartButton;

        private static readonly Color PipGoldFlashColor = new Color(0.96f, 0.77f, 0.28f, 1f);
        private static readonly Color StationWinTint = new Color(1.0f, 0.96f, 0.72f, 1f);
        private static readonly Color StationFailTint = new Color(1.0f, 0.80f, 0.76f, 1f);
        private static readonly Color TrayNearBurstTint = new Color(1.0f, 0.97f, 0.84f, 1f);

        private float _truckNormX = TruckStartNormX;
        private float _truckTargetNormX = TruckStartNormX;
        private int _lastOrderNumber = -1;
        private int _lastStepsTaken = -1;
        private bool _isDangerSteps;
        private bool _isNearBurst;
        public const string BronzeFullHintShownPrefKey = "suika_bronze_full_hint_v1";

        private static readonly Color LockedSilhouetteColor = new Color(0.20f, 0.11f, 0.06f, 0.86f);
        private static readonly Color BadgeNormalBgColor = new Color(0.29f, 0.17f, 0.09f, 1f);
        private static readonly Color BadgeFullBgColor = new Color(0.88f, 0.35f, 0.11f, 1f);
        private static readonly Color ChargeDotFilledColor = new Color(1.00f, 0.80f, 0.22f, 1f);
        private static readonly Color ChargeDotFullColor = new Color(1.00f, 0.52f, 0.18f, 1f);
        private static readonly Color ChargeDotEmptyColor = new Color(0.42f, 0.28f, 0.16f, 0.42f);

        private bool _isCompletingOrder;
        private bool _isFailingOrder;
        private bool _hasBronzeChargeReady;
        private bool _isBronzeAtMaxCap;
        private bool _isBronzeAlertBlinking;
        private bool _isSelectingBronzeTarget;
        private BronzeTutorialStep _activeTutorialStep = BronzeTutorialStep.None;
        private float _bronzeEarnedPopTimer;
        private float _bronzeFullCapBounceTimer;
        private float _bronzeFullSoftHintTimer;
        private float _bronzeDeniedShakeTimer;
        private float _bravoTimer;
        private Vector2 _bravoBasePos;
        private bool _bravoBaseCaptured;
        private Vector2 _bronzeBtnBasePos;
        private bool _bronzeBtnBaseCaptured;
        private bool _isFadingOutStart;
        private float _startFadeElapsed;
        private float _startIntroElapsed;
        private Vector2 _heroBaseAnchoredPos;
        private bool _heroBaseCaptured;
        private Vector2[] _sparkleBasePos;

        private const float StartFadeOutDuration = 0.26f;
        private const float TruckStartNormX = 0.05f;
        private const float DotStartNormX = 0.14f;
        private const float DotEndNormX = 0.90f;
        private const float TruckEndNormX = 0.98f;
        private const float TruckBaseAnchorY = 0.50f;

        private void Awake()
        {
            if (restartButton != null)
            {
                restartButton.onClick.AddListener(() => gameStateManager?.StartNewRun());
            }

            if (muteButton != null)
            {
                muteButton.onClick.AddListener(() => gameStateManager?.ToggleMute());
            }

            if (startMuteButton != null)
            {
                startMuteButton.onClick.AddListener(() => gameStateManager?.ToggleMute());
            }

            if (startPlayButton != null)
            {
                startPlayButton.onClick.AddListener(() => gameStateManager?.StartNewRun());
            }

            CaptureStartAnimationBaselines();

            if (endRestartButton != null)
            {
                endRestartButton.onClick.AddListener(() => gameStateManager?.StartNewRun());
            }

            if (bronzeSkillButton != null)
            {
                bronzeSkillButton.onClick.AddListener(() => gameStateManager?.ToggleBronzeSkillMode());
                RectTransform brt = bronzeSkillButton.GetComponent<RectTransform>();
                if (brt != null)
                {
                    _bronzeBtnBasePos = brt.anchoredPosition;
                    _bronzeBtnBaseCaptured = true;
                }
            }

            if (bronzeCancelButton != null)
            {
                bronzeCancelButton.onClick.AddListener(() => gameStateManager?.CancelBronzeSkillMode());
            }

            for (int i = 0; i < bronzeHintButtons.Count; i++)
            {
                Button btn = bronzeHintButtons[i];
                if (btn == null) continue;
                int tier = SingleOrderOrbsCore.BronzeSkillMinTier + i;
                btn.onClick.AddListener(() => gameStateManager?.ToggleBronzeFilterTier(tier));
            }
        }

        private void Update()
        {
            float dt = Time.unscaledDeltaTime;

            UpdateStartScreenMotion(dt);

            // Smooth truck progress & wheel-bounce along road
            if (truckRect != null)
            {
                float diff = _truckTargetNormX - _truckNormX;
                bool moving = Mathf.Abs(diff) > 0.002f;
                if (moving)
                {
                    _truckNormX = Mathf.Lerp(_truckNormX, _truckTargetNormX, Mathf.Min(1f, dt * 11f));
                    if (Mathf.Abs(_truckTargetNormX - _truckNormX) <= 0.002f)
                    {
                        _truckNormX = _truckTargetNormX;
                    }
                }

                float bounceY = moving ? Mathf.Abs(Mathf.Sin(Time.unscaledTime * 24f)) * 7f : 0f;
                truckRect.anchorMin = new Vector2(_truckNormX, TruckBaseAnchorY);
                truckRect.anchorMax = new Vector2(_truckNormX, TruckBaseAnchorY);
                truckRect.anchoredPosition = new Vector2(0f, bounceY);

                float tiltZ = _isDangerSteps && !moving
                    ? Mathf.Sin(Time.unscaledTime * 11f) * 3.8f
                    : (moving ? Mathf.Sin(Time.unscaledTime * 24f) * 3.2f : 0f);
                truckRect.localRotation = Quaternion.Euler(0f, 0f, tiltZ);
            }

            // Order station pulse on win / subtle shake on fail
            if (singleOrderCardBg != null)
            {
                RectTransform st = singleOrderCardBg.rectTransform;
                if (_isCompletingOrder)
                {
                    float s = 1.05f + Mathf.Sin(Time.unscaledTime * 14f) * 0.04f;
                    st.localScale = new Vector3(s, s, 1f);
                }
                else if (_isFailingOrder)
                {
                    float s = 1.0f + Mathf.Sin(Time.unscaledTime * 20f) * 0.025f;
                    st.localScale = new Vector3(s, s, 1f);
                }
                else if ((st.localScale - Vector3.one).sqrMagnitude > 0.0001f)
                {
                    st.localScale = Vector3.Lerp(st.localScale, Vector3.one, dt * 12f);
                }
            }

            // Near-burst gentle golden socket pulse (5/6 Gold Orbs ready)
            if (_isNearBurst)
            {
                float s = 1f + Mathf.Sin(Time.unscaledTime * 9f) * 0.07f;
                Vector3 sc = new Vector3(s, s, 1f);
                for (int i = 0; i < burstDots.Count; i++)
                {
                    if (burstDots[i] != null && burstDots[i].enabled)
                    {
                        burstDots[i].rectTransform.localScale = sc;
                    }
                }
            }

            UpdateBronzeSkillButtonVisuals(dt);
            UpdateBronzeTutorialVisuals();
            UpdateBravoEffect(dt);
        }

        public void SetHudVisible(bool visible)
        {
            if (hudRoot != null)
            {
                hudRoot.SetActive(visible);
            }
        }

        public void SetStartPanelVisible(bool visible)
        {
            if (startPanel == null)
            {
                return;
            }

            if (visible)
            {
                _isFadingOutStart = false;
                _startFadeElapsed = 0f;
                _startIntroElapsed = 0f;
                startPanel.SetActive(true);
                startPanel.transform.localScale = Vector3.one;
                if (startCanvasGroup != null)
                {
                    startCanvasGroup.alpha = 1f;
                    startCanvasGroup.interactable = true;
                    startCanvasGroup.blocksRaycasts = true;
                }
                return;
            }

            if (!startPanel.activeSelf)
            {
                _isFadingOutStart = false;
                return;
            }

            if (startCanvasGroup != null)
            {
                _isFadingOutStart = true;
                _startFadeElapsed = 0f;
                startCanvasGroup.interactable = false;
                startCanvasGroup.blocksRaycasts = false;
            }
            else
            {
                startPanel.SetActive(false);
            }
        }

        public void ShowStartPanel(OrbsBestRecord bestRecord)
        {
            SetStartPanelVisible(true);

            if (gameStateManager != null && gameStateManager.SoundFX != null)
            {
                RefreshMuteVisual(gameStateManager.SoundFX.IsMuted);
            }
        }

        public void NotifyBronzeChargeEarned(bool reachedMaxCap = false)
        {
            _bronzeEarnedPopTimer = 0.55f;
            if (reachedMaxCap)
            {
                TriggerFirstFullCapSoftHintIfNeeded();
            }
        }

        public void NotifyBronzeAlreadyFullCap()
        {
            _bronzeFullCapBounceTimer = 0.48f;
            TriggerFirstFullCapSoftHintIfNeeded();
        }

        public void PlayBravoEffect()
        {
            if (bravoBannerRect == null)
            {
                return;
            }

            if (!_bravoBaseCaptured)
            {
                _bravoBasePos = bravoBannerRect.anchoredPosition;
                _bravoBaseCaptured = true;
            }

            _bravoTimer = 0.96f;
            bravoBannerRect.gameObject.SetActive(true);
            bravoBannerRect.anchoredPosition = _bravoBasePos;
            bravoBannerRect.localScale = new Vector3(0.35f, 0.35f, 1f);
            bravoBannerRect.localRotation = Quaternion.Euler(0f, 0f, -5f);
            if (bravoCanvasGroup != null)
            {
                bravoCanvasGroup.alpha = 0f;
            }
        }

        private void TriggerFirstFullCapSoftHintIfNeeded()
        {
            if (PlayerPrefs.GetInt(BronzeFullHintShownPrefKey, 0) == 1)
            {
                return;
            }

            PlayerPrefs.SetInt(BronzeFullHintShownPrefKey, 1);
            PlayerPrefs.Save();
            _bronzeFullSoftHintTimer = 3.0f;
            if (bronzeTutorialOverlayRoot != null)
            {
                bronzeTutorialOverlayRoot.gameObject.SetActive(true);
            }
        }

        public void PulseBronzeButtonDenied()
        {
            _bronzeDeniedShakeTimer = 0.30f;
        }

        public Vector3 GetBronzeButtonWorldPosition(Camera cam)
        {
            if (cam == null || bronzeSkillButton == null)
            {
                return new Vector3(2.1f, -5.5f, -1f);
            }

            Vector2 screenPos = RectTransformUtility.WorldToScreenPoint(null, bronzeSkillButton.transform.position);
            Vector3 world = cam.ScreenToWorldPoint(new Vector3(screenPos.x, screenPos.y, -cam.transform.position.z));
            world.z = -1f;
            return world;
        }

        public void SetEndPanelVisible(bool visible)
        {
            if (endPanel != null)
            {
                endPanel.SetActive(visible);
            }
        }

        // Kept as no-op API for GameStateManager compatibility (zero-text HUD shows no text toast)
        public void SetStatusHint(string hint)
        {
        }

        // Kept as no-op API for GameStateManager compatibility (zero-text HUD uses VFX & station animation instead of text banners)
        public void ShowCenterCallout(string title, string subtitle, Color accentColor)
        {
        }

        public void RefreshMuteVisual(bool isMuted)
        {
            if (soundOnSprite == null || soundOffSprite == null)
            {
                return;
            }

            Sprite targetSprite = isMuted ? soundOffSprite : soundOnSprite;
            if (muteButtonImage != null)
            {
                muteButtonImage.sprite = targetSprite;
            }
            if (startMuteButtonImage != null)
            {
                startMuteButtonImage.sprite = targetSprite;
            }
        }

        private void CaptureStartAnimationBaselines()
        {
            if (!_heroBaseCaptured && startHeroTruckRect != null)
            {
                _heroBaseAnchoredPos = startHeroTruckRect.anchoredPosition;
                _heroBaseCaptured = true;
            }

            if (startSparkleRects != null && startSparkleRects.Count > 0)
            {
                _sparkleBasePos = new Vector2[startSparkleRects.Count];
                for (int i = 0; i < startSparkleRects.Count; i++)
                {
                    if (startSparkleRects[i] != null)
                    {
                        _sparkleBasePos[i] = startSparkleRects[i].anchoredPosition;
                    }
                }
            }
        }

        private void UpdateStartScreenMotion(float dt)
        {
            if (startPanel == null || !startPanel.activeSelf)
            {
                return;
            }

            float t = Time.unscaledTime;
            _startIntroElapsed += dt;

            // Gentle pop-in settle on title screen open (first 0.35s)
            float introT = Mathf.Clamp01(_startIntroElapsed / 0.35f);
            float introEase = 1f - Mathf.Pow(1f - introT, 3f);

            // 1. Playful breathing & gentle sway on FRUIT DROP logo
            if (startLogoRect != null)
            {
                float breath = 1f + Mathf.Sin(t * 2.3f) * 0.024f;
                float introScale = Mathf.Lerp(0.86f, 1f, introEase);
                float s = breath * introScale;
                startLogoRect.localScale = new Vector3(s, s, 1f);
                startLogoRect.localRotation = Quaternion.Euler(0f, 0f, Mathf.Sin(t * 1.45f) * 1.6f);
            }

            // 2. Joyful uphill chug bounce & subtle squash-stretch on the hero delivery truck
            if (startHeroTruckRect != null)
            {
                if (!_heroBaseCaptured)
                {
                    _heroBaseAnchoredPos = startHeroTruckRect.anchoredPosition;
                    _heroBaseCaptured = true;
                }

                float chug = Mathf.Abs(Mathf.Sin(t * 5.0f));
                float bounceY = chug * 9.5f;
                float swayX = Mathf.Sin(t * 2.5f) * 4.5f;
                startHeroTruckRect.anchoredPosition = _heroBaseAnchoredPos + new Vector2(swayX, bounceY);
                startHeroTruckRect.localRotation = Quaternion.Euler(0f, 0f, Mathf.Sin(t * 5.0f) * 1.35f);

                float stretch = (chug - 0.5f) * 0.022f;
                float heroIntro = Mathf.Lerp(0.92f, 1f, introEase);
                startHeroTruckRect.localScale = new Vector3((1f - stretch * 0.6f) * heroIntro, (1f + stretch) * heroIntro, 1f);
            }

            // 3. Inviting warm heartbeat pulse on PLAY button
            if (startPlayButtonRect != null && !_isFadingOutStart)
            {
                float pulse = 1f + Mathf.Sin(t * 3.1f) * 0.036f;
                startPlayButtonRect.localScale = new Vector3(pulse, pulse, 1f);
            }

            // 4. Floating twinkling star sparkles in the sunlit sky
            if (startSparkleRects != null && startSparkleRects.Count > 0)
            {
                if (_sparkleBasePos == null || _sparkleBasePos.Length != startSparkleRects.Count)
                {
                    CaptureStartAnimationBaselines();
                }

                for (int i = 0; i < startSparkleRects.Count; i++)
                {
                    RectTransform sp = startSparkleRects[i];
                    if (sp == null) continue;

                    float phase = t * (1.7f + i * 0.35f) + i * 1.6f;
                    float bobY = Mathf.Sin(phase) * 12f;
                    float driftX = Mathf.Cos(phase * 0.7f) * 7f;
                    sp.anchoredPosition = _sparkleBasePos[i] + new Vector2(driftX, bobY);

                    float twinkle = 0.72f + 0.34f * (0.5f + 0.5f * Mathf.Sin(phase * 1.4f));
                    sp.localScale = new Vector3(twinkle, twinkle, 1f);
                    sp.localRotation = Quaternion.Euler(0f, 0f, Mathf.Sin(phase * 0.6f) * 16f);
                }
            }

            // 5. Silky fade + gentle zoom-out when transitioning into gameplay
            if (_isFadingOutStart && startCanvasGroup != null)
            {
                _startFadeElapsed += dt;
                float u = Mathf.Clamp01(_startFadeElapsed / StartFadeOutDuration);
                float smooth = u * u * (3f - 2f * u);
                startCanvasGroup.alpha = 1f - smooth;
                float zoom = Mathf.Lerp(1f, 1.045f, smooth);
                startPanel.transform.localScale = new Vector3(zoom, zoom, 1f);

                if (u >= 1f)
                {
                    _isFadingOutStart = false;
                    startPanel.SetActive(false);
                    startPanel.transform.localScale = Vector3.one;
                    startCanvasGroup.alpha = 1f;
                }
            }
        }

        public void RenderOrbsState(GameStateManager manager)
        {
            if (manager == null || manager.RunState == null)
            {
                return;
            }

            OrbsRunState state = manager.RunState;
            OrbsBestRecord best = SingleOrderOrbsCore.SanitizeBestRecord(manager.BestRecord);
            int goldCount = manager.BoardGoldOrbCount;

            int displayedBest = Mathf.Max(best.bestScore, state.Score);
            if (scoreText != null) scoreText.text = $"{state.Score:N0}";
            if (bestScoreText != null) bestScoreText.text = $"{displayedBest:N0}";
            RefreshMuteVisual(manager.SoundFX != null && manager.SoundFX.IsMuted);

            RenderOrderStation(manager.FruitChain, state, manager.Phase);
            RenderTruckTrack(state, manager.Phase);
            RenderEvolutionBar(manager.FruitChain, state);
            RenderBronzeSkillUI(manager);
            RefreshSpawnerControls(spawnerController);
        }

        public void RefreshSpawnerControls(SpawnerController spawner)
        {
            if (spawner == null)
            {
                return;
            }

            bool hasNext = spawner.TryGetNextPreview(out Sprite nextIcon, out Color nextTint, out _);
            if (nextPreviewIcon != null)
            {
                nextPreviewIcon.enabled = hasNext;
                nextPreviewIcon.sprite = nextIcon;
                nextPreviewIcon.color = nextTint;
                nextPreviewIcon.preserveAspect = true;
            }
        }

        public void RenderGameOverOverlay(GameStateManager manager)
        {
            if (endPanel == null || manager == null || manager.RunState == null)
            {
                return;
            }

            OrbsRunState state = manager.RunState;
            OrbsBestRecord best = SingleOrderOrbsCore.SanitizeBestRecord(manager.BestRecord);
            endPanel.SetActive(true);

            if (endTitleText != null)
            {
                endTitleText.text = manager.IsNewBestScore
                    ? "NEW BEST!"
                    : "GAME OVER";
                endTitleText.color = manager.IsNewBestScore
                    ? new Color(0.85f, 0.50f, 0.08f, 1f)
                    : new Color(0.45f, 0.29f, 0.18f, 1f);
            }

            if (endRankCountsText != null)
            {
                endRankCountsText.text = $"{state.Score:N0}";
            }

            if (endStatsText != null)
            {
                endStatsText.text = $"{best.bestScore:N0}";
            }
        }

        private void RenderOrderStation(ChainConfigSO chain, OrbsRunState state, GamePhase phase)
        {
            Sprite icon = fallbackCircleSprite;
            Color tint = Color.white;

            if (chain != null && chain.TryGetTier(state.TargetTier, out ChainTierEntry entry))
            {
                Sprite crayonIcon = entry.GetIconSprite();
                if (crayonIcon != null)
                {
                    icon = crayonIcon;
                    tint = Color.white;
                }
                else
                {
                    icon = fallbackCircleSprite;
                    tint = entry.tint;
                }
            }

            _isCompletingOrder = phase == GamePhase.Completing;
            _isFailingOrder = phase == GamePhase.SettlingFail;

            if (singleOrderCardBg != null)
            {
                singleOrderCardBg.color = _isCompletingOrder
                    ? StationWinTint
                    : (_isFailingOrder ? StationFailTint : Color.white);
            }

            if (singleOrderIcon != null)
            {
                singleOrderIcon.sprite = icon;
                singleOrderIcon.color = tint;
                singleOrderIcon.preserveAspect = true;
            }
        }

        private void RenderTruckTrack(OrbsRunState state, GamePhase phase)
        {
            bool isGoldFlash = phase == GamePhase.Completing || phase == GamePhase.Bursting;
            int totalSteps = Mathf.Max(1, state.DropsTotalInOrder);
            int dropsLeft = Mathf.Clamp(state.DropsLeftInOrder, 0, totalSteps);
            int stepsTaken = totalSteps - dropsLeft;
            _isDangerSteps = dropsLeft > 0 && dropsLeft <= 2 && !isGoldFlash;

            float dotSize = totalSteps <= 8 ? 30f : (totalSteps <= 10 ? 26f : 22f);
            for (int i = 0; i < rhythmPips.Count; i++)
            {
                Image pip = rhythmPips[i];
                if (pip == null) continue;

                bool inBudget = i < totalSteps;
                pip.gameObject.SetActive(inBudget);
                if (!inBudget) continue;

                float normX = totalSteps == 1
                    ? 0.55f
                    : Mathf.Lerp(DotStartNormX, DotEndNormX, (float)i / (totalSteps - 1));
                RectTransform prt = pip.rectTransform;
                prt.anchorMin = new Vector2(normX, 0.25f);
                prt.anchorMax = new Vector2(normX, 0.25f);
                prt.sizeDelta = new Vector2(dotSize, dotSize);
                prt.anchoredPosition = Vector2.zero;

                bool isSpent = i < stepsTaken;
                bool isDangerSlot = i >= totalSteps - 2;
                if (isGoldFlash && stepDotActiveSprite != null)
                {
                    pip.sprite = stepDotActiveSprite;
                    pip.color = PipGoldFlashColor;
                }
                else if (isSpent && stepDotSpentSprite != null)
                {
                    pip.sprite = stepDotSpentSprite;
                    pip.color = Color.white;
                }
                else if (isDangerSlot && stepDotDangerSprite != null)
                {
                    pip.sprite = stepDotDangerSprite;
                    pip.color = Color.white;
                }
                else if (stepDotActiveSprite != null)
                {
                    pip.sprite = stepDotActiveSprite;
                    pip.color = Color.white;
                }
            }

            if (truckRect == null)
            {
                return;
            }

            // Left -> Right: 0 drops taken = Start; each drop = dot (stepsTaken - 1);
            // last step (dropsLeft == 0) = touches Order Station on the right.
            float targetX;
            if (stepsTaken <= 0)
            {
                targetX = TruckStartNormX;
            }
            else if (stepsTaken >= totalSteps)
            {
                targetX = TruckEndNormX;
            }
            else
            {
                targetX = totalSteps == 1
                    ? TruckEndNormX
                    : Mathf.Lerp(DotStartNormX, DotEndNormX, (float)(stepsTaken - 1) / (totalSteps - 1));
            }

            _truckTargetNormX = targetX;

            // Snap cleanly back to start on new order, order fail refill, or restart (never drive backwards!)
            bool shouldSnap = _lastOrderNumber != state.OrderNumber || stepsTaken < _lastStepsTaken;
            _lastOrderNumber = state.OrderNumber;
            _lastStepsTaken = stepsTaken;

            if (shouldSnap)
            {
                _truckNormX = targetX;
                truckRect.anchorMin = new Vector2(_truckNormX, TruckBaseAnchorY);
                truckRect.anchorMax = new Vector2(_truckNormX, TruckBaseAnchorY);
                truckRect.anchoredPosition = Vector2.zero;
                truckRect.localRotation = Quaternion.identity;
            }
        }

        private void RenderEvolutionBar(ChainConfigSO chain, OrbsRunState state)
        {
            if (evolutionFruitIcons == null || evolutionFruitIcons.Count == 0 || state == null)
            {
                return;
            }

            int unlockedFloor = Mathf.Max(4, state.MaxTierReached);
            int targetTier = state.TargetTier;

            for (int i = 0; i < evolutionFruitIcons.Count; i++)
            {
                Image iconImg = evolutionFruitIcons[i];
                if (iconImg == null) continue;

                int tier = i + 1;
                Sprite sprite = fallbackCircleSprite;
                Color baseTint = Color.white;

                if (chain != null && chain.TryGetTier(tier, out ChainTierEntry entry))
                {
                    Sprite crayonSprite = entry.GetIconSprite();
                    if (crayonSprite != null)
                    {
                        sprite = crayonSprite;
                        baseTint = Color.white;
                    }
                    else
                    {
                        baseTint = entry.tint;
                    }
                }

                bool isTarget = tier == targetTier;
                bool isUnlocked = tier <= unlockedFloor;

                if (i < evolutionSlotBgs.Count && evolutionSlotBgs[i] != null)
                {
                    Image bgImg = evolutionSlotBgs[i];
                    Sprite bgSprite = isUnlocked ? evoSlotUnlockedSprite : evoSlotLockedSprite;
                    if (bgSprite != null)
                    {
                        bgImg.sprite = bgSprite;
                        bgImg.color = Color.white;
                    }
                }

                iconImg.sprite = sprite;
                iconImg.preserveAspect = true;
                iconImg.color = isUnlocked ? baseTint : LockedSilhouetteColor;

                if (i < evolutionQuestionIcons.Count && evolutionQuestionIcons[i] != null)
                {
                    evolutionQuestionIcons[i].enabled = !isUnlocked;
                }

                if (i < evolutionTargetRings.Count && evolutionTargetRings[i] != null)
                {
                    evolutionTargetRings[i].enabled = isTarget;
                }
            }
        }

        private void RenderBronzeSkillUI(GameStateManager manager)
        {
            if (manager == null || manager.RunState == null)
            {
                return;
            }

            int charges = manager.BronzeCharges;
            bool isSelecting = manager.IsSelectingBronzeTarget;
            int filterTier = manager.BronzeFilterTier;
            BronzeTutorialStep tutStep = manager.BronzeTutorial;

            _hasBronzeChargeReady = charges > 0;
            _isBronzeAtMaxCap = false;
            _isBronzeAlertBlinking = manager.ShouldAlertBronzeButton;
            _isSelectingBronzeTarget = isSelecting;
            _activeTutorialStep = tutStep;
            _bronzeFullSoftHintTimer = 0f;

            if (bronzeTutorialDimmer != null)
            {
                bronzeTutorialDimmer.SetActive(tutStep == BronzeTutorialStep.TapBronzeButton);
            }

            if (bronzeTutorialOverlayRoot != null)
            {
                bronzeTutorialOverlayRoot.gameObject.SetActive(tutStep != BronzeTutorialStep.None);
            }

            if (bronzeCancelButton != null)
            {
                bronzeCancelButton.gameObject.SetActive(tutStep != BronzeTutorialStep.TapFruitOnBoard);
            }

            if (bronzeExitHintTile != null)
            {
                bronzeExitHintTile.SetActive(isSelecting && tutStep != BronzeTutorialStep.TapFruitOnBoard);
            }

            // Always keep Bronze/Iron Orb icon 100% opaque & visible even at x0!
            if (bronzeSkillIcon != null)
            {
                bronzeSkillIcon.enabled = true;
                bronzeSkillIcon.color = charges > 0
                    ? Color.white
                    : new Color(0.72f, 0.70f, 0.68f, 1.00f);
            }

            if (bronzeSkillActiveRing != null)
            {
                bool showRing = isSelecting || _isBronzeAlertBlinking || tutStep == BronzeTutorialStep.TapBronzeButton;
                bronzeSkillActiveRing.enabled = showRing;
                bronzeSkillActiveRing.color = new Color(1.00f, 0.80f, 0.25f, 1.00f);
            }

            if (bronzeSkillBadgeBg != null)
            {
                bronzeSkillBadgeBg.color = BadgeNormalBgColor;
            }

            if (bronzeSkillCountText != null)
            {
                bronzeSkillCountText.text = $"x{charges}";
                bronzeSkillCountText.color = charges > 0
                    ? new Color(1f, 0.96f, 0.72f, 1f)
                    : new Color(0.86f, 0.80f, 0.72f, 0.88f);
            }

            if (bronzeHintBar == null)
            {
                return;
            }

            bronzeHintBar.SetActive(isSelecting && tutStep != BronzeTutorialStep.TapFruitOnBoard);
            if (!isSelecting || tutStep == BronzeTutorialStep.TapFruitOnBoard)
            {
                return;
            }

            Dictionary<int, int> counts = manager.GetAvailableBronzeTargetCounts();
            ChainConfigSO chain = manager.FruitChain;

            for (int i = 0; i < bronzeHintButtons.Count; i++)
            {
                Button btn = bronzeHintButtons[i];
                if (btn == null) continue;

                int tier = SingleOrderOrbsCore.BronzeSkillMinTier + i;
                bool existsOnBoard = counts.TryGetValue(tier, out int count) && count > 0;
                btn.gameObject.SetActive(existsOnBoard);
                if (!existsOnBoard) continue;

                bool isFocused = filterTier == tier;
                bool anyFilter = filterTier > 0;

                if (i < bronzeHintIcons.Count && bronzeHintIcons[i] != null)
                {
                    Image iconImg = bronzeHintIcons[i];
                    Sprite iconSprite = fallbackCircleSprite;
                    Color iconColor = Color.white;
                    if (chain != null && chain.TryGetTier(tier, out ChainTierEntry entry))
                    {
                        Sprite crayonSprite = entry.GetIconSprite();
                        if (crayonSprite != null)
                        {
                            iconSprite = crayonSprite;
                            iconColor = Color.white;
                        }
                        else
                        {
                            iconColor = entry.tint;
                        }
                    }

                    iconImg.sprite = iconSprite;
                    iconImg.color = (!anyFilter || isFocused)
                        ? iconColor
                        : iconColor * new Color(0.68f, 0.68f, 0.72f, 0.85f);
                    iconImg.preserveAspect = true;
                }

                if (i < bronzeHintHighlights.Count && bronzeHintHighlights[i] != null)
                {
                    Image hi = bronzeHintHighlights[i];
                    hi.enabled = isFocused;
                    hi.color = new Color(1.00f, 0.48f, 0.22f, 0.95f);
                }

                if (i < bronzeHintCountTexts.Count && bronzeHintCountTexts[i] != null)
                {
                    bronzeHintCountTexts[i].text = $"x{count}";
                }
            }
        }

        private void UpdateBronzeSkillButtonVisuals(float dt)
        {
            if (bronzeSkillButton == null)
            {
                return;
            }

            RectTransform btnRt = bronzeSkillButton.GetComponent<RectTransform>();
            if (btnRt == null)
            {
                return;
            }

            if (!_bronzeBtnBaseCaptured)
            {
                _bronzeBtnBasePos = btnRt.anchoredPosition;
                _bronzeBtnBaseCaptured = true;
            }

            // Pulse the parent wrapper if present, or only shake position on btnRt so StickerButtonPunch never conflicts
            Transform pulseTarget = btnRt.parent != null && btnRt.parent.name == "BronzeSkillWrap"
                ? btnRt.parent
                : null;

            if (pulseTarget != null)
            {
                if (_bronzeEarnedPopTimer > 0f)
                {
                    _bronzeEarnedPopTimer = Mathf.Max(0f, _bronzeEarnedPopTimer - dt);
                    float u = 1f - (_bronzeEarnedPopTimer / 0.55f);
                    float pop = 1f + Mathf.Sin(u * Mathf.PI) * 0.28f;
                    pulseTarget.localScale = new Vector3(pop, pop, 1f);
                }
                else if (_bronzeFullCapBounceTimer > 0f)
                {
                    _bronzeFullCapBounceTimer = Mathf.Max(0f, _bronzeFullCapBounceTimer - dt);
                    float u = 1f - (_bronzeFullCapBounceTimer / 0.48f);
                    float bounce = 1f + Mathf.Abs(Mathf.Sin(u * Mathf.PI * 2.5f)) * 0.18f * (1f - u);
                    pulseTarget.localScale = new Vector3(bounce, bounce, 1f);
                }
                else if (_isSelectingBronzeTarget)
                {
                    float s = 1.08f + Mathf.Sin(Time.unscaledTime * 8f) * 0.05f;
                    pulseTarget.localScale = new Vector3(s, s, 1f);
                }
                else if (_activeTutorialStep == BronzeTutorialStep.TapBronzeButton)
                {
                    float s = 1.06f + Mathf.Sin(Time.unscaledTime * 6.5f) * 0.07f;
                    pulseTarget.localScale = new Vector3(s, s, 1f);
                }
                else if (_isBronzeAlertBlinking)
                {
                    // Board >= 70% full & charges >= x1 -> eye-catching fast pulse
                    float wave = 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 8.5f);
                    float s = Mathf.Lerp(1.00f, 1.15f, wave);
                    pulseTarget.localScale = new Vector3(s, s, 1f);
                }
                else if ((pulseTarget.localScale - Vector3.one).sqrMagnitude > 0.0001f)
                {
                    // Board < 70% -> stay calm and crisp at rest so >= 70% blink stands out immediately
                    pulseTarget.localScale = Vector3.Lerp(pulseTarget.localScale, Vector3.one, dt * 12f);
                }
            }

            if (bronzeSkillIcon != null)
            {
                if (_isBronzeAlertBlinking && !_isSelectingBronzeTarget)
                {
                    float wave = 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 8.5f);
                    bronzeSkillIcon.color = Color.Lerp(Color.white, new Color(1.00f, 0.80f, 0.30f, 1.00f), wave * 0.85f);
                }
                else
                {
                    bronzeSkillIcon.color = _hasBronzeChargeReady
                        ? Color.white
                        : new Color(0.72f, 0.70f, 0.68f, 1.00f);
                }
            }

            if (_bronzeDeniedShakeTimer > 0f)
            {
                _bronzeDeniedShakeTimer = Mathf.Max(0f, _bronzeDeniedShakeTimer - dt);
                float shakeX = Mathf.Sin(_bronzeDeniedShakeTimer * 55f) * 8f * (_bronzeDeniedShakeTimer / 0.30f);
                btnRt.anchoredPosition = _bronzeBtnBasePos + new Vector2(shakeX, 0f);
            }
            else if ((btnRt.anchoredPosition - _bronzeBtnBasePos).sqrMagnitude > 0.01f)
            {
                btnRt.anchoredPosition = _bronzeBtnBasePos;
            }

            if (bronzeSkillActiveRing != null && bronzeSkillActiveRing.enabled)
            {
                float rotSpeed = _isBronzeAlertBlinking ? -110f : -75f;
                bronzeSkillActiveRing.rectTransform.Rotate(0f, 0f, rotSpeed * dt);
                if (_isBronzeAlertBlinking && !_isSelectingBronzeTarget)
                {
                    float wave = 0.5f + 0.5f * Mathf.Sin(Time.unscaledTime * 8.5f);
                    bronzeSkillActiveRing.color = new Color(1.00f, Mathf.Lerp(0.58f, 0.86f, wave), 0.18f, Mathf.Lerp(0.38f, 1.00f, wave));
                }
                else
                {
                    bronzeSkillActiveRing.color = new Color(1.00f, 0.80f, 0.25f, 1.00f);
                }
            }
        }

        private void UpdateBronzeTutorialVisuals()
        {
            if (bronzeTutorialOverlayRoot == null || !bronzeTutorialOverlayRoot.gameObject.activeSelf)
            {
                return;
            }

            bool isSoftFullHint = _activeTutorialStep == BronzeTutorialStep.None && _bronzeFullSoftHintTimer > 0f;
            if (isSoftFullHint)
            {
                _bronzeFullSoftHintTimer = Mathf.Max(0f, _bronzeFullSoftHintTimer - Time.unscaledDeltaTime);
                if (_bronzeFullSoftHintTimer <= 0f)
                {
                    if (bronzeTutorialPointer != null) bronzeTutorialPointer.gameObject.SetActive(false);
                    SetArcDotsVisible(false);
                    bronzeTutorialOverlayRoot.gameObject.SetActive(false);
                    return;
                }
            }
            else if (_activeTutorialStep == BronzeTutorialStep.None || bronzeSkillButton == null)
            {
                bronzeTutorialOverlayRoot.gameObject.SetActive(false);
                return;
            }

            float t = Time.unscaledTime;
            float tapCycle = Mathf.Abs(Mathf.Sin(t * 5.2f));
            // Pointer nudges down-right and taps cleanly up-left toward the fingertip
            Vector2 tapNudge = new Vector2(12f, -14f) * tapCycle;
            float tapScale = 1f - (1f - tapCycle) * 0.08f;

            Vector2 btnScreen = RectTransformUtility.WorldToScreenPoint(null, bronzeSkillButton.transform.position);
            RectTransformUtility.ScreenPointToLocalPointInRectangle(
                bronzeTutorialOverlayRoot, btnScreen, null, out Vector2 btnLocal);

            if (_activeTutorialStep == BronzeTutorialStep.TapBronzeButton || isSoftFullHint)
            {
                SetArcDotsVisible(false);
                if (bronzeTutorialPointer != null)
                {
                    bronzeTutorialPointer.gameObject.SetActive(true);
                    bronzeTutorialPointer.anchoredPosition = btnLocal + new Vector2(-10f, -22f) + tapNudge;
                    bronzeTutorialPointer.localScale = new Vector3(tapScale, tapScale, 1f);
                    Image ptrImg = bronzeTutorialPointer.GetComponent<Image>();
                    if (ptrImg != null)
                    {
                        float alpha = isSoftFullHint ? Mathf.Clamp01(_bronzeFullSoftHintTimer / 0.45f) * 0.90f : 1f;
                        ptrImg.color = new Color(1f, 1f, 1f, alpha);
                    }
                }
                return;
            }

            // Step 2: TapFruitOnBoard — point right onto a suggested Lv1-5 fruit + animate curved dashed throw arc!
            Camera cam = Camera.main;
            FruitItem suggested = gameStateManager != null ? gameStateManager.GetTutorialSuggestedFruit() : null;
            if (suggested == null || cam == null)
            {
                if (bronzeTutorialPointer != null) bronzeTutorialPointer.gameObject.SetActive(false);
                SetArcDotsVisible(false);
                return;
            }

            Vector3 fruitScreen3 = cam.WorldToScreenPoint(suggested.transform.position);
            RectTransformUtility.ScreenPointToLocalPointInRectangle(
                bronzeTutorialOverlayRoot, new Vector2(fruitScreen3.x, fruitScreen3.y), null, out Vector2 fruitLocal);

            if (bronzeTutorialPointer != null)
            {
                bronzeTutorialPointer.gameObject.SetActive(true);
                bronzeTutorialPointer.anchoredPosition = fruitLocal + new Vector2(14f, -12f) + tapNudge;
                bronzeTutorialPointer.localScale = new Vector3(tapScale, tapScale, 1f);
                Image ptrImg = bronzeTutorialPointer.GetComponent<Image>();
                if (ptrImg != null) ptrImg.color = Color.white;
            }

            int dotCount = bronzeTutorialArcDots.Count;
            if (dotCount <= 0)
            {
                return;
            }

            float flow = Mathf.Repeat(t * 1.45f, 1f);
            float dist = Vector2.Distance(btnLocal, fruitLocal);
            float arcLift = Mathf.Clamp(dist * 0.28f, 120f, 300f);

            for (int i = 0; i < dotCount; i++)
            {
                RectTransform dot = bronzeTutorialArcDots[i];
                if (dot == null) continue;
                dot.gameObject.SetActive(true);

                float u = Mathf.Lerp(0.08f, 0.94f, (i + flow) / dotCount);
                Vector2 p = Vector2.Lerp(btnLocal, fruitLocal, u);
                p.y += 4f * arcLift * u * (1f - u);
                dot.anchoredPosition = p;

                float env = Mathf.Sin(u * Mathf.PI);
                float sc = Mathf.Lerp(0.55f, 1.15f, env);
                dot.localScale = new Vector3(sc, sc, 1f);

                Image img = dot.GetComponent<Image>();
                if (img != null)
                {
                    Color c = img.color;
                    c.a = Mathf.Clamp01(env * 1.15f);
                    img.color = c;
                }
            }
        }

        private void SetArcDotsVisible(bool visible)
        {
            for (int i = 0; i < bronzeTutorialArcDots.Count; i++)
            {
                if (bronzeTutorialArcDots[i] != null)
                {
                    bronzeTutorialArcDots[i].gameObject.SetActive(visible);
                }
            }
        }

        private void UpdateBravoEffect(float dt)
        {
            if (_bravoTimer <= 0f || bravoBannerRect == null)
            {
                return;
            }

            const float total = 0.96f;
            _bravoTimer = Mathf.Max(0f, _bravoTimer - dt);
            float elapsed = total - _bravoTimer;

            float scale;
            float alpha;
            float yOffset;
            float rotZ;

            if (elapsed < 0.22f)
            {
                // Punchy overshoot pop-in
                float u = elapsed / 0.22f;
                float overshoot = 1f + Mathf.Sin(u * Mathf.PI) * 0.22f;
                scale = Mathf.Lerp(0.35f, 1.0f, u) * overshoot;
                alpha = Mathf.Clamp01(u * 2.2f);
                yOffset = Mathf.Lerp(-12f, 10f, u);
                rotZ = Mathf.Lerp(-6f, 2.5f, u);
            }
            else if (elapsed < 0.66f)
            {
                // Cheerful float & settle
                float u = (elapsed - 0.22f) / 0.44f;
                scale = 1.0f + Mathf.Sin(u * Mathf.PI) * 0.04f;
                alpha = 1f;
                yOffset = Mathf.Lerp(10f, 32f, u);
                rotZ = Mathf.Lerp(2.5f, -1.2f, u);
            }
            else
            {
                // Smooth drift up & fade out
                float u = Mathf.Clamp01((elapsed - 0.66f) / 0.30f);
                scale = Mathf.Lerp(1.0f, 1.08f, u);
                alpha = 1f - u * u;
                yOffset = Mathf.Lerp(32f, 64f, u);
                rotZ = Mathf.Lerp(-1.2f, 0f, u);
            }

            bravoBannerRect.anchoredPosition = _bravoBasePos + new Vector2(0f, yOffset);
            bravoBannerRect.localScale = new Vector3(scale, scale, 1f);
            bravoBannerRect.localRotation = Quaternion.Euler(0f, 0f, rotZ);
            if (bravoCanvasGroup != null)
            {
                bravoCanvasGroup.alpha = alpha;
            }

            if (_bravoTimer <= 0f)
            {
                bravoBannerRect.gameObject.SetActive(false);
            }
        }
    }
}
