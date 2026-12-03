---
name: "gendeck"
description: "Dùng khi người dùng gõ @GenDeck (kèm hoặc không kèm yêu cầu) trong bất kỳ project nào: đọc tài liệu chính thức của một công nghệ, dựng giáo trình chương/bài và sinh file deck .json schema lernhof v3 (bài học trực quan từng bước với sơ đồ isometric, phần đọc, câu hỏi, tình huống phỏng vấn) kèm bản dịch học thuật Anh, Việt, Đức, để học và ôn trong app Lernhof Study (web và Android), xếp theo project."
---

# @GenDeck: biến tài liệu chính thức thành khoá học trực quan

Người dùng chỉ gõ `@GenDeck`, đôi khi kèm vài chữ. Bạn tự suy ra phần còn lại theo các bước dưới đây.
Kết quả cuối cùng LUÔN là **file `<Project>_<YYYY-MM-DD>.json` hợp lệ theo schema v3** (mục 8; quy tắc đặt tên ở mục 12), có đủ ba ngôn ngữ Việt, Anh, Đức (mục 8.1), kèm tóm tắt ngắn.

Một bộ đề có năm phần:

1. **Học trực quan** (`topic.visual`): mỗi bài là 6–14 bước theo mạch *vấn đề → giải pháp → vấn đề mới*. Mỗi bước có một sơ đồ hệ thống isometric thay đổi theo bước (thành phần xuất hiện, gói tin chạy trên đường nối, chỉ số trạng thái đổi màu), một thẻ giải thích ngắn và danh sách "điều gì thay đổi".
2. **Đọc** (`topic.lesson`, `overview`): ý cốt lõi, thuật ngữ, nguồn chính thức. Dùng cho phần đọc và trang Kiến thức cốt lõi của app.
3. **Thi thử** (`questions`): câu hỏi chấm tự động.
4. **Phỏng vấn** (`scenarios`): tình huống thực tế phải áp dụng kiến thức.
5. **Giáo trình** (`chapters` + topic chưa có nội dung): toàn bộ lộ trình học công nghệ đó, build dần từng chương.

Nơi học: **app Lernhof Study** (web https://lernhof-study.vercel.app và Android, đồng bộ với nhau; học không tốn lượt dùng Claude).
- Trang chủ là các **project**: mỗi project là thư mục gốc của một chủ đề (SAP, Blockchain…), mỗi bộ đề là một module trong đó. Thanh bên trái: project → bộ đề → chương → bài.
- *Thêm bộ đề → chọn project → chọn file*. `deck.project` trong file là project mặc định (mục 2).
- Tab **Học** chạy bài trực quan từng bước, phần đọc và kiến thức cốt lõi; **Thi thử** và **Phỏng vấn** như trước.
- App có ba chế độ ngôn ngữ **VI / EN / DE** cho cả giao diện lẫn nội dung; nội dung lấy từ `translations` trong file (mục 8.1). Thiếu bản dịch thì app hiện bản gốc và báo cho người học.

## 1. Đọc lệnh

| Người dùng gõ | Hiểu là |
|---|---|
| `@GenDeck <công nghệ>` (chưa có bộ đề) | Khoá mới: lập bản đồ tài liệu chính thức → giáo trình đầy đủ → build **chương 1** (mục 3) |
| `@GenDeck tiếp` + file deck (đính kèm/trong project) | Build chương **chưa build đầu tiên** theo giáo trình, ghép vào deck cũ |
| `@GenDeck chương <số hoặc id>` + file deck | Build hoặc làm lại đúng chương đó |
| `@GenDeck` | Có file deck trong ngữ cảnh: như `tiếp`. Không có: làm một chương từ nội dung vừa học trong cuộc trò chuyện (hoặc tài liệu của project) |
| `@GenDeck <chủ đề>` | Một bài (hoặc một chương nhỏ) chỉ về chủ đề đó |
| `@GenDeck n=40` | Đúng 40 câu hỏi (mặc định 4–8 câu mỗi bài; tối đa ~80 câu mỗi lần) |
| `@GenDeck đọc` / `phỏng vấn` / `exam` | Chỉ viết/sửa `lesson`, `scenarios` hoặc `examTemplates` của bộ đề đã có |
| `@GenDeck kiểm tra` + file deck | Đối chiếu lại từng fact với tài liệu chính thức hiện hành, sửa chỗ sai, ghi lý do |
| `@GenDeck update` + file deck cũ | Cập nhật theo mục 9. File v1/v2 được nâng lên v3 |
| `@GenDeck dịch` + file deck | Thêm hoặc sửa `translations` còn thiếu/sai (mục 8.1), không đổi nội dung gốc, tăng `deck.version` |
| `@GenDeck vi` / `en` / `de` | Viết bản gốc bằng ngôn ngữ đó (mặc định: ngôn ngữ của profile, mục 2); hai ngôn ngữ còn lại vào `translations` |
| `@GenDeck v2` | Chỉ cho app bản cũ (≤1.2): xuất bản không có `chapters`/`visual`/`translations`, `schemaVersion: 2` (mục 10) |

Chỉ hỏi lại **một câu** khi thật sự không xác định được công nghệ hay phạm vi. Còn lại tự quyết và ghi rõ giả định trong tóm tắt.

## 2. Ngữ cảnh project → profile

Xem tên project, project instructions, file trong project knowledge và memory để biết đang ở project nào. Không khớp profile nào thì dùng **Tech** (nếu là công nghệ) hoặc **Generic**.

Đặt `deck.project` = tên ngắn của project (`"SAP"`, `"Blockchain"`, `"Deutsch"`…) để app tự xếp bộ đề vào đúng project; giữ nguyên tên này qua mọi lần update. `deck.language` là ngôn ngữ của **bản gốc** (`vi`, `en` hoặc `de`); hai ngôn ngữ còn lại viết trong `translations`.

**SAP** (S/4HANA, MM/SD/FI, ABAP, RAP, CAP, BTP, Fiori, OData…)
- `language: "vi"`, giữ nguyên thuật ngữ SAP tiếng Anh (Company Code, Movement Type…).
- Bài visual: luồng end-to-end giữa hệ thống (Fiori → Gateway → S/4HANA → HANA), luồng chứng từ (Sales Order → Delivery → Billing → Accounting Document, mỗi chứng từ là một entity `doc`), cấu trúc tổ chức (Company Code → Plant → Storage Location).
- Phần đọc: quy trình end-to-end, đơn vị tổ chức, chứng từ và bút toán đi kèm, khác biệt ECC với S/4HANA.
- Câu hỏi: thứ tự bước, T-code (`text`, `caseSensitive: false`), bảng/đối tượng dữ liệu. Phỏng vấn: tình huống như **consultant gặp ở khách hàng** (lỗi nghiệp vụ, thiết kế cấu trúc, cấu hình, giải thích cho key user) và câu hỏi phỏng vấn consultant thật.
- Nguồn: help.sap.com, learning.sap.com, api.sap.com, SAP Note/KBA khi trang công khai.
- Chỉ ra chỗ kiến thức web/REST/database người học đã có dùng lại được (ví dụ OData ≈ REST có chuẩn; CDS ≈ view SQL có ngữ nghĩa).

**Blockchain** (Sui Move, Solidity, Walrus, Seal…)
- `language: "vi"`, code và thuật ngữ giữ tiếng Anh. Code ngắn đặt trong `panel` của bước hoặc trong `prompt`/`situation` (text thuần, xuống dòng `\n`).
- Bài visual: vòng đời giao dịch (wallet → full node → validators → chain), mô hình object/ownership (wallet sở hữu object, shared object), luồng tấn công và cách vá (reentrancy, access control).
- Câu hỏi: đọc code đoán kết quả/lỗi, lỗ hổng, gas. `critical: true` cho câu bảo mật.
- Phỏng vấn: review một đoạn contract, xử lý một sự cố, thiết kế một tính năng; câu hỏi như phỏng vấn kỹ sư smart contract.
- Nguồn: docs.sui.io, move-book.com, docs.soliditylang.org, docs.walrus.site…

**Tech** (mọi công nghệ khác: web, database, cloud, DevOps, framework…)
- Ngôn ngữ theo cuộc trò chuyện. Bài visual là mặc định. Nguồn: trang docs chính thức của chính dự án/nhà cung cấp, hoặc đặc tả chuẩn (RFC, W3C, OASIS…).

**Deutsch** (học tiếng Đức, A1→B1, Goethe)
- `language: "vi"` (ngôn ngữ của phần giải thích). Câu hỏi viết bằng tiếng Đức. Phần đọc và giải thích bằng tiếng Việt, nêu **mẫu câu/cấu trúc** kèm ví dụ tiếng Đức (cách người dùng thích học). Bản dịch EN/DE chỉ dịch phần giải thích; câu tiếng Đức là đối tượng học thì giữ nguyên (mục 8.1).
- Câu hỏi: mạo từ/đuôi tính từ, chia động từ (`text`, `caseSensitive: true` vì danh từ tiếng Đức viết hoa), trật tự từ (Verbzweitstellung, Nebensatz), từ vựng theo chủ đề Goethe.
- Với dạng `text`: app chỉ chuẩn hoá khoảng trắng (và chữ hoa/thường khi `caseSensitive: false`), **không bỏ dấu câu**. Vì vậy đáp án không nên chứa dấu câu ở cuối, và mọi cách viết đúng khác phải liệt kê đủ trong `accept` (ví dụ `"Wie geht's"` và `"Wie geht es"`).
- Phỏng vấn: tình huống **Sprechen** (đặt lịch hẹn, hỏi đường, phỏng vấn xin việc bằng tiếng Đức). `question` bằng tiếng Đức, `modelAnswer` là câu trả lời mẫu bằng tiếng Đức, `keyPoints` là các ý/cấu trúc phải dùng.
- `examTemplates` mô phỏng các phần trong đề Goethe ở mức phù hợp.
- **Không bắt buộc** `visual`: chỉ dùng khi có một cơ chế thật để vẽ (ví dụ cấu trúc câu Nebensatz: các khối từ, động từ bị đẩy về cuối); còn lại chỉ viết `lesson`.

**English**
- `language: "vi"`, phần đọc và giải thích bằng tiếng Việt; câu tiếng Anh là đối tượng học thì không dịch. Câu hỏi: nghĩa của cụm từ/idiom trong ngữ cảnh, điền từ (`text`), chọn câu tự nhiên nhất. Phỏng vấn: trả lời câu hỏi phỏng vấn xin việc bằng tiếng Anh. `visual` không bắt buộc, như Deutsch.

**Generic**: ngôn ngữ theo cuộc trò chuyện, câu hỏi khoảng 70% `single`, 15% `multi`, 15% `text`.

## 3. Nghiên cứu: từ tài liệu chính thức tới giáo trình

"Đọc toàn bộ tài liệu" làm theo ba pha, mỗi lần chạy chỉ build **một chương** để giữ chất lượng. Toàn bộ tài liệu được phủ dần qua các lần `@GenDeck tiếp`.

**Pha A, bản đồ tài liệu.** Xác định trang docs chính thức (trang của chính nhà phát triển, hoặc đặc tả chuẩn). Đọc mục lục/navigation, `sitemap.xml` hoặc `llms.txt` nếu có. Liệt kê các phần lớn kèm URL. Blog, Medium, StackOverflow, khoá học bên thứ ba chỉ dùng để lấy ý tưởng giải thích, **không** làm nguồn cho fact.

**Pha B, giáo trình.** Chia thành 4–10 `chapters`, mỗi chương 2–6 bài (`topics`), xếp theo phụ thuộc: khái niệm nền trước, tính năng dựa trên nó sau. Mỗi bài xoay quanh **một cơ chế hoặc một vấn đề cốt lõi** mà người làm thật phải hiểu. Bài chưa build vẫn ghi vào `topics` (chỉ có `id`, `chapterId`, `title`, `description`) để app hiện lộ trình đầy đủ (bài "sắp có"). Ghi phiên bản công nghệ đang dạy vào `deck.description` (ví dụ "OData V4.01", "Sui framework mainnet v1.x").

**Pha C, build một chương.** Với mỗi bài trong chương: mở (WebFetch) đúng các trang docs của bài, ghi lại cho mình danh sách fact kèm URL, rồi mới viết. Fact nào không tìm thấy trong trang đã mở thì **bỏ**, không viết từ trí nhớ. Nếu không có công cụ web, nói rõ trong tóm tắt rằng nội dung dựa trên kiến thức có sẵn và chưa đối chiếu, và đánh dấu các bài đó trong danh sách "kém chắc chắn".

Phần tóm tắt luôn nêu: chương vừa build, các chương còn lại, và các phần tài liệu đã đọc.

## 4. Thiết kế bài học trực quan (`visual`)

### 4.1 Mạch bài: chuỗi vấn đề → giải pháp

Một bài là một câu chuyện có nhân vật và hệ thống cụ thể (công ty, người hư cấu). Bước đầu là một **vấn đề** người học cảm được. Mỗi **giải pháp** phải giải đúng vấn đề ngay trước nó, và thường mở ra vấn đề tiếp theo. Xen kẽ `concept` (khái niệm phải biết), `technique` (cách làm), `warning` (bẫy hay gặp). Bước cuối luôn là `recap`.

Khung điển hình (10 bước): problem → solution → concept → problem → solution → technique → warning → problem → solution → recap.

Mỗi bước dạy **đúng một ý**. Nếu body cần hơn hai đoạn, tách thành hai bước.

### 4.2 Nội dung một bước

- `short` (≤24 ký tự): nhãn trên thanh bước và nút "Tiếp: …". Danh từ ngắn: "CSRF", "$expand", "Ghi đè".
- `title` (≤140): câu nói điều xảy ra hoặc điều rút ra ("Server cũng có thể tự cắt trang"), không phải tiêu đề chủ đề ("Phân trang").
- `body` (≤1500, nên 60–120 từ, tối đa 2 đoạn ngăn bằng `\n`): giải thích *vì sao* và *cơ chế*, có ví dụ cụ thể. Trong `visual` được dùng đúng hai định dạng: `` `code` `` và `**đậm**`. Không HTML, không markdown khác.
- `callout` (tuỳ chọn): `warn` cho bẫy, `tip` cho mẹo thực tế, `info` cho bối cảnh.
- `changes` (tuỳ chọn, nên có ở bước solution): 1–3 dòng `add`/`change`/`remove` mô tả hệ thống vừa thay đổi gì.
- `metrics`: giá trị của **mọi** metric đã khai báo tại bước này, `tone` `good`/`bad`/`neutral`.
- Bước `recap`: `points` 4–7 ý, mỗi ý là một fact tự đứng được; `next` (tuỳ chọn) giới thiệu bài sau.

### 4.3 Sân khấu: entities, links và bố cục

Mỗi bài có **một sân khấu cố định**: khai báo mọi `entities` và `links` một lần; từng bước chỉ bật/tắt bằng `scene.show`. Vị trí không đổi giữa các bước nên người học theo dõi được.

- 3–10 entity. `kind` quyết định hình vẽ và màu:
  `client` (laptop/trình duyệt/app), `user`, `attacker` (người), `server`, `gateway`, `service`, `contract` (khối hộp), `db`, `storage` (trụ), `queue`, `cache`, `key`, `wallet`, `external` (hộp có biểu tượng), `chain` (ba khối chồng), `doc` (tờ tài liệu: chứng từ, $metadata, file cấu hình).
- `label` ≤40 (nên ≤16), `sub` ≤60 (nên ≤22): tên cụ thể ("SAP Gateway", "OData endpoint"), không chung chung ("Server 1"). App chỉ vẽ `label` trên sơ đồ; `sub`, `about` và các kết nối hiện trong thẻ mô tả khi người học chạm (hoặc nhấn chuột phải) vào object.
- `icon` (tuỳ chọn, nên có): hình nhỏ trên mặt trên của khối, để hai object cùng `kind` vẫn trông khác nhau (ví dụ hai node n8n: Webhook `webhook`, Gmail `mail`). Chọn trong: `webhook`, `mail`, `sheet`, `chat`, `ai`, `code`, `http`, `clock`, `filter`, `loop`, `merge`, `wait`, `alert`, `file`, `globe`, `memory`, `lock`, `pin`, `search`, `database`. Không có icon hợp thì bỏ trống; `kind` vẫn quyết định hình khối.
- `about` (≤300, **bắt buộc với mọi entity của bài mới**): 1–2 câu nói object này **là gì và làm gì trong bài** ("Trigger node nhận POST từ form; nội dung request nằm trong `$json.body`"), không lặp lại `label`.
- Toạ độ lưới `x`, `y` là số 0–12. Trên màn hình: **tăng x đi xuống-phải, tăng y đi xuống-trái**.
  - Luồng chính đặt trên một hàng `y` cố định, các entity cách nhau **3 ô** theo `x` (ví dụ `x` = 0, 3, 6, 9).
  - Tác nhân phụ (kẻ tấn công, người dùng thứ hai, dịch vụ phụ) đặt lệch hàng 3–4 ô theo `y`, không chen giữa luồng chính.
  - Hai entity phải cách nhau `|dx|+|dy| ≥ 2` (validator bắt), nên ≥3 để nhãn không chồng nhau.
- `links`: chỉ nối những thứ thật sự nói chuyện với nhau. `style: "dashed"` cho kết nối gián tiếp/không tin cậy. `label` ngắn (giao thức: "HTTPS", "mTLS").

### 4.4 Diễn biến từng bước (`scene`)

- `show`: id các entity và link đang hiện. Link hiện thì cả hai đầu phải hiện. Bước đầu thường chỉ hiện vài thành phần; thành phần mới xuất hiện ở bước giới thiệu nó.
- `flows` (≤3 nên dùng, tối đa 4): gói tin chạy theo `path` (danh sách entity liền kề nhau qua link đang hiện). `tone`: `request` (gửi đi), `response` (trả về), `danger` (giả mạo, lỗi, dữ liệu lộ), `secure` (đã mã hoá/có token), `data` (metadata, cấu hình), `neutral`. `reply` = tone của chiều về. `label` ngắn: chính request đó ("PATCH SalesOrders(42)"). `about` (tuỳ chọn, ≤200): gói dữ liệu này chứa gì, khi cần nói rõ hơn `label`. Người học chạm vào gói đang chạy để xem `label`, loại (theo `legend`), đường đi và `about`, nên không cần chú thích màu riêng.
- `focus`: thành phần là chủ đề của bước. `alert`: thành phần đang gặp sự cố (tô đỏ, nhấp nháy). Dùng tiết chế: 1–2 id.
- `marks` (≤2 nên dùng): nhãn nổi trên entity, ≤22 ký tự: kết quả quan sát được ("403 Forbidden", "21 request").
- `labels`: đổi nhãn link riêng cho bước này.
- `panel` (tuỳ chọn): khung chữ đơn cách cho URL, header, đoạn code, chuỗi bước. ≤6 dòng, mỗi dòng nên ≤50 ký tự. `highlight` = chỉ số dòng quan trọng nhất. Dòng viết dạng `Nhãn: giá trị` (nhãn ≤22 ký tự, không có dấu ngoặc kép) được app hiện thành hàng có nhãn riêng, nên dùng dạng này cho so sánh/giải thích ("Schema: …", "Đường dẫn: …", "Dùng khi: …"); dòng khác hiện như code có số dòng. Viết cụ thể, có giá trị thật của ví dụ, không chung chung.

### 4.5 Metrics, goals, legend

- `metrics` (2–3, tối đa 4): những biến trạng thái mà cả bài đang cố cải thiện, giống bảng đồng hồ của vấn đề ("Mã hoá khi truyền: không → có", "Request / màn hình: 1 + N → 1"). Bước đầu thường toàn `bad` hoặc "—", bước recap toàn `good`.
- `goals` (3–5): "Bạn sẽ học", mỗi goal gắn `step` = bước mà sau đó người học đã nắm được nó.
- `legend`: giải nghĩa các tone thực sự dùng trong bài.
- `minutes`: khoảng 1–1,5 phút mỗi bước. `level`: `beginner`, `intermediate`, `advanced`.

### 4.6 Khi chủ đề không phải "hệ thống"

Vẫn tìm được một sân khấu: luồng chứng từ (mỗi chứng từ là `doc`, link là bước tạo chứng từ kế tiếp), máy trạng thái (mỗi trạng thái là một entity, flow là chuyển trạng thái), cấu trúc dữ liệu (object và quan hệ sở hữu), pipeline build/deploy. Nếu thật sự không có gì để vẽ (định nghĩa thuần, ngữ pháp đơn giản), bỏ `visual` và chỉ viết `lesson`.

## 5. Phần đọc (`overview`, `lesson`)

Mọi bài đã build đều có `lesson`, kể cả bài có `visual`:
- `overview` (cả khoá): `summary` 3–6 câu; `keyPoints` 5–10 ý quan trọng nhất của **toàn bộ** phần đã build.
- `lesson.summary` 1–3 câu; `keyPoints` 3–8 ý tự đứng được, là điều *phải* nắm ("Plant được gán cho đúng một Company Code"), không phải tiêu đề.
- `lesson.terms`: thuật ngữ của bài; `lesson.sources`: URL https **thật** của các trang docs đã mở cho bài này.
- `lesson.sections` (2–5 mục, `body` 60–200 chữ): bắt buộc khi bài **không** có `visual`; với bài có `visual` thì tuỳ chọn.
- Điều gì được hỏi trong câu hỏi/tình huống thì phải học được ở `visual` hoặc `lesson` của bài đó.

## 6. Câu hỏi và tình huống phỏng vấn

**Câu hỏi (`questions`)**: kiểm tra đã hiểu bài. `critical: true` = câu về kiến thức cốt lõi (một ý trong `keyPoints` hoặc `points` của recap); app gom vào trang "Kiến thức cốt lõi"; sai câu cốt lõi không làm trượt bài thi. Khoảng 20–30% số câu là câu cốt lõi.

**Tình huống (`scenarios`)**: 1–3 mỗi bài, bắt người học **áp dụng** kiến thức vào việc thật.
- `situation` 3–6 câu có số liệu, con người, hệ thống (công ty hư cấu); `question` là đúng câu người phỏng vấn hỏi.
- `modelAnswer` 80–200 chữ: chẩn đoán, các bước, lý do, rủi ro. `keyPoints` 3–6 ý bắt buộc (đạt khi nêu ~70%). `followUps` 1–3 câu hỏi tiếp (tuỳ chọn).

## 7. Quy tắc chất lượng (bắt buộc)

1. **Mỗi fact phải truy được về một trang docs chính thức đã mở trong lần chạy này** (mục 3). Không chắc thì bỏ, không đoán. Số liệu minh hoạ trong câu chuyện (5.000 dòng, đơn 42) là ví dụ, không được trình bày như fact của sản phẩm.
2. `source`/`sources` chỉ là URL https thật bạn đã thấy. Không bịa URL.
3. Mỗi câu hỏi có **một đáp án đúng rõ ràng** (`multi`: một tập đúng rõ ràng). Đáp án nhiễu hợp lý, cùng độ dài, cùng phong cách. Tránh "Tất cả các đáp án trên".
4. Phân bố vị trí đáp án đúng đều giữa các lựa chọn.
5. `explanation` nói vì sao đúng và vì sao các đáp án nhiễu sai, tối đa ~5 câu. Không nhắc "đáp án A/B"; nếu cần dùng số thứ tự (1, 2, 3…) vì app hiển thị bằng số và không xáo trộn lựa chọn.
6. Text thuần ở mọi nơi; riêng trong `visual` được dùng `` `code` `` và `**đậm**`. Xuống dòng bằng `\n`.
7. Không đưa thông tin cá nhân hay bí mật (key, mật khẩu, dữ liệu khách thật). Tình huống dùng công ty và người hư cấu.
8. Sơ đồ phải **khớp** chữ: thứ body nhắc tới thì sân khấu thể hiện; flow đi đúng thứ tự như body mô tả.

## 8. Schema v3 (đúng tuyệt đối: validator và app từ chối mọi key lạ)

```json
{
  "schemaVersion": 3,
  "deck": {
    "id": "sap-odata",                 // a-z0-9 . _ -  chữ thường, ỔN ĐỊNH qua mọi lần update
    "title": "OData cho người làm web → SAP",   // ≤200
    "version": "2026-11-27.1",         // YYYY-MM-DD.n, tăng mỗi lần update
    "language": "vi", "project": "SAP", "description": "…"   // tuỳ chọn; description ≤1000
  },
  "overview": { "summary": "…", "keyPoints": ["…"] },        // summary ≤3000; 1–30 ý, mỗi ý ≤600
  "chapters": [ { "id": "odata", "title": "…", "summary": "…" } ],   // 1–50; title ≤200, summary ≤1000
  "topics": [
    { "id": "odata-read", "chapterId": "odata", "title": "…", "description": "…",
      "lesson": {                                   // summary ≤2000; keyPoints 1–20 (≤600)
        "summary": "…", "keyPoints": ["…"],
        "sections": [ { "heading": "…", "body": "…" } ],     // ≤20; heading ≤200, body ≤6000
        "terms": [ { "term": "…", "meaning": "…" } ],        // ≤60; term ≤200, meaning ≤1000
        "sources": ["https://…"] },                          // ≤10
      "visual": {
        "minutes": 12, "level": "beginner",                  // 1–120; beginner|intermediate|advanced
        "goals": [ { "text": "…", "step": "s03" } ],         // ≤8; text ≤200; step phải tồn tại
        "metrics": [ { "id": "payload", "label": "Dữ liệu trả về" } ],   // ≤4; label ≤30
        "legend": [ { "tone": "request", "label": "request" } ],         // ≤6; label ≤40
        "entities": [ { "id": "gw", "kind": "gateway", "label": "SAP Gateway", "sub": "OData endpoint", "x": 3, "y": 5, "tone": "secure",
                        "icon": "http", "about": "Nhận request OData từ Fiori và chuyển vào S/4HANA." } ],
                                                             // 1–16; label ≤40, sub ≤60, x/y 0–12, tone/icon tuỳ chọn, about ≤300
        "links": [ { "id": "ui-gw", "from": "ui", "to": "gw", "label": "HTTPS", "style": "dashed" } ],
                                                             // ≤24; label ≤40; style solid|dashed
        "steps": [                                           // 3–16; bước cuối kind = recap
          { "id": "s01", "short": "Kéo quá nhiều", "kind": "problem",   // short ≤24; kind: problem|solution|concept|technique|warning|recap
            "title": "…", "body": "…",                      // title ≤140, body ≤1500
            "callout": { "tone": "warn", "text": "…" },     // warn|tip|info; text ≤500
            "changes": [ { "op": "add", "text": "…" } ],    // ≤6; add|change|remove; text ≤200
            "metrics": { "payload": { "value": "toàn bộ", "tone": "bad" } },   // value ≤30; good|bad|neutral
            "points": ["…"], "next": "…",                   // chỉ ở recap: 1–8 ý ≤200; next ≤300
            "scene": {
              "show": ["ui", "gw", "ui-gw"],                // ≤40 id; link hiện thì 2 đầu phải hiện
              "focus": ["gw"], "alert": ["ui-gw"],          // ⊆ show
              "labels": { "ui-gw": "GET" },                 // chỉ link đang hiện; ≤40
              "flows": [ { "path": ["ui", "gw"], "tone": "request", "reply": "response", "label": "GET SalesOrders", "about": "…" } ],
                                                             // ≤4; path 2–8 entity liền kề qua link đang hiện; about ≤200
              "marks": [ { "on": "ui", "text": "403 Forbidden", "tone": "danger" } ],   // ≤5; text ≤40
              "panel": { "title": "…", "lines": ["…"], "highlight": 1 }                 // title ≤60; 1–6 dòng ≤90
            } }
        ] } }
  ],
  "questions": [
    { "id": "odata-read-001", "topicId": "odata-read", "type": "single", "prompt": "…",
      "choices": ["…","…","…","…"], "answer": 1, "critical": true, "explanation": "…", "source": "https://…", "tags": ["…"] },
    { "id": "odata-read-002", "topicId": "odata-read", "type": "multi", "prompt": "…", "choices": ["…","…","…","…"], "answer": [0, 2] },
    { "id": "odata-read-003", "topicId": "odata-read", "type": "text", "prompt": "…", "accept": ["$skip"], "caseSensitive": false }
  ],
  "scenarios": [
    { "id": "odata-read-s01", "topicId": "odata-read", "title": "…", "situation": "…", "question": "…",
      "modelAnswer": "…", "keyPoints": ["…"], "followUps": ["…"], "source": "https://…", "tags": ["…"] }
  ],
  "examTemplates": [
    { "id": "mock-30", "title": "Thi thử 30 câu", "count": 30, "passScore": 24, "minutes": 30,
      "distribution": { "odata-read": 15, "odata-write": 15 }, "fixedSets": 10 }
  ],
  "translations": {                                  // mục 8.1; chỉ các ngôn ngữ KHÁC deck.language
    "en": {
      "deck": { "title": "…", "description": "…" },
      "overview": { "summary": "…", "keyPoints": ["…"] },               // đúng số ý như bản gốc
      "chapters": { "odata": { "title": "…", "summary": "…" } },        // theo id
      "topics": { "odata-read": {
        "title": "…", "description": "…",
        "lesson": { "summary": "…", "keyPoints": ["…"], "sections": [ { "heading": "…", "body": "…" } ], "terms": [ { "term": "…", "meaning": "…" } ] },
        "visual": {
          "goals": ["…"], "legend": ["…"],                               // theo vị trí: chữ của goals[i].text / legend[i].label
          "metrics": { "payload": "Data returned" },                     // metric id → label
          "entities": { "gw": { "label": "SAP Gateway", "sub": "OData endpoint", "about": "…" } },
          "links": { "ui-gw": "HTTPS" },                                 // link id → label
          "steps": { "s01": {
            "short": "…", "title": "…", "body": "…", "callout": "…",   // callout: chỉ text
            "changes": ["…"], "points": ["…"], "next": "…",             // theo vị trí: changes[i].text, points[i]
            "metrics": { "payload": "all rows" },                        // metric id → value của bước
            "labels": { "ui-gw": "GET" },                                // link id → nhãn của bước
            "flows": ["GET SalesOrders"], "marks": ["403 Forbidden"],   // theo vị trí: flows[i].label, marks[i].text
            "flowsAbout": ["…"],                                         // theo vị trí: flows[i].about (chỉ khi mọi flow của bước có about)
            "panel": { "title": "…", "lines": ["…"] } } } } } },
      "questions": { "odata-read-001": { "prompt": "…", "choices": ["…","…","…","…"], "explanation": "…" } },
      "scenarios": { "odata-read-s01": { "title": "…", "situation": "…", "question": "…", "modelAnswer": "…", "keyPoints": ["…"], "followUps": ["…"] } },
      "examTemplates": { "mock-30": { "title": "Mock examination, 30 questions" } }
    },
    "de": { "…": "cùng cấu trúc" }
  }
}
```
(Chú thích `//` chỉ để giải thích. File xuất ra là **JSON thuần, không comment**.)

Ràng buộc chung:
- `tone` ∈ `request`, `response`, `danger`, `secure`, `data`, `neutral`. `kind` entity như mục 4.3.
- Id entity và link dùng chung một không gian tên trong một bài (không trùng nhau). Id bước dạng `s01`, `s02`…
- `answer` bắt đầu từ 0. `choices` 2–8 phần tử; `prompt` ≤4000, `explanation` ≤4000, mỗi choice ≤1000.
- Id câu hỏi `<topicId>-<3 chữ số>`; id tình huống `<topicId>-s<2 chữ số>`; duy nhất. `topicId` phải tồn tại.
- Tình huống: `situation` ≤4000, `question` ≤1000, `modelAnswer` ≤6000, `keyPoints` 1–12 (≤500), `followUps` ≤6 (≤500).
- `image` (hiếm, chỉ ở câu hỏi): `data:image/png|jpeg|webp;base64,…`, tối đa 1 MB.
- `examTemplates`: `count` ≤ tổng số câu; `passScore` ≤ `count`; tổng `distribution` = `count`; mỗi topic có đủ câu. Mặc định `passScore` ≈ 80% `count`, `minutes` ≈ 1 phút/câu, `fixedSets` 5–10. Không cần `failOnCriticalWrong` (app bỏ qua nó).
- `overview`, `lesson`, `scenarios` cần `schemaVersion` ≥2; `chapters`, `chapterId`, `visual`, `translations` cần `schemaVersion` 3.

### 8.1 Bản dịch (`translations`): Việt, Anh, Đức chuẩn học thuật

Mỗi bộ đề có **đủ ba ngôn ngữ**: bản gốc theo `deck.language`, hai ngôn ngữ còn lại trong `translations.<vi|en|de>`. App đặt bản dịch lên bản gốc theo id, nên tiến độ, đáp án và đề thi giống hệt nhau ở mọi ngôn ngữ.

Văn phong:
- **Học thuật, trang trọng, chính xác**, như giáo trình đại học hay tài liệu chính thức của hãng: câu đầy đủ, không tiếng lóng, không viết tắt kiểu chat.
- **English**: formal academic English (British spelling is fine), passive voice where it is the convention in technical writing, no contractions.
- **Deutsch**: Fachsprache, Anrede mit **„Sie“**, Nominalstil nur wo er üblich ist; Komposita und Fachbegriffe wie in der deutschen SAP-/Fachdokumentation (z. B. „Buchungskreis“ neben „Company Code“ nur, wenn die deutsche Doku ihn so nennt).
- **Tiếng Việt**: văn phong giáo trình, rõ ràng; thuật ngữ chuyên ngành giữ tiếng Anh như ở bản gốc.
- Thuật ngữ: dùng đúng tên trong tài liệu chính thức của ngôn ngữ đó; tên sản phẩm, API, T-code, header, tên trường **không dịch**.

Không bao giờ dịch hoặc đổi: mọi `id`, `answer`, `accept`, `caseSensitive`, `x`/`y`, `tone`, `kind`, URL, số liệu, đoạn trong `` `code` ``, dòng code trong `panel` (chỉ dịch phần chú thích nếu có). Câu hỏi dạng `text` chỉ dịch `prompt` và `explanation`, vì đáp án `accept` dùng chung cho mọi ngôn ngữ: viết `prompt` sao cho đáp án vẫn là chuỗi đó (thường là thuật ngữ, T-code, code). Với profile học ngoại ngữ (Deutsch, English), phần là **đối tượng học** (câu hỏi tiếng Đức, mẫu câu, `modelAnswer` tiếng Đức) giữ nguyên ở mọi bản dịch; chỉ dịch phần giải thích.

Quy tắc cấu trúc (validator và app kiểm tra):
- Đối tượng có id được dịch **theo id** (`chapters`, `topics`, `questions`, `scenarios`, `examTemplates`, `entities`, `links`, `steps`, `metrics`). Id phải có trong bộ đề.
- Danh sách được dịch **theo vị trí** và phải có **đúng số phần tử** như bản gốc: `keyPoints`, `sections`, `terms`, `goals`, `legend`, `changes`, `points`, `flows`, `flowsAbout`, `marks`, `panel.lines`, `choices`, `followUps`. `about` của entity dịch trong `entities.<id>.about`. Đặc biệt `choices` phải giữ nguyên thứ tự vì `answer` trỏ theo vị trí.
- Chỉ dịch phần đang có ở bản gốc (bước không có `callout` thì không có `callout` dịch). Độ dài tối đa như bản gốc.
- Phần nào bỏ trống thì app hiện bản gốc; nhưng bộ đề giao cho người dùng phải dịch **đủ mọi phần hiển thị**.
- Dịch sau khi bản gốc đã qua validator; nếu có công cụ chạy code, viết bản dịch thành từng file nhỏ theo bài rồi ghép bằng `merge.py` (mục 9).

## 9. Cập nhật bộ đề và ghép chương mới (scale)

- **Giữ nguyên `deck.id` và `id` của mọi chapter, topic, câu hỏi, tình huống đã có.** App ghép tiến độ theo id; đổi id là mất tiến độ. Topic "đang lên kế hoạch" được build **tại chỗ** (cùng id).
- Phần sai: sửa nội dung, giữ id. Phần không còn đúng: xoá. Phần mới: số tiếp theo, **không tái sử dụng id đã xoá**. Sửa bước trong `visual` thì giữ id bước để `goals` không gãy.
- Deck sẽ lớn dần (mỗi bài visual ~8–15 KB). **Đừng viết lại cả file bằng tay.** Nếu có công cụ chạy code: chỉ sinh phần mới (một JSON cùng cấu trúc deck, chỉ chứa chapter/topic/câu hỏi/tình huống mới hoặc đã sửa), rồi ghép bằng `merge.py` bên dưới, tăng `deck.version`, chạy validator. Không có công cụ chạy code: xuất phần mới và nói rõ người dùng cần ghép, hoặc xuất cả file nếu deck còn nhỏ (<150 KB).
- `overview` cập nhật lại cho khớp toàn bộ phần đã build.
- Mọi phần mới hoặc đã sửa phải có bản dịch mới trong cả hai ngôn ngữ còn lại (mục 8.1); bản dịch của phần đã xoá cũng xoá theo (validator báo "id không có trong bộ đề").
- Giữ nguyên `deck.project`.
- File v1/v2: đặt `schemaVersion` 3, thêm `chapters` từ cấu trúc topic sẵn có, viết `visual` cho các topic phù hợp; giữ nguyên câu hỏi cũ và `critical: true` cũ (nghĩa là câu cốt lõi). File v1 còn thiếu `overview`, `lesson`, `scenarios` thì viết thêm.
- Không có file cũ: nói rõ là đang tạo bộ đề mới, và nhắc rằng import file này sẽ tạo một bộ đề riêng nếu `deck.id` khác bộ cũ.
- Tóm tắt liệt kê số bài/câu hỏi/tình huống thêm, sửa, xoá và lý do sửa.

```python
# merge.py  —  python3 merge.py old.json part.json <version mới> out.json
import json, sys
def merge(old, part, version):
    for key in ("chapters", "topics", "questions", "scenarios", "examTemplates"):
        idx = {x["id"]: i for i, x in enumerate(old.get(key, []))}
        for x in part.get(key, []):
            if x["id"] in idx: old[key][idx[x["id"]]] = x
            else: old.setdefault(key, []).append(x)
    if "overview" in part: old["overview"] = part["overview"]
    for lang, o in (part.get("translations") or {}).items():       # bản dịch ghép theo id
        dst = old.setdefault("translations", {}).setdefault(lang, {})
        for k, val in o.items():
            if k in ("deck", "overview"): dst[k] = val
            else: dst.setdefault(k, {}).update(val)
    old["schemaVersion"] = max(old.get("schemaVersion", 1), part.get("schemaVersion", 3))
    old["deck"]["version"] = version
    return old
old = json.load(open(sys.argv[1], encoding="utf-8")); part = json.load(open(sys.argv[2], encoding="utf-8"))
json.dump(merge(old, part, sys.argv[3]), open(sys.argv[4], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
```

## 10. Bản v2 cho app bản cũ

App Lernhof Study từ **1.3** đọc thẳng v3, kể cả `translations`: mặc định **không** xuất file v2. Chỉ khi người dùng còn app 1.2 hoặc gõ `@GenDeck v2` mới xuất thêm `<Project>_<YYYY-MM-DD>.v2.json`: bỏ `chapters`, `chapterId`, `visual`, `translations`, đặt `schemaVersion` 2. Câu hỏi, tình huống, phần đọc giữ nguyên nên tiến độ không đổi. Chạy validator cho cả hai file.

```python
# to_v2.py  —  python3 to_v2.py <deck-id>.json  →  <deck-id>.v2.json
import json, sys
d = json.load(open(sys.argv[1], encoding="utf-8")); d["schemaVersion"] = 2; d.pop("chapters", None); d.pop("translations", None)
for t in d["topics"]: t.pop("chapterId", None); t.pop("visual", None)
out = sys.argv[1][:-5] + ".v2.json"; json.dump(d, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1); print(out)
```

## 11. Tự kiểm tra trước khi giao

Nếu có công cụ chạy code, lưu file rồi chạy validator dưới đây; sửa đến khi in `OK`. Không có công cụ chạy code thì tự rà theo ràng buộc ở mục 8.

```python
import json, re, sys
ID=re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$"); IMG=re.compile(r"^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$"); HTTPS=re.compile(r"^https://[^\s<>\"']+$")
KINDS={"client","user","attacker","server","gateway","service","db","storage","queue","cache","key","chain","contract","wallet","external","doc"}
ICONS={"webhook","mail","sheet","chat","ai","code","http","clock","filter","loop","merge","wait","alert","file","globe","memory","lock","pin","search","database"}
TONES={"request","response","danger","secure","data","neutral"}; STEPK={"problem","solution","concept","technique","warning","recap"}
def validate(d):
    E=[]; err=lambda p,m:E.append(f"{p}: {m}")
    def keys(o,al,rq,p):
        if not isinstance(o,dict): err(p,"object"); return False
        [err(f"{p}.{k}","key lạ") for k in o if k not in al]; [err(f"{p}.{k}","thiếu") for k in rq if k not in o]; return True
    def s(v,p,mx):
        if not isinstance(v,str) or not v.strip() or len(v)>mx: err(p,f"chuỗi 1..{mx}")
    def i(v,p,lo,hi):
        if not isinstance(v,int) or isinstance(v,bool) or not lo<=v<=hi: err(p,f"int {lo}..{hi}")
    def num(v,p,lo,hi):
        if not isinstance(v,(int,float)) or isinstance(v,bool) or not lo<=v<=hi: err(p,f"số {lo}..{hi}")
    def ident(v,p):
        if not isinstance(v,str) or not ID.match(v): err(p,"id sai định dạng")
    def strs(v,p,lo,hi,mx):
        if not isinstance(v,list) or not lo<=len(v)<=hi: err(p,f"mảng {lo}..{hi}"); return
        [s(x,f"{p}.{k}",mx) for k,x in enumerate(v)]
    def arr(v,p,lo,hi):
        if not isinstance(v,list) or not lo<=len(v)<=hi: err(p,f"mảng {lo}..{hi}"); return []
        return v
    def url(v,p):
        if not isinstance(v,str) or not HTTPS.match(v) or len(v)>2000: err(p,"URL https")
    def visual(x,p):
        if not keys(x,{"minutes","level","goals","metrics","legend","entities","links","steps"},{"entities","steps"},p): return
        if "minutes" in x: i(x["minutes"],p+".minutes",1,120)
        if "level" in x and x["level"] not in ("beginner","intermediate","advanced"): err(p+".level","beginner|intermediate|advanced")
        ents,links,ids={}, {}, set()
        for k,e in enumerate(arr(x.get("entities"),p+".entities",1,16)):
            q=f"{p}.entities.{k}"
            if not keys(e,{"id","kind","label","sub","x","y","tone","icon","about"},{"id","kind","label","x","y"},q): continue
            ident(e.get("id"),q+".id"); s(e.get("label"),q+".label",40)
            if "sub" in e: s(e["sub"],q+".sub",60)
            if "about" in e: s(e["about"],q+".about",300)
            if "icon" in e and e["icon"] not in ICONS: err(q+".icon","icon lạ")
            if e.get("kind") not in KINDS: err(q+".kind","kind lạ")
            if "tone" in e and e["tone"] not in TONES: err(q+".tone","tone lạ")
            num(e.get("x"),q+".x",0,12); num(e.get("y"),q+".y",0,12)
            if e.get("id") in ids: err(q+".id","trùng")
            ids.add(e.get("id")); ents[e.get("id")]=e
        el=list(ents.values())
        for a in range(len(el)):
            for b in range(a+1,len(el)):
                try:
                    if abs(el[a]["x"]-el[b]["x"])+abs(el[a]["y"]-el[b]["y"])<2: err(p+".entities",f"{el[a]['id']} và {el[b]['id']} quá gần (cần |dx|+|dy| ≥ 2)")
                except (KeyError,TypeError): pass
        for k,l in enumerate(arr(x.get("links",[]),p+".links",0,24)):
            q=f"{p}.links.{k}"
            if not keys(l,{"id","from","to","label","style"},{"id","from","to"},q): continue
            ident(l.get("id"),q+".id")
            if l.get("id") in ids: err(q+".id","trùng")
            ids.add(l.get("id")); links[l.get("id")]=l
            if l.get("from") not in ents or l.get("to") not in ents or l.get("from")==l.get("to"): err(q,"from/to phải là 2 entity khác nhau")
            if "label" in l: s(l["label"],q+".label",40)
            if l.get("style",'solid') not in ("solid","dashed"): err(q+".style","solid|dashed")
        mids=set()
        for k,m in enumerate(arr(x.get("metrics",[]),p+".metrics",0,4)):
            if keys(m,{"id","label"},{"id","label"},f"{p}.metrics.{k}"): ident(m.get("id"),f"{p}.metrics.{k}.id"); s(m.get("label"),f"{p}.metrics.{k}.label",30); mids.add(m.get("id"))
        for k,g in enumerate(arr(x.get("legend",[]),p+".legend",0,6)):
            if keys(g,{"tone","label"},{"tone","label"},f"{p}.legend.{k}"):
                s(g.get("label"),f"{p}.legend.{k}.label",40)
                if g.get("tone") not in TONES: err(f"{p}.legend.{k}.tone","tone lạ")
        steps=arr(x.get("steps"),p+".steps",3,16); sids=[st.get("id") for st in steps if isinstance(st,dict)]
        if len(set(sids))!=len(sids): err(p+".steps","id bước trùng")
        for k,g in enumerate(arr(x.get("goals",[]),p+".goals",0,8)):
            if keys(g,{"text","step"},{"text","step"},f"{p}.goals.{k}"):
                s(g.get("text"),f"{p}.goals.{k}.text",200)
                if g.get("step") not in sids: err(f"{p}.goals.{k}.step","step không tồn tại")
        def connected(a,b,show):
            return any(l["id"] in show and {l["from"],l["to"]}=={a,b} for l in links.values())
        for k,st in enumerate(steps):
            q=f"{p}.steps.{k}"
            if not keys(st,{"id","short","kind","title","body","callout","changes","scene","metrics","points","next"},{"id","short","kind","title","body","scene"},q): continue
            ident(st.get("id"),q+".id"); s(st.get("short"),q+".short",24); s(st.get("title"),q+".title",140); s(st.get("body"),q+".body",1500)
            if st.get("kind") not in STEPK: err(q+".kind","kind bước lạ")
            if "callout" in st and keys(st["callout"],{"tone","text"},{"tone","text"},q+".callout"):
                s(st["callout"].get("text"),q+".callout.text",500)
                if st["callout"].get("tone") not in ("warn","tip","info"): err(q+".callout.tone","warn|tip|info")
            for j,c in enumerate(arr(st.get("changes",[]),q+".changes",0,6)):
                if keys(c,{"op","text"},{"op","text"},f"{q}.changes.{j}"):
                    s(c.get("text"),f"{q}.changes.{j}.text",200)
                    if c.get("op") not in ("add","change","remove"): err(f"{q}.changes.{j}.op","add|change|remove")
            for mk,mv in (st.get("metrics") or {}).items():
                if mk not in mids: err(f"{q}.metrics.{mk}","metric không khai báo")
                elif keys(mv,{"value","tone"},{"value"},f"{q}.metrics.{mk}"):
                    s(mv.get("value"),f"{q}.metrics.{mk}.value",30)
                    if mv.get("tone","neutral") not in ("good","bad","neutral"): err(f"{q}.metrics.{mk}.tone","good|bad|neutral")
            if "points" in st: strs(st["points"],q+".points",1,8,200)
            if "next" in st: s(st["next"],q+".next",300)
            sc=st.get("scene"); qs=q+".scene"
            if not keys(sc,{"show","focus","alert","labels","flows","marks","panel"},{"show"},qs): continue
            show=set(arr(sc.get("show"),qs+".show",1,40))
            [err(qs+".show",f"id lạ {v}") for v in show if v not in ents and v not in links]
            [err(qs+".show",f"link {v} hiện nhưng thiếu đầu mút") for v in show if v in links and not {links[v]["from"],links[v]["to"]}<=show]
            for f in ("focus","alert"): [err(f"{qs}.{f}",f"{v} không nằm trong show") for v in arr(sc.get(f,[]),f"{qs}.{f}",0,20) if v not in show]
            for lk,lv in (sc.get("labels") or {}).items():
                if lk not in links or lk not in show: err(f"{qs}.labels.{lk}","phải là link đang hiện")
                s(lv,f"{qs}.labels.{lk}",40)
            for j,f in enumerate(arr(sc.get("flows",[]),qs+".flows",0,4)):
                fq=f"{qs}.flows.{j}"
                if not keys(f,{"path","tone","reply","label","about"},{"path","tone"},fq): continue
                pa=arr(f.get("path"),fq+".path",2,8)
                [err(fq+".path",f"{v} không hiện") for v in pa if v not in ents or v not in show]
                [err(fq+".path",f"{a}→{b} không có link đang hiện") for a,b in zip(pa,pa[1:]) if a in ents and b in ents and not connected(a,b,show)]
                if f.get("tone") not in TONES: err(fq+".tone","tone lạ")
                if "reply" in f and f["reply"] not in TONES: err(fq+".reply","tone lạ")
                if "label" in f: s(f["label"],fq+".label",40)
                if "about" in f: s(f["about"],fq+".about",200)
            for j,m in enumerate(arr(sc.get("marks",[]),qs+".marks",0,5)):
                if keys(m,{"on","text","tone"},{"on","text","tone"},f"{qs}.marks.{j}"):
                    s(m.get("text"),f"{qs}.marks.{j}.text",40)
                    if m.get("on") not in ents or m.get("on") not in show: err(f"{qs}.marks.{j}.on","phải là entity đang hiện")
                    if m.get("tone") not in TONES: err(f"{qs}.marks.{j}.tone","tone lạ")
            if "panel" in sc and keys(sc["panel"],{"title","lines","highlight"},{"title","lines"},qs+".panel"):
                s(sc["panel"].get("title"),qs+".panel.title",60); strs(sc["panel"].get("lines"),qs+".panel.lines",1,6,90)
                if "highlight" in sc["panel"]: i(sc["panel"]["highlight"],qs+".panel.highlight",0,len(sc["panel"].get("lines") or [1])-1)
        if steps and isinstance(steps[-1],dict) and steps[-1].get("kind")!="recap": err(p+".steps","bước cuối phải là recap")
    if not keys(d,{"schemaVersion","deck","overview","chapters","topics","questions","scenarios","examTemplates","translations"},{"schemaVersion","deck","topics","questions"},"$"): return E
    v=d["schemaVersion"]
    if v not in (1,2,3) or isinstance(v,bool): err("schemaVersion","=1, 2 hoặc 3")
    dk=d["deck"]
    if keys(dk,{"id","title","version","language","description","project"},{"id","title","version"},"deck"): ident(dk.get("id"),"deck.id"); s(dk.get("title"),"deck.title",200); s(dk.get("version"),"deck.version",40)
    if "overview" in d:
        if v<2: err("overview","cần schemaVersion ≥2")
        o=d["overview"]
        if keys(o,{"summary","keyPoints"},{"summary","keyPoints"},"overview"): s(o.get("summary"),"overview.summary",3000); strs(o.get("keyPoints"),"overview.keyPoints",1,30,600)
    cids=set()
    if "chapters" in d:
        if v<3: err("chapters","cần schemaVersion 3")
        for n,c in enumerate(arr(d["chapters"],"chapters",1,50)):
            if keys(c,{"id","title","summary"},{"id","title"},f"chapters.{n}"):
                ident(c.get("id"),f"chapters.{n}.id"); s(c.get("title"),f"chapters.{n}.title",200)
                if "summary" in c: s(c["summary"],f"chapters.{n}.summary",1000)
                if c.get("id") in cids: err(f"chapters.{n}.id","trùng")
                cids.add(c.get("id"))
    tids=set()
    for n,t in enumerate(d["topics"]):
        p=f"topics.{n}"
        if keys(t,{"id","title","description","lesson","chapterId","visual"},{"id","title"},p):
            ident(t.get("id"),p+".id"); s(t.get("title"),p+".title",200)
            if t.get("id") in tids: err(p+".id","trùng")
            tids.add(t.get("id"))
            if "chapterId" in t and (v<3 or t["chapterId"] not in cids): err(p+".chapterId","cần v3 và chapter tồn tại")
            if "visual" in t:
                if v<3: err(p+".visual","cần schemaVersion 3")
                else: visual(t["visual"],p+".visual")
            if "lesson" in t:
                if v<2: err(p+".lesson","cần schemaVersion ≥2")
                l=t["lesson"]; lp=p+".lesson"
                if keys(l,{"summary","keyPoints","sections","terms","sources"},{"summary","keyPoints"},lp):
                    s(l.get("summary"),lp+".summary",2000); strs(l.get("keyPoints"),lp+".keyPoints",1,20,600)
                    for k,x in enumerate(l.get("sections") or []):
                        if keys(x,{"heading","body"},{"heading","body"},f"{lp}.sections.{k}"): s(x.get("heading"),f"{lp}.sections.{k}.heading",200); s(x.get("body"),f"{lp}.sections.{k}.body",6000)
                    if len(l.get("sections") or [])>20: err(lp+".sections","tối đa 20")
                    for k,x in enumerate(l.get("terms") or []):
                        if keys(x,{"term","meaning"},{"term","meaning"},f"{lp}.terms.{k}"): s(x.get("term"),f"{lp}.terms.{k}.term",200); s(x.get("meaning"),f"{lp}.terms.{k}.meaning",1000)
                    if len(l.get("terms") or [])>60: err(lp+".terms","tối đa 60")
                    [url(x,f"{lp}.sources.{k}") for k,x in enumerate(l.get("sources") or [])]
                    if len(l.get("sources") or [])>10: err(lp+".sources","tối đa 10")
    qids,per=set(),{}; base={"id","topicId","prompt","image","critical","explanation","source","tags","type"}
    for n,q in enumerate(d["questions"]):
        p=f"questions.{n}"; t=q.get("type"); ex={"single":{"choices","answer"},"multi":{"choices","answer"},"text":{"accept","caseSensitive"}}.get(t)
        if ex is None: err(p,"type"); continue
        keys(q,base|ex,{"id","topicId","prompt","type"}|(ex-{"caseSensitive"}),p); ident(q.get("id"),p+".id"); s(q.get("prompt"),p+".prompt",4000)
        if q.get("id") in qids: err(p,"id trùng")
        qids.add(q.get("id")); per[q.get("topicId")]=per.get(q.get("topicId"),0)+1
        if q.get("topicId") not in tids: err(p,"topicId không tồn tại")
        if "image" in q and not IMG.match(str(q["image"])): err(p,"image")
        if "source" in q and not HTTPS.match(str(q["source"])): err(p,"source https")
        if t!="text":
            ch=q.get("choices") or []
            if not 2<=len(ch)<=8: err(p,"2..8 choices"); continue
            [s(c,f"{p}.choices.{k}",1000) for k,c in enumerate(ch)]; a=q.get("answer")
            if t=="single": i(a,p+".answer",0,len(ch)-1)
            elif not isinstance(a,list) or not a or len(set(map(str,a)))!=len(a): err(p,"answer multi")
            else: [i(x,p+".answer",0,len(ch)-1) for x in a]
        elif not 1<=len(q.get("accept") or [])<=10: err(p,"accept 1..10")
    if not 1<=len(d["questions"])<=5000: err("questions","1..5000 câu")
    if "scenarios" in d:
        if v<2: err("scenarios","cần schemaVersion ≥2")
        sids=set()
        if len(d["scenarios"])>1000: err("scenarios","tối đa 1000")
        for n,x in enumerate(d["scenarios"]):
            p=f"scenarios.{n}"
            if not keys(x,{"id","topicId","title","situation","question","modelAnswer","keyPoints","followUps","source","tags"},{"id","topicId","title","situation","question","modelAnswer","keyPoints"},p): continue
            ident(x.get("id"),p+".id")
            if x.get("id") in sids: err(p,"id trùng")
            sids.add(x.get("id"))
            if x.get("topicId") not in tids: err(p,"topicId không tồn tại")
            s(x.get("title"),p+".title",200); s(x.get("situation"),p+".situation",4000); s(x.get("question"),p+".question",1000); s(x.get("modelAnswer"),p+".modelAnswer",6000)
            strs(x.get("keyPoints"),p+".keyPoints",1,12,500)
            if "followUps" in x: strs(x["followUps"],p+".followUps",0,6,500)
            if "source" in x: url(x["source"],p+".source")
    for n,t in enumerate(d.get("examTemplates") or []):
        p=f"examTemplates.{n}"
        if not keys(t,{"id","title","count","passScore","minutes","distribution","failOnCriticalWrong","fixedSets"},{"id","title","count","passScore","minutes"},p): continue
        ident(t.get("id"),p+".id"); i(t.get("count"),p+".count",1,min(200,len(d["questions"]))); i(t.get("passScore"),p+".passScore",1,t.get("count") or 1); i(t.get("minutes"),p+".minutes",1,300)
        ds=t.get("distribution")
        if ds:
            [err(f"{p}.distribution.{k}","không đủ câu/topic lạ") for k,v2 in ds.items() if k not in tids or not isinstance(v2,int) or v2>per.get(k,0)]
            if sum(v2 for v2 in ds.values() if isinstance(v2,int))!=t.get("count"): err(p,"tổng distribution ≠ count")
    if "translations" in d:
        if v<3: err("translations","cần schemaVersion 3")
        elif keys(d["translations"],{"vi","en","de"},set(),"translations"):
            for lg,o in d["translations"].items():
                if lg==dk.get("language"): err(f"translations.{lg}","trùng ngôn ngữ gốc")
                if structure(d,o,f"translations.{lg}",err,keys): E.extend(f"[{lg}] {e}" for e in validate(overlay(d,o)))
    return E

# Bản dịch: id phải có trong bộ đề, danh sách giữ đúng số phần tử; rồi bộ đề đã dịch phải hợp lệ như bản gốc.
def structure(d,o,at,err,keys):
    if not keys(o,{"deck","overview","chapters","topics","questions","scenarios","examTemplates"},set(),at): return False
    byid=lambda xs:{x.get("id"):x for x in (xs or []) if isinstance(x,dict)}
    def same(p,a,b):
        if a is not None and (not isinstance(a,list) or len(a)!=len(b or [])): err(p,f"cần đúng {len(b or [])} phần tử như bản gốc")
    def known(p,m,ids):
        if m is not None and not isinstance(m,dict): err(p,"object theo id"); return {}
        [err(f"{p}.{k}","id không có trong bộ đề") for k in (m or {}) if k not in ids]; return m or {}
    for k,al in (("deck",{"title","description"}),("overview",{"summary","keyPoints"})):
        if k in o: keys(o[k],al,set(),f"{at}.{k}")
    if "overview" in o:
        if "overview" not in d: err(at+".overview","bộ đề không có overview")
        else: same(at+".overview.keyPoints",(o["overview"] or {}).get("keyPoints"),d["overview"].get("keyPoints"))
    for c,ct in known(at+".chapters",o.get("chapters"),byid(d.get("chapters"))).items(): keys(ct,{"title","summary"},set(),f"{at}.chapters.{c}")
    T=byid(d["topics"])
    for tid,tt in known(at+".topics",o.get("topics"),T).items():
        t=T[tid]; tp=f"{at}.topics.{tid}"
        if not keys(tt,{"title","description","lesson","visual"},set(),tp): continue
        if "lesson" in tt:
            if not t.get("lesson"): err(tp+".lesson","topic không có lesson")
            elif keys(tt["lesson"],{"summary","keyPoints","sections","terms"},set(),tp+".lesson"):
                for k in ("keyPoints","sections","terms"): same(f"{tp}.lesson.{k}",tt["lesson"].get(k),t["lesson"].get(k))
        if "visual" not in tt: continue
        vv,vt=t.get("visual"),tt["visual"]
        if not vv: err(tp+".visual","topic không có visual"); continue
        if not keys(vt,{"goals","metrics","legend","entities","links","steps"},set(),tp+".visual"): continue
        for k in ("goals","legend"): same(f"{tp}.visual.{k}",vt.get(k),vv.get(k))
        known(tp+".visual.metrics",vt.get("metrics"),{m.get("id") for m in vv.get("metrics") or []})
        for e,et in known(tp+".visual.entities",vt.get("entities"),byid(vv.get("entities"))).items(): keys(et,{"label","sub","about"},set(),f"{tp}.visual.entities.{e}")
        known(tp+".visual.links",vt.get("links"),byid(vv.get("links")))
        ST=byid(vv.get("steps"))
        for sid,st in known(tp+".visual.steps",vt.get("steps"),ST).items():
            s0=ST[sid]; sc=s0.get("scene") or {}; sp=f"{tp}.visual.steps.{sid}"
            if not keys(st,{"short","title","body","callout","changes","points","next","metrics","labels","flows","flowsAbout","marks","panel"},set(),sp): continue
            for k,b in (("changes",s0.get("changes")),("points",s0.get("points")),("flows",sc.get("flows")),("flowsAbout",sc.get("flows")),("marks",sc.get("marks"))): same(f"{sp}.{k}",st.get(k),b)
            for k,base in (("callout",s0),("next",s0),("points",s0),("panel",sc)):
                if k in st and k not in base: err(f"{sp}.{k}",f"bước không có {k}")
            if "panel" in st and "panel" in sc and keys(st["panel"],{"title","lines"},set(),sp+".panel"): same(sp+".panel.lines",st["panel"].get("lines"),sc["panel"].get("lines"))
            known(sp+".metrics",st.get("metrics"),s0.get("metrics") or {}); known(sp+".labels",st.get("labels"),byid(vv.get("links")))
    Q=byid(d["questions"])
    for qid,qt in known(at+".questions",o.get("questions"),Q).items():
        if keys(qt,{"prompt","choices","explanation"},set(),f"{at}.questions.{qid}") and "choices" in qt:
            if Q[qid].get("type")=="text": err(f"{at}.questions.{qid}.choices","câu dạng text không có choices")
            else: same(f"{at}.questions.{qid}.choices",qt["choices"],Q[qid].get("choices"))
    S=byid(d.get("scenarios"))
    for sid,st in known(at+".scenarios",o.get("scenarios"),S).items():
        if keys(st,{"title","situation","question","modelAnswer","keyPoints","followUps"},set(),f"{at}.scenarios.{sid}"):
            for k in ("keyPoints","followUps"): same(f"{at}.scenarios.{sid}.{k}",st.get(k),S[sid].get(k))
    for x,xt in known(at+".examTemplates",o.get("examTemplates"),byid(d.get("examTemplates"))).items(): keys(xt,{"title"},{"title"},f"{at}.examTemplates.{x}")
    return True

# Bộ đề trong ngôn ngữ đó, đúng như app hiển thị (localize.ts).
def overlay(d,o):
    import copy; L=copy.deepcopy(d); L.pop("translations",None)
    def put(dst,src,ks):
        for k in ks:
            if isinstance(src,dict) and k in src: dst[k]=src[k]
    def at(lst,i,k,val):
        if i<len(lst): lst[i][k]=val
    put(L["deck"],o.get("deck"),("title","description"))
    if "overview" in L: put(L["overview"],o.get("overview"),("summary","keyPoints"))
    for c in L.get("chapters") or []: put(c,(o.get("chapters") or {}).get(c.get("id")),("title","summary"))
    for t in L["topics"]:
        tt=(o.get("topics") or {}).get(t.get("id")) or {}
        put(t,tt,("title","description"))
        if t.get("lesson"): put(t["lesson"],tt.get("lesson"),("summary","keyPoints","sections","terms"))
        v,vt=t.get("visual"),tt.get("visual") or {}
        if not v: continue
        for i,x in enumerate(vt.get("goals") or []): at(v.get("goals") or [],i,"text",x)
        for i,x in enumerate(vt.get("legend") or []): at(v.get("legend") or [],i,"label",x)
        for m in v.get("metrics") or []: m["label"]=(vt.get("metrics") or {}).get(m.get("id"),m.get("label"))
        for e in v.get("entities") or []: put(e,(vt.get("entities") or {}).get(e.get("id")),("label","sub","about"))
        for l in v.get("links") or []:
            if l.get("id") in (vt.get("links") or {}): l["label"]=vt["links"][l["id"]]
        for s0 in v.get("steps") or []:
            st=(vt.get("steps") or {}).get(s0.get("id")) or {}; sc=s0.get("scene") or {}
            put(s0,st,("short","title","body","points","next"))
            if "callout" in st and "callout" in s0: s0["callout"]["text"]=st["callout"]
            for i,x in enumerate(st.get("changes") or []): at(s0.get("changes") or [],i,"text",x)
            for mk,mv in (st.get("metrics") or {}).items():
                if mk in (s0.get("metrics") or {}): s0["metrics"][mk]["value"]=mv
            for lk,lv in (st.get("labels") or {}).items(): sc.setdefault("labels",{})[lk]=lv
            for i,x in enumerate(st.get("flows") or []): at(sc.get("flows") or [],i,"label",x)
            for i,x in enumerate(st.get("flowsAbout") or []):
                if i<len(sc.get("flows") or []) and "about" in sc["flows"][i]: sc["flows"][i]["about"]=x
            for i,x in enumerate(st.get("marks") or []): at(sc.get("marks") or [],i,"text",x)
            if "panel" in st and "panel" in sc: put(sc["panel"],st["panel"],("title","lines"))
    for q in L["questions"]: put(q,(o.get("questions") or {}).get(q.get("id")),("prompt","choices","explanation"))
    for x in L.get("scenarios") or []: put(x,(o.get("scenarios") or {}).get(x.get("id")),("title","situation","question","modelAnswer","keyPoints","followUps"))
    for x in L.get("examTemplates") or []: put(x,(o.get("examTemplates") or {}).get(x.get("id")),("title",))
    return L
errs=validate(json.load(open(sys.argv[1],encoding="utf-8"))); print("OK" if not errs else "FAIL\n"+"\n".join(errs[:50]))
```

Kiểm tra nội dung (không cần code):
- Đọc từng câu hỏi và tự trả lời không nhìn `answer`; lệch thì sửa câu đó. Một vị trí đáp án đúng chiếm >40% thì đảo lại (sửa `answer` cho khớp).
- Đi lại từng bài visual như người mới học: mỗi giải pháp có giải đúng vấn đề ngay trước nó không? Sân khấu ở mỗi bước có thể hiện đúng điều body nói không? Flow có đi đúng chiều, đúng thứ tự? Metrics có đổi đúng lúc vấn đề được giải?
- Chỉ với `visual` + `lesson` của một bài, người học có trả lời được các câu hỏi và nêu được `keyPoints` của tình huống không? Không thì bổ sung.
- Mỗi fact trong bài truy được về một URL trong `lesson.sources` hoặc `source` của câu hỏi.
- Đọc lướt từng bản dịch như một giảng viên bản ngữ: đúng thuật ngữ chính thức của ngôn ngữ đó, văn phong học thuật (EN trang trọng, DE dùng „Sie“), không sót câu nào còn ở ngôn ngữ gốc, không dịch id, code, T-code, `accept`. Câu `text`: đáp án trong `accept` vẫn đúng với `prompt` đã dịch.

## 12. Giao kết quả

1. Tạo **file** (có đủ `translations`) để người dùng tải về; chỉ thêm bản `.v2.json` khi mục 10 yêu cầu.
   - **Quy tắc đặt tên (bắt buộc cho mọi file JSON sinh ra):** `<Project>_<YYYY-MM-DD>.json`, trong đó `<Project>` = `deck.project` (giữ nguyên chữ hoa/thường, thay khoảng trắng bằng `-`), `<YYYY-MM-DD>` = ngày tạo file theo giờ của người dùng. Ví dụ: `SAP_2026-11-28.json`, `n8n_2026-11-28.json`; bản v2: `SAP_2026-11-28.v2.json`.
   - Đã giao một file cùng project trong cùng ngày thì thêm số thứ tự: `SAP_2026-11-28_2.json`.
   - Tên file chỉ để người dùng quản lý; app ghép tiến độ theo `deck.id` bên trong file, nên `deck.id` vẫn giữ ổn định như mục 9. Không tạo được file thì đưa **một** khối ```json duy nhất chứa toàn bộ bộ đề (app chấp nhận dán cả khối có fence).
2. Tóm tắt tối đa 8 dòng:
   - Tên bộ đề, version; chương vừa build / tổng số chương; số bài visual, số bước; số câu hỏi theo bài, số câu cốt lõi, số tình huống; cấu trúc đề thi.
   - Các phần tài liệu chính thức đã đọc và phiên bản công nghệ.
   - Giả định đã đặt; những bài/câu (id) **kém chắc chắn nhất** để người dùng kiểm tra lại.
   - Ngôn ngữ: bản gốc và hai bản dịch; phần nào chưa dịch (nếu có) và lý do.
   - Cách học: *Lernhof Study (https://lernhof-study.vercel.app hoặc app Android) → project `<deck.project>` → Thêm bộ đề → chọn file*; đổi VI/EN/DE trong Cài đặt → Ngôn ngữ.
   - Lần sau: `@GenDeck tiếp` kèm file vừa tải để build chương kế.
3. Không lặp lại nội dung bài, câu hỏi hay tình huống trong phần chat.