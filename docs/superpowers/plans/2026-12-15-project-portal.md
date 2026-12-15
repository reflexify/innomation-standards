# Portal quản lý dự án AgentFlow: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dựng portal nội bộ (app AgentFlow) để xem tiến độ các app từ `docs/status.json` của từng repo, lưu tài liệu
dự án và hỏi đáp trên tài liệu của một dự án; kèm skill Claude, GitHub Action và script đồng bộ cho giai đoạn sandbox.

**Architecture:** Một module JS thuần (`shared/status-core.mjs`) là nguồn duy nhất cho việc kiểm tra `status.json`,
tính % và đóng gói dữ liệu gửi đi. Từ nó sinh ra Code step của app và công cụ dòng lệnh chép vào repo dự án.
App AgentFlow có 3 entity (dự án, tài liệu, câu hỏi), 3 workflow (đồng bộ, đọc tài liệu, hỏi đáp) và một UI module.
Tiến độ lưu nguyên dạng JSON trên bản ghi dự án; UI dựng cây từ đó.

**Tech Stack:** Node ≥22.9, pnpm, TypeScript, React 19, vitest; `@reflexify/agentflow-app-builder`,
`@reflexify/agentflow-sdk`, `@reflexify/agentflow-elements` ở `sdk-v0.22.0` (như `agentflow-xga`); GitHub Actions; plugin Claude Code.

**Spec:** `docs/superpowers/specs/2026-12-15-project-portal-design.md`

## Global Constraints

- Mọi chữ người dùng thấy bằng tiếng Việt; `contentLocale: "vi"`.
- Package id `innomation/pm-portal`, publisher như `agentflow-hrm` (`Innomation`). Tiền tố key workflow `pm_`.
- `status` hợp lệ: `todo`, `in_progress`, `done`, `tested`, `dropped`. `schema` phải là `1`.
- Xong = `done` hoặc `tested`. `dropped` không tính vào tử lẫn mẫu.
- Key AgentFlow (`afk_…`, token người mẫu sandbox) không bao giờ vào repo, log, hay dòng lệnh.
- Trên portal không có chỗ sửa tiến độ; repo là nguồn gốc duy nhất.
- Hỏi đáp chỉ dùng tài liệu của **một** dự án, trả lời tiếng Việt, dẫn tên tài liệu, nói rõ khi tài liệu không có thông tin.
- Mỗi lần gửi giữ tối đa 20 commit gần nhất.
- Repo này (`Projects-Manager`) sẽ là `reflexify/agentflow-pm` (private).

**Khác với spec (quyết định khi lập kế hoạch):**
- App đặt ở gốc repo, không ở `app/`, giống mọi repo AgentFlow khác (CLI và `agentflow.app.mjs` mong `config/` ở gốc).
- Không có entity "hạng mục tiến độ" và "commit": dự án giữ `status_json` và `commits_json`; UI dựng cây. Portal chỉ xem nên không cần truy vấn từng hạng mục.
- Không lưu chữ trích từ tài liệu: workflow đọc tài liệu chỉ ghi đọc được hay không và số trang; Agent hỏi đáp đọc file trực tiếp bằng `content(...)` (`reference/workflows.md`, "A file's text").

## Review Focus

1. `status.json` sai (trạng thái lạ, `id` trùng, thiếu `name`, `schema` khác 1) → danh sách lỗi có đường dẫn (`modules[1].features[0].status: …`), PR đỏ, đồng bộ không ghi gì. Test ở Task 1.
2. `project` trong dữ liệu gửi chưa có dự án trên portal → run thất bại, script/Action báo đỏ và nêu tên `project`. Test ở Task 4 và Task 7.
3. Tài liệu không đọc được (PDF scan ảnh, file hỏng) → `doc_duoc = loi`; hỏi đáp bỏ qua file đó và vẫn trả lời từ các file còn lại. Test ở Task 5.
4. Dự án chưa có tài liệu sẵn sàng nào → câu hỏi nhận trả lời "Dự án chưa có tài liệu nào đọc được." mà không gọi Agent. Test ở Task 5.
5. Module hay feature rỗng, mọi mục `dropped` → % là `0`, không `NaN`; cây vẫn hiện. Test ở Task 1 và Task 6.

---

### Task 1: Lõi `status-core`: kiểm tra, tính %, đóng gói dữ liệu

**Files:**
- Create: `package.json` (tạm, Task 3 thay bằng package của app; chỉ cần `vitest` và `"type": "module"`), `shared/status-core.mjs`, `schema/status.schema.json`, `test/status-core.test.mjs`, `test/fixtures/status-valid.json`

**Interfaces:**
- Produces (export từ `shared/status-core.mjs`, không import gì):
  - `STATUSES: readonly string[]`, theo thứ tự ở Global Constraints.
  - `validateStatus(obj: unknown): string[]`: mảng lỗi, rỗng khi hợp lệ.
  - `summarize(status): { project: string, done: number, total: number, percent: number, modules: Array<{ id, name, done, total, percent }> }`.
  - `buildPayload({ status, repo, tag, commits, sentAt }): Payload`, với `Payload = { status, repo: string, tag: string|null, commits: Array<{ sha, title, author, at }>, sent_at: string }`; cắt `commits` còn 20 phần tử đầu.
  - `parsePayload(text: string): Payload`: ném `Error` khi không phải JSON, hoặc khi `validateStatus` có lỗi (message nối các lỗi bằng `"\n"`).

- [ ] **Step 1: Viết test hỏng** trong `test/status-core.test.mjs`:
  - `validateStatus(fixture)` → `[]` (fixture: 2 module; một feature có 2 function `tested` và `todo`; một feature không function `done`; một feature `dropped`).
  - `{ schema: 2, … }` → chứa `"schema: must be 1"`.
  - Feature có `status: "xong"` → chứa `'modules[0].features[0].status: "xong" is not one of todo, in_progress, done, tested, dropped'`.
  - Hai mục cùng `id: "M1"` → chứa `'modules[1].id: duplicate id "M1"'`.
  - Thiếu `name` → `'modules[0].name: required'`; `project: "HRM X"` → `'project: must match ^[a-z][a-z0-9_-]*$'`; `links: "x"` → `'modules[0].links: must be an array of strings'`.
  - `summarize(fixture)` → `{ done: 2, total: 3, percent: 67 }` (đơn vị: 2 function + 1 feature không function; feature `dropped` bỏ).
  - Module có `features: []` → chính module là một đơn vị. Mọi mục `dropped` → `{ done: 0, total: 0, percent: 0 }`.
  - `buildPayload` với 25 commit → `commits.length === 20`, `tag: null` khi truyền `undefined`.
  - `parsePayload(JSON.stringify(buildPayload(…)))` trả lại đúng object; `parsePayload("{")` ném; `parsePayload` với status sai ném, message chứa dòng lỗi.
- [ ] **Step 2:** `pnpm exec vitest run test/status-core.test.mjs` → FAIL (không có module).
- [ ] **Step 3:** Viết `shared/status-core.mjs`. `id` phải duy nhất trên toàn file (module, feature, function). Đơn vị đếm: function không `dropped` của feature có function; feature không có function thì chính feature; module không có feature thì chính module. `percent = total ? Math.round(done * 100 / total) : 0`. Chỉ cú pháp ES2020, không `import`, mỗi khai báo cấp cao bắt đầu bằng `export const` hoặc `export function` (Task 2 sinh code bằng cách bỏ chữ `export `).
- [ ] **Step 4:** Viết `schema/status.schema.json` (JSON Schema 2020-12) diễn tả cùng hình dạng, để editor gợi ý. Thêm test: mọi key `required` trong schema đều được `validateStatus` báo khi thiếu.
- [ ] **Step 5:** `pnpm exec vitest run` → PASS.
- [ ] **Step 6: Commit** `status-core: kiem tra status.json, tinh %, dong goi du lieu`.

### Task 2: Sinh Code step và công cụ dòng lệnh từ `status-core`

**Files:**
- Create: `scripts/gen-status-code.mjs`, `test/gen-status-code.test.mjs`
- Generated (commit cả hai): `config/code/parse_status.js`, `templates/github/status/status-tool.mjs`

**Interfaces:**
- Consumes: `shared/status-core.mjs` (Task 1).
- Produces:
  - `config/code/parse_status.js`: `main(inputs)` đọc đúng một input `payload` (string), trả `{ ma, phan_tram, so_xong, so_tong, tag, dong_bo_luc, status_json, commits_json }`, với `ma = status.project`, `status_json = JSON.stringify(status)`, `commits_json = JSON.stringify(commits)`, `dong_bo_luc = sent_at`, `tag` là `""` khi null. Payload sai thì ném (run thất bại).
  - `templates/github/status/status-tool.mjs`: CLI tự chứa, không phụ thuộc gì:
    - `node status-tool.mjs check <file>`: in từng lỗi, exit 1 khi có lỗi, exit 0 và in `status.json hợp lệ (x/y, z%)` khi đúng.
    - `node status-tool.mjs payload <status-file> --repo <owner/name> [--tag <tag>] [--commits <file>]`: in Payload JSON ra stdout. `--commits` là file JSON dạng mảng `{ sha, title, author, at }`.
  - `pnpm gen` chạy script; `pnpm gen --check` exit 1 khi file sinh ra khác file trên đĩa.

- [ ] **Step 1: Viết test hỏng:** chạy `gen --check` trên cây sạch → exit 0; sửa một byte của `parse_status.js` → exit 1. Nạp `parse_status.js` bằng `new Function` + gọi `main({ payload })` với fixture → `phan_tram: 67`, `ma` đúng. Chạy `status-tool.mjs check` trên fixture hợp lệ → exit 0; trên fixture sai → exit 1, stdout có dòng lỗi. `payload` với `--repo reflexify/agentflow-hrm --tag v0.1.6` → `parsePayload` của stdout không ném.
- [ ] **Step 2:** `pnpm exec vitest run test/gen-status-code.test.mjs` → FAIL.
- [ ] **Step 3:** Viết `scripts/gen-status-code.mjs`: đọc `shared/status-core.mjs`, bỏ tiền tố `export `, ghép với phần `main` (Code step) hoặc phần CLI; đầu mỗi file ghi `// File sinh ra từ shared/status-core.mjs bằng pnpm gen. Không sửa tay.` Thêm script `gen` vào `package.json`.
- [ ] **Step 4:** `pnpm gen && pnpm exec vitest run` → PASS. Kiểm tra `config/code/parse_status.js` < 256 KiB (test).
- [ ] **Step 5: Commit** `status-core: sinh Code step va status-tool`.

### Task 3: Khung app AgentFlow, manifest, entity, sandbox

Dùng skill `agentflow:agentflow-app-authoring` (đọc `reference/manifest.md`, `entities.md`, `access.md`) và `agentflow:agentflow-app-release` (`reference/sandbox-json.md`).

**Files:**
- Create (bằng `agentflow-app init . --prefix innomation --no-site`, giữ UI module, rồi bỏ case desk theo "Starting your own app from the starter"): `agentflow.app.mjs`, `config/package-manifest.json`, `config/entities/du_an.json`, `config/entities/tai_lieu.json`, `config/entities/cau_hoi.json`, `sandbox.json`, `parameters.example.json`, `README.md`, `AGENTS.md`, `CLAUDE.md`, `.env.example` (như `agentflow-xga`), `.gitignore`
- Modify: `package.json` (thay bằng package của app, giữ `vitest` và script `gen`; `test` = `pnpm gen --check && vitest run && agentflow-app build --check && agentflow-app types --check`; thêm `sandbox:deploy`, `sandbox:upgrade`, `sandbox:open`, `sandbox:delete` như `agentflow-hrm`)

**Interfaces:**
- Produces: parameters `team` (group_ref, audience; đọc mọi thứ, tạo và sửa tài liệu, đặt câu hỏi), `admins` (group_ref; tạo, sửa, xoá dự án), `sync_group` (group_ref; nhóm automation, ghi các trường đồng bộ của dự án), `runner` (service_principal_ref; chạy workflow do trigger mở), `qa_model` (model cho Agent, như `assistant_model` trong `reference/agents-and-skills.md`).
- Entity `du_an`: `ten` (text, bắt buộc), `ma` (text, bắt buộc, `natural_key` id `ma`), `repo` (text, `owner/name`), `mo_ta` (long text), `phan_tram`, `so_xong`, `so_tong` (number), `tag` (text), `dong_bo_luc` (datetime), `status_json`, `commits_json` (long text). View danh sách theo `ten`.
- Entity `tai_lieu`: `du_an` (reference → `du_an`, bắt buộc), `tieu_de` (text, bắt buộc), `tep` (file, bắt buộc, `max_files: 1`), `loai` (choice `requirement` Requirement / `spec` Spec / `trao_doi` Trao đổi khách hàng / `bien_ban` Biên bản / `khac` Khác), `ngay` (date), `ghi_chu` (long text), `doc_duoc` (choice `dang_doc` Đang đọc / `san_sang` Sẵn sàng / `loi` Không đọc được; mặc định `dang_doc`), `so_trang` (number). Create form: `du_an`, `tieu_de`, `tep`, `loai`, `ngay`, `ghi_chu`.
- Entity `cau_hoi`: `du_an` (reference → `du_an`), `noi_dung` (long text), `tra_loi` (long text), `nguon` (long text, JSON mảng tiêu đề tài liệu), `trang_thai` (choice `dang_tra_loi` / `xong` / `loi`).
- Grants: `team` đọc/list cả 3 entity, tạo/sửa/xoá `tai_lieu`, tạo `cau_hoi`; `admins` tạo/sửa/xoá `du_an`; `sync_group` đọc và sửa `du_an`, sửa `tai_lieu` và `cau_hoi`.
- `sandbox.json`: người `pm` (`team`, `admins`), `dev` (`team`), `dong_bo` (`sync_group`; người máy đồng bộ của spec mục 5.5, cần role có `entity.read`, `entity.list`, `entity.write`); principal `runner` trong `sync_group`; settings `Asia/Ho_Chi_Minh`, `vi`.

- [ ] **Step 1:** Khởi tạo, bỏ case desk, `pnpm install`, `pnpm build` → `wrote 1 package files`.
- [ ] **Step 2:** Viết manifest (summary, dataHandling, changelog `0.1.0 · Bản đầu tiên…`, nói rõ trigger `pm_doc_tai_lieu` phải bật tay sau khi cài) → `pnpm build` thành công.
- [ ] **Step 3:** Viết lần lượt `du_an`, `tai_lieu`, `cau_hoi`, build sau mỗi file đến khi `wrote N package files`.
- [ ] **Step 4:** Viết `sandbox.json`, `parameters.example.json`; đối chiếu `reference/pitfalls.md`.
- [ ] **Step 5:** `pnpm test` → PASS (gồm `build --check`). Nếu có `AGENTFLOW_URL`: `pnpm exec agentflow-app lint` → `no problems`.
- [ ] **Step 6:** Viết lại `README.md`, `AGENTS.md`, `CLAUDE.md` mô tả app này (đối tượng, tham số, trigger cần bật, script).
- [ ] **Step 7: Commit** `app: khung portal, ba entity, sandbox` (commit `config/` và `package/` cùng nhau).

### Task 4: Workflow đồng bộ `pm_dong_bo`

**Files:**
- Create: `config/build/dong-bo.mjs`, `config/code/khong_co_du_an.js`, `test/dong-bo.test.mjs`
- Modify: `agentflow.app.mjs` (thêm vào `merge` và `ORDER`)

**Interfaces:**
- Consumes: `config/code/parse_status.js` (Task 2), entity `du_an` (Task 3).
- Produces: workflow `pm_dong_bo`, mở bằng `POST /workflows/{id}/instances` với `params: { payload: string }`; chạy dưới danh nghĩa người mở (người máy trên sandbox, service principal ở tổ chức thật). Kết quả: run `completed` và bản ghi dự án được cập nhật, hoặc run `failed`.

- [ ] **Step 1: Viết test hỏng** (graph, không cần AgentFlow): nạp module, kiểm tra workflow `pm_dong_bo` có `inputSchema` với `payload` kiểu string bắt buộc; thứ tự step: code `parse` (`code/parse_status.js`, input `payload` ← `input.payload`) → `getByKey` `du_an` theo `ma` ← `nodes.parse.output.ma` → decision `found` → `update` gán đủ 8 trường từ `nodes.parse.output.*` → end; nhánh không thấy → code `khong_co_du_an` (ném `Error("Không có dự án mã " + ma + " trên portal")`) → end. Test `khong_co_du_an.js` ném đúng message.
- [ ] **Step 2:** `pnpm exec vitest run test/dong-bo.test.mjs` → FAIL.
- [ ] **Step 3:** Viết `config/build/dong-bo.mjs` bằng các helper `start`, `code`, `getByKey`, `decision`, `update`, `end` (`reference/steps.md`); thêm vào `agentflow.app.mjs`.
- [ ] **Step 4:** `pnpm build && pnpm test` → PASS.
- [ ] **Step 5: Commit** `app: workflow dong bo tien do`.

### Task 5: Đọc tài liệu `pm_doc_tai_lieu` và hỏi đáp `pm_hoi_dap`

**Files:**
- Create: `config/build/tai-lieu.mjs`, `config/build/hoi-dap.mjs`, `config/agents/tro_ly_tai_lieu.json`, `config/skills/tra-loi-tu-tai-lieu.SKILL.md`, `test/tai-lieu.test.mjs`, `test/hoi-dap.test.mjs`
- Modify: `agentflow.app.mjs`

**Interfaces:**
- Consumes: entity `tai_lieu`, `cau_hoi`, parameters `runner`, `qa_model` (Task 3).
- Produces:
  - `pm_doc_tai_lieu`: trigger `record.created` trên `tai_lieu` (chạy như `runner`, tắt khi cài). `extractText` `tep` (`onOversize: "truncate"`) → `update` `doc_duoc = san_sang`, `so_trang = pageCount`. Step đọc lỗi (error strategy, `reference/workflows.md` "When a step fails") → `update` `doc_duoc = loi`.
  - `pm_hoi_dap`: mở từ UI với `params: { du_an: string (id), noi_dung: string }`, chạy như người hỏi. `create` `cau_hoi` (`trang_thai = dang_tra_loi`) → `search` `tai_lieu` với `du_an eq input.du_an` và `doc_duoc eq san_sang` (tối đa 50, chỉ `tieu_de`, `tep`) → decision: không có bản ghi → `update` `tra_loi = "Dự án chưa có tài liệu nào đọc được."`, `trang_thai = xong`; có → Agent `tro_ly_tai_lieu` → `update` `tra_loi`, `nguon` (JSON), `trang_thai = xong`. Agent lỗi → `trang_thai = loi`, `tra_loi = "Không trả lời được, thử lại sau."`. End trả `cau_hoi_id`.
  - Agent `tro_ly_tai_lieu`: `outputSchema` `{ tra_loi: string, nguon: string[] }`; prompt gồm câu hỏi và, với mỗi tài liệu, `### <tieu_de>` rồi chữ của `tep` (`content(...)`); step đặt `settings.content_max_bytes` 32 MiB. Skill nêu luật: chỉ dùng tài liệu được đưa, trả lời tiếng Việt, `nguon` là tiêu đề các tài liệu đã dùng, không có thông tin thì nói "Tài liệu của dự án không nói về điều này." và `nguon: []`.

- [ ] **Step 1: Viết test hỏng** (graph): `pm_doc_tai_lieu` có trigger `created` trên `tai_lieu`, nhánh lỗi ghi `loi`. `pm_hoi_dap` có `inputSchema` `du_an`, `noi_dung`; nhánh không tài liệu ghi đúng câu ở trên và không đi qua step agent; filter search có cả `doc_duoc eq san_sang` (Review Focus 3, 4); prompt của step agent chứa `content(`.
- [ ] **Step 2:** `pnpm exec vitest run test/tai-lieu.test.mjs test/hoi-dap.test.mjs` → FAIL.
- [ ] **Step 3:** Viết agent, skill, hai workflow; thêm vào `agentflow.app.mjs`.
- [ ] **Step 4:** `pnpm build && pnpm test` → PASS; đối chiếu `reference/pitfalls.md` và `reference/agents-and-skills.md` (read_limit của agent phải có `read` trên `tai_lieu`).
- [ ] **Step 5: Commit** `app: doc tai lieu va hoi dap`.

### Task 6: UI module

Dùng skill `agentflow:agentflow-ui-module`.

**Files:**
- Create: `src/module/module.tsx` (thay của starter), `src/module/screens/TongQuan.tsx`, `src/module/screens/ChiTiet.tsx`, `src/module/screens/TienDo.tsx`, `src/module/screens/TaiLieu.tsx`, `src/module/screens/HoiDap.tsx`, `src/module/screens/HoatDong.tsx`, `src/module/screens/ThemDuAn.tsx`, `src/module/lib/tree.ts`, `src/module/lib/links.ts`, test tương ứng trong `test/ui/`
- Modify: `config/package-manifest.json` (`launcher`: một mục "Dự án" mở module)

**Interfaces:**
- Consumes: `shared/status-core.mjs` (`summarize`, `STATUSES`); entity `du_an`, `tai_lieu`, `cau_hoi`; workflow `pm_hoi_dap` (`params: { du_an, noi_dung }`).
- Produces:
  - `buildTree(statusJson: string): TreeNode[]`, `TreeNode = { id, name, status, level: "module"|"feature"|"function", links: string[], done, total, percent, children: TreeNode[] }`. JSON hỏng → `[]`.
  - `filterTree(nodes, statuses: Set<string>): TreeNode[]`: giữ nút khớp và tổ tiên của nó.
  - `githubLink(repo: string, link: string): string`: URL đầy đủ giữ nguyên; đường dẫn tương đối → `https://github.com/<repo>/blob/main/<path>` (giữ `#anchor`).
  - `parseCommits(json: string): Array<{ sha, title, author, at }>`: hỏng → `[]`.

- [ ] **Step 1: Viết test hỏng** cho `tree.ts` và `links.ts`: fixture Task 1 → module đầu `percent: 67`; module rỗng → `percent: 0` (Review Focus 5); `filterTree` lọc `todo` giữ cha; `githubLink("reflexify/agentflow-hrm", "docs/spec.md#m022")` → `https://github.com/reflexify/agentflow-hrm/blob/main/docs/spec.md#m022`; `buildTree("{")` → `[]`.
- [ ] **Step 2:** Chạy test → FAIL. **Step 3:** Viết `tree.ts`, `links.ts` → PASS.
- [ ] **Step 4: Test màn hình** (testing-library, `host` giả theo skill UI module):
  - Tổng quan: mỗi dự án một thẻ (`ten`, `phan_tram%`, `tag`, "đồng bộ … trước"); dự án chưa đồng bộ hiện "Chưa đồng bộ".
  - Tiến độ: hiện cây, ô lọc trạng thái, link GitHub, dòng "Đồng bộ lúc …"; không có nút sửa.
  - Tài liệu: danh sách lọc theo `loai`, trạng thái đọc, nút upload mở create form của `tai_lieu` với `du_an` điền sẵn.
  - Hỏi đáp: gửi câu hỏi → mở `pm_hoi_dap` với đúng `params`; hiện "Đang trả lời…" rồi câu trả lời và nguồn (bấm nguồn mở tài liệu cùng tiêu đề); lịch sử câu hỏi của dự án, mới nhất trước.
  - Hoạt động: commit từ `commits_json` có link `https://github.com/<repo>/commit/<sha>`, và tag.
  - Thêm dự án: chỉ hiện với người thuộc `admins`; form `ten`, `ma`, `repo`, `mo_ta` cùng hướng dẫn ngắn trỏ tới `docs/them-du-an.md`.
- [ ] **Step 5:** Viết các màn hình đến khi PASS; `pnpm typecheck`, `pnpm build` (in `ui: built`), `pnpm test` → PASS.
- [ ] **Step 6:** `pnpm demo` mở module với dữ liệu giả; tự xem cả 6 màn hình (sáng, tối, rộng 375px).
- [ ] **Step 7: Commit** `app: UI module portal`.

### Task 7: Script đồng bộ sandbox `pnpm sync:sandbox`

**Files:**
- Create: `projects.json`, `scripts/sync-sandbox.mjs`, `scripts/lib/github.mjs`, `scripts/lib/agentflow.mjs`, `test/sync-sandbox.test.mjs`
- Modify: `package.json` (script `sync:sandbox`)

**Interfaces:**
- Consumes: `buildPayload` (Task 1); workflow `pm_dong_bo` (Task 4); state sandbox `.agentflow/sandbox.json` của CLI (`readSandbox()`, `reference/sandbox-testing.md`).
- Produces:
  - `projects.json`: `[{ "ma": "hrm", "repo": "reflexify/agentflow-hrm" }, { "ma": "procurement", … }, { "ma": "pl", … }, { "ma": "xga", … }]`.
  - `readRepo(repo, { ref, exec }): Promise<{ status, tag: string|null, commits }>` trong `github.mjs`: gọi `gh api` (contents `docs/status.json`, giải base64 UTF-8; `commits?per_page=20`; `tags?per_page=1`); `exec` tiêm được để test. Không có `status.json` → ném `Error("<repo>: chưa có docs/status.json")`.
  - `startSync(payload, { url, cookie, fetch }): Promise<{ status: "completed"|"failed", runId }>` trong `agentflow.mjs`: tìm id workflow `pm_dong_bo` (`getAppObjects`), mở run, chờ run xong (theo `waitForRun` trong `reference/sandbox-testing.md`, tối đa 120 giây).
  - CLI: `pnpm sync:sandbox [--only hrm] [--ref <branch>]`; đăng nhập như người `dong_bo` (`POST <url>/api/v1/auth/sandbox-session`); in mỗi dự án một dòng `hrm: xong (62%)` hoặc `hrm: LỖI <lý do>`; exit 1 nếu có dự án lỗi. Không in token hay cookie.

- [ ] **Step 1: Viết test hỏng:** `readRepo` với `exec` giả trả base64 của chuỗi có dấu "Đơn từ" → giải đúng; thiếu file → ném đúng message; commit GitHub được đổi thành `{ sha, title (dòng đầu message), author, at }`. `startSync` với `fetch` giả: run `failed` → `{ status: "failed" }`; CLI exit 1 và in `xga: LỖI` khi một dự án thất bại (Review Focus 2). Không chuỗi nào chứa token xuất hiện trong stdout.
- [ ] **Step 2:** Chạy → FAIL. **Step 3:** Viết code. **Step 4:** Chạy → PASS.
- [ ] **Step 5: Commit** `scripts: dong bo sandbox tu GitHub`.

### Task 8: Plugin Claude Code với skill `agentflow-status`

Dùng skill `superpowers:writing-skills` khi viết skill.

**Files:**
- Create: `.claude-plugin/marketplace.json` (marketplace `agentflow-pm`, một plugin trỏ `./plugin`), `plugin/.claude-plugin/plugin.json` (`name: "agentflow-pm"`), `plugin/skills/agentflow-status/SKILL.md`, `plugin/skills/agentflow-status/reference/status-format.md`

**Interfaces:**
- Consumes: định dạng `status.json` (spec mục 5.1), `status-tool.mjs check` (Task 2, đã chép vào repo dự án ở `.github/status/status-tool.mjs`).
- Produces: skill `agentflow-status`. Description bắt đầu "Use when finishing a task, plan or feature in an AgentFlow app repo that has docs/status.json, before committing or opening a PR…". Thân skill nêu:
  - khi nào cập nhật;
  - cách tìm mục theo spec hoặc plan đang làm, đổi `status`, thêm mục mới với `id` ổn định;
  - không bao giờ đổi `id` của mục đã có, không xoá mục mà dùng `dropped`;
  - `tested` chỉ khi test đã chạy qua;
  - chạy `node .github/status/status-tool.mjs check docs/status.json` trước khi commit;
  - commit `status.json` cùng commit với code.

- [ ] **Step 1:** Viết skill theo quy trình test của `writing-skills` (chạy thử một subagent không có skill và có skill trên một repo mẫu có `status.json`, so sánh).
- [ ] **Step 2:** `claude plugin validate .` → không lỗi.
- [ ] **Step 3: Commit** `plugin: skill agentflow-status`.

### Task 9: Bộ file chép vào repo dự án và hướng dẫn

**Files:**
- Create: `templates/github/workflows/status.yml`, `templates/CLAUDE-status.md`, `docs/them-du-an.md`, `test/templates.test.mjs`

**Interfaces:**
- Consumes: `status-tool.mjs` (Task 2), workflow `pm_dong_bo` (Task 4).
- Produces: `status.yml` gồm hai job:
  - `check` (on `pull_request`): `node .github/status/status-tool.mjs check docs/status.json`. Nếu diff đổi `config/` hoặc `src/` mà không đổi `docs/status.json`, đăng **một** comment nhắc (không đăng lại nếu đã có comment cùng dấu `<!-- agentflow-status -->`), không fail.
  - `sync` (on `push` lên `main`): nếu thiếu `secrets.AGENTFLOW_URL` hoặc `secrets.AGENTFLOW_TOKEN` thì in "Chưa cấu hình portal, bỏ qua đồng bộ" và thành công. Nếu có: tạo payload bằng `status-tool.mjs payload` (20 commit, tag mới nhất), mở `pm_dong_bo`, chờ run xong, run `failed` thì fail. Token chỉ đi qua header.
  - `templates/CLAUDE-status.md`: đoạn chép vào `CLAUDE.md`: repo dùng `docs/status.json`; xong task, plan hay feature thì dùng skill `agentflow-status`; cài plugin bằng `/plugin marketplace add reflexify/agentflow-pm` rồi `/plugin install agentflow-pm@agentflow-pm`.
  - `docs/them-du-an.md`: các bước thêm dự án: tạo dự án trên portal (`ma` trùng `project`), chép 2 file vào `.github/`, thêm đoạn `CLAUDE.md`, tạo `docs/status.json`, và (ở tổ chức thật) thêm hai secret.

- [ ] **Step 1: Viết test hỏng:** parse `status.yml` (thư viện `yaml`): có job `check` trên `pull_request` và job `sync` trên `push` nhánh `main`; job `sync` có bước kiểm tra secret trước mọi bước gọi mạng; không bước nào đưa `AGENTFLOW_TOKEN` vào `run:` dưới dạng tham số dòng lệnh.
- [ ] **Step 2:** Chạy → FAIL. **Step 3:** Viết các file. **Step 4:** Chạy → PASS; nếu có `actionlint` thì `actionlint templates/github/workflows/status.yml` sạch.
- [ ] **Step 5: Commit** `templates: workflow status, doan CLAUDE.md, huong dan them du an`.

### Task 10: Đẩy repo lên GitHub, tạo `status.json` và PR cho 4 repo

Việc này ra ngoài máy (tạo repo, mở PR): hỏi lại PM một câu trước khi chạy Step 1.

**Files (trong từng repo dự án, mỗi repo một nhánh `chore/status-json` và một PR):**
- Create: `docs/status.json`, `.github/workflows/status.yml`, `.github/status/status-tool.mjs`
- Modify: `CLAUDE.md` (thêm đoạn từ `templates/CLAUDE-status.md`)

- [ ] **Step 1:** `gh repo create reflexify/agentflow-pm --private --source . --push`.
- [ ] **Step 2:** Với mỗi repo (`hrm`, `procurement`, `pl`, `xga`): clone vào scratchpad; đọc roadmap, spec, plan, test plan, progress và commit để soạn `docs/status.json`. Dùng cách chia module sẵn có của repo (HRM: `M00…M08` theo `docs/roadmap.md`; PL: theo spec và task `t11…t72`; XGA: theo plan ở `docs/superpowers/plans`; Procurement: theo `.superpowers/sdd/*/progress.md`). Trạng thái lấy theo bằng chứng: ô `[x]`, test plan đã chạy, commit đã merge. Chỗ không chắc để `in_progress` và liệt kê trong mô tả PR.
- [ ] **Step 3:** `node .github/status/status-tool.mjs check docs/status.json` → hợp lệ ở cả 4 repo.
- [ ] **Step 4:** Mở PR với mô tả gồm tóm tắt % từng module và danh sách chỗ cần PM xác nhận. Không merge; PM duyệt.
- [ ] **Step 5:** Ghi link 4 PR vào `docs/them-du-an.md` mục "Đã triển khai" và commit `docs: link PR status.json cua 4 repo`.

### Task 11: Deploy sandbox và chạy thử đầu cuối

Dùng skill `agentflow:agentflow-app-release`. Cần `AGENTFLOW_URL` và `AGENTFLOW_SANDBOX_KEY` trong `%USERPROFILE%\.agentflow\pm.env` (PM cung cấp; không ghi vào repo).

- [ ] **Step 1:** `pnpm sandbox:deploy` (`--ttl-days 30`) → cài xong; bật trigger `pm_doc_tai_lieu`.
- [ ] **Step 2:** Mở bằng `pnpm sandbox:open pm`, tạo 4 dự án theo `projects.json`.
- [ ] **Step 3:** `pnpm sync:sandbox --ref chore/status-json` → 4 dòng `xong (x%)`. Thử `projects.json` có `ma` chưa tạo trên portal → dòng `LỖI` và exit 1.
- [ ] **Step 4:** Upload 3–4 tài liệu thật của XGA (ví dụ `docs/spec_xga.md` xuất PDF, `docs/Cong_thuc_tinh_thoi_han_chap_hanh_an.docx`) và một PDF scan ảnh → các file đọc được thành "Sẵn sàng"; ghi lại file nào "Không đọc được".
- [ ] **Step 5:** Hỏi 5 câu trên XGA, 4 câu có đáp án trong tài liệu và 1 câu không có. Ghi câu hỏi, câu trả lời, nguồn vào `docs/sandbox/2026-12-thu-hoi-dap.md`. Câu không có đáp án phải nhận "Tài liệu của dự án không nói về điều này."
- [ ] **Step 6:** Xem cả 6 màn hình trên sandbox bằng người `pm` và `dev` (`dev` không thấy "Thêm dự án").
- [ ] **Step 7: Commit** `docs: ket qua chay thu sandbox` và báo PM: link sandbox, % của 4 dự án, chất lượng hỏi đáp, những gì cần quyết tiếp (ví dụ cài vào tổ chức thật).
