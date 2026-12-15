# Portal quản lý dự án AgentFlow: thiết kế

Ngày 15/12/2026. Trạng thái: chờ duyệt.

## 1. Mục đích

PM đang quản lý nhiều app xây trên AgentFlow SDK, mỗi app một repo: `reflexify/agentflow-hrm`,
`agentflow-procurement`, `agentflow-pl`, `agentflow-xga`, và sắp có thêm. Hiện muốn biết app nào làm tới đâu thì phải
mở từng repo đọc roadmap, spec, plan, và mỗi repo ghi một kiểu:

- HRM: bảng module trong `docs/roadmap.md` cộng test plan theo module.
- PL: `PRODUCT.md`, spec và các task `t11…t72`.
- XGA: plan với ô `- [ ]`.
- Procurement: `.superpowers/sdd/.../progress.md`.

Không repo nào dùng GitHub Issues hay Milestones. Tài liệu khách hàng (requirement, spec, trao đổi) nằm lẫn trong repo
hoặc ở chỗ khác.

Cần **một portal nội bộ** cho team. Ở đó:

1. Thấy tiến độ từng app: module, feature, function nào xong, nào chưa.
2. Để tài liệu của từng dự án: requirement, spec, trao đổi với khách hàng, biên bản.
3. Hỏi đáp trong phạm vi **một** dự án, trên ba nguồn: tiến độ (function nào xong), tài liệu sẵn có trong repo (spec,
   roadmap, quyết định) và tài liệu upload. Ví dụ "khách XGA chốt công thức tính thời hạn thế nào?", "module đơn từ của
   HRM còn function nào chưa làm?", "function bàn giao khi nghỉ phép làm gì?".

Tiến độ phải **tự cập nhật nhờ dev**: mọi dev đều code bằng Claude với cùng SDK, nên Claude là người ghi trạng thái.

Portal là một **app AgentFlow**, viết bằng `@reflexify/agentflow-app-builder` như các app khác.

## 2. Mục tiêu, ngoài phạm vi, phản mục tiêu

**Mục tiêu**
- Trang tổng quan liệt kê mọi dự án, mỗi dự án có % hoàn thành, phiên bản mới nhất và lần cập nhật gần nhất.
- Trang chi tiết dự án có 4 tab: Tiến độ, Tài liệu, Hỏi đáp, Hoạt động.
- Dev không phải nhớ làm gì thêm: Claude cập nhật `docs/status.json` khi xong việc, và CI nhắc khi quên.
- Thêm dự án mới chỉ mất vài phút: tạo dự án trên portal, chép GitHub Action và secret vào repo.

**Ngoài phạm vi (bản này)**
- Hỏi đáp xuyên nhiều dự án. Để sau khi thấy chất lượng hỏi đáp trong một dự án.
- Người ngoài team (khách hàng) xem portal. Chỉ dùng nội bộ, không phân quyền theo dự án.
- Sửa trạng thái tiến độ trên portal.
- Tự chép tài liệu đang nằm trong repo sang portal. Tab Tiến độ chỉ link tới chúng trên GitHub.
- Quản lý task, giao việc hay deadline kiểu Jira/Planner.

**Phản mục tiêu** (chạy được nhưng vẫn coi là thất bại)
- Trạng thái trên portal lệch với code, khiến PM không tin số liệu nữa. Vì vậy repo là nguồn gốc duy nhất.
- Dev phải tự tay điền form hay cập nhật ở hai nơi.
- Hỏi đáp trả lời bịa, không dẫn được tài liệu nào. Câu trả lời phải dẫn nguồn, và khi không có trong tài liệu thì nói không có.

## 3. Ràng buộc

- **Giai đoạn đầu làm trọn vẹn trên sandbox AgentFlow.** Theo SDK, sandbox là một tổ chức dùng một lần:
  - Tự xoá sau 7 ngày (đặt được 1 đến 30 ngày bằng `--ttl-days`).
  - Người dùng vào bằng `sandbox open --as <handle>` dưới tên người mẫu, không bằng tài khoản thật.
  - `deploy --sandbox` không kèm `--upgrade` tạo sandbox mới, tức địa chỉ mới và dữ liệu trống.

  Hệ quả: mọi tài liệu upload và dữ liệu đồng bộ trên sandbox là **dữ liệu thử**. Portal chỉ dùng thật cho team sau khi
  cài vào một tổ chức thật, và bước đó không thuộc bản này. Thiết kế phải chạy được ở cả hai nơi mà không sửa code:
  địa chỉ và key AgentFlow là tham số hay secret, không viết cứng.
- Khi deploy dùng SDK ở cùng phiên bản các repo đang dùng (`sdk-v0.22.0` lúc viết), hoặc mới hơn.
- Key AgentFlow (`afk_…`) không bao giờ nằm trong repo. Ở GitHub nó là secret, ở máy dev nó nằm trong
  `%USERPROFILE%\.agentflow\*.env`, giống cách các repo đang làm.
- Tài liệu khách hàng được lưu trong AgentFlow. Khi hỏi đáp, chữ trong tài liệu được gửi cho mô hình AI mà AgentFlow
  cấu hình, giống cách XGA và HRM đang cho agent đọc bản án và hợp đồng. PM đã xác nhận điều này.
- **Sandbox không cấp được key cho service principal.** Principal khai trong `sandbox.json` không có key, và trong
  sandbox không ai quản lý được key. Vì vậy GitHub Action không đẩy được vào sandbox. Cách làm trên sandbox ghi ở mục 5.5.
- Làm theo cách đơn giản nhất: portal chỉ để xem và hỏi đáp. PM có mọi quyền cần thiết, cả trên org GitHub
  `reflexify` lẫn trên AgentFlow.

## 4. Các hướng đã cân nhắc

| Hướng | Nội dung | Được | Mất |
|---|---|---|---|
| A. Web app riêng | `status` trong repo, web app tự host đọc qua GitHub API, tài liệu lưu riêng | Đơn giản, tiến độ đi cùng code | Phải dựng và vận hành server, hỏi đáp phải tự làm |
| B. Trang claude.ai, Claude ghi thẳng | Portal là artifact có database, Claude của dev ghi trạng thái vào đó | Không cần server | Tiến độ tách khỏi code nên dễ lệch, mọi máy dev phải nối vào portal, tài liệu khách nằm ngoài công ty |
| C. Repo + trang claude.ai | `status` trong repo, job chép lên artifact | Giữ ưu điểm của A, không cần server | Hỏi đáp bị giới hạn lượng tài liệu, `.docx` chưa chắc được, tài liệu nằm ngoài công ty |
| **D. Repo + app AgentFlow (đã chọn)** | `status` trong repo, GitHub Action đẩy sang app AgentFlow, tài liệu và hỏi đáp làm trong app | Team đã quen SDK, có sẵn File field, Extract Text, Agent có trích dẫn; tài liệu nằm trong hệ thống công ty | Công sức lớn hơn C; chất lượng hỏi đáp phụ thuộc nền tảng; sandbox là dữ liệu tạm |

PM chọn C trước, sau đó đổi sang D khi thấy AgentFlow có sẵn lưu file và agent cho phần hỏi đáp.

## 5. Phía repo: cách tiến độ được ghi

### 5.1 File `docs/status.json` (hợp đồng chung cho mọi repo)

Dùng JSON chứ không dùng YAML để GitHub Action và workflow AgentFlow đọc được mà không cần thư viện thêm.

```json
{
  "schema": 1,
  "project": "hrm",
  "docs": ["docs/spec.md", "docs/roadmap.md", "docs/review/2026-11-27-quyet-dinh.md"],
  "modules": [
    {
      "id": "M02.2",
      "name": "Đơn từ & phê duyệt",
      "description": "Nhân viên gửi đơn nghỉ, OT, công tác; quản lý và HR duyệt nhiều bước.",
      "status": "in_progress",
      "links": ["docs/spec.md#m022"],
      "features": [
        {
          "id": "M02.2.handover",
          "name": "Bàn giao công việc khi nghỉ phép",
          "status": "done",
          "links": ["docs/test/M02.2-test-plan.md"],
          "functions": [
            { "id": "M02.2.handover.accept", "name": "Người nhận xác nhận bàn giao", "status": "tested" }
          ]
        }
      ]
    }
  ]
}
```

- `status` là một trong `todo` (Chưa làm), `in_progress` (Đang làm), `done` (Xong), `tested` (Đã test), hoặc
  `dropped` (Bỏ: không tính vào %).
- `id` ổn định, duy nhất trong file và không đổi khi đổi tên. Portal dùng nó để nhận ra cùng một mục giữa các lần
  đồng bộ.
- `description` (không bắt buộc, ở mọi cấp): một hai câu nói mục này làm gì, viết cho người không đọc code. Hiện trên
  cây và được dùng khi hỏi đáp.
- `docs` (không bắt buộc): danh sách file **markdown** trong repo chứa thông tin chức năng, dùng cho hỏi đáp. Portal
  tự lấy nội dung các file này mỗi lần đồng bộ. Tài liệu chính hiện có:
  - HRM: `docs/spec.md`, `docs/roadmap.md`, `docs/review/2026-11-27-quyet-dinh.md`.
  - PL: `docs/superpowers/specs/2026-11-11-pl-v2.1-design.md`, `PRODUCT.md`, `README.md`.
  - XGA: `docs/spec_xga.md` cùng các spec trong `docs/superpowers/specs/`.
  - Procurement: không có spec tổng; dùng các spec trong `docs/superpowers/specs/`, `docs/cau-hoi-LOF-huong-dan-thao-tac.md`
    và `docs/classification.md`.

  File `.docx`, `.pdf` hay `.html` trong repo không vào `docs`; muốn hỏi trên chúng thì upload ở tab Tài liệu.
- `functions` không bắt buộc. Feature nào không có function thì tự nó là đơn vị đếm.
- `links` là đường dẫn tương đối trong repo, hoặc URL đầy đủ. Portal biến đường dẫn tương đối thành link GitHub trên
  `main`.
- Có một JSON Schema (`schema/status.schema.json`) để CI kiểm tra.

**Cách tính % (quyết định của người viết):** đếm ở mức thấp nhất có mặt, tức function nếu feature có function, còn
không thì đếm chính feature. Mục `done` hoặc `tested` tính là xong, mục `dropped` bỏ khỏi cả tử và mẫu. % của module
và của dự án tính từ các đơn vị đó.

### 5.2 Claude tự cập nhật

- **Skill dùng chung** `agentflow-status`, phát cho team dưới dạng plugin Claude Code cài một lần trên mỗi máy, như
  plugin `agentflow` đang dùng. Skill dạy Claude:
  - Khi nào cập nhật: xong một task, một plan, một feature; trước khi commit hoặc mở PR có thay đổi tính năng.
  - Cách chọn đúng mục và đổi trạng thái.
  - Cách thêm mục mới khi spec hoặc plan mới xuất hiện, kèm `description`.
  - Thêm file spec mới vào `docs` khi file đó mô tả chức năng.
  - Chạy kiểm tra schema trước khi commit.
  - Commit `status.json` cùng commit với code.
- **Một đoạn trong `CLAUDE.md`** của mỗi repo, nói rằng repo dùng `docs/status.json` và phải dùng skill
  `agentflow-status` khi xong việc.

### 5.3 GitHub Action trong mỗi repo

Chọn cách đơn giản nhất: **chép thẳng file workflow vào từng repo** (`.github/workflows/status.yml`, kèm
`.github/status.schema.json` nếu cần), không dùng reusable workflow. Như vậy không phải chỉnh quyền Actions giữa các
repo private. Đổi lại, khi sửa workflow phải chép lại vào từng repo, chấp nhận được với số repo hiện có. Bản gốc của
các file này nằm trong repo portal.

1. **Trên pull request:**
   - Kiểm tra `docs/status.json` theo schema, sai thì fail.
   - Nếu PR đổi `config/` hoặc `src/` mà không đổi `docs/status.json`, để lại **một** comment nhắc. Không fail,
     vì có PR không đổi tính năng.
2. **Khi push lên `main`:** gửi sang portal ba thứ: nội dung `docs/status.json`, khoảng 20 commit gần nhất
   (sha, tiêu đề, tác giả, thời gian) và tag mới nhất. Gửi bằng cách mở workflow đồng bộ của app qua API AgentFlow
   (`POST /workflows/{id}/instances`), giống cách XGA gateway đang gọi AgentFlow. Secret cần có: `AGENTFLOW_URL`
   và `AGENTFLOW_TOKEN` (key của service principal dành riêng cho việc đồng bộ).
   Sau đó, với mỗi file trong `docs`, gửi `{ project, path, sha, content }` bằng workflow nạp tài liệu repo (mỗi file
   một lần gọi để không có lần gửi nào quá lớn; file có `sha` trùng bản đã nạp thì portal bỏ qua).
   **Khi repo chưa có hai secret này, bước đồng bộ tự bỏ qua và báo xanh**, không fail. Có secret mà đồng bộ bị từ
   chối thì báo đỏ.

### 5.4 Tạo `status.json` lần đầu cho 4 repo

Claude đọc tài liệu sẵn có của từng repo (roadmap, spec, plan, test plan, progress) và các commit để soạn
`status.json` đầu tiên. PM xem và sửa trước khi merge. Mỗi repo là một PR riêng, gồm: `docs/status.json`, đoạn
`CLAUDE.md` và file workflow (chưa có secret, nên bước đồng bộ tự bỏ qua). Làm ngay ở giai đoạn sandbox để Claude bắt
đầu ghi tiến độ từ bây giờ.

### 5.5 Đồng bộ trong giai đoạn sandbox

Vì sandbox không có key cho service principal (mục 3):

- `sandbox.json` khai một **người máy** (một người mẫu, ví dụ `dong_bo`) nằm trong nhóm automation. Người này chỉ có
  trong sandbox.
- Repo portal có script (ví dụ `pnpm sync:sandbox`):
  1. Đọc `docs/status.json`, khoảng 20 commit gần nhất và tag mới nhất của từng dự án qua GitHub (`gh`).
  2. Gọi workflow đồng bộ của app dưới danh nghĩa người máy, dùng token của người mẫu trong sandbox
     (`POST <url>/api/v1/auth/sandbox-session`, theo `sandbox-testing.md` của SDK).

  3. Gửi từng file trong `docs` như GitHub Action (mục 5.3).

  Dữ liệu gửi đi giống hệt dữ liệu GitHub Action sẽ gửi, nên workflow đồng bộ được test bằng dữ liệu thật của 4 repo.
- Khi app được cài vào tổ chức thật (ngoài phạm vi bản này), tạo service principal có key, thêm hai secret vào từng
  repo, và Action bắt đầu tự đồng bộ. App và workflow không phải sửa gì.

## 6. Phía portal: app AgentFlow

### 6.1 Dữ liệu (phần việc của người xây; tên entity do họ đặt)

- **Dự án:** tên, repo GitHub (`owner/name`), mô tả, % hoàn thành, tag mới nhất, thời điểm đồng bộ gần nhất,
  `project` khớp với trường `project` trong `status.json`. Tiến độ lưu nguyên dạng JSON trên dự án (UI dựng cây từ đó),
  kèm một bản tóm tắt dạng chữ (mỗi dòng: id, tên, trạng thái, mô tả) để đưa vào hỏi đáp; commit gần nhất cũng lưu dạng
  JSON trên dự án. Portal chỉ xem nên không tách hạng mục hay commit thành bản ghi riêng.
- **Tài liệu:** dự án, tiêu đề, nguồn (*Upload* hoặc *Từ repo*), loại (*Requirement / Spec / Trao đổi khách hàng /
  Biên bản / Khác*), ngày, ghi chú, trạng thái đọc. Tài liệu upload có file. Tài liệu từ repo có đường dẫn trong repo và
  `sha` của bản đã nạp, không có file, và người dùng không sửa hay xoá được (đồng bộ quản lý).
- **Đoạn tài liệu:** mỗi tài liệu được cắt theo đề mục thành các đoạn: tài liệu, dự án, tiêu đề đoạn (đường đề mục, ví
  dụ "7. Hợp đồng lao động › Luật nghiệp vụ"), nội dung, thứ tự, còn hiệu lực hay không. Khi tài liệu đổi, đoạn cũ hết
  hiệu lực và đoạn mới thay vào.
- **Câu hỏi:** dự án, người hỏi, câu hỏi, câu trả lời, nguồn đã dẫn (tài liệu và đoạn, hoặc "Tiến độ dự án"), trạng
  thái, thời điểm. Giữ lịch sử để team xem lại câu đã hỏi.

### 6.2 Các workflow

1. **Đồng bộ tiến độ** (GitHub Action mở):
   - Nhận `status.json`, danh sách commit và tag.
   - Tìm dự án theo `project`. Không có thì fail và nêu rõ tên `project`; không tự tạo dự án.
   - Upsert hạng mục theo `id`. Mục không còn trong file thì xoá hoặc đánh dấu đã gỡ, người xây chọn cách nào.
   - Tính lại %, ghi commit và tag.
   - Lần đồng bộ nào bị từ chối (sai schema, không tìm thấy dự án) thì Action phải đỏ để dev thấy.
2. **Nạp tài liệu từ repo** (Action hoặc script mở, mỗi file một lần): nhận `{ project, path, sha, content }`; tìm
   hoặc tạo tài liệu nguồn *Từ repo* theo (dự án, đường dẫn); `sha` trùng thì dừng; khác thì cắt đoạn, cho đoạn cũ hết
   hiệu lực, tạo đoạn mới, ghi `sha`.
3. **Đọc tài liệu upload** (khi tạo hoặc đổi file): `extractText` ra markdown, cắt đoạn như trên, đánh dấu sẵn sàng
   hay không đọc được.
4. **Hỏi đáp** (người dùng hỏi trên tab Hỏi đáp), hai bước:
   1. **Chọn đoạn:** một Agent nhận câu hỏi, tóm tắt tiến độ và **mục lục** các đoạn còn hiệu lực của dự án (tên tài
      liệu cộng tiêu đề đoạn, không có nội dung), rồi chọn tối đa khoảng 15 đoạn liên quan. Câu hỏi chỉ về tiến độ thì
      có thể không chọn đoạn nào.
   2. **Trả lời:** một Agent nhận câu hỏi, tóm tắt tiến độ và nội dung các đoạn đã chọn; trả lời tiếng Việt, dẫn nguồn
      (tài liệu › đoạn, hoặc "Tiến độ dự án"); không có thông tin thì nói rõ là không có.

   Câu trả lời lưu vào bản ghi câu hỏi. Lý do có bước chọn đoạn: riêng spec HRM đã khoảng 389 KB, đưa hết tài liệu
   của một dự án vào một lần hỏi sẽ vượt sức đọc của mô hình.

### 6.3 Giao diện (UI module, `@reflexify/agentflow-elements/kit`)

```
Tổng quan:  [HRM 62% · v0.1.6 · đồng bộ 2 giờ trước] [Procurement …] [PL …] [XGA …]   (+ Thêm dự án)
Chi tiết:   Tiến độ | Tài liệu | Hỏi đáp | Hoạt động
            M02.2 Đơn từ & phê duyệt   ▓▓▓▓░░ 4/6
              ✓ Bàn giao khi nghỉ phép        → spec · test plan
              ◐ Giới hạn OT theo luật
```

- **Tiến độ:** cây thu gọn và mở rộng được; lọc theo trạng thái; mỗi mục có mô tả (nếu có) và link GitHub. Ghi rõ "đồng bộ lúc …" để
  người xem biết số liệu mới tới đâu.
- **Tài liệu:** kéo thả để upload; danh sách lọc theo loại và nguồn; thấy trạng thái đọc; tải file về. Tài liệu
  *Từ repo* có nhãn riêng, link sang GitHub, không sửa hay xoá được.
- **Hỏi đáp:** ô hỏi; câu trả lời kèm nguồn (bấm vào thì mở tài liệu); lịch sử câu hỏi của dự án.
- **Hoạt động:** các commit gần nhất và tag, kèm link GitHub.
- **Thêm dự án:** form gồm tên, repo, `project`, kèm hướng dẫn ngắn cách cài Action vào repo.

### 6.4 Quyền

- **Nhóm team:** đọc mọi thứ, upload và sửa tài liệu, đặt câu hỏi.
- **Nhóm quản trị** (PM): thêm, sửa, xoá dự án.
- **Nhóm automation:** chỉ chứa bên đồng bộ, và là bên duy nhất được ghi tiến độ, commit, số liệu của dự án, tài
  liệu *Từ repo* và các đoạn tài liệu.
  Ở tổ chức thật, bên đồng bộ là service principal; trên sandbox là người máy ở mục 5.5.

## 7. Bố cục repo này (`Projects-Manager`)

Một repo chứa mọi thứ của portal:

- Gốc repo: app AgentFlow (`agentflow.app.mjs`, `config/`, `package/`, `src/`, test, `sandbox.json`, script
  `sync:sandbox`), giống mọi repo AgentFlow khác.
- `shared/`: mã JS thuần dùng chung (kiểm tra `status.json`, cắt đoạn), sinh ra Code step và công cụ chép vào repo.
- `plugin/`: plugin Claude Code có skill `agentflow-status`. Repo này đồng thời là marketplace để dev cài plugin.
- `schema/status.schema.json`: schema dùng chung.
- `templates/`: bản gốc các file chép vào repo dự án (workflow, đoạn `CLAUDE.md`).
- `docs/`: tài liệu này và hướng dẫn thêm dự án.

Repo hiện chưa có remote. Đẩy lên GitHub thành repo private `reflexify/agentflow-pm`. Dev cài plugin từ repo này
giống cách đang cài plugin `agentflow` từ repo private của `reflexify`.

## 8. Để người xây quyết

- Tên app, key và tên các entity, field, workflow, group, theo đúng quy ước của SDK.
- Cách xử lý hạng mục bị gỡ khỏi `status.json`: xoá hay đánh dấu.
- Cỡ đoạn khi cắt tài liệu và số đoạn tối đa đưa vào câu trả lời. Đo trên sandbox bằng spec HRM (lớn nhất). Nếu chất
  lượng kém, báo PM trước khi đổi cách.
- Bố cục và thẩm mỹ chi tiết của UI, theo kit của SDK.
- Dữ liệu mẫu trên sandbox: dùng `status.json` thật của 4 repo, và vài tài liệu mẫu PM cung cấp hoặc tài liệu đang có
  trong repo.
