# Sổ tay dev

Đọc khoảng 10 phút là làm được. Quy tắc chi tiết (thư mục, đặt tên, bảng task, sổ phiên bản) nằm ở một nơi duy nhất:
`plugins/innomation-dev/core.md`. Sổ tay này chỉ hướng dẫn thao tác, không chép lại quy tắc.

## 1. Cài đặt một lần

**Cần có:** Windows, Git for Windows từ **2.56.1** trở lên (thấp hơn thì beads không đồng bộ được qua GitHub), Node từ 20 trở
lên, tài khoản GitHub trong tổ chức, Claude Code.

1. Đăng nhập GitHub CLI: `gh auth login`.
2. Cài beads đúng bản ghim: `npm install -g @beads/bd@1.4.0`.
3. Cài plugin trong Claude Code (tên `<org>/<repo>` do PM chọn khi đưa bộ chuẩn lên GitHub, hỏi PM):

   ```
   /plugin marketplace add <org>/<repo>
   /plugin install innomation-dev@innomation
   ```

4. Đăng nhập SharePoint lần đầu: `media-sync login`. Làm theo mã thiết bị (device code) hiện trên màn hình. Nếu tổ chức chặn
   device code, dùng `media-sync login --browser`. Chưa có quyền ghi vào thư viện thì nhờ PM cấp.
5. Mở phiên Claude Code đầu tiên: hook đầu phiên tự ghi các lệnh `innomation` và `media-sync` vào `~/.innomation/bin/`.

**Đường dẫn dự án phải ngắn:** `C:\Projects\<khach-hang>\<du-an>` (tên thường, không dấu). Đường dẫn dài làm git và beads
(`bd dolt push`) lỗi trên Windows.

## 2. Ngày làm việc mẫu

| Việc | Nói với Claude | Claude làm |
|---|---|---|
| Mở phiên | "Hôm nay làm gì tiếp?" | Kéo beads, chạy `bd ready`, gợi ý việc con của epic đang dở |
| Lập kế hoạch | "Lập plan cho tính năng X" | Viết plan; mỗi feature là một epic, mỗi task là một việc trong beads |
| Bắt đầu task | "Làm task bd-a3f8.1" | `bd update --claim`; nếu đã có người nhận thì dừng và hỏi bạn |
| Xong task | "Xong task này, đã test" | `bd close` kèm lý do (làm gì, commit nào) |
| Ý tưởng, việc phát sinh | "Ghi ý tưởng: thêm xuất báo cáo PDF" | Tạo task nhãn `y-tuong`, trạng thái `deferred` |
| Nhận file khách gửi | "Có file báo giá khách gửi, cất giúp" | Đặt vào `trao-doi/` (chỉ SharePoint, không lên git) |
| Push | "Push giúp tôi" | Chạy `innomation sync --message "..."` trước, rồi `git push` |

Lệnh `innomation sync --message "<mô tả>"` làm một mạch: ghi phiên bản tài liệu (`docs/phien-ban.md`), đẩy file lên SharePoint,
`bd dolt push`, đẩy beads lên GitHub Issues. Bạn không cần gõ tay; Claude chạy theo skill `task-tracking`. Chỉ sau khi nó
thành công mới `git push`. Task ghi ở beads, không ghi vào file markdown.

Đã triển khai production thì nói "đánh dấu production".

### Cái gì ở đâu

- **Git:** code, `CLAUDE.md`, `.innomation.json`; `docs/` và `infra/` lên cả git lẫn SharePoint.
- **Chỉ SharePoint:** `trao-doi/` và `media/`. Video, ảnh, Word, Excel, PDF, file nén, file trên 10 MB không lên git.
- **GitHub Issues:** chỉ để PM xem, một chiều từ beads. Đừng sửa issue ở đó.

Chi tiết ở `core.md` mục 1 đến 3.

## 3. Dự án mới và dự án cũ

**Dự án mới**

1. Dev gõ `/new-project`: Claude hỏi khách hàng, dự án, loại, nhánh SharePoint, hai người xử lý hạ tầng, dựng thư mục chuẩn rồi
   in tin nhắn xin PM tạo repo. Chưa có repo vẫn làm việc bình thường, task ghi vào beads.
2. PM chạy `/create-repo` (tạo repo, nhãn, collaborator, thư mục SharePoint).
3. Khi PM báo xong, dev gõ `/connect-repo <owner>/<ten-repo>` để nối remote, push lần đầu và đồng bộ lần đầu.

**Dự án có sẵn**

1. `/adopt-standard --check`: chỉ báo cáo cái còn thiếu, không sửa gì.
2. `/adopt-standard`: tạo nhánh `chore/adopt-standard`, bổ sung phần thiếu, giữ nguyên cái đã có, mở PR (chờ bạn xác nhận
   trước khi push). Claude không merge PR.

## 4. Khi gặp lỗi

| Hiện tượng | Cách xử lý |
|---|---|
| `bd dolt push` bị từ chối (người khác vừa đẩy) | Chạy `bd dolt pull`, rồi thử lại. **Không bao giờ `--force`.** Hai người nhận cùng một việc cũng gây lỗi này: báo nhau, đừng tự quyết |
| `bd dolt push` lỗi đường dẫn quá dài | Dời dự án về đường dẫn ngắn `C:\Projects\<khach-hang>\<du-an>` |
| SharePoint báo 403 | Bạn chưa có quyền ghi vào thư viện: nhờ PM cấp |
| "Chạy lại: media-sync login" | Token hết hạn: chạy `media-sync login` |
| `git add` bỏ qua file nhị phân (do `.gitignore`) hoặc pre-commit chặn file trên 10 MB | Chuyển file vào `media/` (hoặc `trao-doi/`); cần commit thật (logo, ảnh mẫu test) thì thêm `!<đường dẫn>` vào `.gitignore` kèm dòng `# ly do: ...` |
| Kiểm tra máy và dự án | `innomation check` (mục `[LỖI]` kèm cách sửa) |

Pre-push hook và hook đầu phiên không bao giờ chặn git hay Claude; nếu có việc đồng bộ chưa xong, chúng chỉ in cảnh báo.

## 5. Liên quan

- Quy tắc chuẩn: `plugins/innomation-dev/core.md`
- Hướng dẫn PM: `docs/huong-dan-pm.md`
- Ghi chép thí nghiệm beads (lỗi và giới hạn đã biết): `docs/ghi-chep/beads-thi-nghiem.md`
