---
description: Đưa một repo có sẵn về bộ chuẩn Innomation (kiểm tra, bổ sung phần thiếu, mở PR; không merge)
argument-hint: "[--check]"
---

# /adopt-standard [--check]

Quy tắc chuẩn ở `${CLAUDE_PLUGIN_ROOT}/core.md`. Máy cần Git từ 2.56.1 trở lên (mục `git-version` trong báo cáo kiểm tra) và đường dẫn repo ngắn, dạng `C:\Projects\<khach-hang>\<du-an>`.

**Máy mới clone repo đã chuẩn hoá** (repo đã có `.beads/` nhưng máy chưa có cơ sở dữ liệu beads, `bd list` báo `no beads database found`): chạy `bd bootstrap` một lần trước khi làm gì khác (lệnh này không xoá dữ liệu có sẵn), rồi mới `check`. Nếu `bd bootstrap` tạo cơ sở dữ liệu rỗng vì GitHub chưa có dữ liệu beads, dừng lại và báo dev thay vì tiếp tục.

## Bước 1: kiểm tra

Chạy `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" check --json` và trình bày từng mục (`ok` hay lỗi, kèm chi tiết) bằng tiếng Việt dễ đọc.

**Nếu dev gọi với `--check`: dừng ngay sau khi trình bày. Không tạo nhánh, không sửa file nào.**

## Bước 2: bổ sung phần thiếu (không có `--check`)

1. Tạo nhánh `chore/adopt-standard`.
2. Chạy `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" init --customer <kh> --project <da> --type <loai> --sharepoint <nhanh> --infra-owners <a,b> --fill-missing` (hỏi dev các giá trị chưa biết). Cờ `--fill-missing` chỉ thêm cái thiếu, giữ nguyên cái đã có.
3. File nhị phân đang nằm trong git (logo, ảnh mẫu cho test) mà `.gitignore` chuẩn chặn: thêm ngoại lệ `!<đường dẫn>` kèm dòng `# ly do: đã có trong git, demo và test đọc trực tiếp` ngay trên.
4. **Không dời tài liệu cũ** (plan, `CLAUDE.md` và link đang trỏ vào đó). Tài liệu nằm sai chỗ thì chỉ đề xuất, dời khi dev đồng ý. **Không đụng** `config/`, `package/`, `src/`, `e2e/`.
5. **Issue trên repo cá nhân cũ:** nếu dev có repo cá nhân với issue GitHub của dự án này, chạy `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" import-issues <owner>/<repo>` để nhập vào beads. Cờ `--comment` đẩy lên repo chính thức rồi comment link mới lên issue cũ; đây là việc tác động ra ngoài, nên trình bày kế hoạch và chờ dev xác nhận rõ ràng mới thêm cờ này. Không xoá repo cũ.
6. **Tạo task từ hiện trạng:** đọc code và tài liệu, lập danh sách epic và việc còn thiếu, đưa cho dev (PM) duyệt. Chỉ sau khi được duyệt mới tạo trong beads, theo skill `task-tracking`.
7. Chạy lại `check` để chắc mọi mục `ok`, rồi commit trên nhánh `chore/adopt-standard` (`chuan: ...`).

## Bước 3: đẩy và mở PR

**Trình bày đúng kế hoạch (nhánh, remote, tiêu đề và nội dung PR) và chờ dev xác nhận rõ ràng** trước khi chạy:

```
node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" sync --message "Áp dụng bộ chuẩn"
git push -u origin chore/adopt-standard
gh pr create --title "chuan: ap dung bo chuan Innomation" --body "<tóm tắt thay đổi>"
```

Không bao giờ `--force`. Không merge PR; việc merge là của người duyệt. Không in token hay nội dung `.env`.
