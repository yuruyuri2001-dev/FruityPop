# Suika Delivery (`Clone Ruika`)

Game mobile màn hình dọc (**9:16**) xây dựng bằng **Unity 6 (`6000.4.5f1`, URP 2D + Input System mới)** kết hợp vòng lặp **Suika Trái Cây 14 cấp** với cơ chế **1 Đơn Hàng Duy Nhất** và **kỹ năng Bóng Đồng** (phá liên tục quả Lv1–Lv5).

## Yêu cầu môi trường

- **Unity:** `6000.4.5f1` (URP 2D), kèm module `iOS Build Support` / `Android Build Support` khi xuất mobile.
- **Unit Test (tùy chọn, chạy ngoài Unity):**
  - `.NET SDK` (`11.0+` cho `Tests~/CoreTests`)
  - `Node.js` (`18+` cho `Tests~/WebTests`)

## Cấu trúc dự án

- `Assets/` — Toàn bộ mã nguồn C#, cấu hình (`Chain_Fruit.asset`), prefab, art 2D và scene chính (`Assets/Scenes/SampleScene.unity`).
- `Packages/` & `ProjectSettings/` — Danh sách gói và thiết lập dự án Unity.
- `docs/` — Tài liệu thiết kế gameplay (`docs/GAME_DESIGN.md`) và trạng thái phát triển (`docs/PROJECT_STATE.md`).
- `playable-v0.1/` → `playable-v0.7-orbs/` — Các bản prototype web HTML5 Canvas đối chứng (nằm ngoài `Assets/`, không ảnh hưởng bản build Unity).
- `Tests~/` — Bộ kiểm thử tự động cho logic lõi C# (`CoreTests`) và bản web (`WebTests`).

## Chạy nhanh trong Unity

1. Mở thư mục dự án bằng **Unity Hub** với phiên bản **`6000.4.5f1`**.
2. Mở scene `Assets/Scenes/SampleScene.unity`.
3. Chạy kiểm tra sức khỏe dự án qua menu **`Tools → SuikaDelivery → Validate Project Health`**.
4. Chuyển khung Game View sang tỷ lệ dọc **9:16** (ví dụ `1080×1920`) rồi bấm **Play**.

## Chạy kiểm thử tự động

```bash
# Kiểm thử logic lõi C# (không cần mở Unity)
dotnet run --project Tests~/CoreTests/CoreTests.csproj

# Kiểm thử các bản web đối chứng
node --test Tests~/WebTests/*.test.mjs
```

## Lưu ý bảo mật khi phát hành iPhone / Android

- Không bao giờ commit chứng chỉ ký số (`*.keystore`, `*.jks`, `*.p12`, `*.mobileprovision`) hay khóa bí mật (`.env`) lên Git — toàn bộ đã được chặn sẵn trong `.gitignore`.
- Trước khi xuất bản lên App Store / Google Play, hãy hoàn tất cấu hình Mobile trong Unity (`Player Settings`: khóa hướng dọc Portrait, Bundle ID / Package Name, App Icon, Safe Area và nén Texture ASTC).
