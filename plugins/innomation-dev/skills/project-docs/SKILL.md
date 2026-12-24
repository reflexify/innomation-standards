---
name: project-docs
description: Dùng trước khi tạo hoặc di chuyển file tài liệu, ảnh, video, Word, Excel, PDF hay file nặng trong dự án, trước khi gửi hay nhận file với khách, khi cần biết file nào lên git và file nào chỉ lên SharePoint, và khi dev nói "đánh dấu production".
---

# project-docs

Quy tắc thư mục và đặt tên nằm ở `core.md` của plugin `innomation-dev`; đọc file đó và làm theo, không chép lại ở đây.

## Đặt file vào đâu

- `docs/`: tài liệu kỹ thuật, spec, plan, thiết kế (git và SharePoint).
- `trao-doi/`: biên bản họp, đề xuất, báo giá, file khách gửi và file gửi khách (chỉ SharePoint).
- `infra/`: sơ đồ hạ tầng, docker compose, file triển khai, `dich-vu.md` (git và SharePoint). Không chứa mật khẩu hay khoá.
- `media/`: video, hình, file nặng (chỉ SharePoint).
- `mau/`: hồ sơ mẫu, file đầu vào và đầu ra mẫu của flow, mỗi flow một thư mục (`mau/<ten-flow>/dau-vao/`, `mau/<ten-flow>/dau-ra/`). Lên SharePoint; file chữ lên cả git. Gặp file mẫu nằm chỗ khác (ví dụ trong `trao-doi/` hay thư mục test) mà flow cần thì đề nghị dev chuyển vào `mau/`.

## File nặng và file gửi khách

- Video, ảnh, Word, Excel, PowerPoint, PDF, file nén và mọi file trên 10 MB không lên git. `.gitignore` chuẩn đã chặn; đừng ép thêm bằng `git add -f`.
- File gửi khách ghi số phiên bản trong tên, ví dụ `trao-doi/bao-gia-v7.docx`. Bản mới là file mới (`-v8`), không ghi đè bản đã gửi.
- Cần commit một file nhị phân (logo, ảnh mẫu cho test) thì thêm ngoại lệ `!<đường dẫn>` vào `.gitignore` kèm dòng `# ly do: ...` ngay trên.
- Xem file nào chưa đẩy: `"$HOME/.innomation/bin/media-sync" status`. Đẩy lên SharePoint: `"$HOME/.innomation/bin/media-sync" push` (cũng chạy trong `innomation sync`). Chưa đăng nhập hoặc token hết hạn thì bảo dev chạy `"$HOME/.innomation/bin/media-sync" login`; chưa có quyền ghi thì nhờ PM cấp.

## Phiên bản tài liệu

Khi một lần push có đổi tài liệu trong `docs/`, `trao-doi/`, `infra/` hay `mau/`, chạy trước khi push:

```
"$HOME/.innomation/bin/innomation" sync --message "<mô tả ngắn thay đổi tài liệu>"
```

Lệnh này tăng số trong `docs/phien-ban.md`. Cập nhật dòng `Phiên bản: N` ở đầu các file markdown vừa đổi theo `core.md` mục 4; file không sửa được đầu (ảnh, Word) thì chỉ ghi trong sổ. Không tự sửa tay `docs/phien-ban.md` và `docs/media.md`.

Khi dev nói "đánh dấu production" (đã triển khai lên production):

```
"$HOME/.innomation/bin/innomation" version production
```

Thêm `--tag <ten-tag>` nếu dev muốn kèm git tag phát hành. Trước khi tạo tag, nói rõ tên tag và chờ dev xác nhận.
