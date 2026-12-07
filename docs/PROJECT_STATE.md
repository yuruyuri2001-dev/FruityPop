# Trạng thái Dự án — Suika × Travel Town (`clone ruika`)

- **Dự án Unity:** Unity 6 `6000.4.5f1` (URP 2D + Input System mới).
- **Mục tiêu:** Chứng minh vòng lặp gameplay *Thả vật lý – Gộp – Giao đơn Full-Order Burst* trước khi làm Art hoặc Meta xây thị trấn.
- **Nền tảng:** Mobile màn hình dọc (9:16).

## Quyết định đã chốt
- **Bản Unity hiện tại (`Assets/Scenes/SampleScene.unity`):** **Suika Trái Cây 14 cấp thuần (tất cả 14 quả ở dạng tĩnh)** — **1 Đơn Hàng Duy Nhất** (ghép ra mới đúng cấp → giữ quả lại trong thùng + bật hiệu ứng **`"BRAVO!"`** + tặng thẳng **`+1 Bóng Đồng`** tích cộng dồn `x0, x1, x2...` không giới hạn; trượt đơn không phạt).
- **Kỹ năng Bóng Đồng (góc trên-phải, đối xứng ô Quả tiếp theo):**
  - Đã sửa triệt để lỗi biến mất hình bóng sắt ở `x0` (bỏ Canvas con, tắt `ColorTint`, giữ `alpha = 1.0`).
  - **Chế độ phá liên tục (Multi-Destroy):** Bấm 1 lần vào nút Bóng Đồng để phá liên tiếp nhiều quả Lv1–5 trên bàn (quả cầu bay vòng cung đập vỡ); tự giữ nguyên chế độ khi còn bóng & còn quả Lv1–5. **Chạm vào khoảng trống ngoài quả** để thoát mượt không rơi nhầm quả, có thẻ **`TAP EMPTY SPACE TO EXIT`** phía trên thanh gợi ý gỗ mảnh.
  - **Tutorial bàn tay không chữ (`v2`) & cảnh báo đầy bàn `≥ 70%`:** Chạy đúng 1 lần đầu khi nhận Bóng Đồng `x1` đầu tiên (bàn tay chỉ ép bấm icon → bàn tay chỉ ép bấm phá 1 quả Lv1–5 trên bàn, ẩn thanh gợi ý & khóa thoát); sau đó khi board `< 70%` nút đứng yên, khi chiều cao đỉnh quả nằm yên đạt `≥ 70%` khoảng từ sàn lên vạch tràn và có `≥ x1` Bóng Đồng + có quả Lv1–5 thì nút nhấp nháy phồng nhịp + chớp vàng-cam + vòng sáng hút mắt.
- **Sàn thùng (`Floor`) & Collider 14 quả:** Khóa cứng `Floor` `BoxCollider2D` (`Size = (6.5, 0.237507)`, `Offset = (0, -0.10937)`, mặt trên `Y = -5.0406`). Căn khít collider theo dáng thân từng quả (giữ nguyên độ thoáng thùng, bỏ qua cuống/lá mảnh để lăn mượt): 11 quả tròn dùng `CircleCollider2D` kèm `PPU` đo riêng từng ảnh (`386–440`) & `visualOffset` đưa tâm thân về `(0,0)`; 3 quả dáng bầu dục (`Xoài Lv5`, `Thanh long Lv6`, `Bí ngô Lv12`) dùng `CapsuleCollider2D` dọc/ngang khớp thân quả.
- **Đáy màn hình (`EvolutionBar`):** Không khung gỗ bao ngoài — xếp **14 ô tròn một hàng ngang (`Lv1 → Lv14`)** dùng chung khung tròn mới (`ui_evo_slot_frame.png`); quả chưa mở hiện bóng silhouette nâu đậm + dấu `?`, quả đã mở hiện ảnh tĩnh đủ màu, quả mục tiêu đơn hàng có vòng vàng.
- **Chuỗi 14 cấp (`Lv1 → Lv14`, bán kính `0.22 → 1.78`, bậc thang Lv1–13 chiếm `73.2%` thùng):** `1 Vải` → `2 Nhãn` → `3 Măng cụt` → `4 Táo ta` → `5 Xoài` → `6 Thanh long` → `7 Mít` → `8 Sầu riêng` → `9 Dứa` → `10 Dưa lưới` → `11 Dưa hấu` → `12 Bí ngô` → `13 Dưa Hoàng Kim` → `14 Trùm Cầu Vồng` (nổ Jackpot).
- **Vòi thả khóa cứng trong Lv1–Lv5:** Đầu game (`< Lv7`) thả `Lv1–4` (Đơn #1 dễ ăn `Lv5`); khi đạt `Lv7+` mở thành **`Lv1–5`** và khóa trần vĩnh viễn ở `Lv5` (tuyệt đối không thả `Lv6–7`, khớp 100% phạm vi xóa của Bóng Đồng). Thả quả có lệch ngang vi mô luân phiên (`±0.016..0.030`) + độ xoay nhẹ để chống xếp chồng thẳng đứng.
- **Nhánh thử nghiệm web (`playable-v0.7-orbs/` — `v0.7`) & đối chứng (`playable-v0.5-rhythm/` — `v0.5.3`):** Giữ nguyên vẹn ngoài thư mục `Assets/` (các bản zip đóng gói nằm cục bộ trong `web-deploy/`, không đẩy lên Git).
- **Quy trình làm việc:** Luôn lập kế hoạch và chờ người dùng chốt trước khi tạo/sửa/xóa file hay assets.

## Tiến độ hiện tại
- [x] Nghiên cứu thị trường Suika Game & tinh chỉnh kiến trúc qua các vòng `/grill-me`
- [x] Bảo lưu các bản web đối chứng `v0.1` → `v0.7` ngoài `Assets/`
- [x] Tách nền & ghép đủ 14/14 quả (tĩnh 100%, tất cả không khuôn mặt — đã thay mới Mít `fruit_07_mit.png` & Dưa lưới `fruit_10_dualuoi.png` `512×512`), Scene mở màn Full-screen 9:16 sạch không Highscore, khung tròn tiến hóa thoáng không khung ngoài (`ui_evo_slot_frame.png`)
- [x] Sửa lỗi xếp chồng thẳng đứng khi thả liên tục (`SpawnerController` + `FruitItem`) và lỗi mất hình quả bóng sắt khi về `x0`
- [x] Khôi phục **1 đơn = +1 Bóng Đồng** (cộng dồn `x0, x1...`), nâng cấp chế độ **phá liên tục + chạm khoảng trống để thoát** kèm thẻ **`TAP EMPTY SPACE TO EXIT`**, thay thanh gợi ý cắt giấy bằng thanh gỗ mảnh (`ui_bronze_hint_bar.png`, bỏ nút đỏ), và tách nền lắp ảnh **`"BRAVO!"` 7 sắc cầu vồng** (`ui_bravo_banner.png`)
- [x] Animation ném quả cầu vòng cung + Hard Spotlight Tutorial 2 bước không chữ
- [x] Kiểm chứng C# `CoreTests` (**13/13 pass** toàn bộ logic lõi đang chạy: vòi thả khóa `Lv1–5`, cảnh báo board đầy `≥ 70%`, Bóng Đồng & `DoodleFrameMath`)
- [x] Dọn gọn dự án theo `/repo-audit`: xóa code/config cũ (~835 dòng + 7 `.asset`), xóa ảnh thừa & backup trong `Assets/Art` (`55.34 MB → 18.79 MB`, giảm **36.55 MB**), gỡ 5 gói Unity nặng không dùng trong `Packages/manifest.json` (giữ nguyên bản web đối chứng `playable-v*` & `web-deploy/` ngoài `Assets/`)
- [x] Chuẩn bị sẵn sàng GitHub (Gói 1): tạo `.gitignore`, `.gitattributes`, `README.md`, dọn đường dẫn cá nhân & xóa rác không tham chiếu (`Lit2DSceneTemplate`, `DrinkPhysics`, `.DS_Store`), khởi tạo Git + commit đầu tiên
- [ ] Chuẩn hóa phát hành Mobile (Gói 2): khóa hướng dọc Portrait, Safe Area né tai thỏ, khóa 60 FPS, nén texture ASTC, cấu hình Bundle ID / App Icon cho iPhone & Android
- [ ] Bấm sang cửa sổ Unity Editor đang mở để tự import 3 ảnh mới, tự biên dịch & tự chạy `CrayonArtSetup.SetupAll` (hoặc chạy tay `Tools → SuikaDelivery → Setup Crayon Art Scene` + `Validate Project Health`), rồi bấm **Play** kiểm tra trực quan

## Việc tiếp theo
1. Đẩy commit đầu tiên lên kho GitHub (`git remote add origin ... && git push -u origin main`).
2. Triển khai Gói 2 để chuẩn hóa cấu hình xuất bản iPhone (App Store) & Android (Google Play).
3. Mở **Unity 6 (`6000.4.5f1`)** chạy `Validate Project Health` và bấm **Play** kiểm tra trực quan `Assets/Scenes/SampleScene.unity`.
