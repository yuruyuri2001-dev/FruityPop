using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using SuikaDelivery.Core;
using SuikaDelivery.Data;
using SuikaDelivery.Gameplay;
using SuikaDelivery.UI;
using TMPro;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.U2D.Sprites;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem.UI;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

namespace SuikaDelivery.Editor
{
    public static class CrayonArtSetup
    {
        private const string CrayonRoot = "Assets/Art/Crayon";
        private const string FruitsDir = CrayonRoot + "/Fruits";
        private const string EnvDir = CrayonRoot + "/Environment";
        private const string VfxDir = CrayonRoot + "/VFX";
        private const string UiDir = CrayonRoot + "/UI";
        private const string FontsDir = CrayonRoot + "/Fonts";
        private const string MaterialsDir = CrayonRoot + "/Materials";
        private const string GreyboxDir = "Assets/Art/Greybox";
        private const string ConfigDir = "Assets/Configs";
        private const string PrefabDir = "Assets/Prefabs";
        private const string PhysicsDir = "Assets/Physics";
        private const string ScenePath = "Assets/Scenes/SampleScene.unity";
        private const string UnlitSpriteMaterialPath = "Packages/com.unity.render-pipelines.universal/Runtime/Materials/Sprite-Unlit-Default.mat";
        private const string TmpEssentialsPackagePath = "Packages/com.unity.ugui/Package Resources/TMP Essential Resources.unitypackage";
        private const string FallbackTtfPath = "Assets/TextMesh Pro/Fonts/LiberationSans.ttf";

        private static int _tmpImportRetryCount;
        private static bool _autoRepairRan;

        [InitializeOnLoadMethod]
        private static void RegisterAutoSceneCheck()
        {
            EditorApplication.delayCall += TryMigrateOrRepairActiveScene;
            EditorApplication.playModeStateChanged -= OnPlayModeStateChanged;
            EditorApplication.playModeStateChanged += OnPlayModeStateChanged;
        }

        private static void OnPlayModeStateChanged(PlayModeStateChange change)
        {
            if (change == PlayModeStateChange.EnteredEditMode)
            {
                _autoRepairRan = false;
                EditorApplication.delayCall += TryMigrateOrRepairActiveScene;
            }
        }

        private static void TryMigrateOrRepairActiveScene()
        {
            if (_autoRepairRan || EditorApplication.isPlayingOrWillChangePlaymode || BuildPipeline.isBuildingPlayer || Application.isBatchMode)
            {
                return;
            }
            _autoRepairRan = true;

            Scene activeScene = SceneManager.GetActiveScene();
            if (!activeScene.IsValid() || !activeScene.isLoaded || activeScene.path != ScenePath)
            {
                return;
            }

            GameStateManager gsm = UnityEngine.Object.FindAnyObjectByType<GameStateManager>();
            SpawnerController spawner = UnityEngine.Object.FindAnyObjectByType<SpawnerController>();
            SoundEffectsManager sfx = UnityEngine.Object.FindAnyObjectByType<SoundEffectsManager>();
            OrderBarUI orderBar = UnityEngine.Object.FindAnyObjectByType<OrderBarUI>();

            if (gsm == null || spawner == null || sfx == null || orderBar == null)
            {
                Debug.Log("[CrayonArtSetup] Scene thiếu thành phần cốt lõi, tự động chạy SetupAll để dựng lại...");
                SetupAll();
                return;
            }

            SerializedObject gsmSo = new SerializedObject(gsm);
            SerializedObject uiSo = new SerializedObject(orderBar);

            bool needsAssetRefresh = false;
            FruitItem prefab = AssetDatabase.LoadAssetAtPath<FruitItem>($"{PrefabDir}/FruitItem.prefab");
            if (prefab != null)
            {
                SerializedObject pfSo = new SerializedObject(prefab);
                SerializedProperty goldProp = pfSo.FindProperty("goldOrbFrames");
                SerializedProperty bronzeProp = pfSo.FindProperty("bronzeOrbSprite");
                if (File.Exists($"{FruitsDir}/orb_gold.png") && (goldProp == null || goldProp.arraySize == 0))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/orb_bronze.png") && (bronzeProp == null || bronzeProp.objectReferenceValue == null))
                {
                    needsAssetRefresh = true;
                }
            }

            ChainConfigSO chain = gsmSo.FindProperty("fruitChain").objectReferenceValue as ChainConfigSO;
            if (chain != null)
            {
                if (chain.tiers == null || chain.tiers.Count != SingleOrderOrbsCore.MaxFruitTier)
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_01_vai.png") &&
                    (!chain.TryGetTier(1, out ChainTierEntry t1) || t1.label != "Vải" || t1.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_02_nhan.png") &&
                    (!chain.TryGetTier(2, out ChainTierEntry t2) || t2.label != "Nhãn" || t2.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_09_dua.png") &&
                    (!chain.TryGetTier(9, out ChainTierEntry t9) || t9.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_10_dualuoi.png") &&
                    (!chain.TryGetTier(10, out ChainTierEntry t10) || t10.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_11_duahau.png") &&
                    (!chain.TryGetTier(11, out ChainTierEntry t11) || t11.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_12_bingo.png") &&
                    (!chain.TryGetTier(12, out ChainTierEntry t12) || t12.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_13_duahoangkim.png") &&
                    (!chain.TryGetTier(13, out ChainTierEntry t13) || t13.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
                if (File.Exists($"{FruitsDir}/fruit_14_trumcauvong.png") &&
                    (!chain.TryGetTier(14, out ChainTierEntry t14) || t14.GetIconSprite() == null))
                {
                    needsAssetRefresh = true;
                }
            }

            bool missingWoodCrate = File.Exists($"{EnvDir}/bucket_wood_frame.png") && GameObject.Find("BucketWoodFrame") == null;
            bool missingStartLogo = File.Exists($"{UiDir}/ui_game_logo.png") && GameObject.Find("StartLogo") == null;
            bool missingStartHero = File.Exists($"{UiDir}/ui_start_hero_truck.png") && GameObject.Find("StartHeroTruck") == null;
            bool staleStartBest = GameObject.Find("StartBestRow") != null;
            bool missingBronzeSkillUI = GameObject.Find("BtnBronzeSkill") == null || GameObject.Find("BronzeHintBar") == null;
            bool missingBronzeTutUI = GameObject.Find("BronzeTutorialOverlay") == null;
            bool missingEvolutionBar = GameObject.Find("EvolutionBar") == null ||
                                       GameObject.Find("GoldBurstTray") != null ||
                                       GameObject.Find("BronzeExitHintTile") == null ||
                                       GameObject.Find("BravoBanner") == null ||
                                       GameObject.Find("BtnCancelBronze") != null ||
                                       GameObject.Find("BronzeChargeDot_0") != null;
            bool staleMultiFruit =
                (AssetImporter.GetAtPath($"{FruitsDir}/fruit_07_mit.png") is TextureImporter imp7 && imp7.spriteImportMode == SpriteImportMode.Multiple) ||
                (AssetImporter.GetAtPath($"{FruitsDir}/fruit_10_dualuoi.png") is TextureImporter imp10 && imp10.spriteImportMode == SpriteImportMode.Multiple);
            GameObject bravoGo = GameObject.Find("BravoBanner");
            bool missingBravoArt = File.Exists($"{UiDir}/ui_bravo_banner.png") &&
                                   (bravoGo == null || bravoGo.GetComponent<Image>()?.sprite == null);
            GameObject floorGo = GameObject.Find("Floor");
            BoxCollider2D floorCol = floorGo != null ? floorGo.GetComponent<BoxCollider2D>() : null;
            bool staleFloorCollider = floorCol == null ||
                                      Mathf.Abs(floorCol.size.x - 6.5f) > 0.002f ||
                                      Mathf.Abs(floorCol.size.y - 0.237507f) > 0.002f ||
                                      Mathf.Abs(floorCol.offset.x) > 0.002f ||
                                      Mathf.Abs(floorCol.offset.y - (-0.10937f)) > 0.002f;
            bool staleFruitColliders = prefab == null ||
                                       prefab.GetComponent<CapsuleCollider2D>() == null ||
                                       chain == null ||
                                       !chain.TryGetTier(5, out ChainTierEntry capsuleCheckT5) ||
                                       !capsuleCheckT5.useCapsuleCollider ||
                                       !chain.TryGetTier(12, out ChainTierEntry capsuleCheckT12) ||
                                       !capsuleCheckT12.useCapsuleCollider;

            if (chain == null ||
                needsAssetRefresh ||
                missingWoodCrate ||
                missingStartLogo ||
                missingStartHero ||
                staleStartBest ||
                missingBronzeSkillUI ||
                missingBronzeTutUI ||
                missingEvolutionBar ||
                staleMultiFruit ||
                missingBravoArt ||
                staleFloorCollider ||
                staleFruitColliders ||
                uiSo.FindProperty("scoreText")?.objectReferenceValue == null ||
                uiSo.FindProperty("startPanel")?.objectReferenceValue == null ||
                uiSo.FindProperty("truckRect")?.objectReferenceValue == null)
            {
                Debug.Log("[CrayonArtSetup] Phát hiện sprite mới hoặc scene cần đồng bộ, tự động chạy SetupAll...");
                SetupAll();
            }
        }

        private struct TierSpec
        {
            public int Tier;
            public string Label;
            public float Radius;
            public string HexColor;
            public int SpawnWeight;
            public string SheetFile;
            public float Ppu;
            public bool UseCapsule;
            public float ColliderW;
            public float ColliderH;
            public float VisOffsetX;
            public float VisOffsetY;
        }

        // 14-tier Fruit Chain with visually verified per-fruit body-fitted PPU & Circle/Capsule colliders (stems/leaves excluded for smooth Suika rolling)
        private static readonly TierSpec[] FruitSpecs =
        {
            new TierSpec { Tier = 1,  Label = "Vải",            Radius = 0.22f, HexColor = "#D92648", SpawnWeight = 25, SheetFile = "fruit_01_vai.png",          Ppu = 386.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX = +0.0026f, VisOffsetY = +0.0052f },
            new TierSpec { Tier = 2,  Label = "Nhãn",           Radius = 0.26f, HexColor = "#D99B38", SpawnWeight = 25, SheetFile = "fruit_02_nhan.png",         Ppu = 412.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX = +0.0024f, VisOffsetY = +0.0024f },
            new TierSpec { Tier = 3,  Label = "Măng cụt",       Radius = 0.31f, HexColor = "#6B2CA8", SpawnWeight = 25, SheetFile = "fruit_03_mangcut.png",      Ppu = 408.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX = +0.0025f, VisOffsetY = +0.0049f },
            new TierSpec { Tier = 4,  Label = "Táo ta",         Radius = 0.37f, HexColor = "#53B828", SpawnWeight = 25, SheetFile = "fruit_04_taota.png",        Ppu = 392.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY = +0.0179f },
            new TierSpec { Tier = 5,  Label = "Xoài",           Radius = 0.44f, HexColor = "#E6A312", SpawnWeight = 0,  SheetFile = "fruit_05_xoai.png",         Ppu = 370.0f, UseCapsule = true,  ColliderW = 0.9297f, ColliderH = 1.0757f, VisOffsetX = +0.0081f, VisOffsetY = +0.0324f },
            new TierSpec { Tier = 6,  Label = "Thanh long",     Radius = 0.52f, HexColor = "#EB287A", SpawnWeight = 0,  SheetFile = "fruit_06_thanhlong.png",    Ppu = 397.6f, UseCapsule = true,  ColliderW = 0.8954f, ColliderH = 1.1167f, VisOffsetX =  0.0000f, VisOffsetY =  0.0000f },
            new TierSpec { Tier = 7,  Label = "Mít",            Radius = 0.62f, HexColor = "#949E22", SpawnWeight = 0,  SheetFile = "fruit_07_mit.png",          Ppu = 422.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY = +0.0379f },
            new TierSpec { Tier = 8,  Label = "Sầu riêng",      Radius = 0.73f, HexColor = "#7CD41E", SpawnWeight = 0,  SheetFile = "fruit_08_saurieng.png",     Ppu = 440.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY =  0.0000f },
            new TierSpec { Tier = 9,  Label = "Dứa",            Radius = 0.86f, HexColor = "#E09B14", SpawnWeight = 0,  SheetFile = "fruit_09_dua.png",          Ppu = 396.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX = +0.0025f, VisOffsetY = +0.0909f },
            new TierSpec { Tier = 10, Label = "Dưa lưới",       Radius = 1.01f, HexColor = "#66B87A", SpawnWeight = 0,  SheetFile = "fruit_10_dualuoi.png",      Ppu = 418.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX = +0.0024f, VisOffsetY = +0.0455f },
            new TierSpec { Tier = 11, Label = "Dưa hấu",        Radius = 1.18f, HexColor = "#219653", SpawnWeight = 0,  SheetFile = "fruit_11_duahau.png",       Ppu = 402.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY = -0.0224f },
            new TierSpec { Tier = 12, Label = "Bí ngô",         Radius = 1.36f, HexColor = "#EE7218", SpawnWeight = 0,  SheetFile = "fruit_12_bingo.png",        Ppu = 401.2f, UseCapsule = true,  ColliderW = 1.0668f, ColliderH = 0.9372f, VisOffsetX =  0.0000f, VisOffsetY = +0.0449f },
            new TierSpec { Tier = 13, Label = "Dưa Hoàng Kim",  Radius = 1.56f, HexColor = "#F2C224", SpawnWeight = 0,  SheetFile = "fruit_13_duahoangkim.png",  Ppu = 412.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY = +0.0243f },
            new TierSpec { Tier = 14, Label = "Trùm Cầu Vồng",  Radius = 1.78f, HexColor = "#C84BF2", SpawnWeight = 0,  SheetFile = "fruit_14_trumcauvong.png", Ppu = 416.0f, UseCapsule = false, ColliderW = 1.0000f, ColliderH = 1.0000f, VisOffsetX =  0.0000f, VisOffsetY = +0.0072f },
        };

        [MenuItem("Tools/SuikaDelivery/Reset Bronze Tutorial")]
        public static void ResetBronzeTutorial()
        {
            PlayerPrefs.DeleteKey(GameStateManager.BronzeTutorialDonePrefKey);
            PlayerPrefs.DeleteKey(OrderBarUI.BronzeFullHintShownPrefKey);
            PlayerPrefs.Save();
            Debug.Log("[CrayonArtSetup] Đã reset cờ Tutorial Quả cầu & gợi ý đầy trần 3/3.");
        }

        [MenuItem("Tools/SuikaDelivery/Setup Crayon Art Scene")]
        public static void SetupAll()
        {
            if (EditorApplication.isPlayingOrWillChangePlaymode)
            {
                Debug.LogError("[CrayonArtSetup] Vui lòng thoát Play Mode trước khi chạy Setup Crayon Art Scene.");
                return;
            }

            EnsureDirectories();
            if (!EnsureTmpEssentialsReady())
            {
                return;
            }
            _tmpImportRetryCount = 0;

            Physics2D.positionIterations = 6;
            AssetDatabase.Refresh();

            // 1. Import & configure existing sprites (ZERO new image/audio files created; Drinks untouched)
            ImportEnvironmentAndUiSprites();
            PhysicsMaterial2D fruitMat = EnsurePhysicsMaterial();
            BuildOrUpdateChain("Chain_Fruit.asset", "fruit", "Trái Cây", ChainVisualShape.Circle, FruitsDir, FruitSpecs, fruitMat, 1.0f, 0.2f, true);

            // 2. Build / load TMP Font
            TMP_FontAsset crayonFont = EnsureTmpFontAsset();

            // 3. Load shared sprites & materials
            Material unlitSpriteMat = AssetDatabase.LoadAssetAtPath<Material>(UnlitSpriteMaterialPath);
            Sprite circleFallback = AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/circle_256.png");
            Sprite hexFallback = AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/hex_256.png");
            Sprite ringSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/highlight_doodle_ring.png")
                                ?? AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/ring_256.png");
            Sprite starGlintSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{VfxDir}/vfx_star.png");
            Sprite[] goldOrbFrames = ImportAndSliceSheet($"{FruitsDir}/orb_gold.png", 384f);
            Sprite[] bronzeOrbSprites = ImportAndSliceSheet($"{FruitsDir}/orb_bronze.png", 384f);
            Sprite bronzeOrbSprite = bronzeOrbSprites.Length > 0 ? bronzeOrbSprites[0] : null;

            CreateOrUpdateFruitPrefab(circleFallback, hexFallback, ringSprite, starGlintSprite, goldOrbFrames, bronzeOrbSprite, fruitMat, unlitSpriteMat);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();

            // 4. Rebuild SampleScene with Single-Order Gold & Bronze Orbs, SoundFX & clean HUD (no Restaurant Hub / no Shelf Floor)
            BuildCrayonScene(crayonFont, unlitSpriteMat);

            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[CrayonArtSetup] Đã hoàn tất setup Suika Trái Cây (1 Đơn · Bóng Vàng 6 Quả Nổ vs Bóng Đồng, không Quán ăn, sàn khớp đáy khung)!");
        }

        private static void EnsureDirectories()
        {
            string[] dirs = { CrayonRoot, FruitsDir, EnvDir, VfxDir, UiDir, FontsDir, MaterialsDir, ConfigDir, PrefabDir, PhysicsDir, "Assets/Scenes" };
            foreach (string d in dirs)
            {
                if (!Directory.Exists(d))
                {
                    Directory.CreateDirectory(d);
                }
            }
        }

        private static bool EnsureTmpEssentialsReady()
        {
            if (Resources.Load<TMP_Settings>("TMP Settings") != null)
            {
                return true;
            }

            if (AssetDatabase.LoadAssetAtPath<TMP_Settings>("Assets/TextMesh Pro/Resources/TMP Settings.asset") != null)
            {
                AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
                if (Resources.Load<TMP_Settings>("TMP Settings") != null)
                {
                    return true;
                }
            }
            else
            {
                string fullPkgPath = Path.GetFullPath(TmpEssentialsPackagePath);
                if (File.Exists(fullPkgPath))
                {
                    AssetDatabase.ImportPackage(fullPkgPath, interactive: false);
                }
            }

            if (_tmpImportRetryCount >= 2)
            {
                _tmpImportRetryCount = 0;
                Debug.LogError("[CrayonArtSetup] Không thể nạp TMP Settings sau khi import TMP Essential Resources.");
                return false;
            }

            _tmpImportRetryCount++;
            EditorApplication.delayCall += SetupAll;
            return false;
        }

        private static TMP_FontAsset EnsureTmpFontAsset()
        {
            const string outputFontPath = FontsDir + "/CrayonFont_SDF.asset";

            string[] fontGuids = AssetDatabase.FindAssets("t:Font", new[] { FontsDir });
            Font sourceFont = null;
            for (int i = 0; i < fontGuids.Length; i++)
            {
                string path = AssetDatabase.GUIDToAssetPath(fontGuids[i]);
                sourceFont = AssetDatabase.LoadAssetAtPath<Font>(path);
                if (sourceFont != null)
                {
                    break;
                }
            }

            if (sourceFont == null)
            {
                sourceFont = AssetDatabase.LoadAssetAtPath<Font>(FallbackTtfPath);
            }

            TMP_FontAsset existing = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>(outputFontPath);
            if (existing != null &&
                existing.atlasPopulationMode == AtlasPopulationMode.Dynamic &&
                existing.sourceFontFile != null &&
                (sourceFont == null || existing.sourceFontFile == sourceFont))
            {
                return existing;
            }

            TMP_FontAsset created = sourceFont != null
                ? TMP_FontAsset.CreateFontAsset(sourceFont, 64, 6, UnityEngine.TextCore.LowLevel.GlyphRenderMode.SDFAA, 1024, 1024, AtlasPopulationMode.Dynamic, true)
                : null;

            if (created == null)
            {
                return AssetDatabase.LoadAssetAtPath<TMP_FontAsset>("Assets/TextMesh Pro/Resources/Fonts & Materials/LiberationSans SDF.asset");
            }

            if (existing != null)
            {
                AssetDatabase.DeleteAsset(outputFontPath);
            }

            created.name = "CrayonFont_SDF";
            AssetDatabase.CreateAsset(created, outputFontPath);

            if (created.atlasTexture != null)
            {
                created.atlasTexture.name = "CrayonFont_SDF Atlas";
                AssetDatabase.AddObjectToAsset(created.atlasTexture, created);
            }

            if (created.material != null)
            {
                created.material.name = "CrayonFont_SDF Material";
                AssetDatabase.AddObjectToAsset(created.material, created);
            }

            EditorUtility.SetDirty(created);
            AssetDatabase.SaveAssets();
            return created;
        }

        private static void ImportEnvironmentAndUiSprites()
        {
            ConfigureSingleSprite($"{EnvDir}/bg_kraft_doodle.png", 70f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{EnvDir}/bucket_wood_frame.png", 93.273f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{EnvDir}/overflow_zigzag.png", 128f, Vector4.zero, TextureWrapMode.Repeat);
            ConfigureSingleSprite($"{EnvDir}/aim_chalk_dash.png", 64f, Vector4.zero, TextureWrapMode.Repeat);
            ConfigureSingleSprite($"{EnvDir}/highlight_doodle_ring.png", 256f, Vector4.zero, TextureWrapMode.Clamp);

            ConfigureSingleSprite($"{VfxDir}/vfx_star.png", 128f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{VfxDir}/vfx_swirl.png", 128f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{VfxDir}/vfx_confetti.png", 128f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{VfxDir}/vfx_spark.png", 128f, Vector4.zero, TextureWrapMode.Clamp);

            ConfigureSingleSprite($"{UiDir}/ui_torn_paper_card.png", 180f, new Vector4(52f, 60f, 52f, 125f), TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_sticker_button.png", 560f, new Vector4(140f, 82f, 140f, 82f), TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_wood_bar.png", 200f, new Vector4(65f, 36f, 65f, 36f), TextureWrapMode.Clamp);

            // Zero-text Truck & Wooden Craft UI assets
            ConfigureSingleSprite($"{UiDir}/ui_order_station.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_mini_truck.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_truck_road_strip.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_gold_burst_tray.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_next_fruit_frame.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_step_dot_spent.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_step_dot_active.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_step_dot_danger.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_icon_crown.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_btn_sound_on.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_btn_sound_off.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_btn_restart.png", 100f, Vector4.zero, TextureWrapMode.Clamp);

            // Popup banner, hand-lettered FRUIT DROP logo, Start Screen hero layers & tactile Play/Replay buttons
            ConfigureSingleSprite($"{UiDir}/ui_popup_banner.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_game_logo.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_btn_play.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_btn_replay_large.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_start_bg.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_start_hero_truck.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_tutorial_pointer.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_evolution_bar.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_evo_slot_frame.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_evo_slot_locked.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_evo_slot_unlocked.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_evo_question.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_bronze_hint_bar.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
            ConfigureSingleSprite($"{UiDir}/ui_bravo_banner.png", 100f, Vector4.zero, TextureWrapMode.Clamp);
        }

        private static void ConfigureSingleSprite(string path, float ppu, Vector4 border, TextureWrapMode wrap)
        {
            if (!File.Exists(path))
            {
                return;
            }

            TextureImporter importer = AssetImporter.GetAtPath(path) as TextureImporter;
            if (importer == null)
            {
                AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
                importer = AssetImporter.GetAtPath(path) as TextureImporter;
            }

            if (importer == null)
            {
                return;
            }

            importer.textureType = TextureImporterType.Sprite;
            importer.spriteImportMode = SpriteImportMode.Single;
            importer.spritePixelsPerUnit = ppu;
            importer.spriteBorder = border;
            importer.wrapMode = wrap;
            importer.filterMode = FilterMode.Bilinear;
            importer.mipmapEnabled = false;
            importer.alphaIsTransparency = true;

            TextureImporterSettings settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            settings.spriteMeshType = SpriteMeshType.FullRect;
            importer.SetTextureSettings(settings);

            importer.SaveAndReimport();
        }

        private static Sprite[] ImportAndSliceSheet(string assetPath, float ppu)
        {
            if (!File.Exists(assetPath))
            {
                return Array.Empty<Sprite>();
            }

            TextureImporter importer = AssetImporter.GetAtPath(assetPath) as TextureImporter;
            if (importer == null)
            {
                AssetDatabase.ImportAsset(assetPath, ImportAssetOptions.ForceUpdate);
                importer = AssetImporter.GetAtPath(assetPath) as TextureImporter;
            }

            if (importer == null)
            {
                return Array.Empty<Sprite>();
            }

            importer.textureType = TextureImporterType.Sprite;
            importer.spritePixelsPerUnit = ppu;
            importer.filterMode = FilterMode.Bilinear;
            importer.mipmapEnabled = false;
            importer.alphaIsTransparency = true;

            importer.GetSourceTextureWidthAndHeight(out int texW, out int texH);
            bool isFourFrameStrip = texW >= texH * 3 && texH > 0;

            if (!isFourFrameStrip)
            {
                importer.spriteImportMode = SpriteImportMode.Single;
                importer.SaveAndReimport();
                Sprite single = AssetDatabase.LoadAssetAtPath<Sprite>(assetPath);
                return single != null ? new[] { single } : Array.Empty<Sprite>();
            }

            importer.spriteImportMode = SpriteImportMode.Multiple;
            importer.SaveAndReimport();

            SpriteDataProviderFactories factory = new SpriteDataProviderFactories();
            factory.Init();
            ISpriteEditorDataProvider dataProvider = factory.GetSpriteEditorDataProviderFromObject(importer);
            if (dataProvider != null)
            {
                dataProvider.InitSpriteEditorDataProvider();
                string baseName = Path.GetFileNameWithoutExtension(assetPath);
                SpriteRect[] existingRects = dataProvider.GetSpriteRects();

                float cellW = texW / 4f;
                float cellH = texH;
                List<SpriteRect> rects = new List<SpriteRect>(4);
                List<SpriteNameFileIdPair> pairs = new List<SpriteNameFileIdPair>(4);
                for (int i = 0; i < 4; i++)
                {
                    string sliceName = $"{baseName}_{i}";
                    GUID spriteId = (existingRects != null && i < existingRects.Length)
                        ? existingRects[i].spriteID
                        : GUID.Generate();
                    SpriteRect rect = new SpriteRect
                    {
                        name = sliceName,
                        spriteID = spriteId,
                        rect = new Rect(i * cellW, 0f, cellW, cellH),
                        alignment = SpriteAlignment.Center,
                        pivot = new Vector2(0.5f, 0.5f)
                    };
                    rects.Add(rect);
                    pairs.Add(new SpriteNameFileIdPair(sliceName, spriteId));
                }

                dataProvider.SetSpriteRects(rects.ToArray());
                ISpriteNameFileIdDataProvider nameIdProvider = dataProvider.GetDataProvider<ISpriteNameFileIdDataProvider>();
                if (nameIdProvider != null)
                {
                    nameIdProvider.SetNameFileIdPairs(pairs);
                }

                dataProvider.Apply();
                importer.SaveAndReimport();
            }

            return AssetDatabase.LoadAllAssetsAtPath(assetPath)
                .OfType<Sprite>()
                .OrderBy(s => s.rect.x)
                .ToArray();
        }

        private static ChainConfigSO BuildOrUpdateChain(
            string assetFileName,
            string chainId,
            string displayName,
            ChainVisualShape shape,
            string sheetFolder,
            TierSpec[] specs,
            PhysicsMaterial2D physicsMat,
            float colliderDensity,
            float angularDamping,
            bool popAtMaxTier)
        {
            string path = $"{ConfigDir}/{assetFileName}";
            ChainConfigSO asset = GetOrCreateSO<ChainConfigSO>(path);
            asset.chainId = chainId;
            asset.displayName = displayName;
            asset.visualShape = shape;
            asset.physicsMaterial = physicsMat;
            asset.colliderDensity = colliderDensity;
            asset.angularDamping = angularDamping;
            asset.popAtMaxTier = popAtMaxTier;
            asset.tiers = new List<ChainTierEntry>(specs.Length);

            for (int i = 0; i < specs.Length; i++)
            {
                TierSpec spec = specs[i];
                ColorUtility.TryParseHtmlString(spec.HexColor, out Color tint);
                Sprite[] rawFrames = string.IsNullOrEmpty(spec.SheetFile)
                    ? Array.Empty<Sprite>()
                    : ImportAndSliceSheet($"{sheetFolder}/{spec.SheetFile}", spec.Ppu);
                // Strictly static fruits: keep only Frame 0 so every fruit is a crisp still sprite
                Sprite[] frames = rawFrames.Length > 0 ? new[] { rawFrames[0] } : Array.Empty<Sprite>();

                asset.tiers.Add(new ChainTierEntry
                {
                    tier = spec.Tier,
                    label = spec.Label,
                    radius = spec.Radius,
                    tint = tint,
                    spawnWeight = spec.SpawnWeight,
                    animationFrames = frames,
                    animationFps = 7f,
                    useCapsuleCollider = spec.UseCapsule,
                    colliderSize = new Vector2(spec.ColliderW, spec.ColliderH),
                    visualOffset = new Vector2(spec.VisOffsetX, spec.VisOffsetY)
                });
            }

            EditorUtility.SetDirty(asset);
            return asset;
        }

        private static PhysicsMaterial2D EnsurePhysicsMaterial()
        {
            string path = $"{PhysicsDir}/FruitPhysics.physicsMaterial2D";
            PhysicsMaterial2D mat = AssetDatabase.LoadAssetAtPath<PhysicsMaterial2D>(path);
            if (mat == null)
            {
                mat = new PhysicsMaterial2D("FruitPhysics");
                AssetDatabase.CreateAsset(mat, path);
            }
            mat.friction = 0.14f;
            mat.bounciness = 0.22f;
            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static FruitItem CreateOrUpdateFruitPrefab(
            Sprite circleSprite,
            Sprite hexSprite,
            Sprite ringSprite,
            Sprite starGlintSprite,
            Sprite[] goldOrbFrames,
            Sprite bronzeOrbSprite,
            PhysicsMaterial2D mat,
            Material spriteMat)
        {
            string path = $"{PrefabDir}/FruitItem.prefab";
            GameObject root = new GameObject("FruitItem");

            Rigidbody2D rb = root.AddComponent<Rigidbody2D>();
            rb.useAutoMass = true;
            rb.gravityScale = 1.8f;
            rb.collisionDetectionMode = CollisionDetectionMode2D.Continuous;
            rb.linearDamping = 0.15f;
            rb.angularDamping = 0.2f;

            CircleCollider2D col = root.AddComponent<CircleCollider2D>();
            col.radius = 0.5f;
            col.sharedMaterial = mat;

            CapsuleCollider2D capsuleCol = root.AddComponent<CapsuleCollider2D>();
            capsuleCol.size = Vector2.one;
            capsuleCol.sharedMaterial = mat;
            capsuleCol.enabled = false;

            GameObject bodyGo = new GameObject("Body");
            bodyGo.transform.SetParent(root.transform, false);
            SpriteRenderer bodyRenderer = bodyGo.AddComponent<SpriteRenderer>();
            bodyRenderer.sprite = circleSprite;
            if (spriteMat != null) bodyRenderer.sharedMaterial = spriteMat;
            bodyRenderer.sortingOrder = 2;
            DoodleSpriteAnimator bodyAnimator = bodyGo.AddComponent<DoodleSpriteAnimator>();

            GameObject highlightGo = new GameObject("Highlight");
            highlightGo.transform.SetParent(root.transform, false);
            highlightGo.transform.localScale = new Vector3(1.16f, 1.16f, 1f);
            SpriteRenderer highlightRenderer = highlightGo.AddComponent<SpriteRenderer>();
            highlightRenderer.sprite = ringSprite;
            if (spriteMat != null) highlightRenderer.sharedMaterial = spriteMat;
            highlightRenderer.color = Hex("#3DD96E");
            highlightRenderer.sortingOrder = 3;
            highlightRenderer.enabled = false;

            GameObject streakRingGo = new GameObject("StreakRing");
            streakRingGo.transform.SetParent(root.transform, false);
            streakRingGo.transform.localScale = new Vector3(1.10f, 1.10f, 1f);
            SpriteRenderer streakRingRenderer = streakRingGo.AddComponent<SpriteRenderer>();
            streakRingRenderer.sprite = ringSprite;
            if (spriteMat != null) streakRingRenderer.sharedMaterial = spriteMat;
            streakRingRenderer.color = Hex("#F5C451");
            streakRingRenderer.sortingOrder = 3;
            streakRingRenderer.enabled = false;

            GameObject streakGlintGo = new GameObject("StreakGlint");
            streakGlintGo.transform.SetParent(root.transform, false);
            streakGlintGo.transform.localPosition = new Vector3(0.52f, 0f, -0.06f);
            streakGlintGo.transform.localScale = new Vector3(0.20f, 0.20f, 1f);
            SpriteRenderer streakGlintRenderer = streakGlintGo.AddComponent<SpriteRenderer>();
            streakGlintRenderer.sprite = starGlintSprite != null ? starGlintSprite : circleSprite;
            if (spriteMat != null) streakGlintRenderer.sharedMaterial = spriteMat;
            streakGlintRenderer.color = Hex("#FEF08A");
            streakGlintRenderer.sortingOrder = 5;
            streakGlintRenderer.enabled = false;

            GameObject labelGo = new GameObject("Label");
            labelGo.transform.SetParent(root.transform, false);
            labelGo.transform.localPosition = new Vector3(0f, 0f, -0.05f);
            TextMesh labelMesh = labelGo.AddComponent<TextMesh>();
            Font fallbackFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            labelMesh.font = fallbackFont;
            labelMesh.fontSize = 48;
            labelMesh.characterSize = 0.052f;
            labelMesh.anchor = TextAnchor.MiddleCenter;
            labelMesh.alignment = TextAlignment.Center;
            labelMesh.color = Hex("#FFFDF6");
            labelMesh.text = "9\nDứa";
            MeshRenderer labelRenderer = labelGo.GetComponent<MeshRenderer>();
            labelRenderer.sharedMaterial = fallbackFont.material;
            labelRenderer.sortingOrder = 4;

            FruitItem fruitItem = root.AddComponent<FruitItem>();
            SerializedObject so = new SerializedObject(fruitItem);
            so.FindProperty("bodyRenderer").objectReferenceValue = bodyRenderer;
            so.FindProperty("bodyAnimator").objectReferenceValue = bodyAnimator;
            so.FindProperty("highlightBorder").objectReferenceValue = highlightRenderer;
            so.FindProperty("streakRingRenderer").objectReferenceValue = streakRingRenderer;
            so.FindProperty("streakGlintRenderer").objectReferenceValue = streakGlintRenderer;
            so.FindProperty("tierLabel").objectReferenceValue = labelMesh;
            so.FindProperty("circleSprite").objectReferenceValue = circleSprite;
            so.FindProperty("hexSprite").objectReferenceValue = hexSprite;
            SerializedProperty goldProp = so.FindProperty("goldOrbFrames");
            if (goldProp != null)
            {
                goldProp.arraySize = goldOrbFrames != null ? goldOrbFrames.Length : 0;
                for (int i = 0; i < goldProp.arraySize; i++)
                {
                    goldProp.GetArrayElementAtIndex(i).objectReferenceValue = goldOrbFrames[i];
                }
            }
            SerializedProperty bronzeProp = so.FindProperty("bronzeOrbSprite");
            if (bronzeProp != null)
            {
                bronzeProp.objectReferenceValue = bronzeOrbSprite;
            }
            so.FindProperty("hideLabelWhenSpriteAssigned").boolValue = true;
            so.ApplyModifiedPropertiesWithoutUndo();

            GameObject saved = PrefabUtility.SaveAsPrefabAsset(root, path);
            UnityEngine.Object.DestroyImmediate(root);
            return saved.GetComponent<FruitItem>();
        }

        private static void BuildCrayonScene(TMP_FontAsset crayonFont, Material spriteMat)
        {
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Reload assets after NewScene
            FruitItem fruitPrefab = AssetDatabase.LoadAssetAtPath<FruitItem>($"{PrefabDir}/FruitItem.prefab");
            ChainConfigSO fruitChain = AssetDatabase.LoadAssetAtPath<ChainConfigSO>($"{ConfigDir}/Chain_Fruit.asset");
            crayonFont = AssetDatabase.LoadAssetAtPath<TMP_FontAsset>($"{FontsDir}/CrayonFont_SDF.asset") ?? crayonFont;
            Sprite circleFallback = AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/circle_256.png");
            Sprite hexFallback = AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/hex_256.png");
            Sprite squareSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/square_32.png");
            Sprite ringSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/highlight_doodle_ring.png")
                                ?? AssetDatabase.LoadAssetAtPath<Sprite>($"{GreyboxDir}/ring_256.png");
            spriteMat = AssetDatabase.LoadAssetAtPath<Material>(UnlitSpriteMaterialPath) ?? spriteMat;

            if (fruitPrefab == null || fruitChain == null)
            {
                Debug.LogError("[CrayonArtSetup] Thiếu FruitItem.prefab hoặc Chain_Fruit.asset sau NewScene.");
                return;
            }

            // Global Light 2D
            GameObject lightGo = new GameObject("Global Light 2D");
            Light2D globalLight = lightGo.AddComponent<Light2D>();
            globalLight.lightType = Light2D.LightType.Global;
            globalLight.intensity = 1f;
            globalLight.color = Color.white;

            // Main Camera (y in [-6.95, +7.05] -> clean space below wooden crate for bottom Gold Burst tray)
            GameObject camGo = new GameObject("Main Camera");
            camGo.tag = "MainCamera";
            Camera cam = camGo.AddComponent<Camera>();
            cam.orthographic = true;
            cam.orthographicSize = 7.0f;
            cam.transform.position = new Vector3(0f, 0.05f, -10f);
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = Hex("#FCF1BF");
            camGo.AddComponent<AudioListener>();

            // Sunlit Fruit Pattern Background
            Sprite bgSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/bg_kraft_doodle.png");
            if (bgSprite != null)
            {
                GameObject bgGo = new GameObject("BackgroundKraft");
                bgGo.transform.position = new Vector3(0f, 0.05f, 5f);
                bgGo.transform.localScale = Vector3.one;
                SpriteRenderer bgSr = bgGo.AddComponent<SpriteRenderer>();
                bgSr.sprite = bgSprite;
                if (spriteMat != null) bgSr.sharedMaterial = spriteMat;
                bgSr.sortingOrder = -20;
            }

            // Wooden Crate Visual & Exact Aligned Physics Colliders (inner width 5.50, floor top y = -4.80)
            GameObject bucketRoot = new GameObject("Bucket");
            Sprite woodCrateSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/bucket_wood_frame.png");
            if (woodCrateSprite != null)
            {
                GameObject crateGo = new GameObject("BucketWoodFrame");
                crateGo.transform.SetParent(bucketRoot.transform, false);
                crateGo.transform.localPosition = new Vector3(0f, -1.439f, 0f);
                crateGo.transform.localScale = Vector3.one;
                SpriteRenderer crateSr = crateGo.AddComponent<SpriteRenderer>();
                crateSr.sprite = woodCrateSprite;
                if (spriteMat != null) crateSr.sharedMaterial = spriteMat;
                crateSr.sortingOrder = 1;
            }
            else
            {
                CreateBox(bucketRoot.transform, "BucketBack", squareSprite, spriteMat, new Vector3(0f, -0.65f, 1f), new Vector2(5.5f, 8.3f), new Color(0.98f, 0.94f, 0.86f, 0.42f), -5, false);
            }
            CreateColliderWall(bucketRoot.transform, "Floor", new Vector3(0f, -5.05f, 0f), new Vector2(6.5f, 0.237507f), new Vector2(0f, -0.10937f));
            CreateColliderWall(bucketRoot.transform, "LeftWall", new Vector3(-3.0f, -0.75f, 0f), new Vector2(0.5f, 9.2f));
            CreateColliderWall(bucketRoot.transform, "RightWall", new Vector3(3.0f, -0.75f, 0f), new Vector2(0.5f, 9.2f));

            // Overflow ZigZag Warning Line
            GameObject overflowGo = new GameObject("OverflowSensor");
            overflowGo.transform.SetParent(bucketRoot.transform, false);
            overflowGo.transform.position = new Vector3(0f, 2.35f, 0f);
            BoxCollider2D overflowCol = overflowGo.AddComponent<BoxCollider2D>();
            overflowCol.isTrigger = true;
            overflowCol.size = new Vector2(5.4f, 8.0f);
            overflowCol.offset = new Vector2(0f, 3.95f);
            BucketOverflowSensor overflowSensor = overflowGo.AddComponent<BucketOverflowSensor>();

            Sprite zigzagSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/overflow_zigzag.png");
            GameObject lineVisGo = new GameObject("OverflowLineVisual");
            lineVisGo.transform.SetParent(overflowGo.transform, false);
            SpriteRenderer lineSr = lineVisGo.AddComponent<SpriteRenderer>();
            lineSr.sprite = zigzagSprite != null ? zigzagSprite : squareSprite;
            if (spriteMat != null) lineSr.sharedMaterial = spriteMat;
            if (zigzagSprite != null)
            {
                lineSr.drawMode = SpriteDrawMode.Tiled;
                lineSr.size = new Vector2(5.45f, 0.50f);
            }
            else
            {
                lineVisGo.transform.localScale = new Vector3(5.5f, 0.06f, 1f);
            }
            lineSr.color = new Color(0.95f, 0.28f, 0.30f, 0.65f);
            lineSr.sortingOrder = 4;

            GameObject itemsContainer = new GameObject("ItemsContainer");

            // Spawner + Animated Preview + Streak Ring + Chalk Aim Guide
            GameObject spawnerGo = new GameObject("Spawner");
            spawnerGo.transform.position = new Vector3(0f, 3.35f, 0f);
            SpawnerController spawner = spawnerGo.AddComponent<SpawnerController>();

            GameObject previewGo = new GameObject("PreviewSprite");
            previewGo.transform.SetParent(spawnerGo.transform, false);
            SpriteRenderer previewSr = previewGo.AddComponent<SpriteRenderer>();
            previewSr.sprite = circleFallback;
            if (spriteMat != null) previewSr.sharedMaterial = spriteMat;
            previewSr.sortingOrder = 5;
            DoodleSpriteAnimator previewAnimator = previewGo.AddComponent<DoodleSpriteAnimator>();

            GameObject previewRingGo = new GameObject("PreviewStreakRing");
            previewRingGo.transform.SetParent(spawnerGo.transform, false);
            SpriteRenderer previewRingSr = previewRingGo.AddComponent<SpriteRenderer>();
            previewRingSr.sprite = ringSprite;
            if (spriteMat != null) previewRingSr.sharedMaterial = spriteMat;
            previewRingSr.sortingOrder = 6;
            previewRingSr.enabled = false;

            Font legacyFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            GameObject previewLabelGo = new GameObject("PreviewLabel");
            previewLabelGo.transform.SetParent(spawnerGo.transform, false);
            previewLabelGo.transform.localPosition = new Vector3(0f, 0f, -0.05f);
            TextMesh previewText = previewLabelGo.AddComponent<TextMesh>();
            previewText.font = legacyFont;
            previewText.fontSize = 48;
            previewText.characterSize = 0.055f;
            previewText.anchor = TextAnchor.MiddleCenter;
            previewText.alignment = TextAlignment.Center;
            previewText.color = Hex("#1C1612");
            MeshRenderer previewLabelMr = previewLabelGo.GetComponent<MeshRenderer>();
            previewLabelMr.sharedMaterial = legacyFont.material;
            previewLabelMr.sortingOrder = 7;

            GameObject aimGo = new GameObject("AimGuide");
            aimGo.transform.SetParent(spawnerGo.transform, false);
            LineRenderer aimLine = aimGo.AddComponent<LineRenderer>();
            aimLine.positionCount = 2;
            aimLine.startWidth = 0.14f;
            aimLine.endWidth = 0.14f;
            aimLine.useWorldSpace = true;
            aimLine.textureMode = LineTextureMode.Tile;
            aimLine.material = EnsureUnlitMaterial("AimChalkLine", $"{EnvDir}/aim_chalk_dash.png");
            aimLine.startColor = new Color(1f, 0.98f, 0.86f, 0.78f);
            aimLine.endColor = new Color(1f, 0.98f, 0.86f, 0.22f);
            aimLine.sortingOrder = 1;

            // Doodle VFX Controller
            DoodleVFXController vfxController = CreateDoodleVfxSystem();

            // SoundFX Manager
            GameObject sfxGo = new GameObject("SoundFX");
            AudioSource sfxAudioSource = sfxGo.AddComponent<AudioSource>();
            sfxAudioSource.playOnAwake = false;
            SoundEffectsManager soundFX = sfxGo.AddComponent<SoundEffectsManager>();
            SerializedObject sfxSo = new SerializedObject(soundFX);
            sfxSo.FindProperty("sfxSource").objectReferenceValue = sfxAudioSource;
            sfxSo.ApplyModifiedPropertiesWithoutUndo();

            // EventSystem
            GameObject esGo = new GameObject("EventSystem");
            esGo.AddComponent<EventSystem>();
            esGo.AddComponent<InputSystemUIInputModule>();

            // GameManager + Canvas UI (OrderBarUI)
            GameObject gmGo = new GameObject("GameManager");
            GameStateManager gsm = gmGo.AddComponent<GameStateManager>();

            BuildCrayonCanvasUI(crayonFont, circleFallback, squareSprite, out OrderBarUI orderBarUI);

            // Wire Inspector References
            SerializedObject overflowSo = new SerializedObject(overflowSensor);
            overflowSo.FindProperty("gameStateManager").objectReferenceValue = gsm;
            overflowSo.FindProperty("warningLineRenderer").objectReferenceValue = lineSr;
            overflowSo.FindProperty("graceSeconds").floatValue = SingleOrderOrbsCore.BaseOverflowGraceSeconds;
            overflowSo.FindProperty("minItemAgeSeconds").floatValue = 0.65f;
            overflowSo.ApplyModifiedPropertiesWithoutUndo();

            SerializedObject spawnerSo = new SerializedObject(spawner);
            spawnerSo.FindProperty("gameStateManager").objectReferenceValue = gsm;
            spawnerSo.FindProperty("orderBarUI").objectReferenceValue = orderBarUI;
            spawnerSo.FindProperty("fruitPrefab").objectReferenceValue = fruitPrefab;
            spawnerSo.FindProperty("itemsContainer").objectReferenceValue = itemsContainer.transform;
            spawnerSo.FindProperty("mainCamera").objectReferenceValue = cam;
            spawnerSo.FindProperty("previewRenderer").objectReferenceValue = previewSr;
            spawnerSo.FindProperty("previewAnimator").objectReferenceValue = previewAnimator;
            spawnerSo.FindProperty("previewStreakRing").objectReferenceValue = previewRingSr;
            spawnerSo.FindProperty("previewLabel").objectReferenceValue = previewText;
            spawnerSo.FindProperty("aimGuideLine").objectReferenceValue = aimLine;
            spawnerSo.FindProperty("circleSprite").objectReferenceValue = circleFallback;
            spawnerSo.FindProperty("hexSprite").objectReferenceValue = hexFallback;
            spawnerSo.FindProperty("hideLabelWhenSpriteAssigned").boolValue = true;
            spawnerSo.FindProperty("bucketFloorY").floatValue = -5.0406f;
            spawnerSo.FindProperty("dropOriginY").floatValue = 3.35f;
            spawnerSo.ApplyModifiedPropertiesWithoutUndo();

            Sprite[] bronzeProjectileSprites = AssetDatabase.LoadAllAssetsAtPath($"{FruitsDir}/orb_bronze.png")
                .OfType<Sprite>()
                .OrderBy(s => s.rect.x)
                .ToArray();
            Sprite bronzeProjectileSprite = bronzeProjectileSprites.Length > 0 ? bronzeProjectileSprites[0] : circleFallback;

            SerializedObject gsmSo = new SerializedObject(gsm);
            gsmSo.FindProperty("fruitChain").objectReferenceValue = fruitChain;
            gsmSo.FindProperty("fruitPrefab").objectReferenceValue = fruitPrefab;
            gsmSo.FindProperty("itemsContainer").objectReferenceValue = itemsContainer.transform;
            gsmSo.FindProperty("bucketRootTransform").objectReferenceValue = bucketRoot.transform;
            gsmSo.FindProperty("overflowSensor").objectReferenceValue = overflowSensor;
            gsmSo.FindProperty("spawnerController").objectReferenceValue = spawner;
            gsmSo.FindProperty("orderBarUI").objectReferenceValue = orderBarUI;
            gsmSo.FindProperty("vfxController").objectReferenceValue = vfxController;
            gsmSo.FindProperty("soundFX").objectReferenceValue = soundFX;
            gsmSo.FindProperty("bronzeOrbProjectileSprite").objectReferenceValue = bronzeProjectileSprite;
            gsmSo.FindProperty("projectileSpriteMaterial").objectReferenceValue = spriteMat;
            gsmSo.ApplyModifiedPropertiesWithoutUndo();

            SerializedObject uiSo = new SerializedObject(orderBarUI);
            uiSo.FindProperty("gameStateManager").objectReferenceValue = gsm;
            uiSo.FindProperty("spawnerController").objectReferenceValue = spawner;
            uiSo.FindProperty("fallbackCircleSprite").objectReferenceValue = circleFallback;
            uiSo.ApplyModifiedPropertiesWithoutUndo();

            EditorSceneManager.SaveScene(scene, ScenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) };
        }

        private static DoodleVFXController CreateDoodleVfxSystem()
        {
            GameObject root = new GameObject("DoodleVFX");
            DoodleVFXController controller = root.AddComponent<DoodleVFXController>();

            ParticleSystem starPs = CreateParticleEmitter(root.transform, "MergeStarsPS", "VfxStar", $"{VfxDir}/vfx_star.png", 0.45f, 0.3f, 8);
            ParticleSystem confettiPs = CreateParticleEmitter(root.transform, "MergeConfettiPS", "VfxConfetti", $"{VfxDir}/vfx_confetti.png", 0.55f, 1.2f, 8);
            ParticleSystem deliveryPs = CreateParticleEmitter(root.transform, "DeliverySwirlsPS", "VfxSwirl", $"{VfxDir}/vfx_swirl.png", 0.75f, 0.9f, 9);

            SerializedObject so = new SerializedObject(controller);
            so.FindProperty("mergeStarSystem").objectReferenceValue = starPs;
            so.FindProperty("mergeConfettiSystem").objectReferenceValue = confettiPs;
            so.FindProperty("deliveryConfettiSystem").objectReferenceValue = deliveryPs;
            so.ApplyModifiedPropertiesWithoutUndo();
            return controller;
        }

        private static ParticleSystem CreateParticleEmitter(
            Transform parent, string name, string materialName, string texturePath, float lifetime, float gravity, int sortingOrder)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            ParticleSystem ps = go.AddComponent<ParticleSystem>();

            var main = ps.main;
            main.playOnAwake = false;
            main.loop = false;
            main.startLifetime = lifetime;
            main.gravityModifier = gravity;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 120;

            var emission = ps.emission;
            emission.enabled = false;

            var sizeOverLife = ps.sizeOverLifetime;
            sizeOverLife.enabled = true;
            AnimationCurve curve = new AnimationCurve(new Keyframe(0f, 1f), new Keyframe(0.75f, 0.85f), new Keyframe(1f, 0f));
            sizeOverLife.size = new ParticleSystem.MinMaxCurve(1f, curve);

            var rotOverLife = ps.rotationOverLifetime;
            rotOverLife.enabled = true;
            rotOverLife.zMultiplier = 4.5f;

            ParticleSystemRenderer psr = go.GetComponent<ParticleSystemRenderer>();
            psr.sortingOrder = sortingOrder;
            psr.sharedMaterial = EnsureUnlitMaterial(materialName, texturePath);

            return ps;
        }

        private static Material EnsureUnlitMaterial(string materialName, string texturePath)
        {
            string matPath = $"{MaterialsDir}/{materialName}.mat";
            Material mat = AssetDatabase.LoadAssetAtPath<Material>(matPath);
            Shader shader = Shader.Find("Universal Render Pipeline/2D/Sprite-Unlit-Default") ?? Shader.Find("Sprites/Default");

            if (mat == null)
            {
                mat = new Material(shader);
                AssetDatabase.CreateAsset(mat, matPath);
            }
            else if (shader != null && mat.shader != shader)
            {
                mat.shader = shader;
            }

            Texture2D tex = AssetDatabase.LoadAssetAtPath<Texture2D>(texturePath);
            if (tex != null)
            {
                mat.mainTexture = tex;
            }

            EditorUtility.SetDirty(mat);
            return mat;
        }

        private static void BuildCrayonCanvasUI(
            TMP_FontAsset font,
            Sprite circleSprite,
            Sprite squareSprite,
            out OrderBarUI orderBarUI)
        {
            Sprite cardSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_torn_paper_card.png");
            Sprite btnSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_sticker_button.png");

            // Zero-Text Truck & Wooden Craft UI sprites
            Sprite orderStationSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_order_station.png");
            Sprite miniTruckSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_mini_truck.png");
            Sprite roadStripSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_truck_road_strip.png");
            Sprite goldBurstTraySprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_gold_burst_tray.png");
            Sprite nextFruitFrameSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_next_fruit_frame.png");
            Sprite dotSpentSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_step_dot_spent.png");
            Sprite dotActiveSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_step_dot_active.png");
            Sprite dotDangerSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_step_dot_danger.png");
            Sprite crownSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_icon_crown.png");
            Sprite soundOnSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_btn_sound_on.png");
            Sprite soundOffSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_btn_sound_off.png");
            Sprite restartIconSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_btn_restart.png");
            Sprite popupBannerSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_popup_banner.png");
            Sprite gameLogoSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_game_logo.png");
            Sprite playBtnSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_btn_play.png");
            Sprite replayLargeBtnSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_btn_replay_large.png");
            Sprite startBgSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_start_bg.png");
            Sprite startHeroTruckSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_start_hero_truck.png");
            Sprite startSparkleSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{VfxDir}/vfx_star.png");
            Sprite tutorialPointerSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_tutorial_pointer.png");
            Sprite evoSlotFrameSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_evo_slot_frame.png");
            Sprite evoSlotLockedSprite = evoSlotFrameSprite != null
                ? evoSlotFrameSprite
                : AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_evo_slot_locked.png");
            Sprite evoSlotUnlockedSprite = evoSlotFrameSprite != null
                ? evoSlotFrameSprite
                : AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_evo_slot_unlocked.png");
            Sprite evoQuestionSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_evo_question.png");
            Sprite bronzeHintBarSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_bronze_hint_bar.png");
            Sprite bravoBannerSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{UiDir}/ui_bravo_banner.png");

            Sprite[] goldOrbSprites = AssetDatabase.LoadAllAssetsAtPath($"{FruitsDir}/orb_gold.png")
                .OfType<Sprite>()
                .OrderBy(s => s.rect.x)
                .ToArray();
            Sprite goldOrbIcon = goldOrbSprites.Length > 0 ? goldOrbSprites[0] : circleSprite;
            Sprite[] bronzeOrbSprites = AssetDatabase.LoadAllAssetsAtPath($"{FruitsDir}/orb_bronze.png")
                .OfType<Sprite>()
                .OrderBy(s => s.rect.x)
                .ToArray();
            Sprite bronzeOrbIcon = bronzeOrbSprites.Length > 0 ? bronzeOrbSprites[0] : circleSprite;
            Sprite highlightRingSprite = AssetDatabase.LoadAssetAtPath<Sprite>($"{EnvDir}/highlight_doodle_ring.png") ?? circleSprite;

            GameObject canvasGo = new GameObject("GameCanvas");
            Canvas canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            CanvasScaler scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1080f, 1920f);
            scaler.matchWidthOrHeight = 0.5f;
            canvasGo.AddComponent<GraphicRaycaster>();

            orderBarUI = canvasGo.AddComponent<OrderBarUI>();
            SerializedObject uiSo = new SerializedObject(orderBarUI);

            // ========================== HUD ROOT (ZERO-TEXT VISUAL HUD) ==========================
            RectTransform hudRoot = CreatePanel(canvasGo.transform, "HudRoot", null, Color.clear,
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

            // 1. Top Utility Strip (Numeric Score + Crown Best on Left | Round Icon Mute + Restart on Right)
            RectTransform topStrip = CreatePanel(hudRoot, "TopUtilityStrip", null, Color.clear,
                new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(24f, -106f), new Vector2(-24f, -16f));

            TMP_Text scoreTxt = CreateAutoText(topStrip, "ScoreText", font, "0", 52, Hex("#3A2112"), TextAlignmentOptions.MidlineLeft,
                new Vector2(0.01f, 0.05f), new Vector2(0.32f, 0.95f), 28, 56);

            RectTransform crownRt = CreatePanel(topStrip, "BestCrownIcon", crownSprite != null ? crownSprite : circleSprite, Color.white,
                new Vector2(0.33f, 0.20f), new Vector2(0.40f, 0.80f), Vector2.zero, Vector2.zero);
            Image crownImg = crownRt.GetComponent<Image>();
            crownImg.preserveAspect = true;
            crownImg.raycastTarget = false;

            TMP_Text bestScoreTxt = CreateAutoText(topStrip, "BestScoreText", font, "0", 38, Hex("#9A5818"), TextAlignmentOptions.MidlineLeft,
                new Vector2(0.41f, 0.10f), new Vector2(0.68f, 0.90f), 22, 42);

            Button muteBtn = CreateIconButton(topStrip, "BtnMute", soundOnSprite != null ? soundOnSprite : btnSprite,
                new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-152f, 0f), new Vector2(84f, 84f), out Image muteBtnImg);
            Button restartBtn = CreateIconButton(topStrip, "BtnRestart", restartIconSprite != null ? restartIconSprite : btnSprite,
                new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-50f, 0f), new Vector2(84f, 84f), out _);

            // 2. Hero Delivery Track (Left -> Right) + Order Station (Top-Right)
            RectTransform deliveryZone = CreatePanel(hudRoot, "DeliveryZone", null, Color.clear,
                new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(16f, -312f), new Vector2(-16f, -104f));

            // Pastel Sunny Road Strip
            RectTransform roadRt = CreatePanel(deliveryZone, "TruckRoadStrip", roadStripSprite, Color.white,
                new Vector2(0f, 0.14f), new Vector2(0.80f, 0.84f), Vector2.zero, Vector2.zero);
            Image roadImg = roadRt.GetComponent<Image>();
            roadImg.raycastTarget = false;

            // Track Area overlay for Step Dots & Animated Mini Truck
            RectTransform truckTrackArea = CreatePanel(roadRt, "TruckTrackArea", null, Color.clear,
                new Vector2(0.02f, 0.04f), new Vector2(0.98f, 0.96f), Vector2.zero, Vector2.zero);

            SerializedProperty pipsProp = uiSo.FindProperty("rhythmPips");
            pipsProp.arraySize = SingleOrderOrbsCore.MaxDropsPerOrder;
            for (int i = 0; i < SingleOrderOrbsCore.MaxDropsPerOrder; i++)
            {
                RectTransform pipRt = CreatePanel(truckTrackArea, $"StepDot_{i}",
                    dotActiveSprite != null ? dotActiveSprite : circleSprite, Color.white,
                    new Vector2(0.5f, 0.25f), new Vector2(0.5f, 0.25f), new Vector2(-14f, -14f), new Vector2(14f, 14f));
                Image pipImg = pipRt.GetComponent<Image>();
                pipImg.preserveAspect = true;
                pipImg.raycastTarget = false;
                pipsProp.GetArrayElementAtIndex(i).objectReferenceValue = pipImg;
            }

            RectTransform truckRt = CreatePanel(truckTrackArea, "MiniTruck",
                miniTruckSprite != null ? miniTruckSprite : circleSprite, Color.white,
                new Vector2(0.05f, 0.50f), new Vector2(0.05f, 0.50f), new Vector2(-56f, -56f), new Vector2(56f, 56f));
            Image truckImg = truckRt.GetComponent<Image>();
            truckImg.preserveAspect = true;
            truckImg.raycastTarget = false;

            // Order Station (Top-Right destination with Striped Awning & Target Fruit inside)
            RectTransform stationRt = CreatePanel(deliveryZone, "OrderStation",
                orderStationSprite != null ? orderStationSprite : cardSprite, Color.white,
                new Vector2(1f, 0.5f), new Vector2(1f, 0.5f), new Vector2(-216f, -104f), new Vector2(-4f, 108f));
            Image stationImg = stationRt.GetComponent<Image>();
            stationImg.preserveAspect = true;
            stationImg.raycastTarget = false;

            RectTransform orderIconRt = CreatePanel(stationRt, "OrderIcon", circleSprite, Color.white,
                new Vector2(0.20f, 0.14f), new Vector2(0.80f, 0.74f), Vector2.zero, Vector2.zero);
            Image orderIconImg = orderIconRt.GetComponent<Image>();
            orderIconImg.preserveAspect = true;
            orderIconImg.raycastTarget = false;

            // 3. Next Fruit Frame with built-in Right Arrow (Top-Left beside Drop Zone)
            RectTransform nextFrameRt = CreatePanel(hudRoot, "NextFruitFrame",
                nextFruitFrameSprite != null ? nextFruitFrameSprite : circleSprite, Color.white,
                new Vector2(0f, 1f), new Vector2(0f, 1f), new Vector2(24f, -434f), new Vector2(174f, -314f));
            Image nextFrameImg = nextFrameRt.GetComponent<Image>();
            nextFrameImg.preserveAspect = true;
            nextFrameImg.raycastTarget = false;

            RectTransform nextIconRt = CreatePanel(nextFrameRt, "NextIcon", circleSprite, Color.white,
                new Vector2(0.14f, 0.16f), new Vector2(0.66f, 0.84f), Vector2.zero, Vector2.zero);
            Image nextIconImg = nextIconRt.GetComponent<Image>();
            nextIconImg.preserveAspect = true;
            nextIconImg.raycastTarget = false;

            // 4. Bottom Frameless 14-Circle Fruit Evolution Row (clean open layout with NO outer wooden frame)
            RectTransform evoBarRt = CreatePanel(hudRoot, "EvolutionBar", null, Color.clear,
                new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-526f, 20f), new Vector2(526f, 132f));
            Image evoBarImg = null;

            HorizontalLayoutGroup evoLayout = evoBarRt.gameObject.AddComponent<HorizontalLayoutGroup>();
            evoLayout.padding = new RectOffset(6, 6, 4, 4);
            evoLayout.spacing = 4f;
            evoLayout.childAlignment = TextAnchor.MiddleCenter;
            evoLayout.childControlWidth = false;
            evoLayout.childControlHeight = false;
            evoLayout.childForceExpandWidth = false;
            evoLayout.childForceExpandHeight = false;

            ChainConfigSO fruitChainForEvo = AssetDatabase.LoadAssetAtPath<ChainConfigSO>($"{ConfigDir}/Chain_Fruit.asset");
            int evoCount = SingleOrderOrbsCore.MaxFruitTier;
            SerializedProperty evoBgsProp = uiSo.FindProperty("evolutionSlotBgs");
            SerializedProperty evoIconsProp = uiSo.FindProperty("evolutionFruitIcons");
            SerializedProperty evoQuestionsProp = uiSo.FindProperty("evolutionQuestionIcons");
            SerializedProperty evoRingsProp = uiSo.FindProperty("evolutionTargetRings");
            evoBgsProp.arraySize = evoCount;
            evoIconsProp.arraySize = evoCount;
            evoQuestionsProp.arraySize = evoCount;
            evoRingsProp.arraySize = evoCount;

            for (int i = 0; i < evoCount; i++)
            {
                int tier = i + 1;
                float slotSize = Mathf.Lerp(52f, 84f, (float)i / Mathf.Max(1, evoCount - 1));
                GameObject slotGo = new GameObject($"EvoSlot_Lv{tier}");
                slotGo.transform.SetParent(evoBarRt, false);
                RectTransform slotRt = slotGo.AddComponent<RectTransform>();
                slotRt.sizeDelta = new Vector2(slotSize, slotSize);

                bool startUnlocked = tier <= 4;
                Image slotBgImg = slotGo.AddComponent<Image>();
                slotBgImg.sprite = evoSlotFrameSprite != null ? evoSlotFrameSprite : circleSprite;
                slotBgImg.preserveAspect = true;
                slotBgImg.raycastTarget = false;

                Sprite tierSprite = circleSprite;
                Color tierColor = Color.white;
                if (fruitChainForEvo != null && fruitChainForEvo.TryGetTier(tier, out ChainTierEntry entry))
                {
                    Sprite sp = entry.GetIconSprite();
                    if (sp != null)
                    {
                        tierSprite = sp;
                    }
                    else
                    {
                        tierColor = entry.tint;
                    }
                }

                RectTransform iconRt = CreatePanel(slotRt, "FruitIcon", tierSprite,
                    startUnlocked ? tierColor : new Color(0.20f, 0.11f, 0.06f, 0.86f),
                    new Vector2(0.14f, 0.14f), new Vector2(0.86f, 0.86f), Vector2.zero, Vector2.zero);
                Image iconImg = iconRt.GetComponent<Image>();
                iconImg.preserveAspect = true;
                iconImg.raycastTarget = false;

                RectTransform qRt = CreatePanel(slotRt, "QuestionMark",
                    evoQuestionSprite != null ? evoQuestionSprite : circleSprite, Color.white,
                    new Vector2(0.24f, 0.18f), new Vector2(0.76f, 0.82f), Vector2.zero, Vector2.zero);
                Image qImg = qRt.GetComponent<Image>();
                qImg.preserveAspect = true;
                qImg.raycastTarget = false;
                qImg.enabled = !startUnlocked;

                RectTransform targetRingRt = CreatePanel(slotRt, "TargetRing", highlightRingSprite, new Color(1.00f, 0.72f, 0.14f, 1f),
                    new Vector2(0f, 0f), new Vector2(1f, 1f), new Vector2(-5f, -5f), new Vector2(5f, 5f));
                Image targetRingImg = targetRingRt.GetComponent<Image>();
                targetRingImg.preserveAspect = true;
                targetRingImg.raycastTarget = false;
                targetRingImg.enabled = false;

                evoBgsProp.GetArrayElementAtIndex(i).objectReferenceValue = slotBgImg;
                evoIconsProp.GetArrayElementAtIndex(i).objectReferenceValue = iconImg;
                evoQuestionsProp.GetArrayElementAtIndex(i).objectReferenceValue = qImg;
                evoRingsProp.GetArrayElementAtIndex(i).objectReferenceValue = targetRingImg;
            }

            // Clear legacy burstDots & chargeDots lists cleanly
            SerializedProperty burstDotsProp = uiSo.FindProperty("burstDots");
            burstDotsProp.arraySize = 0;
            SerializedProperty chargeDotsProp = uiSo.FindProperty("bronzeChargeDots");
            chargeDotsProp.arraySize = 0;
            Image trayImg = evoBarImg;

            // 5. Bronze Skill Lv1-5 Target Tier Suggestion Bar (slim wooden bar ui_bronze_hint_bar.png, NO red cancel button!)
            RectTransform bronzeHintBarRt = CreatePanel(hudRoot, "BronzeHintBar",
                bronzeHintBarSprite != null ? bronzeHintBarSprite : cardSprite, Color.white,
                new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-410f, 146f), new Vector2(410f, 286f));
            Image hintBarBgImg = bronzeHintBarRt.GetComponent<Image>();
            if (hintBarBgImg != null)
            {
                hintBarBgImg.preserveAspect = false;
                hintBarBgImg.raycastTarget = true;
            }

            // Centered across the entire inner cream rail of ui_bronze_hint_bar.png
            RectTransform hintSlotsContainer = CreatePanel(bronzeHintBarRt, "BronzeHintSlots", null, Color.clear,
                new Vector2(0.06f, 0.12f), new Vector2(0.95f, 0.74f), Vector2.zero, Vector2.zero);
            HorizontalLayoutGroup hintLayout = hintSlotsContainer.gameObject.AddComponent<HorizontalLayoutGroup>();
            hintLayout.childAlignment = TextAnchor.MiddleCenter;
            hintLayout.spacing = 24f;
            hintLayout.childControlWidth = false;
            hintLayout.childControlHeight = false;
            hintLayout.childForceExpandWidth = false;
            hintLayout.childForceExpandHeight = false;

            int hintCount = SingleOrderOrbsCore.BronzeSkillMaxTier - SingleOrderOrbsCore.BronzeSkillMinTier + 1;
            SerializedProperty hintBtnsProp = uiSo.FindProperty("bronzeHintButtons");
            SerializedProperty hintIconsProp = uiSo.FindProperty("bronzeHintIcons");
            SerializedProperty hintHisProp = uiSo.FindProperty("bronzeHintHighlights");
            SerializedProperty hintTxtsProp = uiSo.FindProperty("bronzeHintCountTexts");
            hintBtnsProp.arraySize = hintCount;
            hintIconsProp.arraySize = hintCount;
            hintHisProp.arraySize = hintCount;
            hintTxtsProp.arraySize = hintCount;

            for (int i = 0; i < hintCount; i++)
            {
                int tier = SingleOrderOrbsCore.BronzeSkillMinTier + i;
                GameObject slotGo = new GameObject($"BronzeHintSlot_Lv{tier}");
                slotGo.transform.SetParent(hintSlotsContainer, false);
                RectTransform slotRt = slotGo.AddComponent<RectTransform>();
                slotRt.sizeDelta = new Vector2(82f, 82f);
                Image slotBg = slotGo.AddComponent<Image>();
                slotBg.sprite = evoSlotFrameSprite != null ? evoSlotFrameSprite : circleSprite;
                slotBg.color = Color.white;
                Button slotBtn = slotGo.AddComponent<Button>();
                slotBtn.targetGraphic = slotBg;
                slotBtn.transition = Selectable.Transition.None;
                slotGo.AddComponent<StickerButtonPunch>();

                RectTransform slotRingRt = CreatePanel(slotRt, "FilterHighlight", highlightRingSprite, new Color(1.00f, 0.48f, 0.22f, 0.95f),
                    new Vector2(0f, 0f), new Vector2(1f, 1f), new Vector2(-7f, -7f), new Vector2(7f, 7f));
                Image slotRingImg = slotRingRt.GetComponent<Image>();
                slotRingImg.preserveAspect = true;
                slotRingImg.raycastTarget = false;
                slotRingImg.enabled = false;

                RectTransform slotIconRt = CreatePanel(slotRt, "FruitIcon", circleSprite, Color.white,
                    new Vector2(0.14f, 0.14f), new Vector2(0.86f, 0.86f), Vector2.zero, Vector2.zero);
                Image slotIconImg = slotIconRt.GetComponent<Image>();
                slotIconImg.preserveAspect = true;
                slotIconImg.raycastTarget = false;

                RectTransform slotCountBg = CreatePanel(slotRt, "CountPill", circleSprite, Hex("#4A2B16"),
                    new Vector2(0.58f, -0.02f), new Vector2(1.06f, 0.38f), Vector2.zero, Vector2.zero);
                slotCountBg.GetComponent<Image>().raycastTarget = false;
                TMP_Text slotCountTxt = CreateAutoText(slotCountBg, "CountText", font, "x1", 19, Hex("#FFF9DC"), TextAlignmentOptions.Center,
                    new Vector2(0.05f, 0.05f), new Vector2(0.95f, 0.95f), 13, 21);

                hintBtnsProp.GetArrayElementAtIndex(i).objectReferenceValue = slotBtn;
                hintIconsProp.GetArrayElementAtIndex(i).objectReferenceValue = slotIconImg;
                hintHisProp.GetArrayElementAtIndex(i).objectReferenceValue = slotRingImg;
                hintTxtsProp.GetArrayElementAtIndex(i).objectReferenceValue = slotCountTxt;
            }

            Button bronzeCancelBtn = null;
            bronzeHintBarRt.gameObject.SetActive(false);

            // 5a. Compact Exit Hint Tile above BronzeHintBar ("TAP EMPTY SPACE TO EXIT", raycastTarget = false so tapping it also exits!)
            RectTransform bronzeExitTileRt = CreateSlicedPanel(hudRoot, "BronzeExitHintTile",
                cardSprite != null ? cardSprite : squareSprite, new Color(0.26f, 0.15f, 0.08f, 0.88f),
                new Vector2(0.5f, 0f), new Vector2(0.5f, 0f), new Vector2(-285f, 290f), new Vector2(285f, 340f));
            Image exitTileBg = bronzeExitTileRt.GetComponent<Image>();
            if (exitTileBg != null) exitTileBg.raycastTarget = false;
            CreateAutoText(bronzeExitTileRt, "ExitHintText", font, "TAP EMPTY SPACE TO EXIT", 26, Hex("#FFF6CE"), TextAlignmentOptions.Center,
                new Vector2(0.05f, 0.10f), new Vector2(0.95f, 0.90f), 16, 28);
            bronzeExitTileRt.gameObject.SetActive(false);

            // 5b. Zero-Text 2-Step Hard Spotlight Dimmer (placed right BEFORE BronzeSkillWrap in HudRoot so BronzeSkillWrap sits naturally on top WITHOUT nested Canvas bugs!)
            RectTransform bronzeTutDimmerRt = CreatePanel(hudRoot, "BronzeTutorialDimmer", null, new Color(0.08f, 0.05f, 0.04f, 0.62f),
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            Image dimmerImg = bronzeTutDimmerRt.GetComponent<Image>();
            if (dimmerImg != null) dimmerImg.raycastTarget = true;
            bronzeTutDimmerRt.gameObject.SetActive(false);

            // 5c. Top-Right Bronze Orb Active Skill Button (NO nested Canvas; Transition.None so orb NEVER disappears at x0!)
            RectTransform bronzeWrapRt = CreatePanel(hudRoot, "BronzeSkillWrap", null, Color.clear,
                new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-166f, -434f), new Vector2(-34f, -302f));
            Canvas bronzeSpotCanvas = null;

            RectTransform bronzeBackPlateRt = CreatePanel(bronzeWrapRt, "BronzeBackPlate", circleSprite, new Color(0.96f, 0.88f, 0.70f, 0.88f),
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-58f, -58f), new Vector2(58f, 58f));
            bronzeBackPlateRt.GetComponent<Image>().raycastTarget = false;

            Button bronzeSkillBtn = CreateIconButton(bronzeWrapRt, "BtnBronzeSkill", bronzeOrbIcon,
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(106f, 106f), out Image bronzeSkillIconImg);
            bronzeSkillBtn.transition = Selectable.Transition.None;
            RectTransform bronzeBtnRt = bronzeSkillBtn.GetComponent<RectTransform>();

            RectTransform bronzeRingRt = CreatePanel(bronzeBtnRt, "BronzeActiveRing", highlightRingSprite, new Color(1.00f, 0.80f, 0.25f, 1f),
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-64f, -64f), new Vector2(64f, 64f));
            Image bronzeRingImg = bronzeRingRt.GetComponent<Image>();
            bronzeRingImg.preserveAspect = true;
            bronzeRingImg.raycastTarget = false;
            bronzeRingImg.enabled = false;

            RectTransform bronzeBadgeBg = CreatePanel(bronzeBtnRt, "BronzeCountBadge", circleSprite, Hex("#4A2B16"),
                new Vector2(0.54f, -0.06f), new Vector2(1.08f, 0.40f), Vector2.zero, Vector2.zero);
            Image bronzeBadgeBgImg = bronzeBadgeBg.GetComponent<Image>();
            bronzeBadgeBgImg.raycastTarget = false;
            TMP_Text bronzeCountTxt = CreateAutoText(bronzeBadgeBg, "BronzeCountText", font, "x0", 24, Hex("#FFF6C2"), TextAlignmentOptions.Center,
                new Vector2(0.05f, 0.05f), new Vector2(0.95f, 0.95f), 16, 26);

            // 5d. Order-Completion "BRAVO!" Celebration Banner (uses ui_bravo_banner.png when present, crisp styled TMP fallback otherwise)
            RectTransform bravoBannerRt = CreatePanel(hudRoot, "BravoBanner",
                bravoBannerSprite, bravoBannerSprite != null ? Color.white : Color.clear,
                new Vector2(0.5f, 0.62f), new Vector2(0.5f, 0.62f), new Vector2(-280f, -105f), new Vector2(280f, 105f));
            CanvasGroup bravoCg = bravoBannerRt.gameObject.AddComponent<CanvasGroup>();
            bravoCg.alpha = 0f;
            bravoCg.interactable = false;
            bravoCg.blocksRaycasts = false;
            Image bravoImg = bravoBannerRt.GetComponent<Image>();
            if (bravoImg != null)
            {
                bravoImg.preserveAspect = true;
                bravoImg.raycastTarget = false;
            }
            if (bravoBannerSprite == null)
            {
                // Vibrant 7-color rainbow per-letter fallback "BRAVO!" until ui_bravo_banner.png is added
                const string rainbowBravo =
                    "<color=#FF4D4D>B</color>" +
                    "<color=#FF9422>R</color>" +
                    "<color=#FFD93B>A</color>" +
                    "<color=#46CF6A>V</color>" +
                    "<color=#38B6FF>O</color>" +
                    "<color=#9D6BFF>!</color>";

                TMP_Text bravoShadow = CreateAutoText(bravoBannerRt, "BravoShadow", font, "BRAVO!", 108, Hex("#4A2B16"), TextAlignmentOptions.Center,
                    new Vector2(0f, 0f), new Vector2(1f, 1f), 64, 120);
                bravoShadow.rectTransform.anchoredPosition = new Vector2(5f, -6f);

                TMP_Text bravoTxt = CreateAutoText(bravoBannerRt, "BravoText", font, rainbowBravo, 108, Color.white, TextAlignmentOptions.Center,
                    new Vector2(0f, 0f), new Vector2(1f, 1f), 64, 120);
                bravoTxt.richText = true;
                bravoTxt.outlineWidth = 0.24f;
                bravoTxt.outlineColor = Hex("#4A2B16");
            }
            bravoBannerRt.gameObject.SetActive(false);

            // 5e. Tutorial Pointer & Throw Arc Overlay (sits above BronzeSkillWrap, zero raycasts)
            RectTransform bronzeTutOverlayRt = CreatePanel(hudRoot, "BronzeTutorialOverlay", null, Color.clear,
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);

            const int tutArcDotCount = 8;
            SerializedProperty tutArcProp = uiSo.FindProperty("bronzeTutorialArcDots");
            tutArcProp.arraySize = tutArcDotCount;
            for (int i = 0; i < tutArcDotCount; i++)
            {
                RectTransform arcDotRt = CreatePanel(bronzeTutOverlayRt, $"BronzeTutArcDot_{i}",
                    circleSprite, new Color(1.00f, 0.90f, 0.48f, 0.92f),
                    new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-13f, -13f), new Vector2(13f, 13f));
                Image arcDotImg = arcDotRt.GetComponent<Image>();
                arcDotImg.preserveAspect = true;
                arcDotImg.raycastTarget = false;
                arcDotRt.gameObject.SetActive(false);
                tutArcProp.GetArrayElementAtIndex(i).objectReferenceValue = arcDotRt;
            }

            RectTransform bronzeTutPointerRt = CreatePanel(bronzeTutOverlayRt, "BronzeTutorialPointer",
                tutorialPointerSprite != null ? tutorialPointerSprite : circleSprite, Color.white,
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-62f, -62f), new Vector2(62f, 62f));
            bronzeTutPointerRt.pivot = new Vector2(0.34f, 0.88f);
            bronzeTutPointerRt.sizeDelta = new Vector2(124f, 124f);
            Image tutPtrImg = bronzeTutPointerRt.GetComponent<Image>();
            tutPtrImg.preserveAspect = true;
            tutPtrImg.raycastTarget = false;
            bronzeTutOverlayRt.gameObject.SetActive(false);

            // 6. Full-Screen Cozy Title Screen (Sunlit Sky & Road + Animated Hero Fruit Truck + FRUIT DROP Logo + Green PLAY Button, NO Highscore)
            RectTransform startOverlay = CreatePanel(canvasGo.transform, "StartTitleOverlay", null, Hex("#FFF8DB"),
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            CanvasGroup startCanvasGroup = startOverlay.gameObject.AddComponent<CanvasGroup>();
            startCanvasGroup.alpha = 1f;
            startCanvasGroup.interactable = true;
            startCanvasGroup.blocksRaycasts = true;

            // Seamless 9:16 sunlit sky + diagonal road backdrop
            RectTransform startBgRt = CreatePanel(startOverlay, "StartBg", startBgSprite, Color.white,
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            Image startBgImg = startBgRt.GetComponent<Image>();
            startBgImg.preserveAspect = false;
            startBgImg.raycastTarget = false;

            // Twinkling golden star sparkles floating softly in the upper sunlit sky
            Vector2[] sparkleAnchors =
            {
                new Vector2(0.14f, 0.86f),
                new Vector2(0.84f, 0.72f),
                new Vector2(0.18f, 0.65f),
                new Vector2(0.88f, 0.87f),
            };
            float[] sparkleSizes = { 38f, 32f, 28f, 26f };
            Color[] sparkleTints =
            {
                new Color(1.00f, 0.86f, 0.42f, 0.75f),
                new Color(1.00f, 0.90f, 0.52f, 0.68f),
                new Color(0.98f, 0.80f, 0.36f, 0.62f),
                new Color(1.00f, 0.92f, 0.60f, 0.65f),
            };
            SerializedProperty startSparklesProp = uiSo.FindProperty("startSparkleRects");
            startSparklesProp.arraySize = sparkleAnchors.Length;
            for (int i = 0; i < sparkleAnchors.Length; i++)
            {
                float sz = sparkleSizes[i];
                RectTransform spRt = CreatePanel(startOverlay, $"StartSparkle_{i}",
                    startSparkleSprite != null ? startSparkleSprite : circleSprite, sparkleTints[i],
                    sparkleAnchors[i], sparkleAnchors[i], new Vector2(-sz * 0.5f, -sz * 0.5f), new Vector2(sz * 0.5f, sz * 0.5f));
                Image spImg = spRt.GetComponent<Image>();
                spImg.preserveAspect = true;
                spImg.raycastTarget = false;
                startSparklesProp.GetArrayElementAtIndex(i).objectReferenceValue = spRt;
            }

            // Hero Delivery Truck overflowing with bouncing fruits (animated uphill chug in OrderBarUI)
            RectTransform startHeroRt = CreatePanel(startOverlay, "StartHeroTruck",
                startHeroTruckSprite != null ? startHeroTruckSprite : circleSprite, Color.white,
                new Vector2(0.045f, 0.305f), new Vector2(0.975f, 0.665f), Vector2.zero, Vector2.zero);
            Image startHeroImg = startHeroRt.GetComponent<Image>();
            startHeroImg.preserveAspect = true;
            startHeroImg.raycastTarget = false;

            // Hand-lettered FRUIT DROP Logo breathing in the sunlit sky
            RectTransform startLogoRt = CreatePanel(startOverlay, "StartLogo",
                gameLogoSprite != null ? gameLogoSprite : circleSprite, Color.white,
                new Vector2(0.08f, 0.725f), new Vector2(0.92f, 0.895f), Vector2.zero, Vector2.zero);
            Image startLogoImg = startLogoRt.GetComponent<Image>();
            startLogoImg.preserveAspect = true;
            startLogoImg.raycastTarget = false;

            // Top-right Mute/Sound button on Start Screen (synced with gameplay mute state)
            Button startMuteBtn = CreateIconButton(startOverlay, "BtnStartMute",
                soundOnSprite != null ? soundOnSprite : btnSprite,
                new Vector2(1f, 1f), new Vector2(1f, 1f), new Vector2(-84f, -84f), new Vector2(96f, 96f), out Image startMuteBtnImg);

            // Big inviting green PLAY button right in the thumb zone (parent wrapper pulses cleanly without fighting StickerButtonPunch)
            RectTransform startPlayWrapRt = CreatePanel(startOverlay, "StartPlayWrap", null, Color.clear,
                new Vector2(0.5f, 0.155f), new Vector2(0.5f, 0.155f), new Vector2(-230f, -130f), new Vector2(230f, 130f));
            Button startPlayBtn = CreateIconButton(startPlayWrapRt, "BtnStartPlay",
                playBtnSprite != null ? playBtnSprite : btnSprite,
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), Vector2.zero, new Vector2(460f, 260f), out _);
            RectTransform startPlayBtnRt = startPlayWrapRt;

            // 7. Game-Over Summary Overlay (Same Wooden Banner + Clean Score + Green Replay Button)
            RectTransform endOverlay = CreatePanel(canvasGo.transform, "GameOverOverlay", null, new Color(0.10f, 0.08f, 0.06f, 0.68f),
                Vector2.zero, Vector2.one, Vector2.zero, Vector2.zero);
            RectTransform endCard = CreatePanel(endOverlay, "EndCard",
                popupBannerSprite != null ? popupBannerSprite : cardSprite, Color.white,
                new Vector2(0.5f, 0.5f), new Vector2(0.5f, 0.5f), new Vector2(-430f, -440f), new Vector2(430f, 440f));
            Image endCardImg = endCard.GetComponent<Image>();
            endCardImg.preserveAspect = true;

            TMP_Text endTitle = CreateAutoText(endCard, "EndTitle", font, "GAME OVER", 42, Hex("#8A541C"), TextAlignmentOptions.Center,
                new Vector2(0.16f, 0.61f), new Vector2(0.84f, 0.72f), 26, 46);
            TMP_Text endRankCounts = CreateAutoText(endCard, "EndRankCounts", font, "0", 74, Hex("#3A2112"), TextAlignmentOptions.Center,
                new Vector2(0.16f, 0.44f), new Vector2(0.84f, 0.61f), 42, 82);

            RectTransform endBestRow = CreatePanel(endCard, "EndBestRow", null, Color.clear,
                new Vector2(0.20f, 0.34f), new Vector2(0.80f, 0.44f), Vector2.zero, Vector2.zero);
            RectTransform endCrownRt = CreatePanel(endBestRow, "EndCrown",
                crownSprite != null ? crownSprite : circleSprite, Color.white,
                new Vector2(0.08f, 0.14f), new Vector2(0.24f, 0.86f), Vector2.zero, Vector2.zero);
            Image endCrownImg = endCrownRt.GetComponent<Image>();
            endCrownImg.preserveAspect = true;
            endCrownImg.raycastTarget = false;
            TMP_Text endStats = CreateAutoText(endBestRow, "EndStats", font, "0", 36, Hex("#9A5818"), TextAlignmentOptions.MidlineLeft,
                new Vector2(0.28f, 0.05f), new Vector2(0.96f, 0.95f), 22, 40);

            Button endRestartBtn = CreateIconButton(endCard, "BtnEndRestart",
                replayLargeBtnSprite != null ? replayLargeBtnSprite : btnSprite,
                new Vector2(0.5f, 0.22f), new Vector2(0.5f, 0.22f), Vector2.zero, new Vector2(340f, 195f), out _);
            endOverlay.gameObject.SetActive(false);

            // Wire OrderBarUI SerializedObject
            uiSo.FindProperty("hudRoot").objectReferenceValue = hudRoot.gameObject;
            uiSo.FindProperty("scoreText").objectReferenceValue = scoreTxt;
            uiSo.FindProperty("bestScoreText").objectReferenceValue = bestScoreTxt;
            uiSo.FindProperty("restartButton").objectReferenceValue = restartBtn;
            uiSo.FindProperty("muteButton").objectReferenceValue = muteBtn;
            uiSo.FindProperty("muteButtonImage").objectReferenceValue = muteBtnImg;
            uiSo.FindProperty("soundOnSprite").objectReferenceValue = soundOnSprite;
            uiSo.FindProperty("soundOffSprite").objectReferenceValue = soundOffSprite;
            uiSo.FindProperty("truckTrackArea").objectReferenceValue = truckTrackArea;
            uiSo.FindProperty("truckRect").objectReferenceValue = truckRt;
            uiSo.FindProperty("stepDotSpentSprite").objectReferenceValue = dotSpentSprite;
            uiSo.FindProperty("stepDotActiveSprite").objectReferenceValue = dotActiveSprite;
            uiSo.FindProperty("stepDotDangerSprite").objectReferenceValue = dotDangerSprite;
            uiSo.FindProperty("goldOrbSocketSprite").objectReferenceValue = goldOrbIcon;
            uiSo.FindProperty("evoSlotLockedSprite").objectReferenceValue = evoSlotLockedSprite;
            uiSo.FindProperty("evoSlotUnlockedSprite").objectReferenceValue = evoSlotUnlockedSprite;
            uiSo.FindProperty("bronzeSkillButton").objectReferenceValue = bronzeSkillBtn;
            uiSo.FindProperty("bronzeSkillIcon").objectReferenceValue = bronzeSkillIconImg;
            uiSo.FindProperty("bronzeSkillActiveRing").objectReferenceValue = bronzeRingImg;
            uiSo.FindProperty("bronzeSkillBadgeBg").objectReferenceValue = bronzeBadgeBgImg;
            uiSo.FindProperty("bronzeSkillCountText").objectReferenceValue = bronzeCountTxt;
            uiSo.FindProperty("bronzeHintBar").objectReferenceValue = bronzeHintBarRt.gameObject;
            uiSo.FindProperty("bronzeExitHintTile").objectReferenceValue = bronzeExitTileRt.gameObject;
            uiSo.FindProperty("bronzeCancelButton").objectReferenceValue = bronzeCancelBtn;
            uiSo.FindProperty("bravoBannerRect").objectReferenceValue = bravoBannerRt;
            uiSo.FindProperty("bravoCanvasGroup").objectReferenceValue = bravoCg;
            uiSo.FindProperty("bronzeTutorialDimmer").objectReferenceValue = bronzeTutDimmerRt.gameObject;
            uiSo.FindProperty("bronzeButtonSpotlightCanvas").objectReferenceValue = bronzeSpotCanvas;
            uiSo.FindProperty("bronzeTutorialOverlayRoot").objectReferenceValue = bronzeTutOverlayRt;
            uiSo.FindProperty("bronzeTutorialPointer").objectReferenceValue = bronzeTutPointerRt;
            uiSo.FindProperty("singleOrderCardBg").objectReferenceValue = stationImg;
            uiSo.FindProperty("singleOrderIcon").objectReferenceValue = orderIconImg;
            uiSo.FindProperty("burstCardBg").objectReferenceValue = trayImg;
            uiSo.FindProperty("nextPreviewIcon").objectReferenceValue = nextIconImg;
            uiSo.FindProperty("startPanel").objectReferenceValue = startOverlay.gameObject;
            uiSo.FindProperty("startCanvasGroup").objectReferenceValue = startCanvasGroup;
            uiSo.FindProperty("startLogoRect").objectReferenceValue = startLogoRt;
            uiSo.FindProperty("startHeroTruckRect").objectReferenceValue = startHeroRt;
            uiSo.FindProperty("startPlayButtonRect").objectReferenceValue = startPlayBtnRt;
            uiSo.FindProperty("startMuteButton").objectReferenceValue = startMuteBtn;
            uiSo.FindProperty("startMuteButtonImage").objectReferenceValue = startMuteBtnImg;
            uiSo.FindProperty("startPlayButton").objectReferenceValue = startPlayBtn;
            uiSo.FindProperty("endPanel").objectReferenceValue = endOverlay.gameObject;
            uiSo.FindProperty("endTitleText").objectReferenceValue = endTitle;
            uiSo.FindProperty("endRankCountsText").objectReferenceValue = endRankCounts;
            uiSo.FindProperty("endStatsText").objectReferenceValue = endStats;
            uiSo.FindProperty("endRestartButton").objectReferenceValue = endRestartBtn;
            uiSo.ApplyModifiedPropertiesWithoutUndo();
        }

        private static Button CreateIconButton(
            Transform parent, string name, Sprite iconSprite,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 anchoredPos, Vector2 size, out Image buttonImage)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.anchoredPosition = anchoredPos;
            rt.sizeDelta = size;
            buttonImage = go.AddComponent<Image>();
            buttonImage.sprite = iconSprite;
            buttonImage.color = Color.white;
            buttonImage.preserveAspect = true;
            Button btn = go.AddComponent<Button>();
            btn.targetGraphic = buttonImage;
            go.AddComponent<StickerButtonPunch>();
            return btn;
        }

        private static void CreateBox(
            Transform parent, string name, Sprite sprite, Material spriteMat, Vector3 pos, Vector2 scale, Color color, int sortingOrder, bool withCollider)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            go.transform.localScale = new Vector3(scale.x, scale.y, 1f);
            SpriteRenderer sr = go.AddComponent<SpriteRenderer>();
            sr.sprite = sprite;
            if (spriteMat != null) sr.sharedMaterial = spriteMat;
            sr.color = color;
            sr.sortingOrder = sortingOrder;
            if (withCollider) go.AddComponent<BoxCollider2D>();
        }

        private static Transform CreateColliderWall(Transform parent, string name, Vector3 pos, Vector2 size, Vector2 offset = default)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = pos;
            BoxCollider2D col = go.AddComponent<BoxCollider2D>();
            col.size = size;
            col.offset = offset;
            return go.transform;
        }

        private static RectTransform CreatePanel(
            Transform parent, string name, Sprite sprite, Color color,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = offsetMin;
            rt.offsetMax = offsetMax;
            if (sprite != null || color.a > 0f)
            {
                Image img = go.AddComponent<Image>();
                img.sprite = sprite;
                img.color = color;
            }
            return rt;
        }

        private static RectTransform CreateSlicedPanel(
            Transform parent, string name, Sprite sprite, Color color,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            RectTransform rt = CreatePanel(parent, name, sprite, color, anchorMin, anchorMax, offsetMin, offsetMax);
            Image img = rt.GetComponent<Image>();
            if (img != null && sprite != null)
            {
                img.type = Image.Type.Sliced;
            }
            return rt;
        }

        private static TMP_Text CreateAutoText(
            Transform parent, string name, TMP_FontAsset font, string content, float size, Color color, TextAlignmentOptions align,
            Vector2 anchorMin, Vector2 anchorMax, float minSize, float maxSize)
        {
            TMP_Text txt = CreateTmpText(parent, name, font, content, size, color, align, anchorMin, anchorMax, Vector2.zero, Vector2.zero);
            txt.enableAutoSizing = true;
            txt.fontSizeMin = minSize;
            txt.fontSizeMax = maxSize;
            return txt;
        }

        private static TMP_Text CreateTmpText(
            Transform parent, string name, TMP_FontAsset font, string content, float size, Color color, TextAlignmentOptions align,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax)
        {
            GameObject go = new GameObject(name);
            go.transform.SetParent(parent, false);
            RectTransform rt = go.AddComponent<RectTransform>();
            rt.anchorMin = anchorMin;
            rt.anchorMax = anchorMax;
            rt.offsetMin = offsetMin;
            rt.offsetMax = offsetMax;
            TextMeshProUGUI t = go.AddComponent<TextMeshProUGUI>();
            if (font != null) t.font = font;
            t.text = content;
            t.fontSize = size;
            t.fontStyle = FontStyles.Bold;
            t.color = color;
            t.alignment = align;
            t.textWrappingMode = TextWrappingModes.Normal;
            t.raycastTarget = false;
            return t;
        }

        private static Button CreateStickerButton(
            Transform parent, string name, TMP_FontAsset font, Sprite sprite, string label, float fontSize, Color bgColor, Color textColor,
            Vector2 anchorMin, Vector2 anchorMax, Vector2 offsetMin, Vector2 offsetMax, out TMP_Text labelText)
        {
            RectTransform rt = CreateSlicedPanel(parent, name, sprite, bgColor, anchorMin, anchorMax, offsetMin, offsetMax);
            Button btn = rt.gameObject.AddComponent<Button>();
            btn.targetGraphic = rt.GetComponent<Image>();
            rt.gameObject.AddComponent<StickerButtonPunch>();
            labelText = CreateTmpText(rt, "Text", font, label, fontSize, textColor, TextAlignmentOptions.Center,
                Vector2.zero, Vector2.one, new Vector2(6f, 4f), new Vector2(-6f, -4f));
            labelText.enableAutoSizing = true;
            labelText.fontSizeMin = Mathf.Max(12f, fontSize - 8f);
            labelText.fontSizeMax = fontSize;
            return btn;
        }

        private static T GetOrCreateSO<T>(string path) where T : ScriptableObject
        {
            T existing = AssetDatabase.LoadAssetAtPath<T>(path);
            if (existing != null) return existing;
            T created = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(created, path);
            return created;
        }

        private static Color Hex(string html)
        {
            ColorUtility.TryParseHtmlString(html, out Color c);
            return c;
        }
    }
}
