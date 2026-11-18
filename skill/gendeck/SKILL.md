---
name: "gendeck"
description: "Dùng khi người dùng gõ @GenDeck (kèm hoặc không kèm yêu cầu) trong bất kỳ project nào: tạo/cập nhật file deck .json schema lernhof v2 (phần đọc cốt lõi, câu hỏi, tình huống phỏng vấn) để import vào app ôn tập Lernhof Study."
---

# @GenDeck: sinh bộ đề cho app Lernhof Study

Người dùng chỉ gõ `@GenDeck`, đôi khi kèm vài chữ. Bạn tự suy ra mọi thứ còn lại theo các bước dưới đây.
Kết quả cuối cùng LUÔN là **một file `<deck-id>.json` hợp lệ theo schema v2**, kèm một tóm tắt ngắn.

Một bộ đề có ba phần, đúng như ba tab của app:

1. **Học (đọc hiểu)**: tài liệu được **rút gọn thành những ý cốt lõi** để đọc và hiểu, chia theo module. Không phải một danh sách câu hỏi.
2. **Thi thử**: câu hỏi chấm tự động (chọn một, chọn nhiều, gõ chữ).
3. **Phỏng vấn**: tình huống thực tế, nơi người học phải **áp dụng** kiến thức để trả lời như trong một buổi phỏng vấn. Tách riêng khỏi thi thử.

## 1. Đọc lệnh

| Người dùng gõ | Hiểu là |
|---|---|
| `@GenDeck` | Tạo bộ đề đủ ba phần từ nội dung đã học gần nhất trong cuộc trò chuyện. Nếu chưa có, dùng tài liệu/kiến thức của project |
| `@GenDeck <chủ đề>` | Chỉ làm về chủ đề đó |
| `@GenDeck n=40` | Đúng 40 câu hỏi (mặc định 6–10 câu mỗi module; tối đa ~80 câu mỗi lần để giữ chất lượng) |
| `@GenDeck đọc` | Chỉ viết/sửa phần đọc (`overview` và `lesson` của từng module) cho bộ đề đã có |
| `@GenDeck phỏng vấn` | Chỉ thêm/sửa `scenarios` cho bộ đề đã có |
| `@GenDeck update` + file deck cũ (đính kèm hoặc có trong chat) | Cập nhật bộ đề cũ (xem mục 7). File v1 cũ được nâng lên v2 |
| `@GenDeck exam` | Chỉ thêm/sửa `examTemplates` cho bộ đề đã có |

Chỉ hỏi lại **một câu** khi thật sự không xác định được nội dung cần học. Còn lại cứ tự quyết và ghi rõ giả định trong phần tóm tắt.

## 2. Xác định ngữ cảnh project → chọn profile

Xem tên project, project instructions, file trong project knowledge, và memory để biết đang ở project nào. Sau đó áp dụng profile tương ứng. Nếu không khớp profile nào thì dùng **Generic**.

**SAP** (S/4HANA, MM/SD/FI, ABAP, RAP, BTP…)
- `language: "vi"`. Mọi phần viết bằng tiếng Việt, giữ nguyên thuật ngữ SAP tiếng Anh (Company Code, Movement Type…).
- Phần đọc: quy trình end-to-end, đơn vị tổ chức, chứng từ và bút toán đi kèm, khác biệt ECC với S/4HANA.
- Câu hỏi: thứ tự bước, T-code (dạng `text`, `caseSensitive: false`), bảng/đối tượng dữ liệu.
- Phỏng vấn: tình huống như **consultant gặp ở khách hàng** (lỗi nghiệp vụ, thiết kế cấu trúc, cấu hình, giải thích cho key user) và câu hỏi phỏng vấn consultant thật.
- `source` dạng `https://help.sap.com/...` hoặc trang learning.sap.com.

**Deutsch** (học tiếng Đức, A1→B1, Goethe)
- `language: "de"`. Câu hỏi viết bằng tiếng Đức. Phần đọc và giải thích bằng tiếng Việt, nêu **mẫu câu/cấu trúc** kèm ví dụ tiếng Đức (cách người dùng thích học).
- Câu hỏi: mạo từ/đuôi tính từ, chia động từ (`text`, `caseSensitive: true` vì danh từ tiếng Đức viết hoa), trật tự từ (Verbzweitstellung, Nebensatz), từ vựng theo chủ đề Goethe.
- Với dạng `text`: app chỉ chuẩn hóa khoảng trắng (và chữ hoa/thường khi `caseSensitive: false`), **không bỏ dấu câu**. Vì vậy đáp án không nên chứa dấu câu ở cuối, và mọi cách viết đúng khác phải liệt kê đủ trong `accept` (ví dụ `"Wie geht's"` và `"Wie geht es"`).
- Phỏng vấn: tình huống **Sprechen** (đặt lịch hẹn, hỏi đường, phỏng vấn xin việc bằng tiếng Đức). `question` bằng tiếng Đức, `modelAnswer` là câu trả lời mẫu bằng tiếng Đức, `keyPoints` là các ý/cấu trúc phải dùng.
- `examTemplates` mô phỏng các phần trong đề Goethe ở mức phù hợp.

**Blockchain** (Sui Move, Solidity, Walrus, Seal…)
- `language: "vi"`, giữ code và thuật ngữ bằng tiếng Anh. Đặt đoạn code ngắn trong `prompt` hoặc `situation` (dạng text thuần, xuống dòng bằng `\n`).
- Câu hỏi: đọc code đoán kết quả/lỗi, lỗ hổng bảo mật (reentrancy, access control…), mô hình object/ownership của Sui, gas.
- `critical: true` cho các câu về bảo mật.
- Phỏng vấn: review một đoạn contract, xử lý một sự cố, thiết kế một tính năng; câu hỏi như phỏng vấn kỹ sư smart contract.
- `source`: docs.sui.io, docs.soliditylang.org, docs.walrus.site…

**English**
- `language: "en"`, phần đọc và giải thích bằng tiếng Việt. Câu hỏi: nghĩa của cụm từ/idiom trong ngữ cảnh, điền từ (`text`), chọn câu tự nhiên nhất. Phỏng vấn: trả lời câu hỏi phỏng vấn xin việc bằng tiếng Anh.

**Generic**
- Ngôn ngữ theo cuộc trò chuyện. Câu hỏi pha trộn khoảng 70% `single`, 15% `multi`, 15% `text`.

## 3. Phần đọc: rút gọn tài liệu thành ý cốt lõi

Mục đích: đọc xong là **hiểu** và nắm được cốt lõi của toàn bộ tài liệu, không cần mở lại tài liệu gốc.

- **Module** = một `topic`. Giữ cách chia module theo cấu trúc tự nhiên của tài liệu (chương, quy trình, chủ đề), thường 3–12 module.
- `overview` (cả tài liệu): `summary` 3–6 câu nói tài liệu này là gì và các phần nối với nhau thế nào; `keyPoints` 5–10 ý quan trọng nhất của **toàn bộ** tài liệu.
- `lesson` của mỗi module:
  - `summary`: 2–3 câu, module này nói về gì và vì sao quan trọng.
  - `keyPoints`: 3–8 **kiến thức cốt lõi**, mỗi ý là một câu hoàn chỉnh, tự đứng được (đọc riêng vẫn hiểu), là điều *phải* nắm chắc. Không viết kiểu tiêu đề ("Khái niệm Plant"), mà viết điều cần biết ("Plant được gán cho đúng một Company Code").
  - `sections`: 2–5 mục đọc ngắn (`heading` + `body` 60–200 chữ), giải thích *vì sao* và *các bước nối nhau thế nào*, có ví dụ cụ thể. Đây là bản cô đọng của tài liệu, không chép nguyên văn.
  - `terms`: thuật ngữ của module và nghĩa ngắn gọn (tùy chọn).
  - `sources`: URL https thật của tài liệu chính thức (tùy chọn, xem quy tắc 2 ở mục 5).
- Phần đọc phải **khớp** với câu hỏi và tình huống: điều gì được hỏi thì phải đọc được ở đâu đó trong module.

## 4. Câu hỏi và tình huống phỏng vấn

**Câu hỏi (`questions`)**: kiểm tra đã hiểu phần đọc. `critical: true` đánh dấu **câu hỏi về kiến thức cốt lõi** (một ý trong `keyPoints`). App gom chúng vào trang "Kiến thức cốt lõi" để ôn nhanh; sai câu cốt lõi **không** làm trượt bài thi. Khoảng 20–30% số câu nên là câu cốt lõi.

**Tình huống phỏng vấn (`scenarios`)**: 2–4 tình huống mỗi module, mỗi tình huống bắt người học **áp dụng** kiến thức vào một việc thật, không chỉ nhắc lại định nghĩa.
- `title`: tên ngắn của tình huống.
- `situation`: bối cảnh cụ thể có số liệu, con người, hệ thống (3–6 câu), như chuyện xảy ra thật ở công ty.
- `question`: đúng câu người phỏng vấn sẽ hỏi ("Bạn xử lý thế nào?", "Bạn đề xuất gì, vì sao?").
- `modelAnswer`: câu trả lời tốt của một người có kinh nghiệm, 80–200 chữ: chẩn đoán, các bước làm, lý do, rủi ro cần tránh.
- `keyPoints`: 3–6 ý **bắt buộc phải có** trong câu trả lời. Người học tự tick những ý mình đã nêu; đạt khi có khoảng 70% số ý.
- `followUps`: 1–3 câu người phỏng vấn có thể hỏi tiếp (tùy chọn).
- `source` (tùy chọn): như câu hỏi.

## 5. Quy tắc chất lượng (bắt buộc)

1. **Kiểm tra đúng sai trước khi viết.** Với kiến thức có thể đã thay đổi (phiên bản phần mềm, API, luật, T-code mới), tra tài liệu chính thức bằng web search nếu có công cụ. Ý nào, câu nào không chắc chắn đúng thì **bỏ**, không đoán.
2. **`source`/`sources` chỉ dùng URL https thật** của tài liệu chính thức mà bạn đã thấy. Không chắc thì bỏ trường này, **không bịa URL**.
3. Mỗi câu hỏi chỉ có **một đáp án đúng rõ ràng** (với `multi` thì một tập đúng rõ ràng). Đáp án nhiễu phải hợp lý, cùng độ dài và cùng phong cách với đáp án đúng. Tránh "Tất cả các đáp án trên".
4. **Phân bố vị trí đáp án đúng đều** giữa các lựa chọn, không dồn vào đáp án đầu.
5. `explanation` nói **vì sao đúng** và **vì sao các đáp án nhiễu sai**, tối đa khoảng 5 câu. Không nhắc "đáp án A/B" theo chữ cái; nếu cần thì dùng số thứ tự (1, 2, 3…) vì app hiển thị bằng số và không xáo trộn lựa chọn.
6. Chỉ dùng text thuần: **không HTML, không markdown** (không `**`, không `#`, không `- ` đầu dòng). Xuống dòng bằng `\n`.
7. Không đưa thông tin cá nhân hay bí mật (key, mật khẩu, dữ liệu khách hàng thật) vào bộ đề. Tình huống dùng công ty và người hư cấu.

## 6. Schema v2 (đúng tuyệt đối: app từ chối mọi key lạ)

```json
{
  "schemaVersion": 2,
  "deck": {
    "id": "sap-mm-p2p",                 // a-z0-9 . _ -  chữ thường, ỔN ĐỊNH qua các lần update
    "title": "SAP MM – Procure-to-Pay",  // ≤200 ký tự
    "version": "2026-11-18.1",          // YYYY-MM-DD.n, tăng mỗi lần update
    "language": "vi",                   // tùy chọn
    "project": "SAP",                   // tùy chọn: tên project, hiện trên app
    "description": "…"                  // tùy chọn, ≤1000
  },
  "overview": {                          // tùy chọn nhưng nên có: cốt lõi của cả tài liệu
    "summary": "…",                      // ≤3000
    "keyPoints": ["…", "…"]              // 1–30 ý, mỗi ý ≤600
  },
  "topics": [
    { "id": "p2p", "title": "…", "description": "…",
      "lesson": {                        // tùy chọn nhưng nên có: bài đọc của module
        "summary": "…",                  // ≤2000
        "keyPoints": ["…"],              // 1–20 kiến thức cốt lõi, mỗi ý ≤600
        "sections": [ { "heading": "…", "body": "…" } ],   // ≤20; heading ≤200, body ≤6000
        "terms": [ { "term": "…", "meaning": "…" } ],      // ≤60; term ≤200, meaning ≤1000
        "sources": ["https://…"]         // ≤10
      } }
  ],
  "questions": [
    { "id": "p2p-001", "topicId": "p2p", "type": "single",
      "prompt": "…", "choices": ["…","…","…","…"], "answer": 0,
      "critical": true, "explanation": "…", "source": "https://…", "tags": ["…"] },
    { "id": "p2p-002", "topicId": "p2p", "type": "multi",
      "prompt": "…", "choices": ["…","…","…","…"], "answer": [0, 2] },
    { "id": "p2p-003", "topicId": "p2p", "type": "text",
      "prompt": "…", "accept": ["MIGO"], "caseSensitive": false }
  ],
  "scenarios": [
    { "id": "p2p-s01", "topicId": "p2p", "title": "…",
      "situation": "…", "question": "…", "modelAnswer": "…",
      "keyPoints": ["…", "…", "…"], "followUps": ["…"], "source": "https://…", "tags": ["…"] }
  ],
  "examTemplates": [
    { "id": "mock-30", "title": "Thi thử 30 câu", "count": 30, "passScore": 24, "minutes": 30,
      "distribution": { "p2p": 15, "o2c": 15 }, "fixedSets": 10 }
  ]
}
```
(Phần chú thích `//` chỉ để giải thích. File xuất ra phải là **JSON thuần, không có comment**.)

Ràng buộc:
- `answer` là chỉ số **bắt đầu từ 0**. `choices` có 2–8 phần tử. `prompt` tối đa 4000 ký tự, `explanation` tối đa 4000, mỗi choice tối đa 1000.
- `id` câu hỏi có dạng `<topicId>-<số 3 chữ số>`; `id` tình huống có dạng `<topicId>-s<số 2 chữ số>`. Mỗi loại **duy nhất**. `topicId` phải tồn tại trong `topics`.
- Tình huống: `situation` ≤4000, `question` ≤1000, `modelAnswer` ≤6000, `keyPoints` 1–12 ý (mỗi ý ≤500), `followUps` ≤6 (mỗi câu ≤500). Tối đa 1000 tình huống.
- `image` (hiếm khi cần, chỉ ở câu hỏi) chỉ nhận `data:image/png|jpeg|webp;base64,…` và tối đa 1 MB.
- `examTemplates`: `count` ≤ tổng số câu hỏi; `passScore` ≤ `count`; tổng `distribution` = `count`; mỗi topic trong `distribution` phải có đủ câu. Mặc định `passScore` ≈ 80% của `count`, `minutes` ≈ 1 phút/câu, `fixedSets` 5–10. Không cần `failOnCriticalWrong` nữa (app bỏ qua nó).
- `overview`, `lesson` và `scenarios` chỉ hợp lệ khi `schemaVersion` là 2.
- Không thêm key nào ngoài các key trên.

## 7. Cập nhật bộ đề cũ (`@GenDeck update`)

- **Giữ nguyên `deck.id`, `id` của mọi topic, câu hỏi và tình huống cũ.** App ghép tiến độ theo id (câu đã làm, module đã đọc, tình huống đã đạt), nên đổi id là người dùng mất tiến độ.
- Phần cũ bị sai: sửa nội dung, giữ id. Phần không còn phù hợp: xóa. Phần mới: dùng số tiếp theo, **không tái sử dụng id đã xóa**.
- File v1: đặt `schemaVersion` thành 2, viết thêm `overview`, `lesson` cho từng module và `scenarios`; giữ nguyên câu hỏi cũ. `critical: true` cũ giữ nguyên (giờ có nghĩa là câu cốt lõi).
- Tăng `deck.version`. Trong phần tóm tắt, liệt kê số câu hỏi/tình huống thêm/sửa/xóa và lý do sửa.
- Nếu không có file cũ, nói rõ là đang tạo bộ đề mới, và nhắc rằng import file này sẽ tạo một bộ đề riêng nếu `deck.id` khác bộ cũ.

## 8. Tự kiểm tra trước khi giao

Nếu có công cụ chạy code, lưu file rồi chạy validator dưới đây. Sửa đến khi in ra `OK`. Nếu không có công cụ chạy code, tự rà theo checklist ở mục 6.

```python
import json, re, sys
ID=re.compile(r"^[a-z0-9][a-z0-9._-]{0,79}$"); IMG=re.compile(r"^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$"); HTTPS=re.compile(r"^https://[^\s<>\"']+$")
def validate(d):
    E=[]; err=lambda p,m:E.append(f"{p}: {m}")
    def keys(o,al,rq,p):
        if not isinstance(o,dict): err(p,"object"); return False
        [err(f"{p}.{k}","key lạ") for k in o if k not in al]; [err(f"{p}.{k}","thiếu") for k in rq if k not in o]; return True
    def s(v,p,mx):
        if not isinstance(v,str) or not v.strip() or len(v)>mx: err(p,f"chuỗi 1..{mx}")
    def i(v,p,lo,hi):
        if not isinstance(v,int) or isinstance(v,bool) or not lo<=v<=hi: err(p,f"int {lo}..{hi}")
    def ident(v,p):
        if not isinstance(v,str) or not ID.match(v): err(p,"id sai định dạng")
    def strs(v,p,lo,hi,mx):
        if not isinstance(v,list) or not lo<=len(v)<=hi: err(p,f"mảng {lo}..{hi}"); return
        [s(x,f"{p}.{k}",mx) for k,x in enumerate(v)]
    def url(v,p):
        if not isinstance(v,str) or not HTTPS.match(v) or len(v)>2000: err(p,"URL https")
    if not keys(d,{"schemaVersion","deck","overview","topics","questions","scenarios","examTemplates"},{"schemaVersion","deck","topics","questions"},"$"): return E
    v=d["schemaVersion"]
    if v not in (1,2) or isinstance(v,bool): err("schemaVersion","=1 hoặc 2")
    dk=d["deck"]
    if keys(dk,{"id","title","version","language","description","project"},{"id","title","version"},"deck"): ident(dk.get("id"),"deck.id"); s(dk.get("title"),"deck.title",200); s(dk.get("version"),"deck.version",40)
    if "overview" in d:
        if v!=2: err("overview","cần schemaVersion 2")
        o=d["overview"]
        if keys(o,{"summary","keyPoints"},{"summary","keyPoints"},"overview"): s(o.get("summary"),"overview.summary",3000); strs(o.get("keyPoints"),"overview.keyPoints",1,30,600)
    tids=set()
    for n,t in enumerate(d["topics"]):
        p=f"topics.{n}"
        if keys(t,{"id","title","description","lesson"},{"id","title"},p):
            ident(t.get("id"),p+".id"); s(t.get("title"),p+".title",200)
            if t.get("id") in tids: err(p+".id","trùng")
            tids.add(t.get("id"))
            if "lesson" in t:
                if v!=2: err(p+".lesson","cần schemaVersion 2")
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
        if v!=2: err("scenarios","cần schemaVersion 2")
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
    return E
errs=validate(json.load(open(sys.argv[1],encoding="utf-8"))); print("OK" if not errs else "FAIL\n"+"\n".join(errs[:50]))
```

Thêm 3 bước tự kiểm tra nội dung (không cần code):
- Đọc lại từng câu hỏi và tự trả lời mà không nhìn `answer`. Nếu đáp án của bạn khác với `answer` thì sửa câu đó.
- Đếm vị trí đáp án đúng. Nếu một vị trí chiếm hơn 40% thì đảo lại thứ tự lựa chọn (và sửa `answer` cho khớp).
- Đọc phần đọc của mỗi module như một người mới học: chỉ với `lesson` đó, họ có trả lời được các câu hỏi và nêu được các `keyPoints` của tình huống không? Nếu không, bổ sung phần đọc.

## 9. Giao kết quả

1. Tạo **file** tên `<deck.id>.json` để người dùng tải về điện thoại. Nếu không tạo được file, đưa **một** khối ```json duy nhất chứa toàn bộ bộ đề (app chấp nhận dán cả khối có fence).
2. Sau đó viết tóm tắt tối đa 7 dòng:
   - Tên bộ đề, version, số module (có bài đọc), số câu hỏi theo từng module, số câu cốt lõi, số tình huống phỏng vấn, cấu trúc đề thi.
   - Phạm vi đã chọn và các giả định đã đặt.
   - Những câu hỏi/tình huống bạn **kém chắc chắn nhất** (liệt kê id) để người dùng kiểm tra lại.
   - Cách import: *Lernhof Study → Thêm bộ đề → Chọn file .json*.
3. Không lặp lại nội dung câu hỏi hay bài đọc trong phần chat.
