---
description: Nối dự án trên máy với repo GitHub chính thức, đẩy code, đồng bộ beads và GitHub Issues lần đầu
argument-hint: <owner>/<ten-repo>
---

# /connect-repo

Dùng khi PM đã tạo repo (xem `/create-repo`). Quy ước task và đồng bộ ở `${CLAUDE_PLUGIN_ROOT}/core.md` mục 3 và skill `task-tracking`.

## Các bước

1. Hỏi `owner/ten-repo` nếu chưa có. Kiểm tra `git status` sạch (commit hết việc đang làm dở, hỏi dev nếu có thay đổi lạ).
2. **Ghi repo vào cấu hình dự án:** sửa `.innomation.json`, đặt `"repo": "<owner>/<ten-repo>"` (giữ nguyên các khoá khác), rồi commit riêng file này (`git commit -m "chuan: noi repo <owner>/<ten-repo>" -- .innomation.json`) để lần push đầu đã có khoá `repo`.
3. **Trình bày kế hoạch và chờ dev xác nhận rõ ràng** trước khi đẩy lên mạng: remote là gì, nhánh nào sẽ push, dữ liệu beads sẽ lên nhánh dữ liệu riêng của repo.
4. Thêm remote và push lần đầu (không bao giờ `--force`):

   ```
   git remote add origin https://github.com/<owner>/<ten-repo>.git
   git push -u origin <nhanh-hien-tai>
   ```

   Nếu remote đã có hoặc push bị từ chối vì repo không rỗng, dừng lại và báo dev, không tự xử lý.
5. **Đặt nơi đồng bộ beads và đẩy lần đầu:** chạy

   ```
   node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" sync --message "Nối repo chính thức"
   ```

   Lệnh này tự đặt `github.repository` cho beads theo `repo` trong `.innomation.json` (tương đương `bd config set github.repository <owner>/<ten-repo>`), **đặt Dolt remote `origin` cho beads** (`bd init` chạy từ lúc tạo dự án, khi chưa có `origin`, nên chưa có nơi đồng bộ; `innomation sync` và hook đầu phiên tự thêm `bd dolt remote add origin git+<url origin> --allow-git-origin` nếu thiếu), đẩy beads bằng `bd dolt push`, đẩy lên GitHub Issues bằng `bd github sync --push-only` và đẩy tài liệu lên SharePoint. Nếu `bd dolt push` bị từ chối vì có thay đổi của người khác (`rejected`), dừng lại, bảo dev chạy `bd dolt pull` rồi thử lại. Lỗi khác thì đọc nguyên văn thông báo của bd; không `--force`. Máy của dev thứ hai (đã clone repo này) không dùng lệnh này mà chạy `bd bootstrap` (xem sổ tay dev, mục "Tham gia dự án đã có").
6. **Ghi số issue vào file plan:** với mỗi file plan trong `docs/superpowers/plans/` có mã beads, chạy `bd list` để lấy số issue GitHub của epic và từng việc con, ghi cạnh mã beads (dạng `bd-a3f8.1 (#12)`).
7. Commit thay đổi ở file plan, rồi hỏi dev có muốn push commit này không (lần push đầu ở bước 4 đã xong). Trước khi push, chạy lại `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" sync --message "..."` như skill `task-tracking` dặn.

Không in token hay nội dung `.env`. Mã GitHub do `innomation sync` tự lấy từ `gh auth token` cho đúng lệnh đó.
