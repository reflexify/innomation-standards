# Bộ chuẩn làm việc cho dev: kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Biến repo này thành bộ chuẩn: một plugin Claude Code `innomation-dev` (lệnh, skill, hook, `core.md`, mẫu thư mục),
công cụ `media-sync` đẩy tài liệu lên SharePoint, phần nối beads với GitHub Issues, sổ tay dev và hướng dẫn PM; rồi thí điểm
trên một repo AgentFlow.

**Architecture:** Repo gốc là một marketplace Claude Code chứa một plugin ở `plugins/innomation-dev/`. Plugin có hai công cụ
dòng lệnh viết bằng Node, không phụ thuộc gói npm nào: `innomation` (dựng và kiểm chuẩn, git hook, phiên bản tài liệu, đồng
bộ beads) và `media-sync` (đăng nhập Microsoft, đẩy file qua Microsoft Graph). Lệnh slash và skill là file markdown, chỉ dặn
Claude gọi hai công cụ này, nên mọi logic có test nằm trong `lib/`. Hook đầu phiên ghi shim vào `~/.innomation/bin/` để git
hook và Claude gọi đúng bản plugin đang cài.

**Tech Stack:** Node ≥ 20 (ESM, `fetch` và `node:test` có sẵn), `git`, `gh`, beads `bd` 1.4.0, Microsoft Graph v1.0, Microsoft
identity platform v2.0 (device code và auth code với PKCE).

**Spec:** `docs/superpowers/specs/2026-12-16-chuan-lam-viec-dev-design.md`

## Global Constraints

- Node ≥ 20, file `.mjs`, **không thêm phụ thuộc npm** (plugin được Claude Code chép vào máy dev mà không chạy `npm install`;
  đăng nhập Microsoft tự viết bằng `fetch`, không dùng MSAL).
- Test bằng `node --test tests/`. Mọi lời gọi tiến trình ngoài (`git`, `gh`, `bd`) đi qua một `runner` truyền vào được; mọi
  lời gọi mạng đi qua một `fetch` truyền vào được. Test không gọi mạng thật hay `bd` thật.
- Máy dev là Windows; git hook và shim là script POSIX `sh` (git for Windows chạy bằng sh). Đường dẫn ghi lên SharePoint, vào
  file trạng thái và `docs/media.md` luôn dùng `/`.
- Chữ hiển thị cho người dùng viết tiếng Việt có dấu. Tên hàm và biến trong code viết tiếng Anh. Tên lệnh slash, skill, lệnh con
  và cờ của CLI viết tiếng Anh (`/new-project`, `task-tracking`, `innomation sync --message`).
- Bốn thư mục chuẩn: `docs/` (git + SharePoint), `trao-doi/` (chỉ SharePoint), `infra/` (git + SharePoint), `media/` (chỉ
  SharePoint).
- Đuôi file chặn khỏi git và luôn đẩy lên SharePoint, đúng thứ tự spec: `*.mp4 *.mov *.avi *.mkv *.png *.jpg *.jpeg *.gif *.webp
  *.heic *.docx *.doc *.xlsx *.xls *.pptx *.ppt *.pdf *.zip *.rar *.7z`.
- Thư mục bỏ qua: `.git`, `node_modules`, `dist`, `build`, `package`, `.venv`, `coverage`, cộng các dòng trong
  `media-sync.ignore` của repo.
- Giới hạn file: 10 MB (10 × 1024 × 1024 byte) cho pre-commit và cho quy tắc "file lớn git không theo dõi".
- Nhãn GitHub: `epic`, `task`, `bug`, `y-tuong`, `p0`, `p1`, `p2`, `p3`, `dang-lam`, `bi-chan`, `ha-tang`.
- Beads ghim bản `1.4.0`. Lên GitHub **luôn** `bd github sync --push-only`. `GITHUB_TOKEN` lấy bằng `gh auth token` và chỉ đặt
  trong biến môi trường của đúng lệnh đó, không ghi ra file nào.
- **Không bao giờ:** gửi yêu cầu `DELETE` tới Graph; dùng `--force` với `git push` hay `bd`; ghi token, khoá hay mật khẩu vào
  repo; in nội dung `.env`. Token Microsoft lưu ở `%APPDATA%\innomation\media-sync\token.json` (hoặc
  `~/.config/innomation/media-sync/token.json` ngoài Windows).
- Pre-push hook và hook đầu phiên **không bao giờ** trả mã lỗi khác 0 (không được làm kẹt git hay Claude).
- Commit theo dạng `phạm vi: nội dung ngắn`.

## Review Focus

1. **Tên file có dấu tiếng Việt, khoảng trắng, `#`, `%`** (ví dụ `trao-doi/Biên bản họp #3.docx`): đường dẫn Graph phải mã hoá
   từng đoạn bằng `encodeURIComponent`, ghép bằng `/`. Test ở Task 9.
2. **Mạng rớt giữa lúc tải file lớn:** lần chạy sau tiếp tục từ `nextExpectedRanges` của upload session, không tải lại từ đầu.
   Test ở Task 9 và Task 10.
3. **Dev chưa có quyền trên SharePoint (403) hoặc token hết hạn mà làm mới thất bại:** báo rõ "Bạn chưa có quyền ghi vào thư
   viện, nhờ PM cấp" hay "Chạy lại `media-sync login`", `push` trả mã 1, còn pre-push hook vẫn trả 0. Test ở Task 8 và Task 10.
4. **Repo chưa có remote (trước `/connect-repo`) hoặc chưa có `.innomation.json`:** `innomation sync` bỏ qua bước beads và GitHub
   kèm một dòng giải thích, không lỗi; `media-sync` báo thiếu cấu hình và chỉ cách sửa. Test ở Task 10 và Task 12.
5. **File tạm của Office (`~$bao-gia.docx`) và file khoá `*.tmp`:** không đẩy lên SharePoint. Test ở Task 3.

---

## Cấu trúc file

```
.claude-plugin/marketplace.json          marketplace "innomation" liệt kê plugin
package.json                             chỉ để chạy test (không có dependencies)
.gitignore                               node_modules/, package/, .agentflow/
plugins/innomation-dev/
  .claude-plugin/plugin.json
  core.md                                quy tắc cấu trúc: mọi lệnh và skill đọc file này
  config/chuan.json                      org, nhãn, SharePoint, bản beads, giới hạn file
  hooks/hooks.json                       SessionStart → innomation session-start
  commands/new-project.md create-repo.md connect-repo.md adopt-standard.md
  skills/task-tracking/SKILL.md
  skills/project-docs/SKILL.md
  templates/claude-chuan.md README.md gitignore dich-vu.md phien-ban.md media.md CODEOWNERS
  bin/innomation.mjs                     điểm vào CLI innomation (bảng lệnh con)
  bin/media-sync.mjs                     điểm vào CLI media-sync (bảng lệnh con)
  lib/config.mjs run.mjs claude-md.mjs gitignore.mjs scope.mjs hooks.mjs shims.mjs
  lib/scaffold.mjs check.mjs labels.mjs versions.mjs beads.mjs github-fixup.mjs
  lib/ms/auth.mjs graph.mjs state.mjs media-index.mjs sync.mjs
tests/                                   *.test.mjs, một file cho mỗi module lib
docs/ghi-chep/beads-thi-nghiem.md        kết quả thí nghiệm beads (Task 1)
docs/so-tay-dev.md  docs/huong-dan-pm.md  README.md  CHANGELOG.md
```

Hai file cấu hình:

- `plugins/innomation-dev/config/chuan.json` (bộ chuẩn, không bí mật):
  `{ "orgs": { "agentflow": "reflexify", "khac": "" }, "nhan": [{ "name", "color", "description" }],
  "sharepoint": { "tenantId": "", "clientId": "", "siteUrl": "", "thuVien": "Du-an", "dangNhapMacDinh": "device-code" },
  "beads": { "phienBan": "1.4.0" }, "gioiHanMB": 10, "duoiFile": [...], "boQua": [...] }`.
  Các ô `""` do PM điền ở Task 8 và Task 11.
- `.innomation.json` ở gốc mỗi repo dự án (lên git):
  `{ "khachHang": "tatc", "duAn": "xga", "loai": "agentflow" | "khac", "sharepoint": "Customer/TATC/XGA",
  "repo": "reflexify/agentflow-xga" | null, "haTang": ["<github login>", ...] }`.

---

### Task 1: Thí nghiệm beads với GitHub (làm tay, ghi kết quả)

Mục 6.1 và 6.3 của spec phụ thuộc vào những điều tài liệu beads không nói. Task này trả lời trước khi viết code ở Task 12.

**Files:**
- Create: `docs/ghi-chep/beads-thi-nghiem.md`

- [ ] **Step 1: Chuẩn bị.** `npm install -g @beads/bd@1.4.0`, rồi `bd --version` phải in `1.4.0`. Tạo một repo **cá nhân,
  private** tên `thu-beads` (không tạo trong org; hỏi PM trước nếu cần tạo trong org).
- [ ] **Step 2: Sổ beads mẫu.** Trong bản clone: `bd init`; tạo 1 epic `-p 1`, 2 việc con `--parent`, 1 bug `-p 0`, 1 việc
  nhãn `y-tuong` trạng thái `deferred`, 1 việc `--claim`, 1 việc `blocked`, 1 việc `closed`.
- [ ] **Step 3: Đẩy thử.** `GITHUB_TOKEN=$(gh auth token) bd github sync --push-only --dry-run`, rồi chạy thật không
  `--dry-run`. Ghi lại cho từng dòng của bảng mục 6.1: GitHub hiện ra sao (nhãn nào, đóng hay mở, assignee, có sub-issue không,
  nội dung có link về beads không). Ghi cách tra số issue GitHub từ một mã beads (trường nào trong `bd show <mã> --json`).
- [ ] **Step 4: Đồng bộ giữa hai bản clone.** Ghi lệnh chính xác để đặt nơi đồng bộ Dolt về chính repo GitHub (`sync.remote`
  trong `.beads/config.yaml` hay lệnh `bd dolt remote ...`), `bd dolt push`, rồi ở bản clone thứ hai `bd bootstrap` và
  `bd dolt pull`. Thử hai bản cùng `--claim` một việc rồi cùng push: ghi nguyên văn lỗi người push sau nhận được.
- [ ] **Step 5: Kiểm hành vi khi chưa có remote.** Trong một thư mục `git init` chưa có remote: `bd init`, tạo việc,
  `bd dolt push`. Ghi lỗi hay thông báo.
- [ ] **Step 6: Ghi `docs/ghi-chep/beads-thi-nghiem.md`** gồm: bảng mục 6.1 kèm cột "beads tự làm" và "plugin phải bổ sung";
  các lệnh của Step 4 và Step 5; nguyên văn các thông báo lỗi; cách tra số issue. Xoá repo `thu-beads` sau khi PM xem.
- [ ] **Step 7: Commit**

```bash
git add docs/ghi-chep/beads-thi-nghiem.md
git commit -m "docs: ghi ket qua thi nghiem beads voi GitHub"
```

### Task 2: Khung repo bộ chuẩn

**Files:**
- Create: `package.json`, `.gitignore`, `.claude-plugin/marketplace.json`, `plugins/innomation-dev/.claude-plugin/plugin.json`,
  `plugins/innomation-dev/config/chuan.json`, `plugins/innomation-dev/lib/config.mjs`, `plugins/innomation-dev/lib/run.mjs`
- Test: `tests/config.test.mjs`, `tests/plugin-structure.test.mjs`

**Interfaces:**
- Produces:
  - `loadStandard(): Standard` đọc `config/chuan.json` cạnh file `lib/` (dùng `import.meta.url`).
  - `loadProject(root: string): ProjectConfig | null`, `saveProject(root: string, cfg: ProjectConfig): void` cho `.innomation.json`
    (ghi JSON thụt 2 dấu cách, xuống dòng cuối file).
  - `run(cmd: string, args: string[], opts?: { cwd?, env?, input? }): { code: number, stdout: string, stderr: string }`,
    dùng `spawnSync`, `shell: true` chỉ khi `process.platform === 'win32'` và `cmd` là `bd` (npm cài `bd.cmd`); không bao giờ
    ném lỗi vì mã thoát khác 0.

- [ ] **Step 1: Gắn tag giữ bản portal** (mục 9 của spec): `git tag portal-agentflow-v1 feat/project-portal`. Không push.
- [ ] **Step 2: Viết test.** `tests/config.test.mjs`: `loadStandard()` trả `beads.phienBan === '1.4.0'`, `gioiHanMB === 10`,
  `duoiFile` đúng 21 phần tử theo Global Constraints, `nhan.map(n => n.name)` đúng 11 nhãn theo thứ tự Global Constraints;
  `saveProject` rồi `loadProject` trên thư mục tạm trả lại đúng object; `loadProject` trên thư mục không có file trả `null`.
  `tests/plugin-structure.test.mjs`: `marketplace.json` có plugin `innomation-dev` với `source: "./plugins/innomation-dev"`;
  `plugin.json` có `name` và `version`.
- [ ] **Step 3: Chạy `npm test`**, mong đợi FAIL vì chưa có file.
- [ ] **Step 4: Tạo các file.** `package.json`: `{"name":"innomation-chuan","private":true,"type":"module","scripts":{"test":"node --test tests/"},"engines":{"node":">=20"}}`.
  `.gitignore`: `node_modules/`, `package/`, `.agentflow/`. `marketplace.json`: tên `innomation`. Nhãn trong `chuan.json` kèm
  màu và mô tả tiếng Việt (ví dụ `y-tuong`: "Ý tưởng, để sau"). Viết `config.mjs`, `run.mjs`.
- [ ] **Step 5: Chạy `npm test`**, mong đợi PASS.
- [ ] **Step 6: Commit** `git commit -m "chuan: khung marketplace, plugin va cau hinh"`.

### Task 3: Chọn file đẩy lên SharePoint

**Files:**
- Create: `plugins/innomation-dev/lib/scope.mjs`
- Test: `tests/scope.test.mjs`

**Interfaces:**
- Consumes: `loadStandard()` (Task 2).
- Produces: `selectFiles(root: string, opts: { tracked: Set<string>, standard: Standard }): string[]`, trả đường dẫn tương đối
  dùng `/`, sắp xếp tăng dần. `tracked` là tập file git đang theo dõi (lấy bằng `git ls-files`, do nơi gọi truyền vào).

- [ ] **Step 1: Viết test** trên một cây thư mục tạm, mong đợi:
  - chọn `README.md`, mọi file dưới `docs/`, `trao-doi/`, `infra/`, `media/`;
  - chọn `src/assets/logo.png` (đuôi trong danh sách, ở ngoài bốn thư mục);
  - chọn `scratch/dump.bin` 11 MB không có trong `tracked`, nhưng không chọn khi có trong `tracked`;
  - không chọn `src/index.ts`, `node_modules/x/a.pdf`, `package/a.zip`, `dist/b.png`;
  - không chọn `trao-doi/~$bao-gia.docx` và `media/a.tmp`;
  - không chọn file trong thư mục khai ở `media-sync.ignore` (một dòng `tmp-video`);
  - `media/Biên bản họp #3.mp4` trả nguyên tên, dùng `/`.
- [ ] **Step 2: Chạy `node --test tests/scope.test.mjs`**, mong đợi FAIL.
- [ ] **Step 3: Viết `selectFiles`.** Duyệt đệ quy bằng `fs.readdirSync(..., { withFileTypes: true })`, bỏ qua thư mục trong
  `standard.boQua` và `media-sync.ignore` ở bất kỳ tầng nào.
- [ ] **Step 4: Chạy lại test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: chon file day len SharePoint"`.

### Task 4: `core.md`, mẫu thư mục, gộp `CLAUDE.md` và `.gitignore`

**Files:**
- Create: `plugins/innomation-dev/core.md`, `plugins/innomation-dev/templates/{claude-chuan.md,README.md,gitignore,dich-vu.md,phien-ban.md,media.md,CODEOWNERS}`,
  `plugins/innomation-dev/lib/claude-md.mjs`, `plugins/innomation-dev/lib/gitignore.mjs`
- Test: `tests/claude-md.test.mjs`, `tests/gitignore.test.mjs`, `tests/templates.test.mjs`

**Interfaces:**
- Produces:
  - `upsertStandardBlock(text: string, block: string): string`. Đoạn chuẩn nằm giữa `<!-- innomation:chuan:bat-dau -->` và
    `<!-- innomation:chuan:ket-thuc -->`; có rồi thì thay, chưa có thì chèn lên đầu file, giữ nguyên mọi dòng khác.
  - `mergeGitignore(existing: string, standardLines: string[], exceptions: { path: string, reason: string }[]): string`.
    Thêm khối `# --- innomation: chuan ---` chứa các dòng chuẩn còn thiếu (không lặp dòng đã có), rồi mỗi ngoại lệ thành
    `# ly do: <reason>` và `!<path>`. Chạy hai lần cho cùng kết quả (idempotent).

- [ ] **Step 1: Viết test.**
  - `upsertStandardBlock`: chèn vào file chưa có khối, nội dung cũ nằm sau khối; thay khối cũ bằng khối mới, phần dưới giữ
    nguyên từng byte; chạy hai lần như một lần.
  - `mergeGitignore`: giữ `node_modules/` có sẵn và không thêm lần nữa; thêm `trao-doi/`, `media/` và đủ 21 đuôi; thêm
    `!docs/img/logo.png` kèm dòng lý do; idempotent.
  - `templates.test.mjs`: `templates/gitignore` chứa `trao-doi/`, `media/` và đủ 21 đuôi; `core.md` nhắc đủ bốn thư mục và
    cả 11 nhãn; `templates/claude-chuan.md` nhắc `task-tracking`, `project-docs` và `core.md`.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết hai hàm và các mẫu.**
  - `core.md` chép từ spec mục 5, 6.1, 7.1, 7.4: cây thư mục với cột git/SharePoint, quy tắc đặt tên trên máy và trên
    SharePoint, bảng quy ước trường beads và GitHub, định dạng sổ phiên bản. Đây là nơi duy nhất ghi các quy tắc này; skill và
    lệnh dẫn tới nó.
  - `claude-chuan.md`: 10–15 dòng, nằm giữa hai dấu mốc trên, dặn Claude: đọc `core.md` của plugin; dùng skill `task-tracking`
    cho mọi task; dùng `project-docs` trước khi thêm file và trước mỗi lần push; không đưa mật khẩu vào `infra/`.
  - `README.md` mẫu có chỗ điền: dự án, khách hàng, người phụ trách, hai người xử lý hạ tầng, link SharePoint.
  - `dich-vu.md` mẫu: mỗi service một mục với các trường tên, mô tả, protocol, port, domain, gọi vào từ đâu, gọi ra đâu, phụ
    thuộc, chi tiết.
  - `phien-ban.md` và `media.md`: tiêu đề cùng hàng đầu bảng, đúng định dạng ở Task 7 và Task 10.
  - `CODEOWNERS`: một dòng `/infra/ {{HA_TANG}}`.
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: core.md, mau thu muc, gop CLAUDE.md va .gitignore"`.

### Task 5: Git hook và shim

**Files:**
- Create: `plugins/innomation-dev/lib/hooks.mjs`, `plugins/innomation-dev/lib/shims.mjs`
- Test: `tests/hooks.test.mjs`, `tests/shims.test.mjs`

**Interfaces:**
- Consumes: `run` (Task 2).
- Produces:
  - `writeShims(pluginRoot: string, home: string): void` ghi `<home>/.innomation/bin/innomation` và
    `<home>/.innomation/bin/media-sync`, mỗi file là `#!/bin/sh` rồi `exec node "<pluginRoot>/bin/<ten>.mjs" "$@"`, đường dẫn
    dùng `/`. Ghi đè mỗi lần gọi (bản plugin mới sẽ đổi đường dẫn).
  - `installGitHooks(root: string): void` ghi `.git/hooks/pre-commit` và `.git/hooks/pre-push`. Mỗi hook gọi
    `"$HOME/.innomation/bin/innomation" hook <ten>`; shim không có thì in một dòng nhắc mở Claude Code một lần rồi `exit 0`.
    Hook đã có mà không phải của mình thì đổi tên thành `<ten>.truoc-innomation` và gọi lại nó trước.
  - `preCommitCheck(root: string, { runner, limitBytes }): { ok: boolean, tooBig: { path: string, size: number }[] }`, xét các
    file đang staged (`git diff --cached --name-only --diff-filter=AM`).
  - `prePushCheck(root, { runner }): string`, chạy `media-sync status --short` và trả lời nhắc (chuỗi rỗng nếu không còn gì).
    Không bao giờ ném lỗi.

- [ ] **Step 1: Viết test.** Shim chứa đúng đường dẫn và dùng `/`; gọi `writeShims` lần hai với root khác thì ghi đè.
  `installGitHooks` giữ hook cũ dưới tên `.truoc-innomation`. `preCommitCheck` với runner giả liệt kê một file 11 MB và một file
  1 KB thì trả `ok: false`, `tooBig` đúng một phần tử. `prePushCheck` với runner trả mã 1 vẫn trả về chuỗi, không ném lỗi.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết hai module.** Lời nhắc của pre-commit: "File lớn hơn 10 MB không được lên git: <path> (<MB> MB). Chuyển
  vào media/ hoặc trao-doi/ để đẩy lên SharePoint."
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: git hook chan file lon va shim goi plugin"`.

### Task 6: CLI `innomation`: dựng dự án, kiểm chuẩn, tạo nhãn

**Files:**
- Create: `plugins/innomation-dev/bin/innomation.mjs`, `plugins/innomation-dev/lib/scaffold.mjs`,
  `plugins/innomation-dev/lib/check.mjs`, `plugins/innomation-dev/lib/labels.mjs`
- Test: `tests/scaffold.test.mjs`, `tests/check.test.mjs`, `tests/labels.test.mjs`, `tests/cli.test.mjs`

**Interfaces:**
- Consumes: Task 2 đến Task 5.
- Produces:
  - `scaffold(root: string, answers: { khachHang, duAn, loai, sharepoint, haTang: string[] }, { runner, onlyMissing: boolean }): { created: string[], skipped: string[] }`.
    Tạo `docs/`, `trao-doi/`, `infra/dich-vu.md`, `media/`, `README.md`, `docs/phien-ban.md` (phiên bản 1), `docs/media.md`,
    `.github/CODEOWNERS` (khi `haTang` có người), `.innomation.json`; gộp `CLAUDE.md` và `.gitignore`; `git init` nếu chưa có
    `.git`; `bd init` nếu chưa có `.beads/`; cài git hook. `onlyMissing` thì không ghi đè file đã có (dùng cho `/adopt-standard`).
    Với dự án AgentFlow, nơi gọi chạy `agentflow-app init` trước; `scaffold` không gọi SDK.
  - `trackedBinaries(root, { runner, standard }): { path: string, size: number }[]`: file git đang theo dõi có đuôi trong
    danh sách, để `/adopt-standard` đưa vào ngoại lệ.
  - `checkProject(root: string, { runner }): { ok: boolean, items: { id: string, ok: boolean, detail: string }[] }` với các
    `id` cố định: `thu-muc`, `claude-md`, `gitignore`, `innomation-json`, `phien-ban`, `media-md`, `dich-vu`, `codeowners`,
    `git-hook`, `beads`, `file-lon-trong-git`.
  - `ensureLabels(repo: string, labels: Label[], { runner }): { created: string[], updated: string[] }` dùng
    `gh label create <name> --color <c> --description <d> --force -R <repo>` (`--force` của `gh label` chỉ cập nhật nhãn đã
    có, không liên quan tới push).
  - Lệnh con CLI: `init --customer --project --type --sharepoint --infra-owners <a,b> [--fill-missing]`, `check [--json]`,
    `labels <owner/repo>`, cộng các lệnh con của Task 7 và Task 12. Bảng lệnh con export dưới tên `COMMANDS` để test cấu trúc ở
    Task 13 đối chiếu.

- [ ] **Step 1: Viết test.** `scaffold` trên thư mục tạm (runner giả ghi lại lời gọi) tạo đủ file trên, `.innomation.json` đúng
  `answers`, runner nhận `git init` và `bd init`; chạy lần hai với `onlyMissing` thì `created` rỗng và `README.md` đã sửa tay
  giữ nguyên. `checkProject` trên thư mục vừa dựng trả `ok: true`; xoá `infra/dich-vu.md` thì item `dich-vu` thành `ok: false`.
  `ensureLabels` gọi `gh label create` 11 lần với `-R`. `cli.test.mjs`: `node bin/innomation.mjs check --json` trên thư mục
  vừa dựng in JSON có `ok: true`; lệnh con lạ in hướng dẫn và trả mã 2.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết code.** Dispatcher là một object `{ 'init': fn, ... }`, tự đọc cờ bằng `util.parseArgs`.
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: CLI innomation dung du an, kiem chuan, tao nhan"`.

### Task 7: Phiên bản tài liệu

**Files:**
- Create: `plugins/innomation-dev/lib/versions.mjs`
- Modify: `plugins/innomation-dev/bin/innomation.mjs` (lệnh con `version`)
- Test: `tests/versions.test.mjs`

**Interfaces:**
- Produces:
  - `bumpVersion(root: string, { files: string[], description: string, date: string }): number` thêm một dòng vào bảng của
    `docs/phien-ban.md` và trả số mới. Với mỗi file `.md` trong `files`, đặt dòng `Phiên bản: N` ngay dưới tiêu đề `#` đầu tiên
    (thay dòng cũ nếu có; không có tiêu đề thì đặt ở dòng 1).
  - `markProduction(root: string, { tag?: string }): number` dời chữ `production` (kèm `(<tag>)` nếu có) sang dòng phiên bản mới
    nhất, xoá ở các dòng khác.
  - Lệnh con: `version bump --message <text> --file <a> --file <b>` và `version production [--tag <t>]`.
- Định dạng `docs/phien-ban.md`:

```markdown
# Sổ phiên bản tài liệu

| Phiên bản | Ngày | File đổi | Mô tả | Production |
|---|---|---|---|---|
| 1 | 2026-12-18 | (khởi tạo) | Bắt đầu theo chuẩn |  |
```

- [ ] **Step 1: Viết test.** Tăng từ 1 lên 2 với hai file, một `.md` có tiêu đề và một `.docx`: bảng có dòng 2, file `.md` có
  `Phiên bản: 2` ở dòng thứ hai, file `.docx` không bị đụng. Tăng lần nữa thì dòng `Phiên bản:` được thay, không thêm dòng mới.
  `markProduction({ tag: 'v1.2.0' })` chỉ dòng mới nhất có `production (v1.2.0)`. Mô tả có ký tự `|` được thoát thành `\|`.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết code.**
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: so phien ban tai lieu"`.

### Task 8: `media-sync` đăng nhập Microsoft, và PM đăng ký ứng dụng

**Files:**
- Create: `plugins/innomation-dev/lib/ms/auth.mjs`, `docs/huong-dan-pm.md` (phần 1: ứng dụng Entra)
- Test: `tests/ms-auth.test.mjs`

**Interfaces:**
- Consumes: `loadStandard()` (lấy `sharepoint.tenantId`, `clientId`, `dangNhapMacDinh`).
- Produces:
  - `tokenPath(env = process.env, platform = process.platform): string` theo Global Constraints.
  - `deviceCodeLogin({ fetch, tenantId, clientId, print, sleep }): Promise<TokenSet>`. Gọi
    `POST https://login.microsoftonline.com/<tenant>/oauth2/v2.0/devicecode`, in `message` cho dev, hỏi lại
    `/oauth2/v2.0/token` với `grant_type=urn:ietf:params:oauth:grant-type:device_code` theo `interval`; `authorization_pending`
    thì chờ tiếp, `slow_down` thì cộng 5 giây, `expired_token` thì báo hết giờ.
  - `browserLogin({ fetch, tenantId, clientId, openUrl, listen }): Promise<TokenSet>`: auth code với PKCE (S256), redirect
    `http://localhost:<cổng ngẫu nhiên>`, máy chủ `node:http` một lần nhận `code`.
  - `getAccessToken({ fetch, tenantId, clientId, now }): Promise<string>`: đọc `tokenPath()`, làm mới bằng `refresh_token` khi
    còn dưới 5 phút; lỗi làm mới thì ném `NotLoggedInError` với lời "Chạy lại: media-sync login".
  - Scope: `https://graph.microsoft.com/Sites.ReadWrite.All offline_access User.Read`. Sau khi đăng nhập, gọi
    `GET /v1.0/me` và lưu `displayName` vào file token để ghi tên người đẩy.
  - Lỗi `AADSTS53003` hay `AADSTS50199` khi xin mã thiết bị: ném lỗi có lời "Tổ chức đang chặn đăng nhập bằng mã thiết bị.
    Chạy: media-sync login --browser".

- [ ] **Step 1: Viết test** với `fetch` giả: luồng device code qua hai lần `authorization_pending` rồi ra token, file token được
  ghi đúng `tokenPath()` và có `displayName`; `slow_down` làm khoảng chờ tăng 5 giây (`sleep` giả ghi lại); lỗi `AADSTS53003`
  ra đúng lời gợi ý `--browser`; `getAccessToken` làm mới khi token còn 4 phút và không làm mới khi còn 10 phút; làm mới thất
  bại ném `NotLoggedInError`; `tokenPath` trên `win32` nằm dưới `APPDATA`, không nằm dưới thư mục repo.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết `auth.mjs`.**
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Viết `docs/huong-dan-pm.md` phần 1**: đăng ký ứng dụng Entra loại public client (Mobile and desktop, redirect
  `http://localhost`, bật "Allow public client flows"), quyền delegated `Sites.ReadWrite.All`, `User.Read` và admin consent;
  điền `tenantId`, `clientId`, `siteUrl` vào `config/chuan.json`; kiểm Conditional Access xem có chặn device code không, rồi
  đặt `dangNhapMacDinh` là `device-code` hoặc `browser`.
- [ ] **Step 6 (PM làm):** đăng ký ứng dụng theo phần 1, điền `chuan.json`, chạy thử
  `node plugins/innomation-dev/bin/media-sync.mjs login` sau khi xong Task 10. Ghi kết quả device code vào `huong-dan-pm.md`.
- [ ] **Step 7: Commit** `git commit -m "media-sync: dang nhap Microsoft va huong dan PM dang ky ung dung"`.

### Task 9: `media-sync` gọi Microsoft Graph

**Files:**
- Create: `plugins/innomation-dev/lib/ms/graph.mjs`
- Test: `tests/ms-graph.test.mjs`

**Interfaces:**
- Consumes: `getAccessToken` (Task 8), truyền vào dưới dạng `getToken: () => Promise<string>`.
- Produces: `createGraph({ fetch, getToken, siteUrl, libraryName })` trả object:
  - `driveId(): Promise<string>`: `GET /v1.0/sites/<host>:/<path-của-site>` rồi `GET /sites/<id>/drives`, lấy drive có
    `name === libraryName`; không có thì ném lỗi nêu tên thư viện.
  - `encodePath(p: string): string`: mỗi đoạn `encodeURIComponent`, ghép bằng `/`.
  - `ensureFolder(path: string): Promise<{ id, webUrl }>`: tạo từng tầng bằng
    `POST /drives/<d>/root:/<cha>:/children` với `{ name, folder: {}, "@microsoft.graph.conflictBehavior": "fail" }`, mã 409
    coi như đã có.
  - `listChildren(path: string): Promise<{ name, folder: boolean }[]>`.
  - `upload(localPath, remotePath, { size, resume?: { uploadUrl } , onSession }): Promise<{ webUrl, id }>`. File ≤ 4 MiB:
    `PUT /drives/<d>/root:/<path>:/content`. Lớn hơn: `POST .../createUploadSession` với
    `{ item: { "@microsoft.graph.conflictBehavior": "replace" } }`, gửi từng khúc 10 485 760 byte (bội của 320 KiB) với
    `Content-Range`; `onSession({ uploadUrl, expirationDateTime })` để lưu tiến độ. Có `resume` thì `GET uploadUrl` lấy
    `nextExpectedRanges` và gửi tiếp từ đó.
  - `copyFolder(fromPath, toParentPath, newName): Promise<void>`: `POST /drives/<d>/items/<id>/copy`, chờ theo header
    `Location` tới khi `completed`.
  - Mã 403 ném `ForbiddenError` với lời "Bạn chưa có quyền ghi vào thư viện <tên>. Nhờ PM cấp quyền."

- [ ] **Step 1: Viết test** với `fetch` giả ghi lại mọi yêu cầu: `encodePath('trao-doi/Biên bản họp #3.docx')` ra
  `trao-doi/Bi%C3%AAn%20b%E1%BA%A3n%20h%E1%BB%8Dp%20%233.docx`; file 3 MiB đi một `PUT`; file 25 MiB đi 3 khúc với
  `Content-Range` đúng (`bytes 0-10485759/26214400`, ...); `resume` với `nextExpectedRanges: ["10485760-"]` chỉ gửi khúc 2 và 3;
  `ensureFolder('Customer/TATC/XGA/docs')` coi 409 là có; 403 ném `ForbiddenError`; sau toàn bộ test, không yêu cầu nào có
  method `DELETE`.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết `graph.mjs`.**
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "media-sync: goi Microsoft Graph, tai file lon theo khuc"`.

### Task 10: `media-sync` trạng thái, danh mục và các lệnh

**Files:**
- Create: `plugins/innomation-dev/lib/ms/state.mjs`, `plugins/innomation-dev/lib/ms/media-index.mjs`,
  `plugins/innomation-dev/lib/ms/sync.mjs`, `plugins/innomation-dev/bin/media-sync.mjs`
- Test: `tests/ms-state.test.mjs`, `tests/ms-media-index.test.mjs`, `tests/ms-sync.test.mjs`

**Interfaces:**
- Consumes: `selectFiles` (Task 3), `loadProject`, `loadStandard` (Task 2), `createGraph` (Task 9), `getAccessToken`,
  `deviceCodeLogin`, `browserLogin` (Task 8).
- Produces:
  - Trạng thái ở `.git/innomation/media-sync.json` (theo máy, không lên git):
    `{ "<path>": { size, mtimeMs, sha1, webUrl, uploadedAt, uploadedBy, session?: { uploadUrl, expirationDateTime } } }`.
    `isChanged(entry, stat, sha1Of: () => string): boolean`: khác `size` là đổi; cùng `size` mà khác `mtimeMs` thì so `sha1`.
  - `mergeMediaIndex(existing: string, updates: { path, size, uploadedAt, uploadedBy, webUrl }[], folderUrl: string): string`.
    Giữ các dòng của người khác, thay dòng trùng `path`, sắp theo `path`. Định dạng:

```markdown
# Danh mục file trên SharePoint

<!-- media-sync ghi tự động, không sửa tay -->
Thư mục SharePoint: [Customer/TATC/XGA](<webUrl>)

| Đường dẫn | Kích thước | Ngày đẩy | Người đẩy | Link |
|---|---|---|---|---|
| media/demo/buoi-1.mp4 | 120,5 MB | 2026-12-20 | Nguyễn Văn A | [mở](<webUrl>) |
```

  - `status(root, deps): { pending: string[] }` và `push(root, deps): { uploaded: string[], failed: { path, error }[] }`.
    `push` gọi `ensureFolder` cho thư mục cha, lưu `session` khi tải dở, xoá `session` khi xong, rồi cập nhật `docs/media.md`.
    `push` không tự commit (việc đó của `sync`, Task 12).
  - Lệnh con: `login [--browser]`, `status [--short]`, `push`, `ls <path>` (liệt kê thư mục con trên SharePoint để
    `/new-project` gợi ý mã khách hàng), `mkdir <path>` (tạo thư mục dự án cùng `docs`, `trao-doi`, `infra`, `media`;
    dùng cho `/create-repo`), `snapshot <version>` (chỉ khi `sharepoint` bắt đầu bằng `Product/`, còn lại báo lỗi; gọi
    `copyFolder` sang `Product/<san-pham>/<phien-ban>`).
  - Mã thoát: 0 khi xong; 1 khi có file lỗi, chưa đăng nhập hay thiếu quyền; 2 khi sai cú pháp hoặc thiếu `.innomation.json`
    (lời nhắc: "Repo chưa có .innomation.json. Chạy /new-project hoặc /adopt-standard.").

- [ ] **Step 1: Viết test.** `isChanged` theo ba trường hợp trên. `mergeMediaIndex` giữ dòng của người khác và thay dòng trùng;
  kích thước in kiểu Việt (`120,5 MB`). `push` với graph giả: hai file mới được tải, `docs/media.md` có hai dòng, trạng thái ghi
  `sha1`; graph giả ném lỗi mạng giữa khúc 2 thì trạng thái còn `session`, lần `push` sau truyền `resume` và xong; graph giả ném
  `ForbiddenError` thì `failed` có lời nhờ PM cấp quyền và mã thoát 1. `status --short` trên repo không có `.innomation.json` in
  lời nhắc và trả 2. `snapshot` với `sharepoint: "Customer/TATC/XGA"` trả lỗi.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết ba module và CLI.**
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Kiểm trên SharePoint thật** (sau khi PM xong Task 8 Step 6): trong một repo thử có `.innomation.json` trỏ
  `Customer/INNOMATION/thu-media-sync`, chạy `login`, `mkdir`, đặt một file 30 MB vào `media/`, `push`; ngắt mạng giữa
  chừng rồi `push` lại. Mong đợi: file có trên SharePoint với tên người đẩy đúng, `docs/media.md` có link mở được, lần hai tải
  tiếp chứ không tải lại.
- [ ] **Step 6: Commit** `git commit -m "media-sync: trang thai, danh muc media.md va cac lenh"`.

### Task 11: Phần còn lại của hướng dẫn PM và thư viện SharePoint

**Files:**
- Modify: `docs/huong-dan-pm.md` (phần 2 trở đi)

- [ ] **Step 1: Viết phần 2–5** của `huong-dan-pm.md`:
  2. Tạo thư viện "Du-an" với cây của spec mục 7.1 (Customer: TATC/XGA, TATC/TTHC, SKHCN, LOF, TERABOX, INNOMATION; Product:
     Agentflow/v3.0, RPA); bật version history.
  3. Quyền: nhóm dev Contribute trên cả thư viện; tạo nhóm hạ tầng; với mỗi `infra/` thì dừng kế thừa quyền và chỉ để nhóm dự
     án cùng nhóm hạ tầng (từng bước trên giao diện SharePoint).
  4. Người ngoài nhóm dev (Tuấn, Linh trên `Customer/LOF`): quyền Read trên thư mục khách hàng, cộng link "Request files".
  5. Điền `orgs.khac` trong `chuan.json`; đẩy repo này lên GitHub thành repo private của org do PM chọn; cách cài plugin:
     `/plugin marketplace add <org>/<repo>` rồi `/plugin install innomation-dev@innomation`.
- [ ] **Step 2 (PM làm):** làm theo phần 2–4 trên SharePoint thật. Đẩy repo lên GitHub ở bước 5 chỉ khi PM đồng ý.
- [ ] **Step 3: Commit** `git commit -m "docs: huong dan PM tao thu vien SharePoint va cap quyen"`.

### Task 12: Nối beads với GitHub

**Files:**
- Create: `plugins/innomation-dev/lib/beads.mjs`, `plugins/innomation-dev/lib/github-fixup.mjs`
- Modify: `plugins/innomation-dev/bin/innomation.mjs` (lệnh con `sync`, `session-start`, `import-issues`, `hook`)
- Test: `tests/beads.test.mjs`, `tests/github-fixup.test.mjs`

**Interfaces:**
- Consumes: kết quả Task 1 (`docs/ghi-chep/beads-thi-nghiem.md`: lệnh đặt nơi đồng bộ, trường tra số issue, phần plugin phải
  bổ sung), `run`, `writeShims`, `bumpVersion`, `push` của media-sync, `loadProject`.
- Produces:
  - `githubEnv({ runner }): Record<string,string>`: `{ ...process.env, GITHUB_TOKEN: <gh auth token> }`, chỉ dùng cho một
    lời gọi.
  - `syncAll(root, { runner, mediaPush, description?, today }): { steps: { name, ok, detail }[], exitCode: number }`, theo thứ
    tự:
    1. `phien-ban`: file đổi = `git diff --name-only @{upstream}..HEAD -- docs infra README.md` (chưa có upstream thì mọi file
       đang theo dõi trong đó), cộng file `trao-doi/` mà `media-sync status` báo chưa đẩy, trừ `docs/phien-ban.md` và
       `docs/media.md`. Có file đổi mà không có `description` thì dừng với mã 2 và lời "Cần --message để ghi phiên bản tài liệu".
    2. `media-sync`: gọi `mediaPush`; lỗi thì ghi bước lỗi và đi tiếp.
    3. `commit`: nếu `docs/phien-ban.md`, `docs/media.md` hay các dòng `Phiên bản:` vừa đổi thì
       `git commit -m "docs: phien ban tai lieu <N> va danh muc media"`.
    4. `beads`: chỉ khi có remote `origin` và có `.beads/`: `bd dolt push`; lỗi thì dừng phần beads, ghi nguyên văn lỗi và lời
       "Dữ liệu beads trên GitHub đã có thay đổi của người khác. Chạy bd dolt pull rồi thử lại; không push đè." Không có
       remote thì ghi "Chưa có repo chính thức, bỏ qua đồng bộ beads".
    5. `github`: `bd github sync --push-only` với `githubEnv`, rồi `fixupGithub`.
    `exitCode` là 0 khi mọi bước xong, 1 khi có bước lỗi, 2 khi thiếu `description`.
  - `fixupGithub(root, { runner, env }): { changed: number }`: làm những gì Task 1 ghi là "plugin phải bổ sung" (gắn nhãn theo
    bảng mục 6.1, nối sub-issue bằng `gh api graphql` với mutation `addSubIssue`). Beads đã tự làm đủ thì hàm không làm gì.
  - `sessionStart(root, { runner, pluginRoot, home }): string`: `writeShims`; có `.beads/` và remote thì `bd dolt pull` (lỗi chỉ
    ghi một dòng cảnh báo); trả về stdout của `bd prime` để hook đưa vào ngữ cảnh. Không có `.beads/` thì trả chuỗi rỗng.
  - `importIssues(sourceRepo, root, { runner }): { created: number }`: `gh issue list -R <src> --state all --json ...`, mỗi issue
    thành một việc trong beads (giữ tiêu đề, nội dung, loại và ưu tiên suy từ nhãn, `closed` nếu đã đóng) kèm dòng
    "Chuyển từ <url>"; sau khi đẩy lên repo chính thức thì comment link mới lên issue cũ bằng `gh issue comment`.
  - Lệnh con: `sync [--message <text>]`, `session-start`, `import-issues <owner/repo>`, `hook pre-commit|pre-push`.

- [ ] **Step 1: Viết test** với runner giả ghi lại mọi lời gọi:
  - `syncAll` có remote: thứ tự lời gọi đúng 5 bước trên; mọi lời gọi `bd github sync` có `--push-only`; không lời gọi nào chứa
    `--force`; `GITHUB_TOKEN` chỉ có trong `env` của lời gọi `bd github sync` và `gh` của fixup, không có trong lời gọi `git`.
  - `syncAll` không có remote: không gọi `bd dolt push`, bước `beads` có lời "Chưa có repo chính thức".
  - `bd dolt push` trả mã 1: không gọi `bd github sync`, `exitCode` 1, có lời "không push đè".
  - Có file `docs/` đổi mà không có `description`: `exitCode` 2, không gọi `mediaPush`.
  - `sessionStart` khi `bd dolt pull` lỗi vẫn trả về output của `bd prime`.
  - `fixupGithub`: viết theo bảng của Task 1; ví dụ nếu beads không gắn nhãn ưu tiên thì issue của việc `-p 0` được gọi
    `gh issue edit <n> --add-label p0`.
  - `importIssues` với `gh` giả trả 2 issue (một đóng, nhãn `bug`) tạo 2 việc với đúng trạng thái và loại.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết hai module và lệnh con.**
- [ ] **Step 4: Chạy test**, mong đợi PASS.
- [ ] **Step 5: Commit** `git commit -m "chuan: dong bo beads, GitHub va SharePoint truoc khi push"`.

### Task 13: Lệnh slash, skill và hook của plugin

**Files:**
- Create: `plugins/innomation-dev/commands/{new-project,create-repo,connect-repo,adopt-standard}.md`,
  `plugins/innomation-dev/skills/task-tracking/SKILL.md`, `plugins/innomation-dev/skills/project-docs/SKILL.md`,
  `plugins/innomation-dev/hooks/hooks.json`
- Modify: `tests/plugin-structure.test.mjs`

**Interfaces:**
- Consumes: lệnh con trong `COMMANDS` của hai CLI (Task 6, 7, 10, 12). Lệnh và skill gọi CLI qua
  `node "${CLAUDE_PLUGIN_ROOT}/bin/<cli>.mjs"`; skill (không có biến đó) gọi qua shim `"$HOME/.innomation/bin/<cli>"`.
- Produces: `hooks.json` = `{"hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"node \"${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs\" session-start"}]}]}}`.

- [ ] **Step 1: Mở rộng test cấu trúc:** mỗi file `commands/*.md` có frontmatter `description`; mỗi `SKILL.md` có `name` và
  `description`; mọi chuỗi dạng `innomation <lenh>` hay `media-sync <lenh>` xuất hiện trong lệnh và skill đều có trong `COMMANDS`
  tương ứng; `hooks.json` gọi `session-start`.
- [ ] **Step 2: Chạy test**, mong đợi FAIL.
- [ ] **Step 3: Viết bốn lệnh và hai skill.** Mỗi file dẫn tới `core.md` thay vì chép lại quy tắc. Nội dung theo spec:
  - `/new-project`: hỏi khách hàng (gợi ý từ `media-sync ls Customer`, cho xem mã gần giống trước khi thêm mã mới), dự án, loại,
    nhánh SharePoint (Customer, Product; dự án nội bộ ở `Customer/INNOMATION` hoặc `Customer/TERABOX`), người hạ tầng; dự án
    AgentFlow thì `agentflow-app init` trước; tạo `C:\Projects\<khach-hang>\<du-an>\`; `innomation init`; in tin nhắn
    xin PM tạo repo (tên `<khach-hang>-<du-an>`, org theo loại, topic `kh-<khach-hang>` và `innomation-du-an`).
  - `/create-repo` (PM): `gh repo create <org>/<ten> --private`, `gh repo edit --add-topic`, `innomation labels`, thêm collaborator,
    `media-sync mkdir`, nhắc PM tách quyền `infra/` theo `huong-dan-pm.md`. Repo đã có thì chỉ bổ sung phần thiếu.
    Không ghi file nào vào repo (để `CODEOWNERS` đi cùng lần push đầu của dev, tránh lệch lịch sử).
  - `/connect-repo`: `git remote add origin`, `git push -u origin`, đặt nơi đồng bộ beads theo Task 1, `innomation sync`, ghi
    số issue vào file plan.
  - `/adopt-standard [--check]`: `innomation check --json`, trình bày từng mục; `--check` thì dừng ở đây. Còn lại: tạo
    nhánh `chore/adopt-standard`, `innomation init --fill-missing`, ngoại lệ `.gitignore` cho file nhị phân đang trong git (lý do
    "đã có trong git, demo và test đọc trực tiếp"), không dời tài liệu cũ, không đụng `config/`, `package/`, `src/`, `e2e/`;
    issue trên repo cá nhân thì `innomation import-issues`; tạo task từ hiện trạng (đọc code và tài liệu, PM duyệt danh sách rồi
    mới tạo); commit, push, `gh pr create`. Không merge.
  - `task-tracking`: bảng hành vi của spec mục 6.2 bằng lệnh `bd`; trước mỗi lần git push chạy
    `innomation sync --message "<mô tả ngắn thay đổi tài liệu>"`; lỗi gộp beads thì dừng và báo dev; plan xong thì ghi
    "Đã xong ngày …, epic #…" lên đầu file plan.
  - `project-docs`: file nào vào thư mục nào (dẫn `core.md`), file nặng và file gửi khách không lên git, tên file gửi khách có
    `-v<N>`, "đánh dấu production" thì `innomation version production`.
- [ ] **Step 4: Chạy `npm test`**, mong đợi PASS.
- [ ] **Step 5: Thử trong Claude Code:** `claude --plugin-dir plugins/innomation-dev` trong một thư mục trống, chạy
  `/new-project` cho `innomation/thu-chuan`, rồi `/adopt-standard --check`. Mong đợi: thư mục đủ chuẩn, báo cáo toàn `ok`, phiên
  mới có ngữ cảnh từ `bd prime`.
- [ ] **Step 6: Commit** `git commit -m "chuan: lenh slash, skill va hook dau phien"`.

### Task 14: Sổ tay dev, README, CHANGELOG

**Files:**
- Create: `docs/so-tay-dev.md`, `README.md`, `CHANGELOG.md`

- [ ] **Step 1: Viết `so-tay-dev.md`** (người mới đọc 10 phút là làm được): cài Claude Code; cài beads bản ghim
  (`npm install -g @beads/bd@1.4.0`); đăng nhập `gh`; cài plugin; `media-sync login` lần đầu; ngày làm việc mẫu (mở phiên, "làm
  gì tiếp", lập plan, xong task, ghi ý tưởng, push) kèm câu nói mẫu với Claude; xử lý khi beads báo lỗi gộp; dự án mới và dự án
  cũ.
- [ ] **Step 2: Viết `README.md`** (repo này là gì, cài thế nào, chạy test, dẫn tới spec, sổ tay, hướng dẫn PM) và
  `CHANGELOG.md` bắt đầu bằng `0.1.0`.
- [ ] **Step 3: Chạy `npm test`** lần cuối, mong đợi PASS toàn bộ.
- [ ] **Step 4: Commit** `git commit -m "docs: so tay dev, README va CHANGELOG"`.

### Task 15: Thí điểm trên một repo AgentFlow (làm tay, PM chọn repo)

- [ ] **Step 1:** PM chọn repo thí điểm. Dev cài plugin và beads theo sổ tay, `media-sync login`.
- [ ] **Step 2:** PM chạy `/create-repo` trên repo đó (topic, nhãn, thư mục SharePoint), tách quyền `infra/`.
- [ ] **Step 3:** Dev chạy `/adopt-standard`, xem PR, PM duyệt danh sách task tạo từ hiện trạng, merge PR (PM merge).
- [ ] **Step 4:** Làm một plan thật: epic và việc con trong beads, nhận việc, đóng việc, `innomation sync`. PM kiểm trên
  GitHub: nhãn, epic, tiến độ việc con đúng bảng mục 6.1.
- [ ] **Step 5:** Đẩy vài video demo và một file vào `trao-doi/`. PM kiểm trên SharePoint và trong `docs/media.md`.
- [ ] **Step 6:** Dev thứ hai clone repo, mở Claude (hook chạy `bd dolt pull`), cùng làm một ngày. Ghi mọi trục trặc thành việc
  trong beads của repo bộ chuẩn; sửa xong thì tăng phiên bản plugin và ghi `CHANGELOG.md`.

### Task 16: Chuyển các repo còn lại

- [ ] **Step 1:** Lặp Task 15 Step 2–5 cho ba repo AgentFlow còn lại. Đích SharePoint: HRM và PL ở `Customer/TERABOX/`,
  Procurement ở `Customer/LOF/`, XGA ở `Customer/TATC/XGA/`.
- [ ] **Step 2:** Phổ biến cho cả team: dự án mới dùng `/new-project`, dự án khác chuyển dần bằng `/adopt-standard`.
