using System;
using SuikaDelivery.Core;
using SuikaDelivery.Data;
using UnityEngine;

namespace SuikaDelivery.Gameplay
{
    [RequireComponent(typeof(Rigidbody2D), typeof(CircleCollider2D))]
    public class FruitItem : MonoBehaviour
    {
        [Header("Visuals")]
        [SerializeField] private SpriteRenderer bodyRenderer;
        [SerializeField] private DoodleSpriteAnimator bodyAnimator;
        [SerializeField] private SpriteRenderer highlightBorder;
        [SerializeField] private SpriteRenderer streakRingRenderer;
        [SerializeField] private SpriteRenderer streakGlintRenderer;
        [SerializeField] private TextMesh tierLabel;
        [SerializeField] private Sprite circleSprite;
        [SerializeField] private Sprite hexSprite;
        [SerializeField] private Sprite[] goldOrbFrames;
        [SerializeField] private Sprite bronzeOrbSprite;
        [SerializeField] private bool hideLabelWhenSpriteAssigned = true;

        private static readonly Color GoldBodyColor = new Color(0.96f, 0.77f, 0.30f, 1f);
        private static readonly Color GoldRingColor = new Color(1.0f, 0.94f, 0.54f, 0.95f);
        private static readonly Color GoldGlintColor = new Color(1.0f, 0.99f, 0.80f, 1f);
        private static readonly Color BronzeBodyColor = new Color(0.56f, 0.32f, 0.14f, 1f);
        private static readonly Color BronzeRingColor = new Color(0.84f, 0.61f, 0.40f, 0.95f);
        private static readonly Color BronzeSmashRingColor = new Color(1.0f, 0.92f, 0.40f, 1f);
        private static readonly Color DefaultHighlightColor = new Color(0.96f, 0.77f, 0.32f, 1f);
        private static readonly Color BronzeSelectableRingColor = new Color(1.00f, 0.84f, 0.28f, 0.95f);
        private static readonly Color BronzeFocusedRingColor = new Color(1.00f, 0.44f, 0.24f, 1.00f);
        private static readonly Color DimmedUnfocusedFactor = new Color(0.66f, 0.66f, 0.70f, 1f);
        private static readonly Color DimmedIneligibleFactor = new Color(0.45f, 0.45f, 0.50f, 1f);

        private ChainConfigSO _chainConfig;
        private CircleCollider2D _col;
        private CapsuleCollider2D _capsuleCol;
        private PhysicsMaterial2D _defaultMaterial;
        private float _defaultDensity = 1f;
        private float _defaultAngularDamping = 0.2f;
        private Action<FruitItem, FruitItem> _onMergeRequested;

        private float _baseDiameter = 0.9f;
        private float _spawnTime;
        private Color _baseBodyColor = Color.white;
        private Vector3 _highlightBaseScale = new Vector3(1.16f, 1.16f, 1f);
        private Vector3 _streakRingBaseScale = new Vector3(1.10f, 1.10f, 1f);
        private float _popElapsed = 1f;
        private bool _isHighlighted;
        private bool _nearBurstVisual;
        private bool _targetedForSmash;

        public BoardItemKind Kind { get; private set; } = BoardItemKind.Fruit;
        public string ChainId => Kind == BoardItemKind.Fruit && _chainConfig != null
            ? _chainConfig.chainId
            : (Kind == BoardItemKind.GoldOrb ? "gold_orb" : "bronze_orb");
        public int Tier { get; private set; }
        public long SpawnSequence { get; private set; }
        public bool HasEnteredBucket { get; private set; }
        public bool IsMerging { get; private set; }
        public bool IsEligibleForDelivery => Kind == BoardItemKind.Fruit && HasEnteredBucket && !IsMerging;
        public float Age => Time.time - _spawnTime;
        public Rigidbody2D Rb { get; private set; }

        private void Awake()
        {
            Rb = GetComponent<Rigidbody2D>();
            _col = GetComponent<CircleCollider2D>();
            _capsuleCol = GetComponent<CapsuleCollider2D>();
            _spawnTime = Time.time;

            if (Rb != null)
            {
                _defaultAngularDamping = Rb.angularDamping;
                Rb.useAutoMass = true;
            }

            if (_col != null)
            {
                _defaultMaterial = _col.sharedMaterial;
                _defaultDensity = _col.density;
            }

            if (bodyAnimator == null && bodyRenderer != null)
            {
                bodyAnimator = bodyRenderer.GetComponent<DoodleSpriteAnimator>();
            }

            if (highlightBorder != null)
            {
                _highlightBaseScale = highlightBorder.transform.localScale;
                highlightBorder.enabled = false;
            }

            if (streakRingRenderer != null)
            {
                _streakRingBaseScale = streakRingRenderer.transform.localScale;
                streakRingRenderer.enabled = false;
            }

            if (streakGlintRenderer != null)
            {
                streakGlintRenderer.enabled = false;
            }
        }

        public void Initialize(
            ChainConfigSO chainConfig,
            int tier,
            long spawnSequence,
            bool alreadyInBucket,
            Action<FruitItem, FruitItem> onMergeRequested)
        {
            Kind = BoardItemKind.Fruit;
            _chainConfig = chainConfig;
            Tier = tier;
            SpawnSequence = spawnSequence;
            HasEnteredBucket = alreadyInBucket;
            IsMerging = false;
            _onMergeRequested = onMergeRequested;
            _spawnTime = Time.time;
            _popElapsed = alreadyInBucket ? 0f : 1f;
            _nearBurstVisual = false;
            _targetedForSmash = false;

            ApplyFruitVisualAndPhysics();
        }

        public void ApplyNaturalDropNudge(int dirSign)
        {
            if (Rb == null)
            {
                return;
            }

            float sign = dirSign >= 0 ? 1f : -1f;
            Rb.linearVelocity = new Vector2(sign * UnityEngine.Random.Range(0.05f, 0.11f), 0f);
            Rb.angularVelocity = sign * UnityEngine.Random.Range(18f, 38f);
        }

        public void InitializeAsGoldOrb(long spawnSequence)
        {
            Kind = BoardItemKind.GoldOrb;
            _chainConfig = null;
            Tier = 0;
            SpawnSequence = spawnSequence;
            HasEnteredBucket = true;
            IsMerging = false;
            _onMergeRequested = null;
            _spawnTime = Time.time;
            _popElapsed = 0f;
            _nearBurstVisual = false;
            _targetedForSmash = false;

            _baseDiameter = SingleOrderOrbsCore.GoldOrbRadius * 2f;
            transform.localScale = new Vector3(_baseDiameter, _baseDiameter, 1f);

            if (_capsuleCol != null) _capsuleCol.enabled = false;
            if (_col != null)
            {
                _col.enabled = true;
                _col.radius = 0.5f;
                _col.offset = Vector2.zero;
                _col.sharedMaterial = _defaultMaterial;
                _col.density = SingleOrderOrbsCore.GoldOrbDensity;
            }

            if (Rb != null)
            {
                Rb.useAutoMass = true;
                Rb.angularDamping = 0.08f;
                Rb.linearVelocity = new Vector2(UnityEngine.Random.Range(-0.55f, 0.55f), 1.0f);
                Rb.angularVelocity = UnityEngine.Random.Range(-140f, 140f);
            }

            bool hasGoldArt = HasGoldOrbArt();
            if (bodyRenderer != null)
            {
                bodyRenderer.transform.localPosition = Vector3.zero;
                bodyRenderer.transform.localScale = Vector3.one;
                if (hasGoldArt && bodyAnimator != null)
                {
                    bodyRenderer.color = Color.white;
                    bodyAnimator.SetFrames(goldOrbFrames, 6f, randomizeStartFrame: true);
                }
                else
                {
                    if (bodyAnimator != null) bodyAnimator.ClearFrames();
                    bodyRenderer.sprite = hasGoldArt ? goldOrbFrames[0] : circleSprite;
                    bodyRenderer.color = hasGoldArt ? Color.white : GoldBodyColor;
                }
            }

            if (highlightBorder != null) highlightBorder.enabled = false;

            if (streakRingRenderer != null)
            {
                streakRingRenderer.enabled = !hasGoldArt;
                streakRingRenderer.color = GoldRingColor;
                streakRingRenderer.transform.localScale = _streakRingBaseScale * 1.06f;
            }

            if (streakGlintRenderer != null)
            {
                streakGlintRenderer.enabled = !hasGoldArt;
                streakGlintRenderer.color = GoldGlintColor;
                streakGlintRenderer.transform.localPosition = new Vector3(0f, 0f, -0.06f);
                streakGlintRenderer.transform.localScale = new Vector3(0.58f, 0.58f, 1f);
            }

            if (tierLabel != null)
            {
                tierLabel.gameObject.SetActive(false);
            }
        }

        private bool HasGoldOrbArt()
        {
            if (goldOrbFrames == null || goldOrbFrames.Length == 0) return false;
            for (int i = 0; i < goldOrbFrames.Length; i++)
            {
                if (goldOrbFrames[i] != null) return true;
            }
            return false;
        }

        public void InitializeAsBronzeOrb(long spawnSequence)
        {
            Kind = BoardItemKind.BronzeOrb;
            _chainConfig = null;
            Tier = 0;
            SpawnSequence = spawnSequence;
            HasEnteredBucket = false;
            IsMerging = false;
            _onMergeRequested = null;
            _spawnTime = Time.time;
            _popElapsed = 0f;
            _nearBurstVisual = false;
            _targetedForSmash = false;

            _baseDiameter = SingleOrderOrbsCore.BronzeOrbRadius * 2f;
            transform.localScale = new Vector3(_baseDiameter, _baseDiameter, 1f);

            if (_capsuleCol != null) _capsuleCol.enabled = false;
            if (_col != null)
            {
                _col.enabled = true;
                _col.radius = 0.5f;
                _col.offset = Vector2.zero;
                _col.sharedMaterial = _defaultMaterial;
                _col.density = SingleOrderOrbsCore.BronzeOrbDensity;
            }

            if (Rb != null)
            {
                Rb.useAutoMass = true;
                Rb.angularDamping = 0.45f;
                Rb.linearVelocity = new Vector2(0f, -1.2f);
            }

            bool hasBronzeArt = bronzeOrbSprite != null;
            if (bodyAnimator != null) bodyAnimator.ClearFrames();
            if (bodyRenderer != null)
            {
                bodyRenderer.transform.localPosition = Vector3.zero;
                bodyRenderer.transform.localScale = Vector3.one;
                bodyRenderer.sprite = hasBronzeArt ? bronzeOrbSprite : circleSprite;
                bodyRenderer.color = hasBronzeArt ? Color.white : BronzeBodyColor;
            }

            if (highlightBorder != null) highlightBorder.enabled = false;

            if (streakRingRenderer != null)
            {
                streakRingRenderer.enabled = !hasBronzeArt;
                streakRingRenderer.color = BronzeRingColor;
                streakRingRenderer.transform.localScale = _streakRingBaseScale;
            }

            if (streakGlintRenderer != null)
            {
                streakGlintRenderer.enabled = false;
            }

            if (tierLabel != null)
            {
                tierLabel.gameObject.SetActive(!hasBronzeArt);
                tierLabel.text = "ĐỒNG";
                tierLabel.color = new Color(1f, 0.92f, 0.82f, 1f);
            }
        }

        public void MarkConsumedByMerge()
        {
            IsMerging = true;
        }

        public void SetNearBurstVisual(bool nearBurst)
        {
            _nearBurstVisual = nearBurst;
            if (Kind == BoardItemKind.GoldOrb && HasGoldOrbArt() && streakRingRenderer != null)
            {
                streakRingRenderer.enabled = nearBurst;
            }
        }

        public void SetTargetedForSmash(bool targeted)
        {
            _targetedForSmash = targeted;
            if (Kind != BoardItemKind.BronzeOrb) return;

            bool hasBronzeArt = bronzeOrbSprite != null;
            if (streakRingRenderer != null)
            {
                streakRingRenderer.enabled = targeted || !hasBronzeArt;
                streakRingRenderer.color = targeted ? BronzeSmashRingColor : BronzeRingColor;
            }

            if (tierLabel != null)
            {
                tierLabel.gameObject.SetActive(targeted || !hasBronzeArt);
                tierLabel.text = targeted ? "SẮP VỠ!" : "ĐỒNG";
                tierLabel.color = targeted ? new Color(1f, 0.96f, 0.55f, 1f) : new Color(1f, 0.92f, 0.82f, 1f);
            }
        }

        public void SetHighlightState(bool highlighted, Color color)
        {
            _isHighlighted = highlighted;
            if (highlightBorder != null)
            {
                highlightBorder.enabled = highlighted;
                highlightBorder.color = color;
                if (!highlighted)
                {
                    highlightBorder.transform.localScale = _highlightBaseScale;
                }
            }
        }

        public void SetHighlighted(bool highlighted)
        {
            SetHighlightState(highlighted, DefaultHighlightColor);
        }

        public void SetBronzeSelectionVisual(bool isSelecting, bool isEligible, bool isFocusedTier, bool hasActiveFilter)
        {
            if (Kind != BoardItemKind.Fruit)
            {
                return;
            }

            if (!isSelecting)
            {
                if (bodyRenderer != null)
                {
                    bodyRenderer.color = _baseBodyColor;
                }
                SetHighlightState(false, DefaultHighlightColor);
                return;
            }

            if (isEligible)
            {
                if (!hasActiveFilter)
                {
                    if (bodyRenderer != null) bodyRenderer.color = _baseBodyColor;
                    SetHighlightState(true, BronzeSelectableRingColor);
                }
                else if (isFocusedTier)
                {
                    if (bodyRenderer != null) bodyRenderer.color = _baseBodyColor;
                    SetHighlightState(true, BronzeFocusedRingColor);
                }
                else
                {
                    if (bodyRenderer != null) bodyRenderer.color = _baseBodyColor * DimmedUnfocusedFactor;
                    SetHighlightState(false, DefaultHighlightColor);
                }
            }
            else
            {
                if (bodyRenderer != null) bodyRenderer.color = _baseBodyColor * DimmedIneligibleFactor;
                SetHighlightState(false, DefaultHighlightColor);
            }
        }

        private void Update()
        {
            float dt = Time.deltaTime;

            // Keep Bronze Orb label readable upright
            if (Kind == BoardItemKind.BronzeOrb && tierLabel != null)
            {
                tierLabel.transform.rotation = Quaternion.identity;
            }

            // Spawn / merge squash-and-stretch on Body child
            if (_popElapsed < 1f)
            {
                _popElapsed = Mathf.Min(1f, _popElapsed + dt * 6f);
                float t = 1f - _popElapsed;
                float pulse = 1f + Mathf.Sin(_popElapsed * Mathf.PI) * 0.20f * t;
                Vector3 squashScale = _popElapsed >= 1f
                    ? Vector3.one
                    : new Vector3(pulse, 1f / pulse, 1f);

                if (bodyRenderer != null)
                {
                    bodyRenderer.transform.localScale = squashScale;
                }
            }

            // Target match highlight ring
            if (_isHighlighted && highlightBorder != null)
            {
                float ringPulse = 1f + Mathf.Sin(Time.time * 7f) * 0.06f;
                highlightBorder.transform.localScale = _highlightBaseScale * ringPulse;
                highlightBorder.transform.Rotate(0f, 0f, 42f * dt);
            }

            // Gold Orb radiant pulse & rotating center star
            if (Kind == BoardItemKind.GoldOrb)
            {
                float speed = _nearBurstVisual ? 9.5f : 5.0f;
                float phase = Time.time * speed + SpawnSequence * 0.6f;
                float pulse = 1f + Mathf.Sin(phase) * (_nearBurstVisual ? 0.08f : 0.035f);
                transform.localScale = new Vector3(_baseDiameter * pulse, _baseDiameter * pulse, 1f);

                if (streakRingRenderer != null)
                {
                    streakRingRenderer.transform.Rotate(0f, 0f, -36f * dt);
                    Color c = GoldRingColor;
                    c.a = Mathf.Lerp(0.65f, 1.0f, 0.5f + 0.5f * Mathf.Sin(phase));
                    streakRingRenderer.color = c;
                }

                if (streakGlintRenderer != null)
                {
                    streakGlintRenderer.transform.Rotate(0f, 0f, (_nearBurstVisual ? 190f : 70f) * dt);
                }
            }
            else if (Kind == BoardItemKind.BronzeOrb && _targetedForSmash && streakRingRenderer != null)
            {
                float pulse = 1f + Mathf.Sin(Time.time * 14f) * 0.08f;
                streakRingRenderer.transform.localScale = _streakRingBaseScale * pulse;
            }
        }

        private void ApplyFruitVisualAndPhysics()
        {
            if (_chainConfig == null || !_chainConfig.TryGetTier(Tier, out ChainTierEntry entry))
            {
                return;
            }

            _baseDiameter = entry.radius * 2f;
            transform.localScale = new Vector3(_baseDiameter, _baseDiameter, 1f);

            PhysicsMaterial2D mat = _chainConfig.physicsMaterial != null
                ? _chainConfig.physicsMaterial
                : _defaultMaterial;
            float density = _chainConfig.colliderDensity > 0f
                ? Mathf.Max(0.1f, _chainConfig.colliderDensity)
                : _defaultDensity;

            bool useCapsule = entry.useCapsuleCollider && entry.colliderSize.x > 0.1f && entry.colliderSize.y > 0.1f;
            if (useCapsule)
            {
                if (_capsuleCol == null)
                {
                    _capsuleCol = gameObject.AddComponent<CapsuleCollider2D>();
                }
                if (_col != null) _col.enabled = false;

                _capsuleCol.enabled = true;
                _capsuleCol.offset = Vector2.zero;
                _capsuleCol.size = entry.colliderSize;
                _capsuleCol.direction = entry.colliderSize.x > entry.colliderSize.y
                    ? CapsuleDirection2D.Horizontal
                    : CapsuleDirection2D.Vertical;
                _capsuleCol.sharedMaterial = mat;
                _capsuleCol.density = density;
            }
            else
            {
                if (_capsuleCol != null) _capsuleCol.enabled = false;
                if (_col != null)
                {
                    _col.enabled = true;
                    _col.radius = 0.5f;
                    _col.offset = Vector2.zero;
                    _col.sharedMaterial = mat;
                    _col.density = density;
                }
            }

            if (Rb != null)
            {
                Rb.useAutoMass = true;
                Rb.angularDamping = _chainConfig.angularDamping >= 0f
                    ? _chainConfig.angularDamping
                    : _defaultAngularDamping;
            }

            if (streakRingRenderer != null) streakRingRenderer.enabled = false;
            if (streakGlintRenderer != null) streakGlintRenderer.enabled = false;
            if (highlightBorder != null) highlightBorder.enabled = false;

            bool hasCrayonSprites = entry.GetIconSprite() != null;

            if (bodyRenderer != null)
            {
                bodyRenderer.transform.localPosition = hasCrayonSprites
                    ? new Vector3(entry.visualOffset.x, entry.visualOffset.y, 0f)
                    : Vector3.zero;
                bodyRenderer.transform.localScale = Vector3.one;
                if (bodyAnimator != null)
                {
                    bodyAnimator.ClearFrames();
                }

                _baseBodyColor = hasCrayonSprites ? Color.white : entry.tint;
                bodyRenderer.color = _baseBodyColor;
                bodyRenderer.sprite = hasCrayonSprites
                    ? entry.GetIconSprite()
                    : _chainConfig.GetShapeSprite(circleSprite, hexSprite);
            }

            if (tierLabel != null)
            {
                bool showLabel = !hasCrayonSprites || !hideLabelWhenSpriteAssigned;
                tierLabel.gameObject.SetActive(showLabel);
                tierLabel.transform.localRotation = Quaternion.identity;
                tierLabel.text = hasCrayonSprites ? entry.label : $"{entry.tier}\n{entry.label}";
                tierLabel.color = hasCrayonSprites ? new Color(0.11f, 0.09f, 0.07f, 1f) : new Color(1f, 0.99f, 0.95f, 1f);
            }
        }

        private void OnCollisionEnter2D(Collision2D collision)
        {
            if (IsMerging)
            {
                return;
            }

            HasEnteredBucket = true;

            // Gold Orbs & Bronze Orbs NEVER merge with anything
            if (Kind != BoardItemKind.Fruit || _chainConfig == null)
            {
                return;
            }

            if (!collision.collider.TryGetComponent(out FruitItem other))
            {
                return;
            }

            if (other.Kind != BoardItemKind.Fruit || other.IsMerging || other.Tier != Tier || other.ChainId != ChainId)
            {
                return;
            }

            if (Tier >= _chainConfig.MaxTier && !_chainConfig.popAtMaxTier)
            {
                return;
            }

            if (GetInstanceID() >= other.GetInstanceID())
            {
                return;
            }

            IsMerging = true;
            other.MarkConsumedByMerge();
            _onMergeRequested?.Invoke(this, other);
        }
    }
}
