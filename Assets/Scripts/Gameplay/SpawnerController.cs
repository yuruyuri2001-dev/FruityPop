using SuikaDelivery.Core;
using SuikaDelivery.Data;
using SuikaDelivery.UI;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;

namespace SuikaDelivery.Gameplay
{
    /// <summary>
    /// Điều khiển vòi thả Trái Cây (Single Chain, vòi trượt Lv1–4 -> Lv2–5 từ Đơn #9, ZERO Hold-to-Auto-Drop).
    /// Thùng Suika thuần (sàn cố định khớp đáy khung tranh, không phình/thu bóng).
    /// </summary>
    public class SpawnerController : MonoBehaviour
    {
        [Header("References")]
        [SerializeField] private GameStateManager gameStateManager;
        [SerializeField] private OrderBarUI orderBarUI;
        [SerializeField] private FruitItem fruitPrefab;
        [SerializeField] private Transform itemsContainer;
        [SerializeField] private Camera mainCamera;

        [Header("Preview & Aim Visuals")]
        [SerializeField] private SpriteRenderer previewRenderer;
        [SerializeField] private DoodleSpriteAnimator previewAnimator;
        [SerializeField] private SpriteRenderer previewStreakRing;
        [SerializeField] private TextMesh previewLabel;
        [SerializeField] private LineRenderer aimGuideLine;
        [SerializeField] private Sprite circleSprite;
        [SerializeField] private Sprite hexSprite;
        [SerializeField] private bool hideLabelWhenSpriteAssigned = true;

        [Header("Bucket Bounds")]
        [SerializeField] private float bucketMinX = -2.75f;
        [SerializeField] private float bucketMaxX = 2.75f;
        [SerializeField] private float bucketFloorY = -5.0406f;
        [SerializeField] private float dropOriginY = 3.35f;
        [SerializeField, Min(0.15f)] private float dropCooldownSeconds = 0.28f;

        [Header("Controls")]
        [SerializeField, Min(1f)] private float keyboardMoveSpeed = 5.5f;

        private readonly System.Random _rng = new System.Random();
        private ChainConfigSO _fruitChain;
        private int _currentTier = 1;
        private int _nextTier = 1;
        private int _maxTierReached;

        private float _nextAllowedDropTime;
        private bool _isPointerAiming;
        private bool _hasCrayonPreviewSprites;
        private bool _initialized;
        private float _currentAimX;
        private int _dropJitterSign = 1;
        private float _baseOrthoSize = 6.6f;
        private float _lastCameraAspect = -1f;

        public string ActiveChainName => _fruitChain != null ? _fruitChain.displayName : "Trái Cây";
        public int CurrentTier => _currentTier;
        public int NextTier => _nextTier;
        public float BucketMinX => bucketMinX;
        public float BucketMaxX => bucketMaxX;
        public float BucketFloorY => bucketFloorY;
        public float DropOriginY => dropOriginY;

        private void Start()
        {
            if (mainCamera == null)
            {
                mainCamera = Camera.main;
            }

            if (mainCamera != null)
            {
                _baseOrthoSize = mainCamera.orthographicSize;
                EnsureCameraFitsBucket();
            }

            if (previewStreakRing != null)
            {
                previewStreakRing.enabled = false;
            }

            if (!_initialized)
            {
                RefreshPreviewVisual();
            }
        }

        public void InitializeForOrbsMode(ChainConfigSO chain, int maxTierReached = 0)
        {
            _initialized = true;
            _fruitChain = chain;
            _maxTierReached = Mathf.Max(0, maxTierReached);
            _isPointerAiming = false;
            _hasCrayonPreviewSprites = false;
            _currentAimX = 0f;
            _nextAllowedDropTime = 0f;

            _currentTier = SingleOrderOrbsCore.RollSpawnTierByMaxTier(_rng, _maxTierReached);
            _nextTier = SingleOrderOrbsCore.RollSpawnTierByMaxTier(_rng, _maxTierReached);

            if (previewStreakRing != null)
            {
                previewStreakRing.enabled = false;
            }

            RefreshPreviewVisual();
        }

        public void SetMaxTierReached(int maxTierReached)
        {
            _maxTierReached = Mathf.Max(_maxTierReached, maxTierReached);
        }

        // Kept for compatibility; spawner progression is now driven by MaxTierReached
        public void SetCurrentOrderNumber(int orderNumber)
        {
        }

        public bool TryGetNextPreview(out Sprite icon, out Color tint, out string label)
        {
            icon = null;
            tint = Color.white;
            label = string.Empty;

            if (_fruitChain == null || !_fruitChain.TryGetTier(_nextTier, out ChainTierEntry entry))
            {
                return false;
            }

            icon = entry.GetIconSprite();
            if (icon == null)
            {
                icon = _fruitChain.GetShapeSprite(circleSprite, hexSprite);
                tint = entry.tint;
            }

            label = entry.label;
            return icon != null;
        }

        private void Update()
        {
            if (mainCamera != null)
            {
                EnsureCameraFitsBucket();
            }

            if (gameStateManager == null || mainCamera == null)
            {
                _isPointerAiming = false;
                SetPreviewVisible(false);
                return;
            }

            if (gameStateManager.IsSelectingBronzeTarget)
            {
                _isPointerAiming = false;
                SetPreviewVisible(false);
                HandleBronzeTargetSelectionInput();
                return;
            }

            if (!gameStateManager.CanDrop)
            {
                _isPointerAiming = false;
                SetPreviewVisible(false);
                return;
            }

            SetPreviewVisible(true);
            UpdateAimLineFloorY();
            HandleKeyboardInput();
            HandlePointerAimAndDrop();
        }

        private void HandleBronzeTargetSelectionInput()
        {
            Keyboard kb = Keyboard.current;
            if (kb != null && kb.escapeKey.wasPressedThisFrame)
            {
                gameStateManager.CancelBronzeSkillMode();
                _nextAllowedDropTime = Time.time + 0.22f;
                return;
            }

            Pointer pointer = Pointer.current;
            if (pointer == null || !pointer.press.wasPressedThisFrame || IsPointerOverUI())
            {
                return;
            }

            Vector2 screenPos = pointer.position.ReadValue();
            Vector3 worldPos = mainCamera.ScreenToWorldPoint(new Vector3(screenPos.x, screenPos.y, -mainCamera.transform.position.z));
            Vector2 world2D = new Vector2(worldPos.x, worldPos.y);

            FruitItem picked = PickEligibleBronzeFruitAt(world2D);
            if (picked != null)
            {
                if (gameStateManager.TryDeleteFruitWithBronzeSkill(picked))
                {
                    _nextAllowedDropTime = Time.time + 0.25f;
                }
                return;
            }

            // Tapped empty space (no fruit under pointer) -> cleanly exit Bronze targeting mode!
            if (!HasAnyFruitAt(world2D))
            {
                gameStateManager.CancelBronzeSkillMode();
                _nextAllowedDropTime = Time.time + 0.28f;
            }
        }

        private static bool HasAnyFruitAt(Vector2 world2D)
        {
            Collider2D[] hits = Physics2D.OverlapPointAll(world2D);
            if (hits == null || hits.Length == 0)
            {
                return false;
            }

            for (int i = 0; i < hits.Length; i++)
            {
                if (hits[i] != null && hits[i].TryGetComponent(out FruitItem item) && item.Kind == BoardItemKind.Fruit && !item.IsMerging)
                {
                    return true;
                }
            }

            return false;
        }

        private FruitItem PickEligibleBronzeFruitAt(Vector2 world2D)
        {
            int filterTier = gameStateManager.BronzeFilterTier;

            FruitItem exact = FindBestEligibleFruit(Physics2D.OverlapPointAll(world2D), world2D, filterTier);
            if (exact != null)
            {
                return exact;
            }

            return FindBestEligibleFruit(Physics2D.OverlapCircleAll(world2D, 0.16f), world2D, filterTier);
        }

        private static FruitItem FindBestEligibleFruit(Collider2D[] hits, Vector2 world2D, int filterTier)
        {
            if (hits == null || hits.Length == 0)
            {
                return null;
            }

            FruitItem best = null;
            bool bestMatchesFilter = false;
            float bestDistSq = float.MaxValue;

            for (int i = 0; i < hits.Length; i++)
            {
                Collider2D col = hits[i];
                if (col == null || !col.TryGetComponent(out FruitItem item))
                {
                    continue;
                }

                if (item.Kind != BoardItemKind.Fruit || item.IsMerging || !SingleOrderOrbsCore.IsEligibleBronzeTarget(item.Tier))
                {
                    continue;
                }

                bool matchesFilter = filterTier > 0 && item.Tier == filterTier;
                float distSq = ((Vector2)item.transform.position - world2D).sqrMagnitude;

                if (best == null ||
                    (matchesFilter && !bestMatchesFilter) ||
                    (matchesFilter == bestMatchesFilter && distSq < bestDistSq))
                {
                    best = item;
                    bestMatchesFilter = matchesFilter;
                    bestDistSq = distSq;
                }
            }

            return best;
        }

        private void HandleKeyboardInput()
        {
            Keyboard kb = Keyboard.current;
            if (kb == null || _fruitChain == null)
            {
                return;
            }

            float moveDir = 0f;
            if (kb.aKey.isPressed || kb.leftArrowKey.isPressed) moveDir -= 1f;
            if (kb.dKey.isPressed || kb.rightArrowKey.isPressed) moveDir += 1f;

            if (Mathf.Abs(moveDir) > 0.01f)
            {
                _currentAimX += moveDir * keyboardMoveSpeed * Time.deltaTime;
                ApplyClampedSpawnerPosition();
            }

            // ZERO Hold-to-Auto-Drop: drops strictly 1 fruit per key press
            if ((kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame) &&
                gameStateManager.CanDrop && Time.time >= _nextAllowedDropTime)
            {
                ExecuteDrop();
            }
        }

        private void HandlePointerAimAndDrop()
        {
            if (_fruitChain == null || !gameStateManager.CanDrop)
            {
                _isPointerAiming = false;
                return;
            }

            Pointer pointer = Pointer.current;
            if (pointer == null)
            {
                return;
            }

            if (pointer.press.wasPressedThisFrame)
            {
                _isPointerAiming = !IsPointerOverUI();
                if (_isPointerAiming)
                {
                    UpdateAimFromPointer(pointer);
                }
            }

            if (_isPointerAiming && pointer.press.isPressed)
            {
                UpdateAimFromPointer(pointer);
            }

            // ZERO Hold-to-Auto-Drop: drops strictly 1 fruit on pointer release
            if (_isPointerAiming && pointer.press.wasReleasedThisFrame)
            {
                _isPointerAiming = false;
                if (!IsPointerOverUI() && Time.time >= _nextAllowedDropTime)
                {
                    ExecuteDrop();
                }
            }
        }

        private void UpdateAimFromPointer(Pointer pointer)
        {
            Vector2 screenPos = pointer.position.ReadValue();
            Vector3 worldPos = mainCamera.ScreenToWorldPoint(new Vector3(screenPos.x, screenPos.y, -mainCamera.transform.position.z));
            _currentAimX = worldPos.x;
            ApplyClampedSpawnerPosition();
        }

        private void ExecuteDrop()
        {
            if (_fruitChain == null || gameStateManager == null)
            {
                return;
            }

            if (fruitPrefab == null)
            {
                Debug.LogError("[SpawnerController] Chưa gắn fruitPrefab nên không thể thả quả.", this);
                return;
            }

            float clampedX = ApplyClampedSpawnerPosition();
            // Alternating micro-jitter (±0.016..0.030) breaks exact dx=0 symmetry so rapid taps never stack into an unnatural vertical tower
            _dropJitterSign = -_dropJitterSign;
            float microJitter = _dropJitterSign * (0.016f + (float)_rng.NextDouble() * 0.014f);
            float radius = 0.22f;
            if (_fruitChain.TryGetTier(_currentTier, out ChainTierEntry dropEntry))
            {
                radius = dropEntry.radius;
            }
            float minSafeX = bucketMinX + radius + 0.04f;
            float maxSafeX = bucketMaxX - radius - 0.04f;
            float dropX = minSafeX < maxSafeX ? Mathf.Clamp(clampedX + microJitter, minSafeX, maxSafeX) : clampedX;

            Vector3 spawnPos = new Vector3(dropX, dropOriginY, 0f);
            FruitItem spawned = Instantiate(fruitPrefab, spawnPos, Quaternion.identity, itemsContainer);
            spawned.Initialize(
                _fruitChain,
                _currentTier,
                gameStateManager.NextSpawnSequence(),
                alreadyInBucket: false,
                gameStateManager.HandleMergeRequested);
            spawned.ApplyNaturalDropNudge(_dropJitterSign);

            gameStateManager.RegisterBoardItem(spawned);

            _currentTier = _nextTier;
            _nextTier = SingleOrderOrbsCore.RollSpawnTierByMaxTier(_rng, _maxTierReached);

            _nextAllowedDropTime = Time.time + dropCooldownSeconds;
            gameStateManager.OnItemDropped();
            RefreshPreviewVisual();
        }

        private float ApplyClampedSpawnerPosition()
        {
            float radius = GetCurrentPreviewRadius();
            _currentAimX = Mathf.Clamp(_currentAimX, bucketMinX + radius, bucketMaxX - radius);
            transform.position = new Vector3(_currentAimX, dropOriginY, 0f);
            UpdateAimLineFloorY();
            return _currentAimX;
        }

        private void UpdateAimLineFloorY()
        {
            if (aimGuideLine == null)
            {
                return;
            }

            float radius = GetCurrentPreviewRadius();
            aimGuideLine.SetPosition(0, new Vector3(_currentAimX, dropOriginY - radius, 0f));
            aimGuideLine.SetPosition(1, new Vector3(_currentAimX, bucketFloorY, 0f));
        }

        private float GetCurrentPreviewRadius()
        {
            if (_fruitChain == null)
            {
                return 0.35f;
            }

            return _fruitChain.TryGetTier(_currentTier, out ChainTierEntry entry) ? entry.radius : 0.35f;
        }

        private void RefreshPreviewVisual()
        {
            if (_fruitChain == null || !_fruitChain.TryGetTier(_currentTier, out ChainTierEntry entry))
            {
                _hasCrayonPreviewSprites = false;
                SetPreviewVisible(false);
                if (orderBarUI != null)
                {
                    orderBarUI.RefreshSpawnerControls(this);
                }
                return;
            }

            bool hasCrayonSprites = entry.GetIconSprite() != null;
            _hasCrayonPreviewSprites = hasCrayonSprites;
            float diameter = entry.radius * 2f;

            if (previewRenderer != null)
            {
                previewRenderer.transform.localPosition = hasCrayonSprites
                    ? new Vector3(entry.visualOffset.x * diameter, entry.visualOffset.y * diameter, 0f)
                    : Vector3.zero;
                previewRenderer.transform.localScale = new Vector3(diameter, diameter, 1f);

                if (previewAnimator == null)
                {
                    previewAnimator = previewRenderer.GetComponent<DoodleSpriteAnimator>();
                }

                if (previewAnimator != null)
                {
                    previewAnimator.ClearFrames();
                }

                previewRenderer.color = hasCrayonSprites ? Color.white : entry.tint;
                previewRenderer.sprite = hasCrayonSprites
                    ? entry.GetIconSprite()
                    : _fruitChain.GetShapeSprite(circleSprite, hexSprite);
            }

            if (previewLabel != null)
            {
                bool showLabel = !hasCrayonSprites || !hideLabelWhenSpriteAssigned;
                previewLabel.gameObject.SetActive(showLabel);
                previewLabel.text = hasCrayonSprites ? entry.label : $"{entry.tier}\n{entry.label}";
            }

            ApplyClampedSpawnerPosition();

            if (orderBarUI != null)
            {
                orderBarUI.RefreshSpawnerControls(this);
            }
        }

        private void SetPreviewVisible(bool visible)
        {
            if (previewRenderer != null)
            {
                previewRenderer.enabled = visible;
            }

            if (previewStreakRing != null)
            {
                previewStreakRing.enabled = false;
            }

            if (previewLabel != null)
            {
                bool allowLabel = !_hasCrayonPreviewSprites || !hideLabelWhenSpriteAssigned;
                previewLabel.gameObject.SetActive(visible && allowLabel);
            }

            if (aimGuideLine != null)
            {
                aimGuideLine.enabled = visible;
            }
        }

        private void EnsureCameraFitsBucket()
        {
            if (mainCamera == null || !mainCamera.orthographic)
            {
                return;
            }

            float aspect = Mathf.Max(0.3f, mainCamera.aspect);
            if (Mathf.Approximately(aspect, _lastCameraAspect))
            {
                return;
            }

            _lastCameraAspect = aspect;
            float requiredHalfWidth = Mathf.Max(Mathf.Abs(bucketMinX), Mathf.Abs(bucketMaxX)) + 0.65f;
            mainCamera.orthographicSize = Mathf.Max(_baseOrthoSize, requiredHalfWidth / aspect);
        }

        private static bool IsPointerOverUI()
        {
            if (EventSystem.current == null)
            {
                return false;
            }

            Touchscreen touch = Touchscreen.current;
            if (touch != null &&
                (touch.primaryTouch.press.isPressed ||
                 touch.primaryTouch.press.wasPressedThisFrame ||
                 touch.primaryTouch.press.wasReleasedThisFrame))
            {
                int touchId = touch.primaryTouch.touchId.ReadValue();
                if (EventSystem.current.IsPointerOverGameObject(touchId))
                {
                    return true;
                }
            }

            return EventSystem.current.IsPointerOverGameObject();
        }
    }
}
