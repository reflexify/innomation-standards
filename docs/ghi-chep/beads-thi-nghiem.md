# Ghi chép thí nghiệm beads với GitHub

Ngày làm: 22/12/2026. Máy: Windows 11, Git Bash, `git 2.39.2.windows.1`, `gh` đã đăng nhập tài khoản cá nhân `thinh0304`.
Phiên bản: `bd version 1.4.0 (98652e20e)` (cài bằng `npm install -g @beads/bd@1.4.0`).

Repo thử: https://github.com/thinh0304/thu-beads (private, tài khoản cá nhân, không thuộc tổ chức nào). **Repo này được giữ lại để
PM xem, người làm task này không xoá.** Bước "xoá repo `thu-beads` sau khi PM xem" là việc của PM / người điều phối, sau khi xem xong.

## 1. Tóm tắt cho người viết code ở Task 12

1. `bd github sync --push-only` chạy tốt. Beads **tự** đổi loại, ưu tiên, trạng thái (một phần) sang nhãn `type::*`, `priority::*`,
   `status::*`, đóng issue khi `closed`, và **tự nối sub-issue** (quan hệ cha con thật của GitHub). Beads **không** đổi sang các
   nhãn của spec (`epic`, `task`, `p0`, `dang-lam`...), **không** gán assignee, **không** ghi link về mã beads vào nội dung.
2. Số issue GitHub nằm ở trường `external_ref` của `bd show <mã> --json`, dạng URL `https://github.com/<chủ>/<repo>/issues/<số>`.
3. Tên repo GitHub được đặt bằng `bd config set github.repository <chủ>/<repo>` (chỉ cần một lần, giá trị đi theo dữ liệu Dolt nên
   người clone sau không phải đặt lại).
4. **Đồng bộ Dolt qua GitHub trên Windows với Git 2.39.2 KHÔNG chạy được nếu không vá** (mục 5). Đây là rủi ro lớn nhất cho thiết kế
   mục 6.3 của spec.
   **Cập nhật 22/12/2026:** sau khi nâng Git for Windows lên 2.56.1, `bd dolt push` và `bd dolt pull` qua GitHub chạy được **không cần bọc `git.exe`** (lỗi cảnh báo `/dev/null` hết). Lỗi đường dẫn dài `'$GIT_DIR' too big` **vẫn còn** (mục 5.3).
5. Hai người cùng nhận một việc khi chưa đồng bộ: **không có lỗi gộp**. Beads tự gộp kiểu "ghi sau thắng" và chỉ in một dòng
   Notice. Spec mục 6.3 ("người push sau thấy lỗi gộp") cần sửa (mục 4.2).
6. `bd init` tự commit một loạt file vào git và tự cài git hook (mục 2).
7. Câu hỏi mở cho Task 12: `--claim` đặt hợp đồng thuê 5 phút (`lease_expires_at`, `bd heartbeat`, `bd reclaim`). Cần quyết định Claude có gọi `bd heartbeat` định kỳ không, và việc nhận quá 5 phút mà không gia hạn có bị coi là bỏ dở không (xem mục 7).

## 2. `bd init` tạo gì trong repo

Lệnh (trong bản clone của repo rỗng, đã có remote `origin`):

```
git clone https://github.com/thinh0304/thu-beads.git A
cd A
bd init --non-interactive -p thu
```

- Tiền tố mã mặc định lấy từ **tên thư mục** (lần đầu thư mục tên `A` cho mã `A-xxxx`); nên luôn truyền `-p <tiền tố>`.
- `bd init` **tự đặt** `sync.remote` trong `.beads/config.yaml` từ `origin` của git, thành
  `git+https://github.com/thinh0304/thu-beads.git`, và tự thêm Dolt remote `origin` trùng URL đó.
- `bd init` **tự chạy `git commit`** (in `Committed beads files to git`; commit `bd init: initialize beads issue tracking`). Cần
  `git push` sau đó. Các file đã được commit:

```
.agents/skills/beads/SKILL.md
.agents/skills/beads/agents/openai.yaml
.beads/.gitignore
.beads/README.md
.beads/config.yaml
.beads/hooks/post-checkout
.beads/hooks/post-merge
.beads/hooks/pre-commit
.beads/hooks/pre-push
.beads/hooks/prepare-commit-msg
.beads/metadata.json
.claude/settings.json
.codex/config.toml
.codex/hooks.json
.cursor/hooks.json
.cursor/rules/beads.mdc
.gitignore
AGENTS.md
CLAUDE.md
```

- Cần commit: `.beads/config.yaml`, `.beads/metadata.json`, `.beads/.gitignore`, `.beads/hooks/*`, `.beads/README.md`.
- Dữ liệu việc (`.beads/embeddeddolt/`) **không** nằm trong git: `.beads/.gitignore` đã loại. Sau khi tạo việc, `git status` vẫn sạch.
  `bd init` cũng thêm vào `.gitignore` gốc: `.dolt/`, `*.db`, `.beads-credential-key`, `.beads/proxieddb/`, `*.gate.lock*`.
- `bd init` còn ghi file cho công cụ khác: `AGENTS.md`, `CLAUDE.md` (tạo mới; repo đã có `CLAUDE.md` thì cần kiểm bd làm gì, chưa
  thử), `.claude/settings.json` (thêm hook SessionStart), `.codex/`, `.cursor/`, `.agents/`. Cờ `--skip-agents` bỏ nhóm này,
  `--skip-hooks` bỏ git hook, `--stealth` giữ file beads ngoài git (không dùng được nếu muốn chia sẻ qua repo). Plugin nên
  quyết định có dùng `--skip-agents` hay không, vì bộ chuẩn đã có `CLAUDE.md` riêng.
- `bd init` đặt `git config core.hooksPath` của bản clone đó thành `.beads/hooks` (chỉ trong `.git/config`, không đi theo repo).
  **Bản clone mới không có hook** (`git config core.hooksPath` rỗng); cần `bd hooks install` nếu muốn có.
- Tạo thêm file rỗng `.beads.gate.lock` ở gốc (đã bị `.gitignore` loại).

## 3. Đẩy lên GitHub (`bd github sync`)

### 3.1 Cách beads biết repo đích

Chạy khi chưa cấu hình:

```
$ GITHUB_TOKEN=$(gh auth token) bd github sync --push-only --dry-run
Error: github.owner is not configured. Set via 'bd config set github.owner <owner>' or GITHUB_OWNER environment variable
```

Các khoá cấu hình (theo `bd github --help`): `github.token` / `GITHUB_TOKEN`, `github.owner` / `GITHUB_OWNER`, `github.repo` /
`GITHUB_REPO`, `github.repository` / `GITHUB_REPOSITORY` (dạng `chủ/repo`), `github.url` / `GITHUB_API_URL`. Đã dùng:

```
$ bd config set github.repository thinh0304/thu-beads
Set github.repository = thinh0304/thu-beads
```

- Khoá này lưu **trong cơ sở dữ liệu Dolt**, không vào `.beads/config.yaml` (`git status` vẫn sạch). Bản clone thứ hai sau khi
  `bd bootstrap` đọc ra đúng `thinh0304/thu-beads` mà không cần đặt lại.
- Token: chỉ dùng `GITHUB_TOKEN=$(gh auth token)` đặt cho từng lệnh. `bd github status` in token đã che (`gho_****`).
- Chỉ đẩy một phần: `bd github sync --push-only --issues <mã,mã>` hoặc `--parent <mã>` (một việc và con cháu), tương đương
  `bd github push <mã...>`.

### 3.2 Dry-run rồi chạy thật

```
$ GITHUB_TOKEN=$(gh auth token) bd github sync --push-only --dry-run
Dry run mode - no changes will be made

  [dry-run] Would create in GitHub: Bug gap
  [dry-run] Would create in GitHub: Epic thu nghiem
  ...
Run without --dry-run to apply changes

$ GITHUB_TOKEN=$(gh auth token) bd github sync --push-only
✓ Pushed 8 issues
✓ Synced 2 relationship links
```

Sổ mẫu đã tạo (mã beads : việc):

| Mã beads | Việc | Lệnh tạo / chuyển |
|---|---|---|
| `thu-2kd` | epic, ưu tiên 1 | `bd create "Epic thu nghiem" -t epic -p 1 -d "..." --silent` |
| `thu-2kd.1`, `thu-2kd.2` | hai việc con | `bd create "Viec con 1" -t task --parent thu-2kd -d "..." --silent` |
| `thu-937` | bug ưu tiên 0 | `-t bug -p 0` |
| `thu-xaf` | ý tưởng, hoãn | `-t task -l y-tuong -s deferred` |
| `thu-q5l` | đã nhận | `bd update thu-q5l --claim` |
| `thu-lol` | bị chặn | `bd update thu-lol -s blocked` |
| `thu-wb9` | đã đóng | `bd close thu-wb9 -r "da lam xong"` |

(Mã dạng `<tiền tố>-<3 ký tự>`, việc con dạng `thu-2kd.1`.)

### 3.3 Bảng mục 6.1: GitHub hiện ra sao

Nhãn do beads tạo ra dùng dạng `loại::giá trị`. Nhãn tự do (như `y-tuong`) được chép nguyên.

| Thông tin | Trong beads | Trên GitHub (thực tế) | Beads tự làm | Plugin phải bổ sung |
|---|---|---|---|---|
| Loại | `-t epic/task/bug/feature` | nhãn `type::epic`, `type::task`, `type::bug`, `type::feature` | Có, nhưng tên nhãn là `type::*`, không phải `epic`, `task`, `bug` | Gắn thêm nhãn `epic`, `task`, `bug` theo spec (hoặc đổi spec dùng `type::*`). Nên bỏ qua `feature` hoặc ánh xạ thành `task` |
| Ưu tiên | `-p 0..4` | `priority::critical` (p0), `priority::high` (p1), `priority::medium` (p2), `priority::low` (p3), `priority::none` (p4) | Có, tên nhãn khác spec | Gắn `p0`..`p3` theo spec (hoặc đổi spec dùng `priority::*`) |
| Trạng thái `open` | mặc định | issue mở, không nhãn trạng thái | Có | Không |
| Trạng thái `in_progress` | `--claim` | issue mở + nhãn `status::in_progress` | Có | Gắn `dang-lam` nếu vẫn muốn nhãn tiếng Việt |
| Trạng thái `blocked` | `-s blocked` | issue mở + nhãn `status::blocked` | Có | Gắn `bi-chan` nếu cần |
| Trạng thái `deferred` | `-s deferred` | issue mở + nhãn `status::deferred` | Có | Không; kèm nhãn `y-tuong` (tự chép) là đủ |
| Trạng thái `closed` | `bd close` | issue **đóng** (`state: CLOSED`), nhãn `status::*` cũ bị gỡ | Có | Không |
| Đổi trạng thái về sau | `bd update -s open` rồi sync | nhãn `status::*` cũ được **gỡ**, nhãn mới thêm | Có | Không |
| Epic và việc con | `--parent` | **sub-issue thật** của GitHub (`gh api repos/.../issues/2/sub_issues` trả #7, #8; `parent_issue_url` trỏ #2). Lệnh in thêm `Synced 2 relationship links` | Có, đầy đủ | Không cần "thuộc #…" |
| Mảng `ha-tang` | nhãn `-l ha-tang` | chép nguyên nhãn (như `y-tuong`); nhãn tự tạo mới nếu chưa có | Có | Chỉ cần tạo trước nhãn có màu và mô tả (`/create-repo`), vì beads tạo nhãn màu xám `ededed`, không mô tả |
| Người làm | `--claim` (đặt `assignee` = tên tác nhân) | **không có assignee** (đã thử cả tên không phải login và `-a thinh0304`, đều `assignees: []`) | Không. Lưu ý: `assignee` của beads là tên tác nhân dạng chữ tự do (`BEADS_ACTOR`, rồi `git user.name`, rồi `$USER`), không phải login GitHub, nên plugin cần bảng ánh xạ tên tác nhân sang login | Dùng `gh issue edit <số> --add-assignee <login>` nếu cần |
| Nội dung | `-d` | `body` = nguyên văn mô tả (`Epic thu nghiem GitHub sync`) | Có | Không có link về mã beads; plugin có thể thêm vào nội dung hoặc bình luận |
| Link về beads | | **không có** (không ghi mã `thu-2kd` ở bất cứ đâu trên GitHub; tiêu đề giữ nguyên) | Không | Nếu muốn tra từ GitHub về beads, plugin ghi mã vào nội dung. Chiều ngược lại đã có `external_ref` |

Danh sách nhãn trên repo sau khi sync: `type::task, priority::medium, status::deferred, y-tuong, status::in_progress,
status::blocked, type::epic, priority::high, type::bug, priority::critical, type::feature, priority::low, priority::none`
(cộng 9 nhãn mặc định của GitHub). Chạy lại sync khi không có thay đổi: không in gì, không tạo trùng. Sau khi đổi 2 việc
và tạo 3 việc mới, lần sync kế in `✓ Pushed 5 issues`, tức chỉ đẩy phần thay đổi.

Nếu muốn nhãn đúng như spec thì có hai hướng: (a) đổi spec sang `type::*`, `priority::*`, `status::*` (chạy ngay, không cần code
bổ sung); (b) sau mỗi sync, `innomation sync` đọc `bd list --json`, so với nhãn trên GitHub và dùng `gh issue edit --add-label`.
Cần PM chọn. Chưa tìm thấy khoá cấu hình để đổi tên nhãn trong `bd config` (đã thử `grep` tên khoá, chưa tìm đủ trong bản nhị phân).

### 3.4 Cách tra số issue GitHub từ mã beads

Trường `external_ref` trong `bd show <mã> --json` (có sau lần sync đầu):

```
$ bd show thu-2kd.1 --json
[
  {
    "id": "thu-2kd.1",
    "title": "Viec con 1",
    "status": "open",
    "priority": 2,
    "issue_type": "task",
    "external_ref": "https://github.com/thinh0304/thu-beads/issues/8",
    "parent": "thu-2kd",
    ...
  }
]
```

Số issue là phần cuối của URL (`8`). Với việc đang làm, `bd show --json` còn có `assignee`, `started_at`, `lease_expires_at`,
`heartbeat_at` (xem ghi chú ở mục 7). Chưa sync thì không có `external_ref`.

## 4. Sao chép dữ liệu Dolt về chính repo GitHub (Step 4)

### 4.1 Lệnh

Không cần lệnh nào để đặt nơi đồng bộ: `bd init` đã đặt (mục 2). Kiểm tra:

```
$ bd config get sync.remote
git+https://github.com/thinh0304/thu-beads.git
$ bd dolt remote list
origin               git+https://github.com/thinh0304/thu-beads.git
```

Nếu cần đặt tay: `bd dolt remote add <tên> git+https://github.com/<chủ>/<repo>.git` (khoá `sync.remote` trong
`.beads/config.yaml` dùng cho `bd bootstrap`). Dữ liệu nằm ở ref `refs/dolt/data` của chính repo GitHub, kèm một **nhánh phụ
`__dolt_remote_info__`** (hiện trong danh sách nhánh trên GitHub, không lẫn với `main`):

```
$ git ls-remote origin
b0fc62373090e509668b631e5b75589fcdde5cc7	HEAD
ead8a32cf5044fb0937d661d85bfe57f7b7aedb2	refs/dolt/data
ced4f6732bee8c59bc5f69eb775fab567d7ad3cb	refs/heads/__dolt_remote_info__
b0fc62373090e509668b631e5b75589fcdde5cc7	refs/heads/main
```

Trình tự đã chạy (có vá của mục 5):

```
# bản clone thứ nhất (A)
bd dolt push                      # In "Push complete."
# bản clone thứ hai (B), clone git bình thường rồi
bd bootstrap --yes                # In "Synced database from git+https://github.com/thinh0304/thu-beads.git"
bd list --all                     # thấy đủ 11 việc; bd config get github.repository -> thinh0304/thu-beads
bd dolt pull                      # lấy thay đổi sau đó
```

Lưu ý: nếu GitHub chưa có `refs/dolt/data` (chưa ai push), `bd bootstrap` trong bản clone mới **tạo cơ sở dữ liệu rỗng** thay vì báo lỗi:

```
note: sync.remote "git+https://github.com/thinh0304/thu-beads.git" has no Dolt data yet (refs/dolt/data absent); checking other recovery sources
Bootstrap plan: create fresh database
Created fresh database with prefix "thu"
```

Sau khi bản kia push, B có cơ sở dữ liệu rỗng riêng sẽ không gộp được; phải xoá `.beads/embeddeddolt` rồi bootstrap lại.

### 4.2 Hai bản cùng `--claim` một việc rồi cùng push

Làm trên repo GitHub, hai tác nhân khác tên (`BEADS_ACTOR`), cùng việc `thu-2dx`:

```
# A
$ BEADS_ACTOR=alice bd update thu-2dx --claim
✓ Updated issue: thu-2dx — Tinh nang
$ bd dolt push
Push complete.
# B (chưa pull)
$ BEADS_ACTOR=bob bd update thu-2dx --claim
✓ Updated issue: thu-2dx — Tinh nang
$ bd dolt push
Pushing to Dolt remote...
Error: push to origin/main: Error 1105: To git+https://github.com/thinh0304/thu-beads.git
 ! [rejected]            main -> main (non-fast-forward)
error: failed to push some refs to 'git+https://github.com/thinh0304/thu-beads.git'
hint: Updates were rejected because the tip of your current branch is behind
hint: its remote counterpart. Integrate the remote changes (e.g.
hint: 'dolt pull ...') before pushing again.
$ bd dolt pull
Pulling from Dolt remote...
Notice: auto-merged issue thu-2dx; assignee, updated_at, started_at settled last-write-wins (the older side's edit was superseded)
Pull complete.
$ bd show thu-2dx --json   # "status": "in_progress", "assignee": "bob"
$ bd dolt push
Push complete.
```

Kết quả: người push sau nhận lỗi `rejected ... (non-fast-forward)` (không phải lỗi gộp), phải `bd dolt pull`; lúc pull, beads **tự gộp
im lặng**, người nhận sau (`bob`) thắng, phần nhận của `alice` mất, chỉ có một dòng `Notice:`. Cả hai tác nhân đều tưởng mình đã
nhận. Kết quả y hệt khi thử với remote dạng file cục bộ.

Ngược lại, trong **cùng một cơ sở dữ liệu** (sau khi đã pull), nhận việc đã có người nhận bị chặn:

```
$ BEADS_ACTOR=carol bd update thu-e4m --claim
Error updating thu-e4m: issue already claimed by bob
Error: 1 of 1 issues failed to update
  thu-e4m: updating issue: issue already claimed by bob
```

Hệ quả cho plugin (xem mục 6.3 của spec): bắt buộc `bd dolt pull` ngay trước `--claim`; sau khi `bd dolt push` thành công thì mới coi
là đã nhận; nếu pull in `Notice: auto-merged issue <mã>; assignee ...` thì kiểm lại `assignee` bằng `bd show <mã> --json` rồi báo dev.
`bd update` có `--if-assignee`, `--if-status`, `--if-revision` (thoát mã 13 khi lệch) nhưng **không dùng chung được với `--claim`**.

## 5. Lỗi đồng bộ Dolt qua GitHub trên Windows (rất quan trọng)

Trên máy này `bd dolt push`, `bd dolt pull`, `bd sync`, `bd bootstrap` (khi nguồn là GitHub) đều **lỗi ngay**, không liên quan đến
quyền hay mạng (`git ls-remote` bình thường chạy được, Git Credential Manager đã có token).

### 5.1 Hai nguyên nhân, hai thông báo

(a) Đường dẫn thư mục dài. Lần đầu repo nằm ở đường dẫn 91 ký tự
(`%LOCALAPPDATA%\Temp\...\beads-spike\A`):

```
$ bd dolt push
Pushing to Dolt remote...
Error: push to origin/main: Error 1105: failed to get remote db; the remote: origin 'git+https://github.com/thinh0304/thu-beads.git' could not be accessed; fatal: '$GIT_DIR' too big
hint: dolt does not support interactive credential prompts
hint: configure git credentials (credential helper, token) for HTTPS remotes
hint: run `ssh-add <key>` to pre-load your key for SSH remotes
hint: ensure non-interactive auth is configured for GCM
```

Dolt tạo một kho cache bên trong `.beads/embeddeddolt/<db>/.dolt/git-remote-cache/<64 ký tự>/repo.git`; đường dẫn tổng vượt giới hạn
của Git. Chuyển sang thư mục ngắn (`C:\bs\A`) thì hết lỗi này. Gợi ý: dev để repo ở đường dẫn ngắn (ví dụ `C:\p\<tên>`), hoặc plugin
kiểm độ dài đường dẫn và cảnh báo.

(b) Cảnh báo của Git for Windows bị Dolt coi là lỗi. Với đường dẫn ngắn:

```
$ bd dolt push
Pushing to Dolt remote...
Error: push to origin/main: Error 1105: failed to get remote db; the remote: origin 'git+https://github.com/thinh0304/thu-beads.git' could not be accessed; warning: encountered old-style '/dev/null' that should be '%(prefix)//dev/null'
hint: dolt does not support interactive credential prompts
...
$ bd dolt pull
Pulling from Dolt remote...
Error: fetch from origin/main: Error 1105: warning: encountered old-style '/dev/null' that should be '%(prefix)//dev/null'
$ bd sync
sync: pull (attempt 1/3)
Error: sync failed: pull: fetch from origin/main: Error 1105: warning: encountered old-style '/dev/null' that should be '%(prefix)//dev/null'
```

Nguyên nhân (dựng vết bằng một `git.exe` bọc ngoài ghi lại lời gọi): Dolt chạy `git` với biến môi trường
`GIT_CONFIG_PARAMETERS='core.hooksPath=/dev/null'` (cùng `GIT_TERMINAL_PROMPT=0`, `GIT_ASKPASS=`). Git for Windows 2.39.2 in cảnh báo
`encountered old-style '/dev/null'` ra stderr, và Dolt coi mọi chữ ra stderr là lỗi. Cũng lỗi y hệt với remote kiểu
`git+file:///C:/bs/rem.git`, nên không do GitHub. Remote kiểu Dolt thuần (`file:///C:/bs/dolt-rem`) chạy bình thường, nên cơ sở dữ
liệu và hai lệnh `push`/`pull` không hỏng; chỉ riêng đường qua `git` bị vướng.

### 5.2 Cách vá đã chạy được

Đặt vào đầu `PATH` một `git.exe` bọc ngoài: nhận mọi đối số, đổi `/dev/null` thành `NUL` trong `GIT_CONFIG_PARAMETERS`, rồi gọi
`C:\Program Files\Git\mingw64\bin\git.exe` thật và chuyển nguyên byte stdout, stderr, mã thoát. Bản đã dùng (chỉ là mã thí nghiệm, KHÔNG dùng cho sản phẩm: đường dẫn git cố định, không chuyển stdin; C#, biên dịch bằng
`csc.exe` có sẵn trong Windows):

```csharp
using System; using System.Diagnostics; using System.IO; using System.Text; using System.Threading;
class W { static int Main(string[] a) {
  var sb = new StringBuilder();
  foreach (var s in a) { sb.Append('"').Append(s.Replace("\"","\\\"")).Append("\" "); }
  var psi = new ProcessStartInfo("C:\\Program Files\\Git\\mingw64\\bin\\git.exe", sb.ToString()) { UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true };
  string dn = Environment.GetEnvironmentVariable("GIT_CONFIG_PARAMETERS");
  if (dn != null) psi.EnvironmentVariables["GIT_CONFIG_PARAMETERS"] = dn.Replace("/dev/null","NUL");
  var p = Process.Start(psi);
  var t = new Thread(() => { p.StandardError.BaseStream.CopyTo(Console.OpenStandardError()); }); t.Start();
  p.StandardOutput.BaseStream.CopyTo(Console.OpenStandardOutput());
  t.Join(); p.WaitForExit(); return p.ExitCode; } }
```

Với `git.exe` này đứng đầu `PATH`:

```
$ bd dolt push
Pushing to Dolt remote...
Push complete.
$ bd bootstrap --yes     # ở bản clone mới
Synced database from git+https://github.com/thinh0304/thu-beads.git
$ bd dolt pull
Pull complete.
```

Những cách đã thử mà **không** được (để khỏi thử lại):

- Đặt `GIT_ASKPASS`, `GIT_CONFIG_COUNT`/`credential.helper` cho đúng lệnh: không đổi gì (lỗi không phải do xác thực).
- Bọc `git` bằng `git.cmd`: Dolt có lúc không thấy nhánh (`git remote has no branches: cannot push to "https://github.com/thinh0304/thu-beads.git"; initialize the repository with an initial branch/commit first`), và trong Git Bash `PATH` kiểu `C:/...` bị bỏ qua (cần `cygpath -u`).
- Bọc `git.exe` mà đọc stdout bằng văn bản (không chép byte): làm hỏng tệp nhị phân của Dolt, báo `Failed to loadFooter: corrupt archive index`.
- Remote `git+ssh://`: máy này chưa có khoá SSH, `Host key verification failed.`

Chưa thử: cập nhật Git for Windows lên bản mới (có thể hết cảnh báo `/dev/null`) và chưa thử trên macOS, Linux. Cần PM quyết định
cách xử lý cho dev Windows: (1) yêu cầu cập nhật Git for Windows (cần kiểm bản nào hết lỗi), (2) plugin cung cấp shim `git.exe`
bọc ngoài như trên, hoặc (3) dev chạy `bd dolt push/pull` trong WSL. **Chưa có cách nào đã kiểm chứng ngoài việc bọc `git.exe`.**

### 5.3 Thử lại sau khi nâng Git for Windows lên 2.56.1

`git --version` in `git version 2.56.1.windows.2`. Bản bọc `git.exe` không nằm trong `PATH` khi thử (chỉ có `C:\Program Files\Git\cmd`).

Cảnh báo `core.hooksPath`: **hết lỗi**. Ở bản clone A (`C:\bs\A`) tạo việc mới `thu-dox`, rồi:

```
$ bd create "Thu sau nang cap Git" -d "kiem tra dong bo" --silent
thu-dox
$ bd dolt push
Pushing to Dolt remote...
Push complete.
```

Ở bản clone B (`C:\bs\B`):

```
$ bd dolt pull
Pulling from Dolt remote...
Pull complete.
$ bd list --all | grep thu-dox
○ thu-dox P2 Thu sau nang cap Git
```

Lỗi đường dẫn dài: **vẫn còn** với Git 2.56.1. Clone repo vào thư mục dài 91 ký tự rồi bootstrap từ GitHub:

```
$ bd bootstrap --yes
Bootstrap plan: clone from remote
  Remote: git+https://github.com/thinh0304/thu-beads.git
  Database: thu
Error: Bootstrap failed: clone from remote: dolt clone git+https://github.com/thinh0304/thu-beads.git: Error 1105: fatal:  too big
hint: dolt does not support interactive credential prompts
...
```

Kết luận: yêu cầu dev dùng Git for Windows >= 2.56.1 (bản thấp nhất hết lỗi `/dev/null` chưa xác định; 2.39.2 lỗi, 2.56.1 chạy) và để repo ở đường dẫn ngắn; plugin nên kiểm độ dài đường dẫn gốc repo (đã thấy lỗi ở 91 ký tự, chạy ở `C:\bs\A`, chưa dò ngưỡng chính xác) và cảnh báo. Shim ở mục 5.2 không còn cần cho lỗi `/dev/null`.

## 6. Hành vi khi chưa có remote (Step 5)

Thư mục `git init` chưa có remote:

```
$ mkdir norem && cd norem && git init -q -b main
$ bd init --non-interactive -p nr
...
$ bd config get sync.remote
sync.remote (not set in config.yaml)
$ bd dolt remote list
No remotes configured.
$ bd create "viec thu" -d x --silent
nr-c0e
$ bd dolt push
Pushing to Dolt remote...
No remote is configured — skipping.

For solo use, pushing is optional — your issues are stored locally
in .beads/ and versioned by Dolt automatically.

To set up remote sync (for backup or team sharing):
  bd dolt remote add origin <url>
  bd dolt push

Supported remote URLs:
  • GitHub (via git):   git+ssh://git@github.com/org/repo.git
  • DoltHub:            https://doltremoteapi.dolthub.com/org/repo
  • Azure Blob Storage: az://account.blob.core.windows.net/container/path
```

- `bd dolt push`, `bd dolt pull`, `bd sync` đều **thoát mã 0** và in "No remote is configured — skipping." (không lỗi).
- `bd github sync` khi chưa cấu hình: `Error: github.owner is not configured. Set via 'bd config set github.owner <owner>' or GITHUB_OWNER environment variable` (mã khác 0).
- `bd init` ở repo chưa có `origin` không đặt `sync.remote`. Sau khi `git remote add origin ...` và `bd dolt remote add origin git+https://...`
  thì mới đồng bộ được. `/connect-repo` cần chạy cả hai bước đó (và `bd config set github.repository`).

## 7. Ghi chú thêm cho plugin

- `bd update <mã> --claim` đặt `assignee` = tên tác nhân (`$BEADS_ACTOR`, rồi `git user.name`, rồi `$USER`), `started_at`, và một
  **hợp đồng thuê 5 phút** (`lease_expires_at`, `heartbeat_at` trong `bd show --json`). Có `bd heartbeat <mã>` để gia hạn,
  `bd reclaim` để thu hồi việc quá hạn, `bd unclaim`. Cần xem tài liệu `bd heartbeat --help` trước khi viết quy tắc cho Claude (việc
  nhận quá 5 phút mà không heartbeat có thể bị coi là bỏ dở).
- `bd create --silent` chỉ in mã (tiện cho script). `bd list --all` hiện cả việc đã đóng. `bd close <mã> -r "<lý do>"`.
- Trạng thái chuẩn của 1.4.0: `open, in_progress, blocked, deferred, closed, pinned, hooked`. Loại chuẩn: `task, bug, feature, chore, epic,
  decision, spike, story, milestone`.
- Ưu tiên `-p 4` được chấp nhận và đẩy lên thành `priority::none`; spec đã nói không dùng `4`.
- Hook git của beads (`.beads/hooks/*`) chạy `bd hooks run ...` nếu `bd` có trong `PATH`; bản clone mới cần `bd hooks install`.
- Mọi lệnh GitHub dùng `GITHUB_TOKEN=$(gh auth token)` đặt tạm; không ghi token ra file nào. `gh` đã đăng nhập sẵn bằng bàn phím hệ thống.

## 8. Trạng thái repo thử

`https://github.com/thinh0304/thu-beads` (private): 11 issue (#1..#11), 13 nhãn do beads tạo, nhánh `main` và
`__dolt_remote_info__`, ref `refs/dolt/data`. Repo được giữ lại để PM xem; xoá bằng `gh repo delete thinh0304/thu-beads` sau khi
xem xong (cần quyền `delete_repo`).
