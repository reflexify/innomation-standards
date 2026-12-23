# Hướng dẫn cho PM

Tài liệu này dành cho PM của Innomation. Phần 1 là việc làm một lần: đăng ký ứng dụng Microsoft Entra để công cụ
`media-sync` đăng nhập và đẩy tài liệu lên SharePoint. Các phần tiếp theo sẽ được thêm vào cuối tài liệu này.

## Phần 1: Đăng ký ứng dụng Entra cho media-sync

Bạn cần quyền quản trị tenant (Application Administrator hoặc Global Administrator). Ứng dụng này không có bí mật
(secret): dev đăng nhập bằng tài khoản của chính mình, nên không có gì nhạy cảm phải lưu vào repo.

### 1.1. Đăng ký ứng dụng

1. Vào <https://entra.microsoft.com>, chọn **Identity** > **Applications** > **App registrations** > **New registration**.
2. **Name**: `media-sync`.
3. **Supported account types**: chọn **Accounts in this organizational directory only** (single tenant).
4. **Redirect URI**: chọn nền tảng **Public client/native (mobile & desktop)** và nhập `http://localhost`.
5. Bấm **Register**.
6. Ở trang **Overview**, ghi lại hai giá trị: **Application (client) ID** và **Directory (tenant) ID**.

### 1.2. Bật public client

1. Vào **Authentication** (hoặc **Authentication (Preview)**).
2. Kiểm tra **Redirect URI** `http://localhost` nằm dưới nền tảng **Mobile and desktop applications**. Không thêm cổng,
   vì Microsoft tự bỏ qua cổng khi so khớp địa chỉ `localhost`.
3. Kéo xuống **Advanced settings**, đặt **Allow public client flows** là **Yes**, rồi bấm **Save**.

### 1.3. Cấp quyền và admin consent

1. Vào **API permissions** > **Add a permission** > **Microsoft Graph** > **Delegated permissions**.
2. Thêm hai quyền: `Sites.ReadWrite.All` và `User.Read` (`offline_access` được cấp kèm khi đăng nhập).
3. Bấm **Grant admin consent for <tên tenant>** và xác nhận. Cột **Status** của hai quyền phải hiện dấu tích xanh.

Quyền là loại delegated: công cụ chỉ ghi được những nơi mà chính dev đăng nhập có quyền. Vì vậy hãy cấp cho mỗi dev
quyền **Edit** trên thư viện tài liệu của site SharePoint. Nếu thiếu, `media-sync push` báo "Bạn chưa có quyền ghi vào
thư viện, nhờ PM cấp".

### 1.4. Điền cấu hình vào repo

Mở `plugins/innomation-dev/config/chuan.json`, mục `sharepoint`, điền:

| Ô | Giá trị |
|---|---|
| `tenantId` | Directory (tenant) ID ở bước 1.1 |
| `clientId` | Application (client) ID ở bước 1.1 |
| `siteUrl` | Địa chỉ site SharePoint, ví dụ `https://<tenant>.sharepoint.com/sites/<ten-site>` |
| `thuVien` | Tên thư viện tài liệu, mặc định `Du-an` |
| `dangNhapMacDinh` | `device-code` hoặc `browser`, chọn theo bước 1.5 |

Ba giá trị trên (tenant ID, client ID, địa chỉ site) không phải bí mật, được phép commit. Không bao giờ ghi token hay
mật khẩu vào repo. Token đăng nhập của từng dev nằm ngoài repo, ở `%APPDATA%\innomation\media-sync\token.json`
(Windows) hoặc `~/.config/innomation/media-sync/token.json` (macOS, Linux).

### 1.5. Kiểm tra Conditional Access và chọn cách đăng nhập

`media-sync login` có hai cách:

- **Mã thiết bị** (`device-code`, mặc định): công cụ in một mã, dev mở trang Microsoft và nhập mã. Chạy được cả khi máy
  không mở được trình duyệt.
- **Trình duyệt** (`browser`, chạy `media-sync login --browser`): công cụ mở trình duyệt và nhận kết quả qua
  `http://localhost`.

Nhiều tổ chức chặn đăng nhập bằng mã thiết bị qua Conditional Access. Cách kiểm tra:

1. Vào **Entra** > **Protection** > **Conditional Access** > **Policies**, mở từng chính sách đang bật áp dụng cho
   ứng dụng này hoặc cho mọi ứng dụng.
2. Trong **Conditions** > **Authentication flows**, xem **Device code flow** có đang bị chặn (Block) không.
3. Cách chắc nhất: tự chạy `media-sync login` bằng tài khoản dev. Nếu gặp lỗi `AADSTS53003` hoặc `AADSTS50199`, công
   cụ sẽ báo "Tổ chức đang chặn đăng nhập bằng mã thiết bị. Chạy: media-sync login --browser".

Kết luận:

- Mã thiết bị không bị chặn: giữ `"dangNhapMacDinh": "device-code"`.
- Mã thiết bị bị chặn: đặt `"dangNhapMacDinh": "browser"` và dặn dev chạy `media-sync login --browser`.

### 1.6. Kiểm tra sau khi cấu hình

Sau khi `media-sync` có lệnh `login`, chạy thử bằng tài khoản của bạn:

```
node plugins/innomation-dev/bin/media-sync.mjs login
```

Đăng nhập xong, công cụ lưu tên hiển thị của bạn vào file token để ghi tên người đẩy tài liệu. Ghi kết quả thử (mã
thiết bị có chạy được không) vào phần này để cả nhóm biết nên dùng cách nào.

Các phần tiếp theo của hướng dẫn (vận hành hằng ngày, cấp quyền cho dev, xử lý sự cố) sẽ được thêm bên dưới.
