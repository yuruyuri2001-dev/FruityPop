using System.Collections.Generic;
using SuikaDelivery.Core;
using SuikaDelivery.Data;
using SuikaDelivery.Gameplay;
using SuikaDelivery.UI;
using TMPro;
using UnityEditor;
using UnityEngine;

namespace SuikaDelivery.Editor
{
    /// <summary>
    /// Kiểm tra toàn vẹn Scene, Prefab, ScriptableObject (11-tier Fruit Chain), Font TMP,
    /// Sprite Import và tất cả tham chiếu bản Suika Trái Cây (không còn Quán ăn hay Dâng sàn).
    /// </summary>
    public static class ProjectHealthValidator
    {
        private const string SampleScenePath = "Assets/Scenes/SampleScene.unity";

        [MenuItem("Tools/SuikaDelivery/Validate Project Health")]
        public static void ValidateAll()
        {
            if (UnityEngine.SceneManagement.SceneManager.GetActiveScene().path != SampleScenePath)
            {
                UnityEditor.SceneManagement.EditorSceneManager.OpenScene(
                    SampleScenePath,
                    UnityEditor.SceneManagement.OpenSceneMode.Single);
            }

            List<string> issues = new List<string>();

            ValidateSpriteMeshType("Assets/Art/Crayon/Environment/overflow_zigzag.png", issues);
            ValidateSpriteMeshType("Assets/Art/Crayon/UI/ui_torn_paper_card.png", issues);
            ValidateSpriteMeshType("Assets/Art/Crayon/UI/ui_sticker_button.png", issues);
            ValidateSpriteMeshType("Assets/Art/Crayon/UI/ui_wood_bar.png", issues);

            TMP_FontAsset font = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>("Assets/Art/Crayon/Fonts/CrayonFont_SDF.asset");
            if (font == null)
            {
                issues.Add("Thiếu Assets/Art/Crayon/Fonts/CrayonFont_SDF.asset.");
            }
            else if (font.atlasPopulationMode == AtlasPopulationMode.DynamicOS || font.sourceFontFile == null)
            {
                issues.Add("CrayonFont_SDF.asset đang trỏ font hệ điều hành (DynamicOS / thiếu sourceFontFile). Hãy chạy SetupAll.");
            }

            ChainConfigSO fruit = AssetDatabase.LoadAssetAtPath<ChainConfigSO>("Assets/Configs/Chain_Fruit.asset");
            ValidateFruitChain(fruit, issues);

            FruitItem prefab = AssetDatabase.LoadAssetAtPath<FruitItem>("Assets/Prefabs/FruitItem.prefab");
            if (prefab == null)
            {
                issues.Add("Thiếu Assets/Prefabs/FruitItem.prefab.");
            }
            else
            {
                SerializedObject pfSo = new SerializedObject(prefab);
                RequireRef(pfSo, "bodyRenderer", "FruitItem.prefab", issues);
                RequireRef(pfSo, "highlightBorder", "FruitItem.prefab", issues);
                RequireRef(pfSo, "streakRingRenderer", "FruitItem.prefab", issues);
                RequireRef(pfSo, "streakGlintRenderer", "FruitItem.prefab", issues);
                RequireRef(pfSo, "tierLabel", "FruitItem.prefab", issues);
                RequireRef(pfSo, "circleSprite", "FruitItem.prefab", issues);
                if (System.IO.File.Exists("Assets/Art/Crayon/Fruits/orb_gold.png"))
                {
                    SerializedProperty goldProp = pfSo.FindProperty("goldOrbFrames");
                    if (goldProp == null || goldProp.arraySize == 0)
                    {
                        issues.Add("FruitItem.prefab thiếu goldOrbFrames dù orb_gold.png đã có.");
                    }
                }
                if (System.IO.File.Exists("Assets/Art/Crayon/Fruits/orb_bronze.png"))
                {
                    RequireRef(pfSo, "bronzeOrbSprite", "FruitItem.prefab", issues);
                }
            }

            // Ensure legacy shelf-floor and restaurant objects are completely gone from scene
            if (GameObject.Find("LoadingRack") != null || GameObject.Find("LockedShelfRows") != null)
            {
                issues.Add("Scene vẫn còn sót đối tượng dâng sàn (LoadingRack / LockedShelfRows).");
            }

            if (GameObject.Find("RestaurantHubOverlay") != null)
            {
                issues.Add("Scene vẫn còn sót RestaurantHubOverlay của hệ thống Quán ăn.");
            }

            GameObject floorGo = GameObject.Find("Floor");
            if (floorGo == null)
            {
                issues.Add("Scene thiếu collider Floor của Bucket.");
            }
            else if (floorGo.transform.position.y > -4.95f)
            {
                issues.Add($"Floor đang ở y={floorGo.transform.position.y:0.00} (chưa hạ xuống sát đáy khung trắng -5.05).");
            }

            GameStateManager gsm = Object.FindAnyObjectByType<GameStateManager>();
            if (gsm == null)
            {
                issues.Add("Scene hiện tại không có GameStateManager.");
            }
            else
            {
                SerializedObject gsmSo = new SerializedObject(gsm);
                RequireRef(gsmSo, "fruitChain", "GameStateManager", issues);
                RequireRef(gsmSo, "fruitPrefab", "GameStateManager", issues);
                RequireRef(gsmSo, "itemsContainer", "GameStateManager", issues);
                RequireRef(gsmSo, "bucketRootTransform", "GameStateManager", issues);
                RequireRef(gsmSo, "overflowSensor", "GameStateManager", issues);
                RequireRef(gsmSo, "spawnerController", "GameStateManager", issues);
                RequireRef(gsmSo, "orderBarUI", "GameStateManager", issues);
                RequireRef(gsmSo, "vfxController", "GameStateManager", issues);
                RequireRef(gsmSo, "soundFX", "GameStateManager", issues);
                RequireRef(gsmSo, "bronzeOrbProjectileSprite", "GameStateManager", issues);
            }

            SpawnerController spawner = Object.FindAnyObjectByType<SpawnerController>();
            if (spawner == null)
            {
                issues.Add("Scene hiện tại không có SpawnerController.");
            }
            else
            {
                SerializedObject spawnerSo = new SerializedObject(spawner);
                RequireRef(spawnerSo, "gameStateManager", "SpawnerController", issues);
                RequireRef(spawnerSo, "orderBarUI", "SpawnerController", issues);
                RequireRef(spawnerSo, "fruitPrefab", "SpawnerController", issues);
                RequireRef(spawnerSo, "itemsContainer", "SpawnerController", issues);
                RequireRef(spawnerSo, "mainCamera", "SpawnerController", issues);
                RequireRef(spawnerSo, "previewRenderer", "SpawnerController", issues);
                RequireRef(spawnerSo, "previewStreakRing", "SpawnerController", issues);
                RequireRef(spawnerSo, "aimGuideLine", "SpawnerController", issues);
                RequireRef(spawnerSo, "circleSprite", "SpawnerController", issues);

                float floorY = spawnerSo.FindProperty("bucketFloorY").floatValue;
                if (floorY > -4.70f)
                {
                    issues.Add($"SpawnerController.bucketFloorY đang là {floorY:0.00} (cần <= -4.70 để đường ngắm chạm đáy mới).");
                }
            }

            BucketOverflowSensor overflow = Object.FindAnyObjectByType<BucketOverflowSensor>();
            if (overflow == null)
            {
                issues.Add("Scene hiện tại không có BucketOverflowSensor.");
            }
            else
            {
                SerializedObject ovSo = new SerializedObject(overflow);
                RequireRef(ovSo, "gameStateManager", "BucketOverflowSensor", issues);
                RequireRef(ovSo, "warningLineRenderer", "BucketOverflowSensor", issues);
            }

            SoundEffectsManager sfx = Object.FindAnyObjectByType<SoundEffectsManager>();
            if (sfx == null)
            {
                issues.Add("Scene hiện tại không có SoundEffectsManager.");
            }

            OrderBarUI ui = Object.FindAnyObjectByType<OrderBarUI>();
            if (ui == null)
            {
                issues.Add("Scene hiện tại không có OrderBarUI.");
            }
            else
            {
                SerializedObject uiSo = new SerializedObject(ui);
                RequireRef(uiSo, "gameStateManager", "OrderBarUI", issues);
                RequireRef(uiSo, "spawnerController", "OrderBarUI", issues);
                RequireRef(uiSo, "fallbackCircleSprite", "OrderBarUI", issues);
                RequireRef(uiSo, "hudRoot", "OrderBarUI", issues);
                RequireRef(uiSo, "scoreText", "OrderBarUI", issues);
                RequireRef(uiSo, "bestScoreText", "OrderBarUI", issues);
                RequireRef(uiSo, "restartButton", "OrderBarUI", issues);
                RequireRef(uiSo, "muteButton", "OrderBarUI", issues);
                RequireRef(uiSo, "truckTrackArea", "OrderBarUI", issues);
                RequireRef(uiSo, "truckRect", "OrderBarUI", issues);
                RequireRef(uiSo, "singleOrderCardBg", "OrderBarUI", issues);
                RequireRef(uiSo, "singleOrderIcon", "OrderBarUI", issues);
                RequireRef(uiSo, "nextPreviewIcon", "OrderBarUI", issues);
                RequireRef(uiSo, "startPanel", "OrderBarUI", issues);
                RequireRef(uiSo, "startPlayButton", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeSkillButton", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeHintBar", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeExitHintTile", "OrderBarUI", issues);
                RequireRef(uiSo, "bravoBannerRect", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeTutorialDimmer", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeTutorialOverlayRoot", "OrderBarUI", issues);
                RequireRef(uiSo, "bronzeTutorialPointer", "OrderBarUI", issues);
                RequireRef(uiSo, "endPanel", "OrderBarUI", issues);
                RequireRef(uiSo, "endRestartButton", "OrderBarUI", issues);

                SerializedProperty hintBtnsProp = uiSo.FindProperty("bronzeHintButtons");
                int expectedHintSlots = SingleOrderOrbsCore.BronzeSkillMaxTier - SingleOrderOrbsCore.BronzeSkillMinTier + 1;
                if (hintBtnsProp == null || hintBtnsProp.arraySize != expectedHintSlots)
                {
                    issues.Add($"OrderBarUI cần đúng {expectedHintSlots} bronzeHintButtons (Lv1-5).");
                }

                SerializedProperty evoIconsProp = uiSo.FindProperty("evolutionFruitIcons");
                if (evoIconsProp == null || evoIconsProp.arraySize != SingleOrderOrbsCore.MaxFruitTier)
                {
                    issues.Add($"OrderBarUI cần đúng {SingleOrderOrbsCore.MaxFruitTier} evolutionFruitIcons (Lv1-14).");
                }

                SerializedProperty pipsProp = uiSo.FindProperty("rhythmPips");
                if (pipsProp == null || pipsProp.arraySize != SingleOrderOrbsCore.MaxDropsPerOrder)
                {
                    issues.Add($"OrderBarUI cần đúng {SingleOrderOrbsCore.MaxDropsPerOrder} rhythmPips.");
                }
            }

            if (issues.Count == 0)
            {
                Debug.Log("[ProjectHealthValidator] Tất cả kiểm tra đều đạt (0 vấn đề)!");
            }
            else
            {
                for (int i = 0; i < issues.Count; i++)
                {
                    Debug.LogWarning($"[ProjectHealthValidator] #{i + 1}: {issues[i]}");
                }
            }
        }

        private static void RequireRef(SerializedObject so, string propName, string ownerName, List<string> issues)
        {
            SerializedProperty prop = so.FindProperty(propName);
            if (prop == null || prop.objectReferenceValue == null)
            {
                issues.Add($"{ownerName}.{propName} đang bị null.");
            }
        }

        private static void ValidateSpriteMeshType(string path, List<string> issues)
        {
            TextureImporter importer = AssetImporter.GetAtPath(path) as TextureImporter;
            if (importer == null)
            {
                issues.Add($"Không tìm thấy sprite {path}.");
                return;
            }

            TextureImporterSettings settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            if (settings.spriteMeshType != SpriteMeshType.FullRect)
            {
                issues.Add($"{path} đang dùng Mesh Type khác FullRect ({settings.spriteMeshType}).");
            }
        }

        private static void ValidateFruitChain(ChainConfigSO chain, List<string> issues)
        {
            if (chain == null)
            {
                issues.Add("Thiếu Assets/Configs/Chain_Fruit.asset.");
                return;
            }

            if (!chain.popAtMaxTier)
            {
                issues.Add("Chain_Fruit phải bật popAtMaxTier = true cho Lv14 Trùm Cầu Vồng.");
            }

            if (chain.tiers == null || chain.tiers.Count != SingleOrderOrbsCore.MaxFruitTier)
            {
                issues.Add($"Chain_Fruit phải có đúng {SingleOrderOrbsCore.MaxFruitTier} tiers (hiện có {(chain.tiers != null ? chain.tiers.Count : 0)}).");
                return;
            }

            for (int i = 0; i < chain.tiers.Count; i++)
            {
                ChainTierEntry entry = chain.tiers[i];
                if (entry.tier <= 8)
                {
                    if (entry.GetIconSprite() == null)
                    {
                        issues.Add($"Chain_Fruit tier {entry.tier} ({entry.label}) thiếu Crayon sprite.");
                    }
                }
                else
                {
                    // Lv9-11 placeholder allowed (rendered via circle_256 + tint + tierLabel)
                    if (string.IsNullOrEmpty(entry.label) || entry.radius <= 0f)
                    {
                        issues.Add($"Chain_Fruit tier {entry.tier} thiếu label hoặc radius hợp lệ.");
                    }
                }
            }
        }
    }
}
