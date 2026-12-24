---
description: PM tạo repo GitHub, nhãn, collaborator và thư mục SharePoint cho một dự án (chạy lại thì chỉ bổ sung phần thiếu)
argument-hint: <org>/<ten-repo>
---

# /create-repo (dành cho PM)

Tên repo, org, topic và nhánh SharePoint theo `${CLAUDE_PLUGIN_ROOT}/core.md`: tên `<khach-hang>-<du-an>`, private, topic `kh-<khach-hang>` và `innomation-du-an`. Hướng dẫn PM đầy đủ ở `docs/huong-dan-pm.md` của repo bộ chuẩn.

## Trước khi làm

Hỏi (hoặc lấy từ tin nhắn dev gửi) tên repo, org, tên GitHub của dev, hai người hạ tầng và nhánh SharePoint. Kiểm tra từng thứ đã có chưa (`gh repo view <org>/<ten>`, `gh repo view --json repositoryTopics`, `media-sync ls <nhanh-sharepoint>`) để chỉ làm phần còn thiếu.

**Các việc dưới đây tác động ra ngoài máy này. Trình bày đúng kế hoạch (lệnh nào, repo nào, thêm ai, thư mục nào) và chờ PM xác nhận rõ ràng rồi mới chạy.**

## Các bước

1. Tạo repo nếu chưa có: `gh repo create <org>/<ten> --private`.
2. Gắn topic: `gh repo edit <org>/<ten> --add-topic kh-<khach-hang> --add-topic innomation-du-an`.
3. Tạo bộ 11 nhãn chuẩn: `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" labels <org>/<ten>`.
4. Thêm dev và hai người hạ tầng làm collaborator (quyền write): `gh api -X PUT repos/<org>/<ten>/collaborators/<login> -f permission=push`. Chỉ thêm người PM đã xác nhận.
5. Tạo thư mục dự án trên SharePoint cùng `docs`, `trao-doi`, `infra`, `media`, `mau`: `node "${CLAUDE_PLUGIN_ROOT}/bin/media-sync.mjs" mkdir <nhanh-sharepoint>`.
6. Nhắc PM tách quyền riêng cho thư mục `infra/` trên SharePoint (chỉ hai người hạ tầng được sửa) theo `docs/huong-dan-pm.md`. Việc này làm tay trên SharePoint, Claude không làm được.
7. Báo lại cho PM những gì đã tạo, những gì đã có sẵn, và nhắn dev chạy `/connect-repo`.

## Không làm

- Không ghi file nào vào repo (kể cả `CODEOWNERS`): để `CODEOWNERS` đi cùng lần push đầu của dev, tránh lệch lịch sử.
- Không xoá repo, không đổi tên repo, không dùng `--force`.
- Không in token hay nội dung `.env`.
