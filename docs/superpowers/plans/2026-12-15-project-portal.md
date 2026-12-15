# Portal quản lý dự án AgentFlow: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng portal nội bộ (app AgentFlow) để xem tiến độ các app từ `docs/status.json` của từng repo, gom tài liệu
(từ repo và upload) và hỏi đáp trong một dự án trên tiến độ và tài liệu; kèm skill Claude, GitHub Action và script
đồng bộ cho giai đoạn sandbox.

**Architecture:** Mã JS thuần trong `shared/` là nguồn duy nhất cho việc kiểm tra `status.json`, tính %, tóm tắt tiến
độ, đóng gói dữ liệu gửi đi và cắt tài liệu thành đoạn. Từ đó sinh ra Code step của app và công cụ dòng lệnh chép vào repo
dự án. App AgentFlow có 4 entity (dự án, tài liệu, đoạn, câu hỏi), 4 workflow (đồng bộ tiến độ, nạp tài liệu repo, đọc
tài liệu upload, hỏi đáp hai bước) và một UI module.

**Tech Stack:** Node ≥22.9, pnpm, TypeScript, React 19, vitest; `@reflexify/agentflow-app-builder`,
`@reflexify/agentflow-sdk`, `@reflexify/agentflow-elements` ở `sdk-v0.22.0` (như `agentflow-xga`); GitHub Actions; plugin Claude Code.

**Spec:** `docs/superpowers/specs/2026-12-15-project-portal-design.md`

## Global Constraints

- Mọi chữ người dùng thấy bằng tiếng Việt; `contentLocale: "vi"`.
- Package id `innomation/pm-portal`, publisher như `agentflow-hrm` (`Innomation`). Key workflow bắt đầu bằng `pm_`.
- `status` hợp lệ: `todo`, `in_progress`, `done`, `tested`, `dropped`. `schema` phải là `1`.
- Xong = `done` hoặc `tested`. `dropped` không tính vào tử lẫn mẫu.
- `docs` trong `status.json` chỉ chứa đường dẫn tương đối tới file `.md`.
- Key AgentFlow (`afk_…`, token người mẫu sandbox) không bao giờ vào repo, log hay dòng lệnh.
- Trên portal không có chỗ sửa tiến độ hay tài liệu *Từ repo*; repo là nguồn gốc duy nhất.
- Hỏi đáp chỉ trong **một** dự án, trả lời tiếng Việt, dẫn nguồn, nói rõ khi không có thông tin.
- Mỗi lần gửi giữ tối đa 20 commit gần nhất.
- Repo này (`Projects-Manager`) sẽ là `reflexify/agentflow-pm` (private).

## Review Focus

1. `status.json` sai (trạng thái lạ, `id` trùng, thiếu `name`, `schema` khác 1, `docs` trỏ file không phải `.md`) → danh sách lỗi có đường dẫn (`modules[1].features[0].status: …`), PR đỏ, đồng bộ không ghi gì. Test ở Task 1.
2. `project` trong dữ liệu gửi chưa có dự án trên portal → run thất bại, script và Action báo đỏ, nêu tên `project`. Test ở Task 4 và Task 7.
3. Tài liệu lớn, không có đề mục, hoặc một đề mục rất dài (spec HRM 389 KB; `spec_xga.md` chuyển từ Word nên bảng vỡ) → vẫn cắt được thành các đoạn không quá giới hạn, không mất chữ. Test ở Task 1.
4. Tài liệu upload không đọc được (PDF scan ảnh, file hỏng) → trạng thái "Không đọc được", không tạo đoạn; hỏi đáp vẫn chạy với nguồn còn lại. Test ở Task 5.
5. Câu hỏi chỉ về tiến độ, hoặc dự án chưa có đoạn tài liệu nào → vẫn trả lời từ tóm tắt tiến độ, nguồn là "Tiến độ dự án"; mọi mục `dropped` hay module rỗng → % là `0`, không `NaN`. Test ở Task 1, Task 5 và Task 6.

---

### Task 1: Mã dùng chung: `status-core` và `sections-core`

**Files:**
- Create: `package.json` (tạm: `"type": "module"`, `vitest`; Task 3 thay bằng package của app), `shared/status-core.mjs`, `shared/sections-core.mjs`, `schema/status.schema.json`, `test/status-core.test.mjs`, `test/sections-core.test.mjs`, `test/fixtures/status-valid.json`, `test/fixtures/spec-mau.md`

**Interfaces:**
- Produces, từ `shared/status-core.mjs` (không import gì):
  - `STATUSES: readonly string[]`, theo thứ tự ở Global Constraints.
  - `validateStatus(obj: unknown): string[]`: mảng lỗi, rỗng khi hợp lệ.
  - `summarize(status): { project, done, total, percent, modules: Array<{ id, name, done, total, percent }> }`.
  - `progressText(status): string`: mỗi mục một dòng `"<id> | <name> | <status> | <description hoặc rỗng>"`, thụt 2 dấu cách cho mỗi cấp; dòng đầu `"Tiến độ <project>: <done>/<total> (<percent>%)"`.
  - `buildPayload({ status, repo, tag, commits, sentAt }): Payload` với `Payload = { status, repo, tag: string|null, commits: Array<{ sha, title, author, at }>, sent_at }`; cắt `commits` còn 20.
  - `parsePayload(text: string): Payload`: ném `Error` khi không phải JSON hoặc khi `validateStatus` có lỗi (message nối các lỗi bằng `"\n"`).
- Produces, từ `shared/sections-core.mjs`:
  - `MAX_SECTION_CHARS = 6000`.
  - `splitSections(markdown: string, docTitle: string): Array<{ tieu_de: string, noi_dung: string, thu_tu: number }>`: cắt theo đề mục `#` đến `###`. `tieu_de` là đường đề mục nối bằng `" › "` (không có đề mục thì dùng `docTitle`). Đoạn dài hơn `MAX_SECTION_CHARS` thì cắt tiếp theo đoạn văn (dòng trống), rồi theo ký tự, và thêm hậu tố `" (phần 2)"`… vào `tieu_de`. Bỏ đoạn rỗng. `thu_tu` bắt đầu từ 1.

- [ ] **Step 1: Viết test hỏng** `test/status-core.test.mjs`:
  - `validateStatus(fixture)` → `[]`. Fixture gồm `docs: ["docs/spec.md"]`; 2 module có `description`; một feature có 2 function `tested` và `todo`; một feature không function `done`; một feature `dropped`.
  - `{ schema: 2 }` → chứa `"schema: must be 1"`.
  - `status: "xong"` → chứa `'modules[0].features[0].status: "xong" is not one of todo, in_progress, done, tested, dropped'`.
  - Hai mục cùng `id: "M1"` → `'modules[1].id: duplicate id "M1"'`.
  - Thiếu `name` → `'modules[0].name: required'`.
  - `project: "HRM X"` → `'project: must match ^[a-z][a-z0-9_-]*$'`.
  - `links: "x"` → `'modules[0].links: must be an array of strings'`.
  - `docs: ["a.docx"]` → `'docs[0]: must be a relative path to a .md file'`; `docs: ["/etc/x.md"]` và `["../x.md"]` → cùng lỗi đó.
  - `summarize(fixture)` → `{ done: 2, total: 3, percent: 67 }`. Module `features: []` là một đơn vị. Mọi mục `dropped` → `{ done: 0, total: 0, percent: 0 }`.
  - `progressText(fixture)`: dòng đầu `"Tiến độ hrm: 2/3 (67%)"`, có dòng chứa `"| tested |"` và mô tả của module.
  - `buildPayload` với 25 commit → 20 commit; `tag` undefined → `null`. `parsePayload(JSON.stringify(buildPayload(…)))` trả lại đúng object; `parsePayload("{")` ném; status sai thì ném, message chứa dòng lỗi.
- [ ] **Step 2: Viết test hỏng** `test/sections-core.test.mjs`, dùng `spec-mau.md` (có `#`, `##`, `###`, một bảng, một mục dài 15 000 ký tự không có dòng trống):
  - `tieu_de` của đoạn dưới `### Luật nghiệp vụ` là `"7. Hợp đồng › Luật nghiệp vụ"`.
  - Mọi `noi_dung.length <= 6000`.
  - Nối mọi `noi_dung` lại, bỏ khoảng trắng, bằng đúng file gốc bỏ khoảng trắng (không mất chữ, Review Focus 3).
  - Mục dài sinh ra `"… (phần 2)"`.
  - Markdown không có đề mục → mọi `tieu_de` bắt đầu bằng `docTitle`.
  - Chuỗi rỗng → `[]`.
- [ ] **Step 3:** `pnpm exec vitest run` → FAIL.
- [ ] **Step 4:** Viết hai module. Đơn vị đếm như spec mục 5.1. `percent = total ? Math.round(done * 100 / total) : 0`. Chỉ cú pháp ES2020, không `import`, mỗi khai báo cấp cao là `export const` hoặc `export function` (Task 2 sinh code bằng cách bỏ chữ `export `).
- [ ] **Step 5:** Viết `schema/status.schema.json` (JSON Schema 2020-12) diễn tả cùng hình dạng. Thêm test: mọi key `required` trong schema đều được `validateStatus` báo khi thiếu.
- [ ] **Step 6:** `pnpm exec vitest run` → PASS.
- [ ] **Step 7: Commit** `shared: kiem tra status.json, tom tat tien do, cat doan tai lieu`.

### Task 2: Sinh Code step và công cụ dòng lệnh

**Files:**
- Create: `scripts/gen-status-code.mjs`, `test/gen-status-code.test.mjs`
- Generated (commit): `config/code/parse_status.js`, `config/code/chia_doan.js`, `templates/github/status/status-tool.mjs`

**Interfaces:**
- Consumes: `shared/status-core.mjs`, `shared/sections-core.mjs` (Task 1).
- Produces:
  - `config/code/parse_status.js`: `main(inputs)` đọc đúng input `payload` (string), trả `{ ma, phan_tram, so_xong, so_tong, tag, dong_bo_luc, status_json, tien_do_text, commits_json }`. Trong đó `ma = status.project`, `tien_do_text = progressText(status)`, `tag` là `""` khi null. Payload sai thì ném.
  - `config/code/chia_doan.js`: `main(inputs)` đọc `markdown` (string) và `tieu_de` (string), trả `{ doan: Array<{ tieu_de, noi_dung, thu_tu }>, so_doan: number }`.
  - `templates/github/status/status-tool.mjs`: CLI tự chứa:
    - `check <file>`: in từng lỗi, exit 1. Khi đúng: exit 0, in `status.json hợp lệ (x/y, z%)`, và nếu file nào trong `docs` không tồn tại thì in thêm `docs[i]: <path> không tồn tại` rồi exit 1.
    - `payload <status-file> --repo <owner/name> [--tag <t>] [--commits <file>]`: in Payload JSON.
    - `doc <path> --project <ma> --sha <sha>`: in `{ project, path, sha, content }` (đọc file UTF-8).
  - `pnpm gen` sinh file; `pnpm gen --check` exit 1 khi file trên đĩa khác bản sinh.

- [ ] **Step 1: Viết test hỏng:**
  - `gen --check` trên cây sạch → exit 0; sửa một byte của `parse_status.js` → exit 1.
  - Nạp từng Code step bằng `new Function` và gọi `main`: `parse_status` với fixture → `phan_tram: 67`; `chia_doan` với `spec-mau.md` → `so_doan === doan.length > 1`.
  - `status-tool check` trên fixture đúng (tạo file `docs/spec.md` tạm) → exit 0; xoá file đó → exit 1; fixture sai → exit 1.
  - `payload` → `parsePayload` không ném.
  - `doc` → JSON đúng 4 trường, `content` giữ dấu tiếng Việt.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết `scripts/gen-status-code.mjs`: bỏ tiền tố `export `, ghép với phần `main` hoặc phần CLI; đầu file ghi `// File sinh ra từ shared/ bằng pnpm gen. Không sửa tay.` Thêm script `gen`.
- [ ] **Step 4:** `pnpm gen && pnpm exec vitest run` → PASS; test thêm mỗi file trong `config/code/` nhỏ hơn 256 KiB.
- [ ] **Step 5: Commit** `shared: sinh Code step va status-tool`.

### Task 3: Khung app AgentFlow, manifest, entity, sandbox

Dùng skill `agentflow:agentflow-app-authoring` (`reference/manifest.md`, `entities.md`, `access.md`) và `agentflow:agentflow-app-release` (`reference/sandbox-json.md`).

**Files:**
- Create (bằng `agentflow-app init . --prefix innomation --no-site`, giữ UI module, bỏ case desk theo "Starting your own app from the starter"): `agentflow.app.mjs`, `config/package-manifest.json`, `config/entities/du_an.json`, `config/entities/tai_lieu.json`, `config/entities/doan.json`, `config/entities/cau_hoi.json`, `sandbox.json`, `parameters.example.json`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `.env.example` (như `agentflow-xga`), `.gitignore`
- Modify: `package.json`. Giữ `vitest` và `gen`. `test` = `pnpm gen --check && vitest run && agentflow-app build --check && agentflow-app types --check`. Thêm `sandbox:deploy`, `sandbox:upgrade`, `sandbox:open`, `sandbox:delete` như `agentflow-hrm`.

**Interfaces:**
- Produces parameters:
  - `team` (group_ref, audience)
  - `admins` (group_ref)
  - `sync_group` (group_ref, nhóm automation)
  - `runner` (service_principal_ref, chạy workflow do trigger mở)
  - `qa_model` (model cho Agent, như `assistant_model` trong `reference/agents-and-skills.md`)
- Entity `du_an`:
  - Trường: `ten` (text, bắt buộc); `ma` (text, bắt buộc, `natural_key` id `ma`); `repo` (text); `mo_ta` (long text); `phan_tram`, `so_xong`, `so_tong` (number); `tag` (text); `dong_bo_luc` (datetime); `status_json`, `tien_do_text`, `commits_json` (long text).
- Entity `tai_lieu`:
  - Trường: `du_an` (reference → `du_an`, bắt buộc); `tieu_de` (text, bắt buộc); `nguon` (choice `upload` Upload / `repo` Từ repo; mặc định `upload`); `tep` (file, `max_files: 1`); `duong_dan` (text); `sha` (text); `loai` (choice `requirement` Requirement / `spec` Spec / `trao_doi` Trao đổi khách hàng / `bien_ban` Biên bản / `khac` Khác); `ngay` (date); `ghi_chu` (long text); `doc_duoc` (choice `dang_doc` Đang đọc / `san_sang` Sẵn sàng / `loi` Không đọc được; mặc định `dang_doc`); `so_doan` (number).
  - `natural_key` id `duong_dan` trên (`du_an`, `duong_dan`).
  - Create form: `du_an`, `tieu_de`, `tep` (bắt buộc ở form), `loai`, `ngay`, `ghi_chu`.
  - Rule: bản ghi `nguon = repo` chỉ `sync_group` sửa hoặc xoá được (`reference/rules-and-stages.md`).
- Entity `doan`:
  - Trường: `tai_lieu` (reference → `tai_lieu`, bắt buộc); `du_an` (reference → `du_an`, bắt buộc); `tieu_de_tai_lieu` (text); `tieu_de` (text); `noi_dung` (long text); `thu_tu` (number); `hieu_luc` (boolean, mặc định true).
- Entity `cau_hoi`:
  - Trường: `du_an` (reference → `du_an`); `noi_dung` (long text); `tra_loi` (long text); `nguon` (long text, JSON mảng chuỗi); `trang_thai` (choice `dang_tra_loi` / `xong` / `loi`).
- Grants:
  - `team`: đọc và list cả 4 entity; tạo, sửa, xoá `tai_lieu` (trong giới hạn của rule); tạo `cau_hoi`.
  - `admins`: tạo, sửa, xoá `du_an`.
  - `sync_group`: đọc và sửa `du_an`; tạo, sửa, xoá `tai_lieu`, `doan`; sửa `cau_hoi`.
  - Kiểm tra lại: workflow hỏi đáp chạy như người hỏi, nên `team` cần sửa được `cau_hoi` của chính mình. Nếu cách này không gọn thì cho `pm_hoi_dap` chạy như `runner`; ghi rõ lựa chọn trong `AGENTS.md`.
- `sandbox.json`:
  - Người `pm` (`team`, `admins`), `dev` (`team`), `dong_bo` (`sync_group`; người máy đồng bộ của spec mục 5.5).
  - Principal `runner` trong `sync_group`.
  - Settings `Asia/Ho_Chi_Minh`, `vi`.

- [ ] **Step 1:** Khởi tạo, bỏ case desk, `pnpm install`, `pnpm build` → `wrote 1 package files`.
- [ ] **Step 2:** Viết manifest. Gồm summary, dataHandling và changelog `0.1.0 · Bản đầu tiên…`, nói rõ trigger `pm_doc_tai_lieu` phải bật tay sau khi cài. → `pnpm build` thành công.
- [ ] **Step 3:** Viết lần lượt 4 entity, build sau mỗi file.
- [ ] **Step 4:** Viết `sandbox.json`, `parameters.example.json`; đối chiếu `reference/pitfalls.md`.
- [ ] **Step 5:** `pnpm test` → PASS. Nếu có `AGENTFLOW_URL`: `pnpm exec agentflow-app lint` → `no problems`.
- [ ] **Step 6:** Viết lại `README.md`, `AGENTS.md`, `CLAUDE.md` cho app này.
- [ ] **Step 7: Commit** `app: khung portal, bon entity, sandbox` (commit `config/` cùng `package/`).

### Task 4: Đồng bộ tiến độ `pm_dong_bo` và nạp tài liệu repo `pm_nap_tai_lieu_repo`

**Files:**
- Create: `config/build/dong-bo.mjs`, `config/build/nap-tai-lieu-repo.mjs`, `config/code/khong_co_du_an.js`, `test/dong-bo.test.mjs`, `test/nap-tai-lieu-repo.test.mjs`
- Modify: `agentflow.app.mjs`

**Interfaces:**
- Consumes: `parse_status.js`, `chia_doan.js` (Task 2); entity `du_an`, `tai_lieu`, `doan` (Task 3).
- Produces:
  - `pm_dong_bo`, mở bằng `POST /workflows/{id}/instances` với `params: { payload: string }`, chạy như người mở:
    1. code `parse`;
    2. `getByKey` `du_an` theo `ma`;
    3. decision `found`. Không thấy → code `khong_co_du_an`, ném `Error("Không có dự án mã " + ma + " trên portal")`. Thấy → `update` 9 trường từ `nodes.parse.output.*`.
    4. end.
  - `pm_nap_tai_lieu_repo`, `params: { project: string, path: string, sha: string, content: string }`:
    1. `getByKey` `du_an` theo `ma`; không thấy thì ném như trên.
    2. `upsert` `tai_lieu` theo (`du_an`, `duong_dan`). Gán `nguon = repo`, `tieu_de = path`, `loai = spec`; `sha` để bước sau ghi.
    3. Decision: `sha` đã lưu bằng `input.sha` → end `unchanged`.
    4. Khác: code `chia_doan` (`markdown` ← `input.content`, `tieu_de` ← `input.path`) → `updateMany` `doan` của tài liệu này, gán `hieu_luc = false` → `createMany` `doan` từ `nodes.chia.output.doan` (`hieu_luc = true`, gán `du_an`, `tai_lieu`, `tieu_de_tai_lieu`) → `update` `tai_lieu`: `sha`, `so_doan`, `doc_duoc = san_sang`.
    5. end `updated`.

- [ ] **Step 1: Viết test hỏng** (graph, không cần AgentFlow):
  - `pm_dong_bo`: có `inputSchema` với `payload` (string, bắt buộc); các step theo đúng thứ tự trên; nhánh không thấy dự án đi qua `khong_co_du_an`.
  - `khong_co_du_an.js` ném đúng message.
  - `pm_nap_tai_lieu_repo`: có `inputSchema` 4 trường; nhánh `sha` trùng không đi qua `chia_doan`; `updateMany` (gán `hieu_luc = false`) đứng trước `createMany`.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết hai workflow bằng helper trong `reference/steps.md`; thêm vào `agentflow.app.mjs`.
- [ ] **Step 4:** `pnpm build && pnpm test` → PASS.
- [ ] **Step 5: Commit** `app: dong bo tien do va nap tai lieu repo`.

### Task 5: Đọc tài liệu upload `pm_doc_tai_lieu` và hỏi đáp `pm_hoi_dap`

**Files:**
- Create: `config/build/tai-lieu.mjs`, `config/build/hoi-dap.mjs`, `config/agents/chon_doan.json`, `config/agents/tro_ly_du_an.json`, `config/skills/chon-doan-lien-quan.SKILL.md`, `config/skills/tra-loi-du-an.SKILL.md`, `test/tai-lieu.test.mjs`, `test/hoi-dap.test.mjs`
- Modify: `agentflow.app.mjs`

**Interfaces:**
- Consumes: `chia_doan.js` (Task 2); entity và parameter của Task 3.
- Produces:
  - `pm_doc_tai_lieu`: trigger `record.created` trên `tai_lieu` có `nguon = upload`. Chạy như `runner`, tắt khi cài.
    - `extractText` `tep` (`format: "markdown"`, `onOversize: "truncate"`) → code `chia_doan` → `updateMany` gán `hieu_luc = false` cho đoạn cũ → `createMany` `doan` → `update` `doc_duoc = san_sang`, `so_doan`.
    - Đọc lỗi (error strategy, `reference/workflows.md` "When a step fails") → `update` `doc_duoc = loi`, không tạo đoạn (Review Focus 4).
  - `pm_hoi_dap`: mở từ UI, `params: { du_an: string (id), noi_dung: string }`.
    1. `create` `cau_hoi` với `trang_thai = dang_tra_loi`.
    2. `getById` `du_an`.
    3. `search` `doan` (`du_an eq input.du_an`, `hieu_luc eq true`; chỉ lấy `id`, `tieu_de_tai_lieu`, `tieu_de`; tối đa 2000).
    4. Agent `chon_doan`: đầu vào là câu hỏi, `tien_do_text` và mục lục (`id | tieu_de_tai_lieu › tieu_de`); `outputSchema` `{ ids: string[] }`, tối đa 15.
    5. Lấy nội dung các đoạn đã chọn: For Each với `getById`, hoặc `search` lọc theo id nếu bộ lọc hỗ trợ; ghi cách chọn vào `AGENTS.md`.
    6. Agent `tro_ly_du_an`: đầu vào là câu hỏi, `tien_do_text` và các đoạn (`### <tieu_de_tai_lieu> › <tieu_de>` + `noi_dung`); `outputSchema` `{ tra_loi: string, nguon: string[] }`.
    7. `update` `cau_hoi`: `tra_loi`, `nguon` (JSON), `trang_thai = xong`. Agent nào lỗi → `trang_thai = loi`, `tra_loi = "Không trả lời được, thử lại sau."`.
    8. End trả `cau_hoi_id`.
  - Skill `chon-doan-lien-quan`: chỉ chọn id có trong mục lục; câu hỏi chỉ về tiến độ thì trả `ids: []`.
  - Skill `tra-loi-du-an`:
    - Chỉ dùng tiến độ và các đoạn được đưa; trả lời tiếng Việt.
    - Mỗi phần tử `nguon` là `"<tài liệu> › <đoạn>"` hoặc `"Tiến độ dự án"`.
    - Không có thông tin thì trả lời `"Tiến độ và tài liệu của dự án không nói về điều này."` với `nguon: []`.

- [ ] **Step 1: Viết test hỏng** (graph):
  - Trigger `pm_doc_tai_lieu` lọc `nguon = upload`; nhánh lỗi ghi `loi` và không đi qua `createMany`.
  - `pm_hoi_dap` có `inputSchema` `du_an`, `noi_dung`; search lọc cả `hieu_luc eq true`; prompt `chon_doan` chứa `tien_do_text` và không chứa `noi_dung` của đoạn; prompt `tro_ly_du_an` chứa `tien_do_text`.
  - Khi `search` không có đoạn nào, luồng vẫn tới `tro_ly_du_an` (Review Focus 5): bỏ qua `chon_doan` hoặc cho nó nhận mục lục rỗng.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết 2 agent, 2 skill, 2 workflow; thêm vào `agentflow.app.mjs`.
- [ ] **Step 4:** `pnpm build && pnpm test` → PASS. Đối chiếu `reference/pitfalls.md` và `reference/agents-and-skills.md`: `read_limit` của 2 agent phải có `read` trên `du_an` và `doan`.
- [ ] **Step 5: Commit** `app: doc tai lieu upload va hoi dap hai buoc`.

### Task 6: UI module

Dùng skill `agentflow:agentflow-ui-module`.

**Files:**
- Create: `src/module/module.tsx` (thay của starter), `src/module/screens/TongQuan.tsx`, `ChiTiet.tsx`, `TienDo.tsx`, `TaiLieu.tsx`, `HoiDap.tsx`, `HoatDong.tsx`, `ThemDuAn.tsx` (cùng thư mục `screens/`), `src/module/lib/tree.ts`, `src/module/lib/links.ts`, test tương ứng trong `test/ui/`
- Modify: `config/package-manifest.json` (`launcher`: mục "Dự án" mở module)

**Interfaces:**
- Consumes: `shared/status-core.mjs` (`summarize`, `STATUSES`); 4 entity; workflow `pm_hoi_dap`.
- Produces:
  - `buildTree(statusJson: string): TreeNode[]` với `TreeNode = { id, name, description, status, level: "module"|"feature"|"function", links: string[], done, total, percent, children }`. JSON hỏng → `[]`.
  - `filterTree(nodes, statuses: Set<string>)`: giữ nút khớp và tổ tiên của nó.
  - `githubLink(repo, link)`: URL đầy đủ giữ nguyên; đường dẫn tương đối → `https://github.com/<repo>/blob/main/<path>`, giữ `#anchor`.
  - `parseCommits(json)`: hỏng → `[]`.

- [ ] **Step 1: Viết test hỏng** cho `tree.ts` và `links.ts`:
  - Fixture Task 1 → module đầu `percent: 67` và có `description`.
  - Module rỗng → `percent: 0`.
  - `filterTree` lọc `todo` vẫn giữ nút cha.
  - `githubLink("reflexify/agentflow-hrm", "docs/spec.md#m022")` → `https://github.com/reflexify/agentflow-hrm/blob/main/docs/spec.md#m022`.
  - `buildTree("{")` → `[]`.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết `tree.ts`, `links.ts` → PASS.
- [ ] **Step 4: Test màn hình** (testing-library, `host` giả theo skill UI module):
  - Tổng quan: mỗi dự án một thẻ (`ten`, `phan_tram%`, `tag`, "đồng bộ … trước"); chưa đồng bộ thì hiện "Chưa đồng bộ".
  - Tiến độ: cây có mô tả, ô lọc trạng thái, link GitHub, dòng "Đồng bộ lúc …"; không có nút sửa.
  - Tài liệu: lọc theo `loai` và `nguon`; tài liệu *Từ repo* có nhãn "Từ repo", link GitHub, không có nút sửa hay xoá; nút upload mở create form của `tai_lieu` với `du_an` điền sẵn; hiện trạng thái đọc và số đoạn.
  - Hỏi đáp: gửi câu hỏi → mở `pm_hoi_dap` với đúng `params`; hiện "Đang trả lời…" rồi câu trả lời và nguồn; lịch sử của dự án, mới nhất trước.
  - Hoạt động: commit có link `https://github.com/<repo>/commit/<sha>`, và tag.
  - Thêm dự án: chỉ người thuộc `admins` thấy; form gồm `ten`, `ma`, `repo`, `mo_ta`, kèm hướng dẫn trỏ tới `docs/them-du-an.md`.
- [ ] **Step 5:** Viết màn hình đến khi PASS; `pnpm typecheck`, `pnpm build` (in `ui: built`), `pnpm test` → PASS.
- [ ] **Step 6:** `pnpm demo` với dữ liệu giả; tự xem 6 màn hình (sáng, tối, rộng 375px).
- [ ] **Step 7: Commit** `app: UI module portal`.

### Task 7: Script đồng bộ sandbox `pnpm sync:sandbox`

**Files:**
- Create: `projects.json`, `scripts/sync-sandbox.mjs`, `scripts/lib/github.mjs`, `scripts/lib/agentflow.mjs`, `test/sync-sandbox.test.mjs`
- Modify: `package.json` (script `sync:sandbox`)

**Interfaces:**
- Consumes: `buildPayload` (Task 1); `pm_dong_bo`, `pm_nap_tai_lieu_repo` (Task 4); state sandbox của CLI (`readSandbox()`, `reference/sandbox-testing.md`).
- Produces:
  - `projects.json`: `[{ "ma": "hrm", "repo": "reflexify/agentflow-hrm" }, { "ma": "procurement", "repo": "reflexify/agentflow-procurement" }, { "ma": "pl", "repo": "reflexify/agentflow-pl" }, { "ma": "xga", "repo": "reflexify/agentflow-xga" }]`.
  - `readRepo(repo, { ref, exec }): Promise<{ status, tag, commits, docs: Array<{ path, sha, content }> }>`:
    - Gọi `gh api`: contents `docs/status.json` và từng file trong `status.docs` (giải base64 UTF-8, `sha` là blob sha), `commits?per_page=20`, `tags?per_page=1`.
    - `exec` tiêm được để test.
    - Thiếu `status.json` → ném `Error("<repo>: chưa có docs/status.json")`. Thiếu một file trong `docs` → ném `Error("<repo>: không có <path>")`.
  - `startRun(key, params, { url, cookie, fetch }): Promise<{ status: "completed"|"failed", runId }>`: tìm id workflow (`getAppObjects`), mở run, chờ xong như `waitForRun` (tối đa 180 giây).
  - CLI `pnpm sync:sandbox [--only hrm] [--ref <branch>]`:
    - Đăng nhập như `dong_bo` (`POST <url>/api/v1/auth/sandbox-session`).
    - Mỗi dự án: chạy `pm_dong_bo`, rồi `pm_nap_tai_lieu_repo` cho từng file.
    - In `hrm: xong (62%), tài liệu 3 (1 cập nhật)` hoặc `hrm: LỖI <lý do>`.
    - Exit 1 nếu có lỗi. Không in token hay cookie.

- [ ] **Step 1: Viết test hỏng:**
  - `readRepo` với `exec` giả: base64 của chuỗi "Đơn từ" giải đúng; thiếu `status.json` hoặc thiếu file trong `docs` → ném đúng message; commit GitHub đổi thành `{ sha, title (dòng đầu message), author, at }`.
  - `startRun` với `fetch` giả: run `failed` → `{ status: "failed" }`.
  - CLI: exit 1 và in `xga: LỖI` khi một dự án thất bại (Review Focus 2).
  - Không chuỗi token nào xuất hiện trong stdout.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** Chạy → PASS.
- [ ] **Step 5: Commit** `scripts: dong bo sandbox tu GitHub`.

### Task 8: Plugin Claude Code với skill `agentflow-status`

Dùng skill `superpowers:writing-skills`.

**Files:**
- Create: `.claude-plugin/marketplace.json` (marketplace `agentflow-pm`, một plugin trỏ `./plugin`), `plugin/.claude-plugin/plugin.json` (`name: "agentflow-pm"`), `plugin/skills/agentflow-status/SKILL.md`, `plugin/skills/agentflow-status/reference/status-format.md`

**Interfaces:**
- Consumes: định dạng `status.json` (spec mục 5.1); `status-tool.mjs check` (Task 2, nằm ở `.github/status/status-tool.mjs` của repo dự án).
- Produces: skill `agentflow-status`. Description bắt đầu bằng "Use when finishing a task, plan or feature in an AgentFlow app repo that has docs/status.json, before committing or opening a PR…". Thân skill nêu:
  - Khi nào cập nhật.
  - Tìm mục theo spec hoặc plan đang làm và đổi `status`.
  - Thêm mục mới với `id` ổn định và `description` một hai câu cho người không đọc code.
  - Không đổi `id` đã có; không xoá mục mà dùng `dropped`.
  - Chỉ ghi `tested` khi test đã chạy qua.
  - Thêm spec `.md` mới vào `docs` khi spec đó mô tả chức năng.
  - Chạy `node .github/status/status-tool.mjs check docs/status.json` trước khi commit.
  - Commit `status.json` cùng commit với code.

- [ ] **Step 1:** Viết skill theo quy trình test của `writing-skills`: chạy thử subagent không có và có skill trên một repo mẫu có `status.json`, rồi so sánh.
- [ ] **Step 2:** `claude plugin validate .` → không lỗi.
- [ ] **Step 3: Commit** `plugin: skill agentflow-status`.

### Task 9: Bộ file chép vào repo dự án và hướng dẫn

**Files:**
- Create: `templates/github/workflows/status.yml`, `templates/CLAUDE-status.md`, `docs/them-du-an.md`, `test/templates.test.mjs`

**Interfaces:**
- Consumes: `status-tool.mjs` (Task 2); `pm_dong_bo`, `pm_nap_tai_lieu_repo` (Task 4).
- Produces:
  - `status.yml` gồm hai job:
    - `check` (on `pull_request`):
      - Chạy `status-tool.mjs check docs/status.json`.
      - Nếu diff đổi `config/` hoặc `src/` mà không đổi `docs/status.json`, đăng **một** comment nhắc, có dấu `<!-- agentflow-status -->` để không đăng lại. Không fail.
    - `sync` (on `push` lên `main`):
      - Thiếu `secrets.AGENTFLOW_URL` hoặc `secrets.AGENTFLOW_TOKEN` → in "Chưa cấu hình portal, bỏ qua đồng bộ" và thành công.
      - Có đủ secret: gửi payload (20 commit, tag mới nhất) bằng `pm_dong_bo`; rồi với mỗi file trong `docs`, gửi `status-tool.mjs doc` bằng `pm_nap_tai_lieu_repo` (`sha` = `git hash-object`); chờ từng run xong; run `failed` thì fail.
      - Token chỉ đi qua header.
  - `templates/CLAUDE-status.md`: repo dùng `docs/status.json`; xong việc thì dùng skill `agentflow-status`; cài plugin bằng `/plugin marketplace add reflexify/agentflow-pm` rồi `/plugin install agentflow-pm@agentflow-pm`.
  - `docs/them-du-an.md` gồm các bước:
    1. Tạo dự án trên portal, `ma` trùng `project`.
    2. Chép 2 file vào `.github/`.
    3. Thêm đoạn vào `CLAUDE.md`.
    4. Tạo `docs/status.json` có `docs`.
    5. Ở tổ chức thật: thêm 2 secret.

- [ ] **Step 1: Viết test hỏng** (thư viện `yaml`):
  - Job `check` chạy trên `pull_request`, job `sync` chạy trên `push` nhánh `main`.
  - Job `sync` kiểm tra secret trước mọi bước gọi mạng.
  - Không bước nào đưa `AGENTFLOW_TOKEN` vào `run:` dưới dạng tham số dòng lệnh.
- [ ] **Step 2:** Chạy → FAIL.
- [ ] **Step 3:** Viết các file.
- [ ] **Step 4:** Chạy → PASS. Nếu có `actionlint`: chạy trên `status.yml`, phải sạch.
- [ ] **Step 5: Commit** `templates: workflow status, doan CLAUDE.md, huong dan them du an`.

### Task 10: Đẩy repo lên GitHub, tạo `status.json` và PR cho 4 repo

Việc này ra ngoài máy (tạo repo, mở PR): hỏi lại PM một câu trước Step 1.

**Files (trong từng repo dự án, nhánh `chore/status-json`, một PR mỗi repo):**
- Create: `docs/status.json`, `.github/workflows/status.yml`, `.github/status/status-tool.mjs`
- Modify: `CLAUDE.md` (thêm đoạn từ `templates/CLAUDE-status.md`)

- [ ] **Step 1:** `gh repo create reflexify/agentflow-pm --private --source . --push`.
- [ ] **Step 2:** Với mỗi repo (`hrm`, `procurement`, `pl`, `xga`):
  - Clone vào scratchpad.
  - Đọc roadmap, spec, plan, test plan, progress và commit để soạn `docs/status.json`.
  - Chia module theo cách sẵn có của repo:
    - HRM: `M00…M08` theo `docs/roadmap.md`.
    - PL: theo spec v2.1 và các task `t11…t72`.
    - XGA: các bước B0–B8 trong `docs/spec_xga.md` cùng các plan.
    - Procurement: theo spec và `.superpowers/sdd/*/progress.md`.
  - Mỗi mục có `description` lấy từ spec.
  - Trạng thái theo bằng chứng: ô `[x]`, test plan đã chạy, commit đã merge. Chỗ không chắc để `in_progress` và liệt kê trong mô tả PR.
  - `docs` theo danh sách ở spec mục 5.1.
- [ ] **Step 3:** `node .github/status/status-tool.mjs check docs/status.json` → hợp lệ ở cả 4 repo.
- [ ] **Step 4:** Mở PR, mô tả gồm % từng module và các chỗ cần PM xác nhận. Không merge.
- [ ] **Step 5:** Ghi link 4 PR vào `docs/them-du-an.md` (mục "Đã triển khai") và commit `docs: link PR status.json cua 4 repo`.

### Task 11: Deploy sandbox và chạy thử đầu cuối

Dùng skill `agentflow:agentflow-app-release`. Cần `AGENTFLOW_URL` và `AGENTFLOW_SANDBOX_KEY` trong `%USERPROFILE%\.agentflow\pm.env` (PM cung cấp, không ghi vào repo).

- [ ] **Step 1:** `pnpm sandbox:deploy` (`--ttl-days 30`) → cài xong; bật trigger `pm_doc_tai_lieu`.
- [ ] **Step 2:** `pnpm sandbox:open pm`, tạo 4 dự án theo `projects.json`.
- [ ] **Step 3:** `pnpm sync:sandbox --ref chore/status-json` → 4 dòng `xong`.
  - Chạy lần hai → mọi tài liệu `0 cập nhật`.
  - Thêm vào `projects.json` một `ma` chưa có trên portal → dòng `LỖI`, exit 1.
- [ ] **Step 4:** Upload 2 file `.docx` thật của XGA (`docs/Cong_thuc_tinh_thoi_han_chap_hanh_an.docx`, `docs/tich-hop-gtinx/XGA-tich-hop-Gtinx.docx`) và một PDF scan ảnh. Ghi file nào "Sẵn sàng", file nào "Không đọc được".
- [ ] **Step 5:** Hỏi đáp và ghi kết quả vào `docs/sandbox/2026-12-thu-hoi-dap.md`:
  - HRM, 6 câu: 2 về tiến độ ("module đơn từ còn function nào chưa làm?"), 3 về chức năng hoặc luật trong `docs/spec.md`, 1 câu không có đáp án.
  - XGA, 3 câu, trong đó 1 câu về công thức tính thời hạn trong file `.docx` đã upload.
  - Ghi câu hỏi, câu trả lời, nguồn, đúng hay sai và thời gian trả lời.
  - Nếu chất lượng kém: thử đổi `MAX_SECTION_CHARS` và số đoạn tối đa, ghi kết quả, rồi báo PM trước khi đổi cách làm.
- [ ] **Step 6:** Xem 6 màn hình trên sandbox bằng `pm` và `dev`; `dev` không thấy "Thêm dự án" và không xoá được tài liệu *Từ repo*.
- [ ] **Step 7: Commit** `docs: ket qua chay thu sandbox` và báo PM: link sandbox, % của 4 dự án, chất lượng hỏi đáp, việc cần quyết tiếp (ví dụ cài vào tổ chức thật).
