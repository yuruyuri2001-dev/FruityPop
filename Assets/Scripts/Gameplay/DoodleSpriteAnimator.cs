using System.Collections.Generic;
using SuikaDelivery.Core;
using UnityEngine;

namespace SuikaDelivery.Gameplay
{
    /// <summary>
    /// Phát hoạt ảnh boiling-line nhẹ bằng cách xoay vòng mảng Sprite ở tốc độ 6-8 FPS, không cần Animator Controller.
    /// </summary>
    public class DoodleSpriteAnimator : MonoBehaviour
    {
        [SerializeField] private SpriteRenderer targetRenderer;
        [SerializeField, Min(1f)] private float defaultFps = 7f;

        private readonly List<Sprite> _validFrames = new List<Sprite>(4);
        private float _fps = 7f;
        private float _elapsed;
        private int _startOffset;
        private int _lastAppliedIndex = -1;

        public bool HasFrames => _validFrames.Count > 0;

        private void Awake()
        {
            if (targetRenderer == null)
            {
                targetRenderer = GetComponent<SpriteRenderer>();
            }
        }

        public void SetFrames(Sprite[] frames, float fps, bool randomizeStartFrame = true)
        {
            _validFrames.Clear();
            if (frames != null)
            {
                for (int i = 0; i < frames.Length; i++)
                {
                    if (frames[i] != null)
                    {
                        _validFrames.Add(frames[i]);
                    }
                }
            }

            _fps = fps > 0.5f ? fps : defaultFps;
            _elapsed = 0f;
            _lastAppliedIndex = -1;
            _startOffset = randomizeStartFrame && _validFrames.Count > 1
                ? Random.Range(0, _validFrames.Count)
                : 0;

            ApplyFrameAtCurrentTime();
        }

        public void ClearFrames()
        {
            _validFrames.Clear();
            _lastAppliedIndex = -1;
        }

        private void Update()
        {
            if (_validFrames.Count <= 1 || targetRenderer == null)
            {
                return;
            }

            _elapsed += Time.deltaTime;
            ApplyFrameAtCurrentTime();
        }

        private void ApplyFrameAtCurrentTime()
        {
            if (targetRenderer == null || _validFrames.Count == 0)
            {
                return;
            }

            int idx = DoodleFrameMath.ComputeFrameIndex(_startOffset, _elapsed, _fps, _validFrames.Count);
            if (idx >= 0 && idx < _validFrames.Count && idx != _lastAppliedIndex)
            {
                _lastAppliedIndex = idx;
                targetRenderer.sprite = _validFrames[idx];
            }
        }
    }
}
