<!-- innomation:chuan:bat-dau -->
## Chuẩn làm việc Innomation (plugin `innomation-dev`, không sửa tay giữa hai dấu mốc)

- Đọc `core.md` của plugin `innomation-dev`: cấu trúc thư mục, cách đặt tên, quy ước task, sổ phiên bản. Đó là nơi duy nhất ghi các quy tắc này.
- Năm thư mục chuẩn: `docs/` (git + SharePoint), `trao-doi/` (chỉ SharePoint), `infra/` (git + SharePoint), `media/` (chỉ SharePoint), `mau/` (hồ sơ và file đầu vào, đầu ra mẫu của flow; git + SharePoint).
- Mọi task, bug, ý tưởng đều ghi vào beads qua skill `task-tracking`. Không ghi task vào file markdown.
- Dùng skill `project-docs` trước khi thêm file mới và trước mỗi lần push: đặt file đúng thư mục, tăng phiên bản tài liệu nếu có đổi.
- Không đưa mật khẩu, khoá hay token vào `infra/` hay bất kỳ file nào trong repo.
- File video, ảnh, Word, Excel, PDF, nén và file trên 10 MB không lên git; `media-sync` đẩy chúng lên SharePoint.
- Tên thư mục và file trên máy: chữ thường, không dấu, nối bằng `-`.
- Phần riêng của dự án viết bên dưới khối này.
<!-- innomation:chuan:ket-thuc -->
