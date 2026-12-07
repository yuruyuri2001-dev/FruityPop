using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace SuikaDelivery.UI
{
    /// <summary>
    /// Hiệu ứng nhấn ép nhẹ như dán sticker khi chạm vào nút UI.
    /// </summary>
    public class StickerButtonPunch : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
    {
        [SerializeField] private float pressedScale = 0.92f;
        [SerializeField] private float springSpeed = 16f;

        private Button _button;
        private Vector3 _baseScale = Vector3.one;
        private Vector3 _targetScale = Vector3.one;

        private void Awake()
        {
            _button = GetComponent<Button>();
            _baseScale = transform.localScale;
            _targetScale = _baseScale;
        }

        public void OnPointerDown(PointerEventData eventData)
        {
            if (_button != null && !_button.interactable)
            {
                return;
            }

            _targetScale = _baseScale * pressedScale;
        }

        public void OnPointerUp(PointerEventData eventData)
        {
            _targetScale = _baseScale;
            if (_button == null || _button.interactable)
            {
                transform.localScale = _baseScale * 1.07f;
            }
        }

        public void OnPointerExit(PointerEventData eventData)
        {
            _targetScale = _baseScale;
        }

        private void Update()
        {
            if ((transform.localScale - _targetScale).sqrMagnitude > 0.00001f)
            {
                transform.localScale = Vector3.Lerp(transform.localScale, _targetScale, Time.unscaledDeltaTime * springSpeed);
            }
        }
    }
}
