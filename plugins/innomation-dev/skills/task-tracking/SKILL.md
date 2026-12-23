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
- **Bắt đầu một task:** `bd update <ma> --claim` (nhận việc, chuyển `in_progress`). Nếu báo đã có người nhận, dừng lại và hỏi dev.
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

- Nếu `bd dolt push` báo lỗi vì người khác vừa đẩy thay đổi: **dừng lại**, bảo dev chạy `bd dolt pull` rồi thử lại. Không bao giờ dùng `--force` với git hay bd.
- Hai người nhận cùng một việc khi chưa đồng bộ cũng gây lỗi gộp. Báo dev, không tự quyết.
- Không bật tự động push của beads. Không đặt token GitHub vào file nào; lệnh trên tự lấy từ `gh auth token` cho đúng lần chạy.
- Chỉ sau khi lệnh thành công mới `git push`.
