# Hướng dẫn cho PM

Tài liệu này dành cho PM của Innomation. Phần 1 là việc làm một lần: đăng ký ứng dụng Microsoft Entra để công cụ
`media-sync` đăng nhập và đẩy tài liệu lên SharePoint. Phần 2 tạo thư viện "Du-an", phần 3 và 4 cấp quyền, phần 5
đưa bộ chuẩn lên GitHub để dev cài plugin.

## Phần 1: Đăng ký ứng dụng Entra cho media-sync

Bạn cần quyền quản trị tenant (Application Administrator hoặc Global Administrator). Ứng dụng này không có bí mật
(secret): dev đăng nhập bằng tài khoản của chính mình, nên không có gì nhạy cảm phải lưu vào repo.

### 1.1. Đăng ký ứng dụng

**Cách nhanh:** chạy `powershell -ExecutionPolicy Bypass -File scripts\pm\dang-ky-media-sync.ps1` từ thư mục repo này.
Script làm hết mục 1.1–1.3 (tạo ứng dụng, bật public client, thêm quyền, admin consent) rồi in `tenantId` và `clientId`.
Chạy lại không tạo trùng. Muốn làm tay trên giao diện thì theo các bước dưới.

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
quyền **Contribute** trên thư viện `Du-an` (cách làm ở phần 3.1). Nếu thiếu, `media-sync push` báo "Bạn chưa có quyền ghi vào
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

**Kết quả thử ngày 23/12/2026** (tenant teraboxcomvn, site `sites/innomation`, thư viện tên **Projects**):

- Đăng nhập bằng mã thiết bị chạy được, nên `dangNhapMacDinh` là `device-code`.
- Đẩy thử vào `Customer/INNOMATION/thu-media-sync`: một file nhỏ, một file 30 MB và một file 120 MB bị ngắt giữa chừng rồi
  đẩy tiếp. Cả ba lên đủ, nội dung khớp từng byte (so mã quickXorHash của SharePoint), `docs/media.md` có link mở được và
  ghi đúng tên người đẩy.

## Phần 2: Tạo thư viện "Du-an" trên SharePoint

Giao diện SharePoint Online thay đổi theo thời gian, tên nút dưới đây theo giao diện hiện đại (modern experience). Nếu
nút nào có nhãn hơi khác, tìm nút cùng chức năng ở cùng vị trí.

### 2.1. Tạo thư viện

1. Mở site SharePoint đã dùng ở `siteUrl` (phần 1.4). Bạn cần là Owner của site.
2. Trên trang chủ site, bấm **+ New** > **Document library**.
3. Chọn **Blank library**.
4. **Name**: `Du-an` (đúng chữ hoa, có dấu gạch ngang, không dấu tiếng Việt, vì `thuVien` trong `chuan.json` mặc định là
   `Du-an`). Bỏ chọn **Show in site navigation** nếu không muốn hiện trên thanh bên. Bấm **Create**.

Tên thư viện trong `chuan.json` phải khớp với tên bạn đặt. Nếu đặt tên khác, sửa `thuVien` cho khớp.

### 2.2. Tạo cây thư mục

Mở thư viện `Du-an`, dùng **+ New** > **Folder** để tạo từng thư mục. Cây cần có (theo spec mục 7.1):

```
Du-an/
  Customer/
    TATC/
      XGA/
      TTHC/
    SKHCN/
    LOF/
    TERABOX/
    INNOMATION/
  Product/
    Agentflow/
    RPA/
```

Các bước:

1. Tạo hai thư mục ở gốc: `Customer` và `Product`.
2. Vào `Customer`, tạo `TATC`, `SKHCN`, `LOF`, `TERABOX`, `INNOMATION`. Vào `TATC`, tạo `XGA` và `TTHC`.
3. Vào `Product`, tạo `Agentflow` và `RPA`. Thư mục phiên bản (ví dụ `Agentflow/v3.0`) không tạo tay: `media-sync snapshot <phiên bản>` tạo khi phát hành.

Tên thư mục viết hoa, ngắn, không dấu (trừ `Agentflow` viết đúng như trên).

Năm thư mục con của từng dự án (`docs`, `trao-doi`, `infra`, `media`, `mau`) **không cần tạo tay**. Khi tạo dự án mới, bạn
có thể chạy:

```
node plugins/innomation-dev/bin/media-sync.mjs mkdir Customer/TATC/XGA
```

Lệnh này tạo thư mục dự án cùng năm thư mục con (`docs`, `trao-doi`, `infra`, `media`, `mau`) bằng tài khoản đang đăng nhập. Lệnh
không đụng tới quyền: bước dừng kế thừa quyền của `infra/` ở phần 3.3 vẫn phải làm tay trên giao diện SharePoint.
`media-sync` cũng tự tạo thư mục còn thiếu khi đẩy file. Nên tạo thư mục bằng `mkdir` trước, rồi cấp quyền cho `infra/`,
để file hạ tầng không bao giờ nằm ở thư mục chưa tách quyền.

Muốn kiểm tra, chạy `media-sync ls Customer/TATC/XGA` để liệt kê nội dung thư mục.

### 2.3. Bật lịch sử phiên bản

Thư viện tài liệu mới thường đã bật sẵn, nhưng hãy kiểm tra:

1. Trong thư viện `Du-an`, bấm biểu tượng bánh răng **Settings** (góc trên bên phải) > **Library settings**. Nếu không
   thấy, bấm **Settings** > **Site contents**, bấm dấu ba chấm cạnh `Du-an`, chọn **Settings**.
2. Bấm **Versioning settings**.
3. **Create a version each time you edit a file in this library**: chọn **Create major versions**.
4. **Require content approval** để **No**. **Require Check Out** để **No** (nếu bật, `media-sync` không tải lên được).
5. Phần giới hạn số phiên bản (**Keep the following number of major versions**): bỏ chọn ô giới hạn này để giữ
   không giới hạn, hoặc đặt số lớn như `500`. Bấm **OK**.

SharePoint giữ bản cũ mỗi khi `media-sync push` tải bản mới lên cùng đường dẫn. Đó là lưới an toàn khi hai dev đẩy cùng một
file, hoặc khi ai đó xoá nhầm (thùng rác của site giữ file đã xoá 93 ngày).

## Phần 3: Cấp quyền cho dev và hạ tầng

Nên dùng nhóm (group) thay vì cấp quyền cho từng người, để thêm hay bớt dev chỉ cần sửa một chỗ.

### 3.1. Tạo nhóm và cấp Contribute cho dev

1. Mở site, bấm **Settings** > **Site permissions** > **Advanced permissions settings**. Trang cài đặt quyền cổ điển
   mở ra.
2. Bấm **Create Group** (trong thanh công cụ **Permissions**). **Name**: `Dev Innomation`. Chọn người sở hữu là bạn.
   Ở phần **Give Group Permission to this Site**, bỏ chọn mọi quyền (hoặc chỉ chọn **Read** nếu giao diện bắt buộc phải chọn).
   Không cấp Contribute trên cả site, vì quyền Contribute chỉ cấp ở cấp thư viện ở bước 3 bên dưới. Bấm **Create**. Rồi thêm các dev vào nhóm bằng
   **New** > **Add Users to this Group**.
3. Để cấp quyền riêng cho thư viện `Du-an`: mở thư viện, bấm **Settings** > **Library settings** > **Permissions for this
   document library**. Nếu thư viện đang kế thừa quyền của site, bấm **Stop Inheriting Permissions**. Bấm **Grant
   Permissions**, nhập `Dev Innomation`, mở **Show options**, chọn **Contribute**, bỏ chọn gửi email nếu không cần,
   bấm **Share**.

Quyền Contribute gồm cả xoá. Công cụ `media-sync` không bao giờ gửi lệnh xoá, và thùng rác cùng lịch sử phiên bản là lưới
an toàn.

Người trong nhóm dự án hay nhóm hạ tầng (phần 3.3) cũng phải nằm trong nhóm `Dev Innomation`, hoặc được cấp ít nhất **Read**
trên thư viện `Du-an`. Nếu không, họ không đi qua được các thư mục cha (`Customer`, `TATC`...) và `media-sync` tra đường dẫn
sẽ lỗi.

Quyền này phải khớp với phần 1.3: mỗi dev cần quyền ghi trên thư viện thì `media-sync push` mới chạy được.

### 3.2. Tạo nhóm hạ tầng

1. Quay lại **Advanced permissions settings** > **Create Group**.
2. **Name**: `Ha tang Innomation`. Ở phần quyền trên site, bỏ chọn mọi quyền (hoặc chỉ **Read** nếu bắt buộc), vì quyền ghi vào
   từng `infra/` được cấp riêng ở bước 3.3.
3. Thêm người phụ trách hạ tầng vào nhóm (người có tên trong `haTang` của `.innomation.json` và `CODEOWNERS`).

### 3.3. Tách quyền cho thư mục `infra/` của từng dự án

Làm một lần cho mỗi dự án, bằng tài khoản PM, sau khi thư mục `infra/` đã có. Chuẩn bị trước một **nhóm dự án** (ví dụ
`Du an TATC-XGA`) gồm những dev làm dự án đó. Tạo nhóm giống bước 3.1, cũng không cấp quyền trên site; quyền Contribute
chỉ cấp trên `infra/` ở bước 5 dưới đây.

Ví dụ với `Customer/TATC/XGA/infra`:

1. Trong thư viện `Du-an`, đi tới thư mục `Customer/TATC/XGA`. Bấm dấu ba chấm cạnh thư mục `infra` > **Manage
   access**.
2. Trong ngăn **Manage access**, bấm dấu ba chấm (**...**) ở góc trên > **Advanced**. Trang **Permissions** mở ra.
3. Bấm **Stop Inheriting Permissions** > **OK**. Từ lúc này thư mục có quyền riêng, bản sao của quyền cũ.
4. Chọn các nhóm không cần có (ví dụ `Dev Innomation`, nhóm thành viên site, `Visitors`), bấm **Remove User Permissions**
   > **OK**. Giữ lại chủ sở hữu site và bạn để khỏi tự khoá mình.
5. Bấm **Grant Permissions**, thêm nhóm dự án (`Du an TATC-XGA`) và nhóm hạ tầng (`Ha tang Innomation`) với quyền
   **Contribute**, rồi **Share**.
6. Kiểm tra bằng **Check Permissions**: nhập tên một dev ngoài nhóm dự án, kết quả phải là **None**.

Lặp lại cho từng dự án. Người đang đứng trong nhóm `Dev Innomation` nhưng không thuộc dự án đó sẽ không còn mở được
`infra/` của dự án (đúng ý spec).

Lưu ý: nếu mở trang **Permissions** mà không có nút **Stop Inheriting Permissions**, thư mục đã có quyền riêng. Một dev
không thuộc nhóm dự án gặp lỗi 403 khi `media-sync push` file trong `infra/` là hành vi đúng, không phải lỗi.

## Phần 4: Người ngoài nhóm dev (Tuấn, Linh trên Customer/LOF)

Những người này chỉ đọc, và gửi file vào qua một link riêng, không cần Contribute.

### 4.1. Quyền Read trên thư mục khách hàng

Nếu Tuấn và Linh không có tài khoản trong tenant, họ phải được mời làm khách (guest). Việc này cần tenant cho phép chia sẻ
với khách bên ngoài (SharePoint admin center > **Policies** > **Sharing**, mức **New and existing guests** trở lên, và site
cũng không chặn). Đây là điều kiện khác với link Anyone ở phần 4.2. Nếu họ đã có tài khoản trong tenant thì không cần mời.

1. Trong thư viện `Du-an`, vào `Customer`. Bấm dấu ba chấm cạnh thư mục `LOF` > **Manage access**.
2. Bấm dấu ba chấm (**...**) > **Advanced** > **Stop Inheriting Permissions** > **OK**, giống bước 3.3. Giữ nhóm `Dev
   Innomation` (dev vẫn cần ghi vào LOF) và xoá các nhóm khác không cần, như **Visitors**.
3. Bấm **Grant Permissions**, nhập tên hoặc email của Tuấn và Linh, mở **Show options**, chọn **Read**, bấm **Share**.
4. Kiểm tra bằng **Check Permissions**: Tuấn và Linh chỉ có **Read** trên `LOF`, và không thấy các khách hàng khác.

Tách quyền để hai người này không thừa hưởng quyền rộng hơn từ cấp trên (ví dụ nếu họ nằm trong nhóm **Visitors** của site,
họ sẽ đọc được cả thư viện).

### 4.2. Link "Request files"

Link này cho phép gửi file vào mà không xem hay sửa được file đã có.

1. Chọn thư mục nhận file, nên dùng `trao-doi/` của dự án (ví dụ `Customer/LOF/<du-an>/trao-doi`) vì đã có trong cây chuẩn.
   Chọn thư mục đó, bấm **Request files** trên thanh lệnh (hoặc dấu ba chấm **...** > **Request files**). Tên nút có thể khác
   một chút theo phiên bản.
2. Đặt tên cho yêu cầu, bấm **Next**, rồi nhập email Tuấn và Linh, hoặc bấm **Copy link** để gửi cho họ.
3. Bấm **Send**.

Điều kiện: **link Request files là link dạng Anyone**, nên chỉ làm được khi quản trị SharePoint cho phép chia sẻ
Anyone ở cấp tenant và ở cấp site. Kiểm tra:

- **Tenant**: vào SharePoint admin center (`https://<tenant>-admin.sharepoint.com`) > **Policies** > **Sharing**. Mức chia sẻ
  của **SharePoint** phải là **Anyone**.
- **Site**: trong SharePoint admin center > **Sites** > **Active sites**, chọn site > **Policies** (hoặc **Settings** >
  **Sharing**), mức của site phải cho phép Anyone.

Nếu không bật được, không có tính năng này; đó là quyết định của quản trị tenant, không phải lỗi cấu hình của bạn. Hãy nhờ
quản trị viên bật, hoặc dùng cách thay thế dưới đây.

**Cách thay thế: thư mục nhận file riêng.** Cách này **thêm một thư mục ngoài cây chuẩn ở spec 7.1**, nên chỉ dùng khi
không có Request files:

1. Tạo thư mục `nhan-file` trong thư mục dự án (ví dụ `Customer/LOF/<du-an>/nhan-file`).
2. Mở **Manage access** > **...** > **Advanced** > **Stop Inheriting Permissions** > **OK** (thư mục đang kế thừa quyền Read
   từ `LOF`).
3. **Grant Permissions** cho Tuấn và Linh với quyền **Contribute**, bấm **Share**.

Rủi ro: Contribute cho phép sửa và xoá cả file đã có trong thư mục đó, khác với Request files (không sửa được file có sẵn).
Vì vậy chỉ để thư mục này nhận file mới, không để file khác vào, và chuyển file đã nhận sang `trao-doi/` sau khi nhận. Lịch sử phiên bản
và thùng rác vẫn là lưới an toàn.

## Phần 5: Đưa bộ chuẩn lên GitHub và cài plugin

Bước này chỉ làm sau khi bạn (PM) quyết định tổ chức GitHub sẽ chứa repo. Chưa quyết định thì chưa đẩy gì lên GitHub.

### 5.1. Điền `orgs.khac`

Mở `plugins/innomation-dev/config/chuan.json`, mục `orgs`: `agentflow` giữ `reflexify`, ô `khac` điền tên tổ chức GitHub
cho các dự án không phải AgentFlow, ví dụ `"khac": "innomation"` (thay bằng tổ chức bạn chọn). Commit thay đổi này cùng với các
ô SharePoint ở phần 1.4. File chỉ chứa tenant ID, client ID, địa chỉ site, tên tổ chức. Những thứ đó không phải bí mật.
Không bao giờ ghi token, mật khẩu hay nội dung `.env` vào repo.

### 5.2. Đẩy repo này lên GitHub (private)

Lệnh dưới đây tạo repo private trong tổ chức bạn chọn (tên repo do bạn đặt, ví dụ `innomation-standards`), đặt remote `origin`
và đẩy nhánh đang đứng. Chạy từ thư mục repo này, chỉ sau khi bạn đã quyết định:

```
gh repo create <org>/<repo> --private --source . --remote origin --push
```

Nhánh được đẩy là nhánh hiện tại. Plugin cài từ nhánh mặc định của repo, nên hãy gộp công việc vào `main` và chạy lệnh khi
đang ở `main`. Nếu nhánh mặc định của repo khác `main`, dùng tên đó. Không dùng `--force`.

### 5.3. Dev cài plugin

Mỗi dev cần:

- Chạy `gh auth login` một lần (lệnh `gh` dùng cho `bd github sync`, và Claude Code dùng tài khoản này để lấy repo
  private).
- Có quyền đọc repo `<org>/<repo>` (được thêm vào tổ chức hoặc vào repo).

Rồi trong Claude Code:

```
/plugin marketplace add reflexify/innomation-standards
/plugin install innomation-dev@innomation
```

`innomation` là tên marketplace (khai báo trong `.claude-plugin/marketplace.json`), `innomation-dev` là tên plugin. Khi bộ
chuẩn đổi, dev cập nhật bằng `/plugin marketplace update innomation`; xem `CHANGELOG.md` để biết thay đổi. Hướng dẫn
vận hành hằng ngày của dev ở `docs/so-tay-dev.md`.
