---
name: task-tracking
description: Dùng khi lập plan hay epic, bắt đầu hoặc hoàn thành một task, gặp bug hay việc phát sinh, dev nói "ghi lại ý tưởng" hoặc "để sau", hỏi "làm gì tiếp", và trước mỗi lần git push. Ghi mọi task vào beads (bd) và đồng bộ lên GitHub Issues, không ghi task vào file markdown.
---

# task-tracking

Sổ task là beads (`bd`) trong `.beads/` của repo; GitHub Issues chỉ để PM xem (đẩy một chiều). Bảng quy ước trường (loại, ưu tiên, trạng thái, nhãn) nằm ở mục 3 của `core.md` trong plugin `innomation-dev`; không tự đặt quy ước khác. Mọi chữ viết tiếng Việt, tiêu đề ngắn, mô tả đủ để người không có mặt hiểu được.

## Khi nào làm gì

- **Lập plan** (kể cả khi dùng `superpowers:writing-plans`): mỗi feature là một epic, mỗi task là một việc con.

  ```
  bd create "Tên epic" -t epic -p 2
  bd create "Tên task" -t task -p 1 --parent <ma-epic>
  ```

  Ghi mã beads cạnh từng task trong file plan.
- **Bắt đầu một task** (nhận việc, chuyển `in_progress`). Beads không báo lỗi khi hai người cùng nhận một việc khi chưa đồng bộ: bản push/pull sau tự gộp kiểu "ghi sau thắng" và người nhận trước mất quyền nhận mà không hay biết. Vì vậy nhận việc phải đi theo đúng trình tự:
  1. `bd dolt pull` (lấy trạng thái mới nhất);
  2. `bd update <ma> --claim`; nếu báo đã có người nhận, dừng lại và hỏi dev;
  3. đẩy ngay lên để người khác thấy: `bd dolt push`;
  4. nếu push bị từ chối (`rejected`, `non-fast-forward`): `bd dolt pull`, rồi `bd show <ma> --json` và xem `assignee`. Nếu đó là người khác, báo dev việc này đã có người nhận và chọn việc khác (`bd ready`); không nhận lại bằng cách ghi đè. Nếu vẫn là dev, `bd dolt push` lại.
- **Xong task, đã test:** `bd close <ma> --reason "Đã làm gì, commit hoặc PR nào"`.
- **Bị chặn:** `bd update <ma> --status blocked`, nếu có việc đang chặn thì `bd dep add <ma> <viec-chan>`.
- **Phát hiện bug hoặc việc phát sinh:** tạo việc mới có phụ thuộc `discovered-from` việc đang làm, ví dụ `bd create "Tên bug" -t bug -p 1 --deps discovered-from:<ma-dang-lam>`. Không tự sửa ngoài phạm vi nếu chưa hỏi dev.
- **Dev nói "ghi lại ý tưởng" hay "để sau":** `bd create "..." -t task -p 3 --labels y-tuong`, rồi `bd update <ma> --status deferred`; ghi đủ bối cảnh vào mô tả.
- **Việc về hạ tầng** (docker, triển khai, domain, `infra/`): thêm nhãn `ha-tang`.
- **Hỏi "làm gì tiếp":** `bd ready`, ưu tiên việc con của epic đang dở.
- Ưu tiên chỉ dùng `-p 0` (gấp) đến `-p 3`, mặc định `2`. Không dùng `4`.

## Khi plan xong

Khi mọi việc con của epic đã đóng, ghi dòng `Đã xong ngày <ngày>, epic #<số issue>` lên đầu file plan. Không xoá plan.

## Trước mỗi lần git push

Chạy một lệnh duy nhất (nó ghi phiên bản tài liệu, đẩy SharePoint, rồi `bd dolt push` và đẩy lên GitHub Issues):

```
"$HOME/.innomation/bin/innomation" sync --message "<mô tả ngắn thay đổi tài liệu>"
```

- Lệnh in từng bước dạng `✓ <tên>: ...` hoặc `✗ <tên>: ...`. Quyết định `git push` theo bước lỗi:
  - `phien-ban` hoặc `commit` lỗi, hoặc `beads` lỗi: **dừng lại**, không `git push`, báo dev nguyên văn lỗi.
  - `media-sync` lỗi (chưa điền `config/chuan.json`, chưa đăng nhập SharePoint, không có mạng...): báo dev, **vẫn được `git push` code**, dặn dev chạy `media-sync push` bù sau khi sửa xong.
  - `github` lỗi (nhãn, người làm, mạng): chỉ cảnh báo dev, vẫn được `git push`; GitHub Issues chỉ để PM xem nên chạy lại `innomation sync` sau.
- Nếu `bd dolt push` bị từ chối vì người khác vừa đẩy thay đổi: dừng lại, bảo dev chạy `bd dolt pull` rồi thử lại. Các lỗi khác của bd (mạng, quyền, đường dẫn dài) thì đọc thông báo của bd, đừng bảo dev `bd dolt pull`. Không bao giờ dùng `--force` với git hay bd.
- Hai người nhận cùng một việc không gây lỗi mà bị gộp im lặng (xem mục "Bắt đầu một task"); báo dev, không tự quyết.
- Không bật tự động push của beads. Không đặt token GitHub vào file nào; lệnh trên tự lấy từ `gh auth token` cho đúng lần chạy.
- Chỉ `git push` khi các bước chặn (`phien-ban`, `commit`, `beads`) đều `✓`.
