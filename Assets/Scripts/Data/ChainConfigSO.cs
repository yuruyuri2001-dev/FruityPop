using System;
using System.Collections.Generic;
using UnityEngine;

namespace SuikaDelivery.Data
{
    public enum ChainVisualShape
    {
        Circle = 0,
        RoundedHex = 1
    }

    [Serializable]
    public struct ChainTierEntry
    {
        [Min(1)] public int tier;
        public string label;
        [Min(0.1f)] public float radius;
        public Color tint;
        [Min(0)] public int spawnWeight;

        [Header("Crayon Animation")]
        public Sprite[] animationFrames;
        [Min(1f)] public float animationFps;

        [Header("Fitted Body Collider (normalized to unit diameter 1.0)")]
        public bool useCapsuleCollider;
        public Vector2 colliderSize;
        public Vector2 visualOffset;

        public Sprite GetIconSprite()
        {
            if (animationFrames != null)
            {
                for (int i = 0; i < animationFrames.Length; i++)
                {
                    if (animationFrames[i] != null)
                    {
                        return animationFrames[i];
                    }
                }
            }

            return null;
        }
    }

    [CreateAssetMenu(fileName = "ChainConfig", menuName = "SuikaDelivery/Chain Config")]
    public class ChainConfigSO : ScriptableObject
    {
        public string chainId = "fruit";
        public string displayName = "Trái Cây";
        public ChainVisualShape visualShape = ChainVisualShape.Circle;

        [Header("Physics & Merge")]
        public PhysicsMaterial2D physicsMaterial;
        [Min(0.1f)] public float colliderDensity = 1f;
        [Min(0f)] public float angularDamping = 0.2f;
        public bool popAtMaxTier;

        public List<ChainTierEntry> tiers = new List<ChainTierEntry>();

        public int MaxTier => tiers.Count;

        public Sprite GetShapeSprite(Sprite circleSprite, Sprite hexSprite)
        {
            return visualShape == ChainVisualShape.RoundedHex && hexSprite != null
                ? hexSprite
                : circleSprite;
        }

        public string GetTierLabel(int tier)
        {
            return TryGetTier(tier, out ChainTierEntry entry) ? entry.label : $"Lv{tier}";
        }

        public bool TryGetTierIcon(int tier, out Sprite icon)
        {
            if (TryGetTier(tier, out ChainTierEntry entry))
            {
                icon = entry.GetIconSprite();
                return icon != null;
            }

            icon = null;
            return false;
        }

        public bool TryGetTier(int tier, out ChainTierEntry entry)
        {
            for (int i = 0; i < tiers.Count; i++)
            {
                if (tiers[i].tier == tier)
                {
                    entry = tiers[i];
                    return true;
                }
            }

            entry = default;
            return false;
        }

        public int RollSpawnTier(System.Random rng)
        {
            int totalWeight = 0;
            for (int i = 0; i < tiers.Count; i++)
            {
                if (tiers[i].spawnWeight > 0)
                {
                    totalWeight += tiers[i].spawnWeight;
                }
            }

            if (totalWeight <= 0)
            {
                return tiers.Count > 0 ? tiers[0].tier : 1;
            }

            int roll = rng.Next(totalWeight);
            int cumulative = 0;
            for (int i = 0; i < tiers.Count; i++)
            {
                if (tiers[i].spawnWeight <= 0)
                {
                    continue;
                }

                cumulative += tiers[i].spawnWeight;
                if (roll < cumulative)
                {
                    return tiers[i].tier;
                }
            }

            return tiers[0].tier;
        }
    }
}
