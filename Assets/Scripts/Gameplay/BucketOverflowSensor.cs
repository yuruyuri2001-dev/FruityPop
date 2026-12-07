using System.Collections.Generic;
using SuikaDelivery.Core;
using UnityEngine;

namespace SuikaDelivery.Gameplay
{
    [RequireComponent(typeof(Collider2D))]
    public class BucketOverflowSensor : MonoBehaviour
    {
        [SerializeField] private GameStateManager gameStateManager;
        [SerializeField, Min(0.5f)] private float graceSeconds = 2.0f;
        [SerializeField, Min(0.1f)] private float minItemAgeSeconds = 0.65f;

        [Header("Warning Line Visual")]
        [SerializeField] private SpriteRenderer warningLineRenderer;
        [SerializeField] private Color idleLineColor = new Color(0.92f, 0.27f, 0.29f, 0.55f);
        [SerializeField] private Color dangerLineColor = new Color(1.0f, 0.86f, 0.14f, 1.0f);

        private readonly HashSet<FruitItem> _itemsAboveLine = new HashSet<FruitItem>();
        private float _overflowElapsed;
        private float _suppressUntilTime;

        public float GraceSeconds => graceSeconds;
        public float OverflowProgress => Mathf.Clamp01(_overflowElapsed / Mathf.Max(0.1f, graceSeconds));

        private void Awake()
        {
            GetComponent<Collider2D>().isTrigger = true;
            UpdateWarningVisual();
        }

        public void SetGraceSeconds(float seconds)
        {
            graceSeconds = Mathf.Max(0.5f, seconds);
        }

        public void ResetSensor()
        {
            _itemsAboveLine.Clear();
            _overflowElapsed = 0f;
            _suppressUntilTime = 0f;
            UpdateWarningVisual();
        }

        public void SuppressChecksFor(float seconds)
        {
            _suppressUntilTime = Mathf.Max(_suppressUntilTime, Time.time + Mathf.Max(0f, seconds));
            _overflowElapsed = 0f;
            UpdateWarningVisual();
        }

        private void OnTriggerEnter2D(Collider2D other)
        {
            if (other.TryGetComponent(out FruitItem item))
            {
                _itemsAboveLine.Add(item);
            }
        }

        private void OnTriggerExit2D(Collider2D other)
        {
            if (other.TryGetComponent(out FruitItem item))
            {
                _itemsAboveLine.Remove(item);
            }
        }

        private void Update()
        {
            if (gameStateManager == null || !gameStateManager.IsOverflowMonitoringActive)
            {
                _overflowElapsed = 0f;
                UpdateWarningVisual();
                return;
            }

            if (Time.time < _suppressUntilTime)
            {
                _overflowElapsed = 0f;
                UpdateWarningVisual();
                return;
            }

            if (HasAnyOverflowingBoardItem())
            {
                _overflowElapsed += Time.deltaTime;
                if (_overflowElapsed >= graceSeconds)
                {
                    gameStateManager.TriggerOverflowLoss();
                }
            }
            else
            {
                _overflowElapsed = 0f;
            }

            UpdateWarningVisual();
        }

        private void UpdateWarningVisual()
        {
            if (warningLineRenderer == null)
            {
                return;
            }

            float progress = OverflowProgress;
            if (progress <= 0.01f)
            {
                warningLineRenderer.color = idleLineColor;
                return;
            }

            float blink = 0.5f + 0.5f * Mathf.Sin(Time.time * Mathf.Lerp(10f, 24f, progress));
            warningLineRenderer.color = Color.Lerp(idleLineColor, dangerLineColor, Mathf.Max(progress, blink));
        }

        private bool HasAnyOverflowingBoardItem()
        {
            _itemsAboveLine.RemoveWhere(item => item == null);
            foreach (FruitItem item in _itemsAboveLine)
            {
                if (item.HasEnteredBucket && !item.IsMerging && item.Age >= minItemAgeSeconds)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
