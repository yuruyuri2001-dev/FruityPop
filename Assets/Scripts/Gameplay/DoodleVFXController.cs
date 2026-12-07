using UnityEngine;

namespace SuikaDelivery.Gameplay
{
    /// <summary>
    /// Điều phối hiệu ứng hạt doodle (ngôi sao, xoáy, confetti) khi merge và giao đơn.
    /// Dùng ParticleSystem.Emit để tránh cấp phát rác bộ nhớ (zero GC).
    /// </summary>
    public class DoodleVFXController : MonoBehaviour
    {
        [Header("Particle Systems")]
        [SerializeField] private ParticleSystem mergeStarSystem;
        [SerializeField] private ParticleSystem mergeConfettiSystem;
        [SerializeField] private ParticleSystem deliveryConfettiSystem;

        public void PlayMergeBurst(Vector3 worldPos, float radius, Color tint)
        {
            float scale = Mathf.Clamp(radius / 0.7f, 0.7f, 2.2f);
            Color brightTint = Color.Lerp(tint, Color.white, 0.25f);

            EmitBurst(mergeStarSystem, worldPos, 10, 0.28f * scale, 0.48f * scale, 2.2f * scale, 4.4f * scale, brightTint);
            EmitBurst(mergeConfettiSystem, worldPos, 12, 0.16f * scale, 0.30f * scale, 2.8f * scale, 5.2f * scale, tint);
        }

        public void PlayDeliveryItemBurst(Vector3 worldPos, Color tint)
        {
            EmitBurst(mergeStarSystem, worldPos, 8, 0.24f, 0.42f, 2.0f, 4.2f, Color.Lerp(tint, Color.yellow, 0.35f));
            EmitBurst(deliveryConfettiSystem, worldPos, 10, 0.18f, 0.34f, 2.5f, 5.0f, tint);
        }

        public void PlayOrderCompletedBurst(Vector3 worldPos)
        {
            Color[] celebrationColors =
            {
                new Color(1.0f, 0.86f, 0.16f, 1f),
                new Color(0.28f, 0.85f, 0.48f, 1f),
                new Color(1.0f, 0.34f, 0.58f, 1f),
                new Color(0.22f, 0.68f, 1.0f, 1f),
            };

            for (int i = 0; i < celebrationColors.Length; i++)
            {
                EmitBurst(deliveryConfettiSystem, worldPos, 7, 0.20f, 0.40f, 3.0f, 6.2f, celebrationColors[i]);
            }

            EmitBurst(mergeStarSystem, worldPos, 12, 0.30f, 0.55f, 2.4f, 5.2f, Color.white);
        }

        private static void EmitBurst(
            ParticleSystem ps,
            Vector3 center,
            int count,
            float minSize,
            float maxSize,
            float minSpeed,
            float maxSpeed,
            Color tint)
        {
            if (ps == null)
            {
                return;
            }

            ParticleSystem.EmitParams emitParams = new ParticleSystem.EmitParams();
            for (int i = 0; i < count; i++)
            {
                float angle = Random.Range(0f, Mathf.PI * 2f);
                float speed = Random.Range(minSpeed, maxSpeed);
                emitParams.position = center + new Vector3(Random.Range(-0.12f, 0.12f), Random.Range(-0.12f, 0.12f), -0.2f);
                emitParams.velocity = new Vector3(Mathf.Cos(angle) * speed, Mathf.Sin(angle) * speed + 1.2f, 0f);
                emitParams.startSize = Random.Range(minSize, maxSize);
                emitParams.startColor = tint;
                emitParams.rotation = Random.Range(0f, 360f);
                ps.Emit(emitParams, 1);
            }
        }
    }
}
