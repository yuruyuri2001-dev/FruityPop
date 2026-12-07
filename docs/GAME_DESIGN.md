# Tài liệu Thiết kế Gameplay — Suika × Travel Town (Greybox Prototype)

> **Mục tiêu giai đoạn này:** Kiểm chứng độ "cuốn" của vòng lặp **Thả vật lý – Gộp chuỗi – Giao đơn hàng** bằng hình khối đơn giản trên **Unity 2D (Mobile dọc 9:16)** trước khi quyết định phong cách Art hay làm Meta xây thị trấn.

---

## 1. Vòng lặp Cốt lõi (Core Loop)

```
[Chọn Bộ Thả (Nhánh A / B)]
          ↓
[Nhắm trục X & Thả vật phẩm vào thùng] ──(Tràn vạch đỏ > 1.8s)──► [THUA: Overflow]
          ↓
[Va chạm & Gộp vật lý cùng nhánh (Lv.n + Lv.n → Lv.n+1)]
          ↓
[Theo dõi 2–3 Thẻ Đơn Hàng ở đỉnh màn hình]
          ↓
[Đủ trọn bộ món của 1 đơn trong thùng → Nút "Giao" sáng lên]
          ↓
[Bấm "Giao" → Rút cả cụm (ưu tiên quả nằm sâu nhất) → Sập & Gộp dây chuyền]
          ↓
[Hết toàn bộ đơn trong màn] ──► [THẮNG]   |   [Hết lượt thả mà còn đơn] ──► [THUA: Out of Moves]
```

---

## 2. Quy tắc Gameplay Chi tiết

### 2.1. Giao hàng (Tap-to-Deliver + Full-Order Burst)
- **Full-Order Burst:** Đơn hàng đòi nhiều món (ví dụ: `1 Cam Lv3 + 1 Bánh Lv4`) chỉ giao được khi **tất cả các món của đơn đó đang cùng tồn tại trong thùng**. Không cho nộp lẻ từng món để giữ áp lực quản lý không gian.
- **Tap-to-Deliver chủ động:** Khi 1 thẻ đơn đủ bộ, nút **Giao** sáng xanh (và các quả khớp đơn phát sáng viền tương ứng). Người chơi chủ động quyết định lúc bấm giao: giao sớm để dọn chỗ hay giữ lại để gộp quả đó lên cấp cao hơn cho đơn khác.
- **Quy tắc rút quả khi trùng loại:** Khi bấm Giao trên thẻ đơn, hệ thống tự rút các quả khớp đơn theo thứ tự ưu tiên:
  1. Quả nằm **sâu nhất** (tọa độ `Y` nhỏ nhất) — giúp giải phóng quả bị chôn dưới đáy và tạo hiệu ứng sập đổ/gộp dây chuyền mạnh nhất.
  2. Nếu độ sâu gần bằng nhau (`|ΔY| < 0.05`), rút quả **sinh ra sớm nhất** (`SpawnSequence` nhỏ nhất).

### 2.2. Hai chuỗi & Đổi bộ thả (Active Spawner Switch)
- Mỗi màn sử dụng **1 hoặc tối đa 2 chuỗi vật phẩm** (ví dụ: Nhánh 1 = *Trái cây*, Nhánh 2 = *Đồ uống*).
- Hai vật phẩm khác nhánh **không thể gộp với nhau**.
- Người chơi có nút **Đổi bộ thả** ở đáy màn hình để chủ động chọn sắp tới sẽ thả Nhánh 1 hay Nhánh 2 (mỗi lần thả trừ 1 lượt trong tổng `MaxDrops` của màn).
- Bộ thả chỉ thả các cấp đầu chuỗi (`Lv1` đến `Lv3`) để người chơi phải tự gộp lên cấp cao (`Lv4–Lv7`).

### 2.3. Điều kiện Thắng / Thua & Rào chắn chống lỗi
1. **Thắng màn:** Giao xong toàn bộ danh sách đơn hàng của màn khi số lượt thả `>= 0` (nếu thả quả cuối cùng tạo gộp dây chuyền giúp đủ đơn cuối vẫn tính thắng).
2. **Thua vì hết lượt (`Out of Moves`):** Số lượt thả về `0`, toàn bộ vật lý trong thùng đã đứng yên và không còn đơn hàng nào trên thanh có thể bấm Giao.
3. **Thua vì tràn thùng (`Overflow`):** Có ít nhất 1 quả đã từng rơi vào thùng nằm vượt qua vạch đỏ đỉnh thùng **liên tục ≥ 1.8 giây**.
   - **Rào chắn chống tràn giả (False Overflow):** Trong lúc vừa bấm Giao đơn (`ResolvingDelivery`) và `1.0s` sau khi cụm quả được rút ra để đống quả sập xuống ổn định, cảm biến tràn tạm khóa bộ đếm để cú nảy do sập vật lý không gây thua oan.

### 2.4. Ba Tool cứu nguy trong màn (Greybox MVP)
1. **Xóa 1 quả (`RemoveOne`):** Chạm vào 1 quả bất kỳ đang kẹt chỗ để loại khỏi thùng (không tính là đã giao đơn).
2. **Lắc thùng (`ShakeBucket`):** Tạo xung lực nhẹ hất toàn bộ quả trong thùng để phá thế kẹt hoặc ép 2 quả cùng cấp chạm nhau.
3. **Đổi quả trên tay (`RerollDrop`):** Đổi quả đang chờ thả ở vòi thả sang quả khác (trong phạm vi `Lv1–Lv3`).

---

## 3. Bố cục Mobile Màn hình dọc (9:16)

```
+-----------------------------------+
|  [Đơn 1]    [Đơn 2]    [Đơn 3]    |  ← Tối đa 3 thẻ đơn sáng màu khi đủ bộ
|  Lượt còn lại: 24   |   Đơn: 2/5  |  ← Thanh trạng thái
+-----------------------------------+
|  -------------------------------  |  ← Vạch đỏ tràn thùng (Grace: 1.8s)
|            ▼ (Quả chờ thả)        |  ← Vòi thả di chuyển theo ngón tay (trục X)
|  |                             |  |
|  |   (1)     [B]               |  |  ← Thùng vật lý 2D
|  |      (2)     (2)   [A]      |  |    Nhánh 1: Hình tròn + số (1..8)
|  |   (3)   [C]     (1)   [B]   |  |    Nhánh 2: Lục giác bo góc + chữ (A..H)
|  |_____________________________|  |
+-----------------------------------+
| [Đổi Nhánh] | [Xóa] [Lắc] [Đổi]   |  ← Nút Spawner Switch + 3 Tool
+-----------------------------------+
```

---

## 4. Bảng Thông số Khởi điểm để Playtest (Unity 2D)

### 4.1. Kích thước thùng & Vật lý
- **Bề rộng lòng thùng:** `5.5` units (tương đương `~6.1x` đường kính quả Lv1).
- **Chiều cao lòng thùng (đến vạch tràn):** `7.5` units.
- **Gravity Scale:** `1.8` (rơi dứt khoát, không bị lề mề như trọng lực mặc định `1.0`).
- **PhysicsMaterial2D:** `Friction = 0.35`, `Bounciness = 0.15` (đủ lăn nhẹ để tìm cặp gộp nhưng không nảy văng khỏi thùng).

### 4.2. Đường kính / Bán kính quả mẫu (Lv1 – Lv8)
> Nguyên tắc: tăng kích thước đều khoảng `1.22x – 1.28x` mỗi cấp; không tăng quá gắt để màn 2 nhánh không bị kẹt cứng quá sớm.

| Cấp | Ký hiệu Nhánh 1 / Nhánh 2 | Bán kính (Unity units) | Đường kính | Có thể thả từ vòi? |
| :--- | :---: | :---: | :---: | :---: |
| Lv1 | `1` / `A` | `0.45` | `0.90` | Có (tỷ lệ cao) |
| Lv2 | `2` / `B` | `0.56` | `1.12` | Có (tỷ lệ vừa) |
| Lv3 | `3` / `C` | `0.70` | `1.40` | Có (tỷ lệ thấp) |
| Lv4 | `4` / `D` | `0.86` | `1.72` | Không |
| Lv5 | `5` / `E` | `1.05` | `2.10` | Không |
| Lv6 | `6` / `F` | `1.28` | `2.56` | Không |
| Lv7 | `7` / `G` | `1.54` | `3.08` | Không |
| Lv8 | `8` / `H` | `1.82` | `3.64` | Không |

---

## 5. Kịch bản 5 Màn đầu để test nhịp độ (Level Curve)

| Màn | Số nhánh | Số đơn | Giới hạn lượt | Mục tiêu thiết kế (Cần kiểm chứng gì?) |
| :---: | :---: | :---: | :---: | :--- |
| **Màn 1** | 1 nhánh | 3 đơn | 22 lượt | Làm quen thả-gộp và bấm Giao cụm 2 món (`Lv2 + Lv3`). Hầu như không thể thua. |
| **Màn 2** | 1 nhánh | 4 đơn | 26 lượt | Giới thiệu tình huống: giao đơn nhỏ ngay hay giữ gộp `Lv4`. |
| **Màn 3** | **2 nhánh** | 4 đơn | 30 lượt | Mở nút **Đổi bộ thả**. Đơn yêu cầu ghép chéo (`Lv3 Nhánh 1 + Lv2 Nhánh 2`). |
| **Màn 4** | 2 nhánh | 5 đơn | 32 lượt | Áp lực chỗ trống thật sự: phải xoay xở giữ 1 món `Lv4` trong lúc tìm món `Lv3` nhánh kia. |
| **Màn 5** | 2 nhánh | 6 đơn | 34 lượt | Bắt buộc dùng chiến thuật ưu tiên đơn sâu đáy thùng (hoặc dùng 1 Tool) để không tràn vạch. |

---

## 6. Cấu trúc Thư mục & Vai trò từng File (`clone ruika`)

| Đường dẫn | Vai trò | Khi nào cần sửa? |
| :--- | :--- | :--- |
| `docs/GAME_DESIGN.md` | Đặc tả gameplay, thông số physics & bảng màn chơi | Khi thay đổi luật chơi hoặc ngưỡng cân bằng |
| `docs/PROJECT_STATE.md` | Trạng thái hiện tại & việc tiếp theo | Cập nhật sau mỗi mốc làm việc |
| `Assets/Scripts/Data/ChainConfigSO.cs` | Cấu hình dữ liệu 1 chuỗi vật phẩm (hình tròn/lục giác, size, màu, ký hiệu) | Khi chỉnh cấu trúc dữ liệu chuỗi quả |
| `Assets/Scripts/Data/LevelConfigSO.cs` | Cấu hình 1 màn chơi (lượt thả, chuỗi dùng, danh sách đơn) | Khi đổi cấu trúc màn chơi |
| `Assets/Scripts/Core/OrderMatcher.cs` | Thuật toán thuần C# kiểm tra đơn đủ bộ & chọn quả ưu tiên rút | Khi đổi luật rút quả |
| `Assets/Scripts/Core/GameStateManager.cs` | Điều phối thắng/thua, chuyển màn 1–5, lượt thả, khóa tràn khi rút đơn | Khi thêm phase mới hoặc đổi luồng kết thúc màn |
| `Assets/Scripts/Gameplay/FruitItem.cs` | Gắn trên prefab quả; xử lý va chạm, gộp không nhân đôi & hiệu ứng nảy | Khi chỉnh điều kiện gộp hoặc hiệu ứng gộp |
| `Assets/Scripts/Gameplay/SpawnerController.cs` | Điều khiển vòi thả (Input System mới), bóng preview, tia ngắm, đổi nhánh & 3 Tool | Khi tinh chỉnh tốc độ kéo, độ trễ thả, lực lắc thùng |
| `Assets/Scripts/Gameplay/BucketOverflowSensor.cs` | Cảm biến vạch tràn đỉnh thùng với bộ đếm trễ (`graceSeconds = 1.8s`) | Khi chỉnh độ gắt của luật tràn thùng |
| `Assets/Scripts/UI/OrderBarUI.cs` | Hiển thị tối đa 3 thẻ đơn, nút Giao, chọn màn & màn hình Thắng/Thua | Khi thay đổi layout UI |
| `Assets/Editor/CloneRuikaBuilder.cs` | Tool Unity dựng lại toàn bộ Sprite Greybox, Prefab, Configs & `SampleScene.unity` | Khi muốn reset hoặc sinh lại scene mẫu |
| `Assets/Configs/` | Chứa `Chain_Fruit`, `Chain_Drink` và `Level_01`..`Level_05` | Chỉnh trực tiếp trong Unity Inspector để cân bằng |
| `Assets/Scenes/SampleScene.unity` | Scene chơi thử hoàn chỉnh để bấm Play test ngay | Khi thiết kế giao diện / camera trong Unity |
| `playable-v0.1/` | Bản Web HTML5 Canvas 2D dùng để test nhanh trên trình duyệt | Khi cần thử nhanh ngoài Unity |
| `playable-v0.2-manual/` | Bản Web Bấm Giao 4 đơn (bản cũ để so sánh A/B) | Giữ nguyên làm mốc đối chứng |
| `playable-v0.3-shop/` | Bản Web v0.3: 1 Ngày Mở Quán + Túi Giao Hàng + Sảnh Quán Ăn 5 nâng cấp | Giữ nguyên để đối chứng A/B |
| `playable-v0.4-shelf/` | Bản Web v0.4.1: 3 Cột Đơn + Kệ Dâng Sàn + Đơn Vàng thu nhỏ bóng | Giữ nguyên để đối chứng A/B |
| `playable-v0.5-rhythm/` | **Bản Web mới nhất (v0.5):** Nhịp 2 Pha (*10 lượt Nấu Hàng 100% Suika → Xe Tới Chốt Combo ×1.3/×1.6*) + Vòi thả `Lv1–Lv4` | Bản chuẩn hiện tại để playtest |
| `Tests~/CoreTests/` & `Tests~/WebTests/` | Bộ unit test tự động cho C# (`dotnet run`) và JS (`node --test`) | Chạy sau khi sửa logic lõi |

---

## 7. Bản Chốt Cân Bằng Độ Khó & Meta Quán Ăn (v0.3-shop — 02/12/2026)

### 7.1. Cấu trúc Vòng Lặp Mới ("1 Ngày Mở Quán" Endless + Quán Ăn Vĩnh Viễn)
- **Trong ca (Run):** Chơi 1 mạch từ Đợt 1 cho tới khi tràn vạch đỏ (`Overflow Grace`: `2.0s` Đợt 1–2 → siết dần còn `1.5s` từ Đợt 6+). Tràn quầy = **Đóng Cửa Hết Ca**, mang toàn bộ **Xu** kiếm được cất vào két của quán.
- **Ngoài sảnh (Permanent Meta):** Quán Ăn & Xu **không bao giờ bị mất khi tràn quầy**.

### 7.2. Luật Độ Khó & Túi Giao Hàng (Chữa bệnh "quá dễ")
1. **Bỏ hoàn toàn Đơn Cứu Nguy tự động (`Rescue Order`)** và **bỏ tách 2 thùng** (thuần 1 chuỗi Trái cây 11 cấp trong 1 thùng duy nhất).
2. **Bắt buộc ghép ĐÚNG CẤP (`allowHigher = false`):** Không chấp nhận quả cấp cao hơn nộp thay; quả gộp quá tay (`Lv9` Dứa, `Lv10` Dưa lưới) thành khối vật lý nặng thật sự. Riêng nuôi chạm **Dưa hấu `Lv11`** sẽ nổ **Jackpot Xu (`300 × hệ số Đợt`)** và tự xóa khỏi thùng.
3. **Nén thành Túi Giao Hàng (`DELIVERY_BAG_RADIUS = 0.32`):**
   - Bấm giao 1 đơn lẻ → quả khớp đơn biến thành **1 Túi Giao Hàng nhỏ không thể gộp tiếp** (giải phóng ngay ~65–85% diện tích để không tắc chết sớm, nhưng túi vẫn lăn chắn khe).
   - Chốt xong toàn bộ đơn trong Đợt → **Combo Burst**: toàn bộ Túi Giao Hàng bay lên giao sạch sẽ + thưởng Xu chốt Đợt.
4. **Đường cong áp lực theo Đợt (`4 → 5 → 6` đơn/đợt):**
   - Đợt 1–2: **4 đơn/đợt** (tối đa 3 túi chắn cùng lúc), hệ số Xu `×1.0` / `×1.4`.
   - Đợt 3–4: **5 đơn/đợt** (tối đa 4 túi chắn cùng lúc, xuất hiện `Lv8`), hệ số Xu `×1.9` / `×2.5`.
   - Đợt 5+: **6 đơn/đợt** (tối đa 5 túi chắn cùng lúc, xuất hiện `Lv9`), hệ số Xu `×3.2+`.

### 7.3. 5 Hạng Mục Quán Ăn (Trần cứng bảo vệ cân bằng vật lý)
- **Quầy Pha Chế (Lv 0–3, `80 / 220 / 480` Xu):** `+15% / +30% / +45%` Xu mọi đơn.
- **Biển Hiệu Đèn Neon (Lv 0–3, `110 / 280 / 560` Xu):** tăng tỉ lệ Khách VIP (`×1.5` Xu) từ `10%` lên `22% / 34% / 46%`.
- **Máy Xay Siêu Tốc (Lv 0–3, `140 / 320 / 620` Xu):** Lv1 mở **tối đa 1 lượt Lắc Quầy/ngày**; Lv2–3 tăng `+10% / +20%` Xu nổ cụm cuối Đợt.
- **Kệ Dọn Quầy Thông Minh (Lv 0–3, `180 / 380 / 700` Xu):** Lv1 mở **tối đa 1 lượt Xóa 1 Quả/ngày** *(không xóa được Túi Giao Hàng)*; Lv2–3 tăng `+12% / +24%` Xu nổ cụm cuối Đợt.
- **Thực Đơn & Trang Trí Quán (Lv 0–3, `120 / 300 / 650` Xu):** đổi chủ đề Quán & màu trái cây (*Xe Vỉa Hè → Trà Chanh → Kem Bingsu → Trà Sữa Hoàng Kim*).

### 7.4. Ngưỡng Đo Khi Playtest (Tripwires)
- **Thời lượng ca chơi mục tiêu:** `4–7 phút` (nếu >10 phút chưa tràn → tăng `DELIVERY_BAG_RADIUS` từ `0.32` lên `0.40`; nếu chết dưới 2 phút ở Đợt 1 → hạ yêu cầu Đợt 1).
- **Nhịp nâng cấp Ngày 1:** Chơi xong Ngày 1 (chỉ cần giao ≥3 đơn) phải đủ `≥80 Xu` để nâng cấp món đầu tiên ngay lập tức.

---

## 8. Bản Nâng Cấp Kiến Trúc `v0.4-shelf` — 3 Cột Đơn & Kệ Hàng Dâng Đáy (02/12/2026)

Khắc phục 2 điểm yếu phát hiện khi playtest `v0.3-shop` (*4–6 thẻ đơn khó theo dõi chiến lược* & *túi biến mất làm hụt cảm giác tích lũy tiến bộ*):

1. **3 Cột Đơn Cố Định + Xem trước đơn kế (`Next`):** Bỏ Wave 4→5→6 ngẫu nhiên; luôn hiển thị đúng 3 cột luân phiên dễ thuộc, đòi đúng 1 loại quả đúng cấp:
   - **ĐỒNG (Nhẹ):** `Lv4 ↔ Lv5` → `1★` · `20 Xu`
   - **BẠC (Vừa):** `Lv6 ↔ Lv7` → `3★` · `65 Xu`
   - **VÀNG (Lớn):** `Lv8 ↔ Lv9` → `8★` · `180 Xu`
2. **Kệ Hàng Đáy Thùng Vĩnh Viễn (6 ô/tầng, dâng sàn phẳng `+0.55`/tầng):**
   - Mỗi đơn đóng hộp bay xuống xếp vào 1 ô trên **Kệ Đang Xếp (0/6 → 5/6)** ngay dưới đáy thùng (cảnh báo khi đạt `5/6`).
   - Đủ **6/6 ô** → khóa tầng kệ, **thưởng Xu chốt tầng theo tổng `★` của 6 hộp trong tầng** và **dâng mặt sàn chơi phẳng lên `+0.55` đơn vị** (kèm `0.95s` khóa tràn chống thua oan). Tầng hộp Đồng/Bạc/Vàng xếp chồng mãi dưới đáy tới hết ca.
3. **Bản cập nhật `v0.4.1` (Nhân Lãi Theo Sàn & Đặc Quyền Đơn Vàng):**
   - **Bỏ hoàn toàn Hold tự động thả:** Giữ/kéo chỉ để ngắm trục X, nhả tay thả đúng 1 quả.
   - **Nâng Sàn = Nhân Lãi Xu (`getShelfCoinMultiplier`):** Tầng 0 `×1.0` → Tầng 1 `×1.3` → Tầng 2 `×1.6` → Tầng 3 `×2.0` → Tầng 4+ `+0.4`/tầng cho mọi đơn đóng gói sau đó.
   - **Đơn Vàng (`Lv8/Lv9`) = Thu nhỏ bóng `-5%` bán kính (khóa đáy `80%`):** Tag nổi `✦ THU NHỎ BÓNG -5%` ngay trên Cột Vàng; đóng 4 Đơn Vàng thu cỡ bóng `100% → 95% → 90% → 85% → 80%` (vẫn đủ diện tích để ghép `Lv9 → Lv10 → Lv11` khi sàn lên cao). Từ Đơn Vàng thứ 5 trở đi (đã chạm đáy `80%`), đặc quyền tự đổi thành `✦ DỌN 2 QUẢ NHỎ NHẤT`.
   - **Tripwires:** Nếu chạm `80%` + dọn 2 quả nhỏ khiến người chơi trụ >10 phút → hạ xuống dọn 1 quả; nếu `Lv1` ở `80%` (`r = 0.16`) quá bé trên điện thoại → nâng đáy lên `84%`.

---

## 9. Bản Nâng Cấp Nhịp Độ `v0.5.1` — Xe Tự Động Hút & Xếp Hạng Chuyến (02/12/2026)

Nâng cấp từ `v0.5` thủ công sang mạch arcade liền mạch 100% không ngắt tay:

1. **Pha Nấu Hàng (`12 lượt thả`, vòi chỉ rơi `Lv1–Lv4` 25% đều, bỏ Hold tự động thả):**
   - Mỗi chuyến đặt ra **3 mục tiêu leo mượt theo Tầng Kệ**: Tầng 0 `[4·5·6]` → Tầng 1 `[5·6·7]` → Tầng 2 `[5·7·8]` → Tầng 3+ `[6·7·8]`.
   - Đèn dự báo hạng sống (`1/3 ĐỒNG` · `2/3 BẠC` · `3/3 VÀNG ✦-5%`) sáng ngay khi bạn gộp đủ; 3 lượt cuối đếm ngược cam kèm tiếng tick.
2. **Xe Tới Tự Động Hút (`SWEEPING` sau `0.65s` đợi chuỗi gộp cuối):**
   - **`0/3` (Trắng tay):** Xe chạy không (không tốn ô kệ, 12 quả nằm nguyên trong thùng) → sang chuyến mới ngay.
   - **`1/3` → 1 Kiện ĐỒNG (`1★` · `25 Xu` × Sàn)** · **`2/3` → 1 Kiện BẠC (`3★` · `80 Xu` × Sàn)** · **`3/3` → 1 Kiện VÀNG (`8★` · `220 Xu` × Sàn + Thu nhỏ bóng `-5%` tới đáy `80%`, từ Kiện Vàng #5+ dọn 2 quả nhỏ nhất)**.
   - Mỗi mục tiêu chỉ hút đúng 1 quả sâu nhất; quả dư và `Lv9–Lv10` tự ở nguyên lại trên bàn để nuôi tiếp lên Dưa hấu `Lv11` Jackpot (`+12★` & `+350 Xu`).
   - **Tripwires:** Nếu 5 chuyến đầu không chạm nổi 3/3 → tăng lên `14 lượt` ở Tầng 0–1; nếu 6 kiện/tầng dâng sàn quá chậm (>8 phút) → rút Kệ Đáy xuống `4 kiện/tầng`.

### 9.1. Bản Nâng Cấp Kéo Co Cỡ Bóng & Hiệu Ứng Chuỗi `v0.5.2` (02/12/2026)

1. **Kéo Co Cỡ Bóng (`80% ↔ 120%`) theo Chuỗi Hạng Chuyến (`SCALE_DELTA_TABLES`):**
   - **`0/3` Trắng tay:** Phình cỡ bóng **`+6% → +8% → +10%`** (tăng `penaltyStreak`, reset `goldStreak`, khóa trần `120%`).
   - **`1/3` Kiện ĐỒNG:** Phình cỡ bóng **`+3% → +5% → +7%`** (tăng `penaltyStreak`, reset `goldStreak`, khóa trần `120%`).
   - **`2/3` Kiện BẠC:** **`0%` (Chốt an toàn)** — giữ nguyên cỡ bóng hiện tại, đồng thời **ngắt sạch cả chuỗi Phạt lẫn chuỗi Vàng**.
   - **`3/3` Kiện VÀNG:** Thu nhỏ cỡ bóng **`-4% → -6% → -8%`** (tăng `goldStreak`, reset `penaltyStreak`, khóa đáy `80%`). Đã chạm đáy `80%` → đổi thưởng thành **✦ DỌN 2 QUẢ NHỎ NHẤT**.
   - Mỗi lần bóng phình to, vật lý tự bật `suppressOverflowFor(0.85s)` để tránh chết oan do lực bật tức thời.
2. **Đồ Họa Trực Quan Chuỗi Vàng / Bạc / Đồng lên Từng Quả Bóng & Khay:**
   - **Chuỗi Vàng (`goldStreak >= 1`):** Hào quang viền vàng rực, vầng sáng đỉnh bóng, 1–2 tia sao 4 cánh xoay quanh bóng (cả bóng trong khay lẫn quả đang cầm ngắm) + viền khay ánh vàng ấm.
   - **Vừa chốt Bạc (`lastTripRank === 'silver'`):** Vệt lóe ánh kim lạnh quét chéo trên mặt bóng + viền bạc sáng mát mắt báo hiệu trạng thái "đã ngắt phạt an toàn".
   - **Chuỗi Phạt Đồng / Trắng tay (`penaltyStreak >= 1`):** Viền cam-đỏ nóng nhấp nháy, vòng áp suất đứt nét bên trong bóng; từ `Phạt ×2` trở lên bóng phập phồng nhịp thở cảnh báo (`±2.2%`) + viền khay hắt đỏ + đèn dự báo ĐỒNG nhấp nháy báo mức phình kế tiếp (`+5%▲`, `+7%▲`).
   - **Tripwires (`v0.5.2`):** Nếu `120%` phình quá chặt khiến người chơi không kịp cứu bằng Bạc/Vàng → hạ trần về `115%`; nếu `Vàng ×2 (-6%)` tụt quá nhanh chạm `80%` → chỉnh lại `-3% / -5% / -6%`.

### 9.2. Bản Nâng Cấp Endless High-Skill `v0.5.3` (03/12/2026)

Gỡ 2 bức tường toán học (`Mass-Budget Wall` & `Height Wall`) cho cao thủ và chặn "bất tử" bằng Nhịp Siêu Tốc:

1. **Tách `peakShelfRows` (Tầng Đỉnh) & `activeFloorRows` (Sàn Vật Lý, trần `6` tầng):**
   - `peakShelfRows` chỉ tăng: quyết định Lãi Sàn (`×1.0 → ×1.3 → ×1.6 → ×2.0+`), Vòi Thả, Mục Tiêu và Nhịp Siêu Tốc.
   - `activeFloorRows` khóa trần tại **`6` tầng** (`floorY >= 4.20`, chừa chiều cao **`2.95`** — đủ ghép `Lv10` đường kính `2.37` ở scale `80%`, nhưng phình lên `115–120%` là tràn ngay).
2. **Vòi Thả Trượt Đồng Bộ (`80%` cung/cầu ở mọi Tầng):**
   - Tầng đỉnh 0: Vòi **`Lv1–Lv4`** (`45` đv) · Mục tiêu `[4·5·6]` (`56` đv).
   - Tầng đỉnh 1: Vòi **`Lv2–Lv5`** (`90` đv) · Mục tiêu `[5·6·7]` (`112` đv).
   - Tầng đỉnh 2+: Vòi **`Lv3–Lv6`** (`180` đv) · Mục tiêu `[5·7·8]` (`208` đv) → Tầng 3+ `[6·7·8]` (`224` đv).
3. **Trần Tier `Lv11` Dưa hấu = Jackpot + Hạ 1 Tầng Sàn Vật Lý:** Ghép 2 `Lv10` nổ Jackpot (`+12★`, `+350 Xu × độ sâu × quầy`) và hạ `activeFloorRows` xuống 1 tầng mượt mà (không hạ `peakShelfRows` hay Lãi Sàn).
4. **Nhịp Siêu Tốc (`Overtime Rush` — chống bất tử):** Tầng đỉnh `0–3`: `12` lượt · Tầng `4–5`: **`11` lượt** (`1.5s` grace) · Tầng `6–7`: **`10` lượt** (`1.35s`) · Tầng `8+`: **`9` lượt** (`1.2s`).
5. **Tripwires (`v0.5.3`):** Nếu `Lv6` rơi ở Tầng 2–3 gây kẹt sớm ở scale `100%` → chỉnh tỉ lệ `Lv6` xuống `10%`; nếu cao thủ sống >15 phút nhờ hạ sàn liên tục → đẩy `Overtime Rush` sớm hơn 1 tầng (`11/10/9` từ Tầng `3/5/7`).

---

## 10. Bản Thử Nghiệm `v0.7` — 1 Đơn Hàng · Bóng Vàng (6 Quả Nổ) vs Bóng Đồng (`playable-v0.7-orbs/`, 03/12/2026)

Nhánh thử nghiệm độc lập (giữ nguyên `v0.5.3` & `web-deploy/Suika-Quan-An-v0.5.3.zip`) để khắc phục triệt để tình trạng "Vàng/Bạc dễ hơn Đồng":

1. **1 Đơn Hàng Duy Nhất (Chốt Tức Thì, mục tiêu luôn cao hơn vòi thả):**
   - Đơn 1–3 (Vòi `Lv1–4`): `Lv5` (`8` lượt) → `Lv6` (`10`) → `Lv6` (`10`).
   - Đơn 4–8 (Vòi `Lv1–4`): luân phiên `Lv6` (`9` lượt) & `Lv7` (`12` lượt).
   - Đơn 9+ (Vòi trượt `Lv2–5`): luân phiên `Lv7` (`9` lượt) & `Lv8` (`12` lượt).
2. **Đạt đơn → Bóng Vàng nhỏ (`r = 0.28`, mật độ `1.25`):**
   - Vừa ghép ra đúng quả mục tiêu trong `N` lượt → quả mục tiêu biến mất và hóa ngay tại chỗ thành **1 Bóng Vàng nhỏ** (giải phóng ngay ~85% diện tích quả vừa giao) → sang Đơn kế tiếp ngay.
   - **Đủ `6/6` Bóng Vàng trên bàn:** Cả 6 Bóng Vàng phát nổ tiêu hủy + **đập vỡ đúng 1 Bóng Đồng cũ nhất** (tuyệt đối không phá trái cây người chơi đang nuôi). Nếu bàn không có Bóng Đồng → thưởng **Perfect Burst (`+150 Xu` & `+6★`)**.
3. **Trượt đơn → Bóng Đồng to nặng (`r = 0.66`, mật độ `2.2`):**
   - Hết `N` lượt (+`0.68s` chờ chuỗi gộp cuối) mà chưa có quả mục tiêu → không xóa quả nào và thả ngay **1 Bóng Đồng to nặng** từ trên xuống thùng (không ghép được, không tự biến mất, Tool Xóa cũng không xóa được).
4. **Thùng Suika Thuần:** Tạm lược bỏ Kệ Dâng Sàn và `%` phình/thu trái cây để đo sạch cảm giác không gian của Bóng Vàng / Bóng Đồng; giữ nguyên Dưa hấu `Lv11` Jackpot và Sảnh Quán Ăn 5 hạng mục.
5. **Tripwires (`v0.7`):** Nếu Bóng Vàng `r = 0.28` lăn chèn giữa 2 quả cùng cấp gây khó chịu → thu xuống `0.23`; nếu Bóng Đồng `r = 0.66` gây kẹt cứng chỉ sau 2 lần trượt → hạ bán kính về `0.56–0.62`.
