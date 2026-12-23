---
description: Dựng dự án mới theo bộ chuẩn Innomation trên máy dev (chưa cần repo GitHub)
---

# /new-project

Quy tắc về thư mục, đặt tên và nhánh SharePoint nằm ở `${CLAUDE_PLUGIN_ROOT}/core.md`. Đọc file đó trước, không tự nghĩ ra quy tắc khác.

Yêu cầu máy: Git từ 2.56.1 trở lên (nếu không beads không đồng bộ được qua GitHub; `innomation check` báo mục `git-version`) và đường dẫn dự án ngắn, dạng `C:\Projects\<khach-hang>\<du-an>`. Đường dẫn dài trên Windows làm git và beads lỗi.

## Các bước

1. **Hỏi khách hàng.** Chạy `node "${CLAUDE_PLUGIN_ROOT}/bin/media-sync.mjs" ls Customer` để lấy các mã đã có trên SharePoint. Nếu chưa đăng nhập thì báo dev chạy `media-sync login` rồi làm tiếp. Cho dev xem các mã gần giống với tên họ nhập (tránh `SKHCN` và `SO-KHCN` cùng tồn tại); chỉ thêm mã mới khi dev đã xem và xác nhận.
2. **Hỏi dự án và loại:** tên dự án (mã ngắn, viết hoa, không dấu) và loại `agentflow` hay `khac`.
3. **Hỏi nhánh SharePoint:** `Customer/<MA_KH>/<MA_DU_AN>`, hoặc `Product/<san-pham>/<phien-ban>` nếu là thứ công ty bán như sản phẩm. Dự án nội bộ để ở `Customer/INNOMATION/<du-an>` hoặc `Customer/TERABOX/<du-an>`.
4. **Hỏi hai người xử lý hạ tầng** (tên đăng nhập GitHub).
5. **Tạo thư mục** `C:\Projects\<khach-hang>\<du-an>\` (tên thường, không dấu, nối bằng `-`) rồi vào thư mục đó. Dự án AgentFlow thì chạy `agentflow-app init` của SDK trước, để SDK tự ghi `README.md`, `AGENTS.md`, `CLAUDE.md`.
6. **Dựng chuẩn:**

   ```
   node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" init --customer <khach-hang> --project <du-an> --type <agentflow|khac> --sharepoint <nhanh-sharepoint> --infra-owners <a,b>
   ```

7. **Kiểm tra:** chạy `node "${CLAUDE_PLUGIN_ROOT}/bin/innomation.mjs" check` và báo kết quả. Mục nào lỗi thì nói rõ cách sửa.
8. **In tin nhắn để dev gửi PM xin tạo repo**, điền sẵn:
   - tên repo `<khach-hang>-<du-an>`, private;
   - org: `reflexify` nếu là app AgentFlow, còn lại theo `config/chuan.json`;
   - topic `kh-<khach-hang>` và `innomation-du-an`;
   - hai người hạ tầng và tên dev cần thêm làm collaborator;
   - nhánh SharePoint đã chọn.

Dặn dev: chưa có remote vẫn làm việc bình thường, task ghi vào beads qua skill `task-tracking`. Khi PM báo repo đã tạo thì chạy `/connect-repo`.

Không bao giờ in nội dung `.env` hay token ra màn hình.
