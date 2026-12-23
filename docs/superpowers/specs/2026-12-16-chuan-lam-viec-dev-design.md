# Chuẩn làm việc cho dev: thư mục, task trên GitHub Issues, tài liệu lên SharePoint

Ngày 16/12/2026, cập nhật 18/12/2026 theo buổi làm việc với anh Thịnh (senior) và anh Nha, và quyết định dùng beads. Trạng thái: chờ duyệt. Thay
cho thiết kế portal AgentFlow (đã gỡ khỏi repo, xem tag `portal-agentflow-v1`).

## 1. Vì sao làm lại

Bản portal AgentFlow (tiến độ trong `docs/status.json`, đồng bộ vào app, hỏi đáp trên tài liệu) đã làm xong và demo trên
sandbox ngày 16/12. Cuộc họp daily cùng ngày không chọn hướng đó. Các anh senior góp ý như sau.

- **Chuẩn hoá trước, tổng hợp sau** (anh Thịnh): "mỗi người phải chuẩn đã rồi thì cái tổng hợp mới chuẩn". Mọi dự án theo
  cùng một cấu trúc thư mục **khách hàng → dự án**, chứa code, tài liệu, nháp và video.
- **Task, bug, backlog nằm trên GitHub Issues** (anh Tiến):
  - Khi Claude lập plan ra N task thì tạo N issue.
  - Claude làm tới đâu cập nhật tới đó, phát hiện bug thì báo luôn.
  - PM chỉ cần xem GitHub, không thêm công cụ thứ hai hay thứ ba.
- **Backlog phải thành thói quen** (anh Thịnh): có ý tưởng thì bảo Claude ghi lên GitHub Issues, để ý tưởng không trôi mất sau
  mỗi buổi trao đổi.
- **Git cho code và chữ, SharePoint cho video, hình và tài liệu nặng.** Mỗi lần push, Claude làm hai việc: push lên git và đẩy
  các file đó lên SharePoint. Hai nơi gộp lại thì có đủ thông tin dự án.
- **Về sau:** gom nhiều dự án theo từng khách hàng (ví dụ Sở KHCN TP.HCM có 4–5 dự án) để tóm tắt và viết đề xuất. Việc này
  chỉ làm được khi các dự án đã theo chuẩn.

Buổi làm việc tiếp theo với anh Thịnh và anh Nha chốt thêm:

- **Giai đoạn 1** là quản lý dự án và lưu thông tin quan trọng, để người có quyền tự xem tiến độ, trạng thái và lịch sử mà
  không phải hỏi ai. Khách hàng, proposal và thị trường để giai đoạn sau.
- Mỗi dự án có thêm thư mục **`infra/`** chứa sơ đồ và file triển khai hạ tầng.
- Git chỉ chứa code, thiết kế và spec. Tài liệu không mang tính kỹ thuật chỉ nằm trên SharePoint.
- Trên SharePoint gom theo hai nhánh **Customer** và **Product**, để dùng lại thông tin của một khách hàng khi làm proposal.
- Tài liệu có **số phiên bản**, đồng bộ giữa các file, để biết bộ nào đang chạy production.
- Quy tắc cấu trúc ghi trong một file **`core.md`** để skill làm đúng.
- Anh Nha cần được báo khi hạ tầng hoặc cấu trúc thư mục thay đổi.

## 2. Mục tiêu, ngoài phạm vi, phản mục tiêu

**Mục tiêu**
- Mọi dự án của công ty, **có code hay chưa**, đều là một repo GitHub có cùng cấu trúc thư mục, cùng quy tắc "cái gì lên git,
  cái gì lên SharePoint", cùng bộ nhãn issue.
- Dev gần như không phải làm thêm thao tác tay. Claude Code làm hộ qua **một plugin chung**:
  - tạo dự án theo chuẩn, hoặc chuyển dự án cũ sang chuẩn;
  - ghi epic và task vào beads khi lập plan, cập nhật khi làm, đóng khi xong, rồi đẩy lên GitHub Issues;
  - ghi bug và ý tưởng;
  - đẩy video, hình, tài liệu nặng lên SharePoint.
- PM xem tiến độ **từng dự án** ngay trên GitHub: tab Issues lọc theo nhãn, mỗi epic có tiến độ các việc con. Dev ghi task
  bằng beads trên máy; beads đẩy lên GitHub Issues.

**Ngoài phạm vi (đợt này)**
- Bảng chung cho mọi dự án (GitHub Projects cấp org). Bộ nhãn được chuẩn hoá ngay từ đầu nên sau này thêm bảng không phải sửa repo.
- Tổng hợp theo khách hàng và viết đề xuất.
- Hệ thống quản lý tri thức của công ty (anh Hiếu và anh Phát đang làm).
- Đồng bộ hai chiều với GitHub: beads chỉ đẩy một chiều lên GitHub, người khác không sửa issue trên web.
- Bắt buộc một công cụ chạy Claude: Orca, terminal hay tab Code của Claude Desktop đều được.
- Các việc hạ tầng bàn trong cùng buổi, do anh Nha và anh Thịnh làm riêng: chuẩn prompt vẽ sơ đồ hạ tầng và vẽ lại định kỳ;
  giám sát dịch vụ (Uptime Kuma, thống kê lượt gọi và thời gian phản hồi qua API gateway hoặc Grafana); bố trí ít nhất hai
  người xử lý hạ tầng cho mỗi dự án. Chuẩn này chỉ chừa chỗ cho kết quả của các việc đó (thư mục `infra/`, mục 5).
- Lưu và chia sẻ tài khoản staging và production của khách hàng. Chưa chốt cách làm; trong lúc chờ, tài khoản và mật khẩu
  **không bao giờ** nằm trong git, trong `infra/` hay trên SharePoint dạng chữ thường.
- Kết nối dữ liệu sử dụng dịch vụ của khách hàng để xem hành trình khách hàng (để giai đoạn sau).

**Phản mục tiêu** (chạy được vẫn coi là thất bại)
- Dev phải nhớ thêm bước tay (tự tạo issue, tự đồng bộ beads, tự copy file lên SharePoint).
- Mỗi máy cấu hình một kiểu, dẫn tới dữ liệu mỗi dự án một dạng.
- Video hay file nặng lọt lên git, hoặc file trên SharePoint bị xoá do người khác lỡ tay.
- Khoá bí mật nằm trên máy dev hay trong repo.

## 3. Ràng buộc

- Mọi dev dùng **Claude Code** (Orca, terminal, hoặc tab Code của Claude Desktop) trên Windows. Khung chat thường của Claude
  Desktop không chạy plugin, nên không dùng cho việc này.
- Dev có tài khoản Microsoft 365 của công ty nhưng **máy có thể không đăng nhập M365 và không dùng OneDrive**.
- Công ty có sẵn một SharePoint site, chưa có cấu trúc lưu dự án. PM là quản trị Microsoft 365 và tự đăng ký ứng dụng.
- Dev đã có `git`, `gh` (đăng nhập GitHub) và Node (các repo AgentFlow cần). Công cụ cài thêm duy nhất là beads
  (`npm install -g @beads/bd`, bản 1.4.0, có sẵn bản dựng cho Windows, không cần trình biên dịch C).
- Chỉ dev (qua Claude và beads) ghi task. GitHub Issues dùng để xem.
- **Chỉ PM (admin) tạo được repo trong org.** App AgentFlow nằm ở org `reflexify`; dự án khác nằm ở một org khác do PM chọn.
  Hiện nay dev thường tạo repo cá nhân trước rồi đẩy code sang repo chính thức sau. Issue trên repo cá nhân **không chuyển
  được** sang repo của org (GitHub chỉ chuyển issue giữa các repo cùng chủ), nên chuẩn mới đổi cách làm này (mục 8.1).
- Chưa kiểm tra tenant có chặn đăng nhập bằng mã thiết bị hay không (mục 7.3).

## 4. Các hướng đã cân nhắc

**Task và backlog**

| Hướng | Được | Mất |
|---|---|---|
| **Beads (`bd`) làm sổ task, `bd github sync --push-only` lên Issues (PM chọn ngày 18/12)** | Làm riêng cho agent: `bd ready` ra việc làm được ngay, `bd prime` nạp bối cảnh đầu phiên; chạy được khi không có mạng và **trước khi có repo chính thức**; epic và việc con có sẵn (`--parent`), phụ thuộc giữa các việc (`blocks`, `discovered-from`) | Thêm một công cụ phải cài; dữ liệu nằm trong cơ sở dữ liệu Dolt, các dev phải `bd dolt pull/push` để dùng chung; tài liệu không nói nhãn, epic, trạng thái hiện trên GitHub ra sao (phải kiểm khi thí điểm); hai người có thể nhận cùng một việc nếu chưa đồng bộ; công cụ đổi nhanh (bản 1.4.0 đổi định dạng dữ liệu một chiều) |
| Claude ghi thẳng lên GitHub Issues bằng `gh` | Không cài thêm gì; một nơi lưu duy nhất nên không lệch | Cần mạng; trước khi có repo chính thức thì không có chỗ ghi task; "việc làm được ngay" phải tự lọc |

Bản thiết kế trước chọn `gh`. PM đổi sang beads sau buổi làm việc với anh Thịnh: dev ghi task ngay trên máy kể cả khi chưa có
repo hay mất mạng, GitHub Issues vẫn là nơi PM xem. Điểm yếu khi 2–3 người cùng làm một dự án (anh Thịnh đã nêu) được xử lý
bằng quy tắc đồng bộ ở mục 6.3.

**Đẩy file lên SharePoint**

| Hướng | Được | Mất |
|---|---|---|
| **Công cụ dòng lệnh `media-sync` trong plugin, đăng nhập từng người bằng mã thiết bị (đã chọn)** | File đi thẳng từ máy lên SharePoint, không qua Claude, nên video lớn vẫn ổn; ghi đúng người đẩy; chạy được từ Claude và từ git hook; cài giống nhau trên mọi máy | Cần đăng ký một ứng dụng Microsoft 365 một lần |
| MCP server riêng | Claude tự nhận ra công cụ | Thêm tiến trình chạy kèm mỗi phiên, tốn ngữ cảnh, không gắn được vào git hook; phần lõi và đăng nhập vẫn như trên |
| rclone | Không phải viết code tải lên | Mỗi máy tự cấu hình rclone với SharePoint, rối và dễ thành mỗi người một kiểu; vẫn phải tự viết phần danh mục file |

Sau này muốn có MCP thì bọc một lớp mỏng lên cùng phần lõi của `media-sync`.

## 5. Chuẩn thư mục và đặt tên

Dev chỉ cần nhớ **bốn thư mục**, mỗi thư mục một quy tắc lên git hay không (PM chọn bản rút gọn):

```
C:\Projects\<khach-hang>\<du-an>\        (macOS/Linux: ~/Projects/<khach-hang>/<du-an>/)
  CLAUDE.md      chuẩn chung (do plugin ghi) + phần riêng của dự án               git
  README.md      dự án là gì, khách hàng, người phụ trách, 2 người xử lý hạ tầng,
                 link SharePoint                                                 git + SharePoint
  docs/          kỹ thuật: yêu cầu, spec, plan, thiết kế                          git + SharePoint
  trao-doi/      biên bản họp, đề xuất, báo giá, file khách gửi và file gửi khách chỉ SharePoint
  infra/         sơ đồ hạ tầng, docker compose và file triển khai, dich-vu.md     git + SharePoint
  media/         video, hình, file nặng                                           chỉ SharePoint
  src/ … config/ …   code, nếu có (dự án AgentFlow giữ cấu trúc SDK của nó)       git
```

- **`docs/` không bắt thư mục con.** Superpowers ghi spec và plan vào `docs/superpowers/specs/` và `docs/superpowers/plans/`
  như mặc định; tài liệu kỹ thuật khác đặt tự do trong `docs/`. Hai file sổ do Claude tự ghi, dev không phải đụng:
  `docs/phien-ban.md` (mục 7.4) và `docs/media.md` (danh mục file trên SharePoint, mục 7.2).
- **Git chỉ chứa code, thiết kế và spec** (anh Thịnh). `trao-doi/` và `media/` bị `.gitignore` chặn và chỉ nằm trên
  SharePoint.
- **Plan giữ lại sau khi xong** (PM chọn): khi mọi việc con của epic đã đóng, Claude ghi dòng "Đã xong ngày …, epic #…" lên đầu
  file plan. Không xoá plan.
- **`infra/`** (anh Thịnh và anh Nha): người phụ trách hạ tầng chép các thư mục triển khai hiện có vào đây, đặt tự do bên trong.
  Bắt buộc có `infra/dich-vu.md`: mỗi service một mục gồm tên nói rõ service đó là gì (không dùng tên chung chung), mô tả
  ngắn, protocol, port, domain, gọi vào từ đâu, gọi ra đâu, phụ thuộc; phần giải thích dài để ở mục chi tiết bên dưới.
  File trong `infra/` không chứa mật khẩu hay khoá.
- **Tên trên máy:** viết thường, không dấu, nối bằng `-`, theo mã khách hàng và mã dự án trên SharePoint, ví dụ
  `C:\Projects\tatc\xga\`. Nhánh Customer và Product chỉ có trên SharePoint (PM chọn, mục 7.1).
- **Repo mới:** tên `<khach-hang>-<du-an>`, private, gắn topic `kh-<khach-hang>` và `innomation-du-an`. Đặt trong
  `reflexify` nếu là app AgentFlow, còn lại ở org PM chọn (cấu hình của plugin liệt kê các org dùng được).
- **Mã khách hàng:** lệnh tạo dự án gợi ý từ các thư mục đã có dưới `Customer/` trên SharePoint. Mã mới chỉ được thêm sau khi
  Claude cho xem các mã gần giống, để tránh `SKHCN` và `SO-KHCN` cùng tồn tại. Không cần ai giữ danh sách riêng.
- **Repo cũ:** giữ tên để không gãy link; chỉ thêm topic và bổ sung phần còn thiếu của mẫu.
- **`.gitignore` chuẩn** chặn `trao-doi/`, `media/` và theo đuôi file: `*.mp4 *.mov *.avi *.mkv *.png *.jpg *.jpeg *.gif
  *.webp *.heic *.docx *.doc *.xlsx *.xls *.pptx *.ppt *.pdf *.zip *.rar *.7z`. Dự án cần commit một file thuộc loại này (ví dụ
  logo, ảnh mẫu cho test, ảnh sơ đồ trong `infra/`) thì thêm ngoại lệ `!<đường dẫn>`, có ghi lý do.
- **`media-sync` đẩy những file nào (PM chọn: cả thư mục dự án, không riêng media):** `README.md`, toàn bộ `docs/`,
  `trao-doi/`, `infra/` và `media/`; mọi file có đuôi thuộc danh sách trên ở bất kỳ đâu trong repo; và mọi file trên 10 MB mà
  git không theo dõi. Không đẩy code. Bỏ qua `.git`, `node_modules`, `dist`, `build`, `package`, `.venv`, `coverage` và các thư
  mục khai trong `media-sync.ignore` của repo nếu có. Đường dẫn tương đối được giữ nguyên trên SharePoint. Nhờ vậy SharePoint có
  đủ thông tin của dự án ở một chỗ, gồm cả phần không lên git.
- **Repo cũ đã có file nặng trong git:** không viết lại lịch sử git. `/adopt-standard` liệt kê các file đó; video và file trên
  10 MB được đề xuất gỡ khỏi git (`git rm --cached`) rồi đẩy lên SharePoint; ảnh nhỏ của giao diện và file mẫu cho test giữ lại
  kèm ngoại lệ `!` có lý do. Chỉ làm khi dev đồng ý.
- Một pre-commit check của plugin chặn file lớn hơn 10 MB lọt vào git (git hook do lệnh khởi tạo cài).

## 6. Task, bug, backlog: beads trên máy, GitHub Issues để xem

Sổ task của mỗi dự án là beads (`bd`) trong thư mục `.beads/` của repo. Claude ghi task vào beads; beads đẩy một chiều lên
GitHub Issues của repo để PM và người khác xem. Dev không mở GitHub để sửa issue.

### 6.1 Quy ước trường

| Thông tin | Trong beads | Trên GitHub (cần kiểm khi thí điểm, mục 10) |
|---|---|---|
| Loại | `-t epic`, `task`, `bug`, `feature`; ý tưởng là `task` có nhãn `y-tuong` và trạng thái `deferred` | nhãn `epic`, `task`, `bug`, `y-tuong` |
| Ưu tiên | `-p 0` (gấp) … `-p 3`, mặc định `2` (không dùng `4`) | nhãn `p0` … `p3` |
| Trạng thái | `open`, `in_progress`, `blocked`, `deferred`, `closed` | mở hay đóng, cộng nhãn `dang-lam`, `bi-chan` |
| Epic và việc con | `bd create ... --parent <epic>` (mã dạng `bd-a3f8.1`) | sub-issue của epic, hoặc ít nhất dòng "thuộc #…" |
| Mảng | nhãn `ha-tang` | nhãn `ha-tang` |
| Người làm | `bd update --claim` | assignee |

Tài liệu beads không nói `bd github sync` đổi loại, ưu tiên, trạng thái và quan hệ cha con sang GitHub thế nào. Việc đầu tiên
khi thí điểm là chạy `bd github sync --push-only --dry-run` trên một repo thử và ghi lại kết quả. Phần nào beads không tự đổi
thì một bước nhỏ của plugin chạy sau sync, dùng `gh` gắn nhãn và nối sub-issue theo bảng trên. `/create-repo` vẫn tạo sẵn bộ
nhãn trên GitHub.

### 6.2 Claude làm gì, và khi nào

- **Lập plan** (gồm khi dùng `superpowers:writing-plans`): mỗi feature hay plan là một epic trong beads; mỗi task là một việc
  con (`--parent`), có ưu tiên. File plan ghi mã beads (và số issue GitHub sau khi sync) cạnh từng task.
- **Bắt đầu một task:** `bd update <mã> --claim` (nhận việc, chuyển `in_progress`).
- **Xong task, đã test:** `bd close <mã>` kèm lý do ngắn nêu đã làm gì và commit hoặc PR.
- **Bị chặn:** chuyển `blocked`, thêm phụ thuộc `blocks` tới việc đang chặn nếu có.
- **Phát hiện bug, hoặc việc phát sinh:** tạo việc mới với phụ thuộc `discovered-from` việc đang làm. Không tự sửa ngoài phạm vi
  nếu chưa hỏi dev.
- **Dev nói "ghi lại ý tưởng / để sau":** tạo việc nhãn `y-tuong`, trạng thái `deferred`, ghi đủ bối cảnh.
- **Hỏi "làm gì tiếp":** `bd ready` (việc mở, không bị chặn), ưu tiên việc con của epic đang dở.
- Mọi chữ viết tiếng Việt, tiêu đề ngắn, mô tả đủ để người không có mặt hiểu được.

### 6.3 Đồng bộ giữa các dev và lên GitHub

- **Giữa các dev:** dữ liệu beads đi qua chính repo GitHub của dự án (`bd dolt push` / `bd dolt pull`, nằm ở một nhánh dữ
  liệu riêng, không lẫn với code). Người mới clone repo chạy `bd bootstrap`; `/connect-repo` và `/adopt-standard` làm việc này.
- **Quy tắc:**
  - đầu phiên làm việc: `bd dolt pull` (hook đầu phiên của plugin chạy cùng `bd prime`);
  - trước mỗi lần git push: `bd dolt push`, rồi `bd github sync --push-only`, rồi `media-sync push`;
  - không bật tự động push của beads, vì tài liệu beads cảnh báo nhiều người push cùng lúc có thể hỏng lịch sử dữ liệu.
- **Hai người nhận cùng một việc** khi chưa đồng bộ: beads **không** báo lỗi gộp. Người push sau bị `bd dolt push` từ chối
  (`non-fast-forward`), phải `bd dolt pull`; lúc pull beads tự gộp kiểu "ghi sau thắng" (người nhận sau giữ việc, người nhận
  trước mất quyền, chỉ có một dòng `Notice`). Vì vậy quy trình nhận việc là: `bd dolt pull`, `bd update --claim`, `bd dolt push`
  ngay; nếu push bị từ chối thì pull rồi xem lại `assignee` bằng `bd show --json`, thấy người khác thì chọn việc khác. Claude
  không bao giờ push đè (`force`). (Đã kiểm chứng ở `docs/ghi-chep/beads-thi-nghiem.md` mục 4.2.)
- **Lên GitHub:** luôn dùng `--push-only`, không dùng sync hai chiều, vì GitHub chỉ để xem. Mã thông báo GitHub lấy từ đăng nhập
  `gh` có sẵn (`GITHUB_TOKEN` đặt tạm cho từng lệnh bằng `gh auth token`), không lưu vào cấu hình beads hay vào repo.
- **Phiên bản beads** được ghim trong cấu hình plugin. Nâng phiên bản là việc của repo bộ chuẩn, có thử trước, vì bản mới có thể
  đổi định dạng dữ liệu một chiều.

### 6.4 PM xem

- Tab Issues của repo: lọc theo `epic`, `bug`, `y-tuong`, `dang-lam`, `bi-chan`.
- Mỗi epic hiện tiến độ các việc con (sub-issue, nếu thí điểm cho thấy nối được).
- PM không cần cài beads. Muốn xem nhanh trên máy thì clone repo và chạy `bd ready` hay `bd list`.

## 7. Tài liệu và media lên SharePoint (`media-sync`)

### 7.1 Cấu trúc trên SharePoint

Một thư viện tài liệu **"Du-an"** trên site có sẵn, chia hai nhánh Customer và Product (anh Thịnh; trước mắt chỉ hai nhánh
này). Cây do PM đưa ra:

```
Du-an/
  Customer/
    TATC/                  Toà án
      XGA/                 agentflow-xga
        docs/ trao-doi/ infra/ media/
      TTHC/
    SKHCN/
    LOF/                   agentflow-procurement; Tuấn và Linh: chỉ đọc, gửi file qua link "Request files"
    TERABOX/               agentflow-hrm, agentflow-pl
  Product/
    Agentflow/
      v3.0/                bản chụp tài liệu khi phát hành
    RPA/
```

- Mã khách hàng, dự án và sản phẩm trên SharePoint viết hoa, ngắn, không dấu (`TATC`, `XGA`, `Agentflow`), đúng như PM đặt.
- Bên trong thư mục dự án giữ nguyên đường dẫn tương đối của file trong repo (ví dụ `media/demo/buoi-1.mp4`,
  `trao-doi/bao-gia-v7.docx`).
- **Chỉ SharePoint có hai nhánh này (PM chọn).** Trên máy vẫn là `C:\Projects\<khach-hang>\<du-an>\`. Mỗi repo ghi đường dẫn
  đích trong một file cấu hình nhỏ ở gốc repo (ví dụ `Customer/TATC/XGA`), do `/new-project` hoặc `/adopt-standard` hỏi và ghi một
  lần.
- **Dự án nội bộ (PM chốt):** để ở `Customer/INNOMATION/<du-an>/` hoặc `Customer/TERABOX/<du-an>/`, theo công ty nội bộ sở hữu
  dự án. Chỉ những thứ công ty bán như một sản phẩm mới nằm ở `Product/`.
- **Thư mục phiên bản của sản phẩm:** khi phát hành, lệnh `media-sync snapshot <version>` chép bản hiện tại sang
  `Product/<san-pham>/<phien-ban>/`. Code vẫn đánh phiên bản bằng git tag.
- `media-sync` tự tạo thư mục khi chưa có.

### 7.2 Hành vi

- **Đẩy một chiều**, máy lên SharePoint:
  - file mới thì tải lên;
  - file đổi (khác kích thước hoặc nội dung) thì tải bản mới, SharePoint tự giữ lịch sử phiên bản;
  - file xoá trên máy thì **không** xoá trên SharePoint.
- Hai dev cùng đẩy một file khác nội dung thì bản sau ghi đè; SharePoint vẫn giữ phiên bản cũ.
- File lớn tải theo từng phần (upload session của Microsoft Graph); mạng rớt thì chạy lại là tiếp tục được.
- Sau mỗi lần chạy, cập nhật `docs/media.md`: mỗi file một dòng gồm đường dẫn, kích thước, ngày, người đẩy, link SharePoint.
  File này lên git, nên đọc repo là biết dự án có những tài liệu gì và mở ở đâu.
- Lệnh: `media-sync push` (đẩy), `media-sync status` (liệt kê file chưa đẩy hay đã đổi, không tải gì), `media-sync login`.
- **Khi nào đẩy (PM chọn: chỉ khi push).** Anh Thịnh đề nghị đồng bộ ít nhất 2 lần mỗi ngày (giữa ngày và cuối ngày). PM chọn
  đẩy khi push để không phải cài lịch chạy trên từng máy. Ngày nào dev không push thì SharePoint chưa có thay đổi của ngày đó.
  Cần báo lại anh Thịnh điểm này. Nếu sau này cần lịch cố định, chỉ việc thêm một tác vụ Windows Task Scheduler gọi cùng lệnh.
- Chạy ở hai chỗ:
  - Skill dặn Claude chạy `media-sync push` trước mỗi lần push.
  - Git hook `pre-push` (do lệnh khởi tạo cài) chạy `media-sync status` và nhắc khi còn file chưa đẩy. Hook **không chặn
    push**, vì mạng chậm không được làm kẹt git.

### 7.3 Đăng nhập và quyền

- PM đăng ký một ứng dụng trên Microsoft Entra:
  - loại **public client** (không có khoá bí mật);
  - bật cả luồng **mã thiết bị** (device code) lẫn **đăng nhập qua trình duyệt** (redirect về `http://localhost`);
  - quyền *delegated* để ghi vào SharePoint site đó.
- `media-sync login` mặc định dùng mã thiết bị; `media-sync login --browser` mở trình duyệt. Tenant chặn mã thiết bị thì lệnh
  báo rõ và gợi ý `--browser`. Hướng dẫn cài đặt có bước để PM kiểm tra Conditional Access trong Entra và ghi lại cách nào
  dùng được, rồi đặt cách đó làm mặc định trong cấu hình của plugin.
- **Quyền trên thư viện (PM chọn):**
  - Mọi dev có quyền ghi (Contribute) trên **cả thư viện "Du-an"**. Quyền này gồm cả xoá; lưới an toàn là thùng rác của
    SharePoint (93 ngày) và lịch sử phiên bản. `media-sync` không bao giờ gọi lệnh xoá.
  - Riêng thư mục **`infra/`** của mỗi dự án bị tách quyền: chỉ nhóm dự án đó và nhóm hạ tầng mở được. Dev chỉ có quyền
    Contribute nên không tách quyền được; việc này do `/create-repo` làm bằng tài khoản PM (tạo sẵn thư mục dự án và `infra/`
    trên SharePoint, rồi tách quyền).
  - **Người ngoài nhóm dev** (ví dụ Tuấn và Linh trên `Customer/LOF`, PM chọn): quyền **chỉ đọc** (Read) trên thư mục khách
    hàng đó, cộng một link "Request files" của SharePoint để gửi file vào mà không sửa được file có sẵn. PM làm tay, mỗi thư mục
    một lần; hướng dẫn cài đặt có các bước.
- Thông tin cấu hình (tenant id, client id, địa chỉ site, tên thư viện) **không phải bí mật**, nằm trong cấu hình của plugin.
- Lần đầu dev chạy, `media-sync` in một mã ngắn. Dev mở trình duyệt, đăng nhập tài khoản công ty, rồi token được lưu ở thư
  mục người dùng (ngoài repo) và tự làm mới.
- Ai đẩy file nào ghi đúng tên người đó. Ai không có quyền trên site thì lệnh báo rõ cần nhờ PM cấp.
- Thiết kế phải kèm hướng dẫn từng bước để PM đăng ký ứng dụng và tạo thư viện "Du-an".

### 7.4 Phiên bản tài liệu

Anh Thịnh muốn biết bộ tài liệu, sơ đồ và nội dung gửi khách nào khớp với production. Anh đề nghị tối đa hai cấp số, hoặc đơn
giản hơn là tăng một số. Thiết kế chọn **một số tăng dần cho cả dự án** (quyết định của người viết):

- `docs/phien-ban.md` là sổ phiên bản: mỗi phiên bản một dòng gồm số, ngày, các file đổi, mô tả ngắn, và đánh dấu phiên bản
  nào đang chạy production.
- Khi một lần push có đổi tài liệu trong `docs/`, `trao-doi/` hay `infra/`, skill `project-docs` tăng số lên 1, ghi dòng mới, và cập nhật
  dòng `Phiên bản: N` ở đầu các file markdown vừa đổi. File không sửa được đầu (ảnh, Word) thì chỉ ghi trong sổ.
- File gửi khách ghi số phiên bản trong tên, ví dụ `trao-doi/bao-gia-v7.docx`, để khớp với sổ.
- Khi triển khai lên production, dev bảo Claude "đánh dấu production", Claude chuyển dấu production sang phiên bản hiện tại.
  Nếu có git tag phát hành thì ghi kèm.

### 7.5 Báo cho người phụ trách hạ tầng

- `/create-repo` thêm file `CODEOWNERS` với dòng `infra/ <người phụ trách hạ tầng>`. Mọi PR đụng tới `infra/` tự yêu cầu người đó
  duyệt, nên anh Nha được báo khi hạ tầng đổi mà không cần ai nhớ.
- Issue về hạ tầng gắn nhãn `ha-tang` và giao cho người phụ trách hạ tầng.
- Khi bộ chuẩn đổi (thêm thư mục, đổi quy tắc), repo bộ chuẩn ghi thay đổi vào `CHANGELOG.md` và đăng một bản phát hành trên
  GitHub; người theo dõi repo đó nhận được thông báo.

## 8. Plugin chung

Một plugin Claude Code (tên tạm `innomation-dev`), dev cài một lần, cập nhật tự động. Gồm:

| Thành phần | Việc |
|---|---|
| Lệnh `/new-project` (dev) | Hỏi tên khách hàng, dự án và loại (AgentFlow hay khác), rồi: tạo thư mục theo mẫu; `git init`; `bd init`; ghi `CLAUDE.md`, `README.md`, `.gitignore`, file cấu hình đích SharePoint (Customer hay Product); cài git hook. Không tạo repo; thư mục SharePoint do `/create-repo` tạo. In sẵn một tin nhắn để dev gửi PM xin tạo repo (tên repo, org, topic) |
| Lệnh `/create-repo` (PM) | PM chạy với tên dự án: tạo repo private đúng org và tên, gắn topic, tạo bộ nhãn, thêm dev làm collaborator, thêm `CODEOWNERS` cho `infra/`; tạo thư mục dự án trên SharePoint (đúng nhánh Customer hay Product) và tách quyền `infra/`. Chạy lại trên repo đã có thì chỉ bổ sung phần thiếu |
| Lệnh `/connect-repo` (dev) | Khi repo chính thức đã có: thêm remote, push code, rồi `bd bootstrap` và đặt nơi đồng bộ beads, rồi đẩy toàn bộ việc đã ghi trong beads lên GitHub Issues lần đầu |
| Lệnh `/adopt-standard` | Với repo có sẵn: kiểm tra từng phần của chuẩn, liệt kê chỗ thiếu, bổ sung sau khi dev đồng ý. Không dời code, không đổi tên repo; tài liệu nằm sai chỗ thì đề xuất dời và chỉ dời khi dev đồng ý |
| Skill `task-tracking` | Quy tắc ở mục 6.2 và 6.3: plan thành epic và việc con trong beads, cập nhật trạng thái, bug, ý tưởng, chọn việc tiếp theo, đồng bộ beads và đẩy lên GitHub |
| Hook đầu phiên | Chạy `bd dolt pull` và `bd prime` để Claude có bối cảnh task ngay khi mở phiên (thay cho `bd setup claude`, để mọi máy cài giống nhau) |
| Skill `project-docs` | Quy tắc ở mục 5 và 7: file nào để đâu, cái gì lên git và cái gì chỉ lên SharePoint, khi nào chạy `media-sync`, cập nhật `docs/media.md`, tăng phiên bản tài liệu |
| `core.md` | Quy tắc cấu trúc (anh Thịnh đề xuất): cây thư mục, cái gì để đâu, đặt tên, nhãn. Mọi lệnh và skill đọc file này thay vì mỗi nơi tự ghi một bản, nên đổi chuẩn chỉ phải sửa một chỗ |
| Công cụ `media-sync` | Mục 7 |
| `CLAUDE.md` chuẩn | Đoạn ngắn đặt đầu `CLAUDE.md` mỗi repo, nhắc dùng hai skill trên. Phần riêng của dự án nằm bên dưới; `/adopt-standard` cập nhật phần chuẩn mà không đụng phần riêng |

### 8.1 Từ lúc bắt đầu tới repo chính thức

- **Không làm trên repo cá nhân nữa.** Dev chạy `/new-project` và làm ngay trên máy (git cục bộ, chưa có remote). Cùng lúc gửi
  PM tin nhắn xin tạo repo; PM chạy `/create-repo`, mất khoảng một phút.
- Trong lúc chờ repo, Claude vẫn ghi epic, task, bug và ý tưởng vào beads như bình thường (beads chạy được khi chưa có remote).
  Khi dev chạy `/connect-repo`, toàn bộ sổ beads được đẩy lên repo chính thức và GitHub Issues; số issue được ghi vào file plan.
- **Dự án đã lỡ làm trên repo cá nhân có issue GitHub:** `/adopt-standard` nhập các issue đó vào beads (tiêu đề, nội dung, loại,
  trạng thái, quan hệ epic, kèm link về issue gốc), rồi đẩy lên repo chính thức và comment link mới lên issue cũ. Không xoá
  repo cá nhân.

- **Dự án AgentFlow:** `/new-project` chạy `agentflow-app init` của SDK trước (SDK tự ghi `README.md`, `AGENTS.md`,
  `CLAUDE.md`), rồi mới thêm phần chuẩn: chèn đoạn chuẩn lên đầu `CLAUDE.md`, thêm `docs/`, `trao-doi/`, `infra/`, `media/`, gộp
  `.gitignore` của SDK với `.gitignore` chuẩn, `bd init`, cài git hook. Việc chờ repo không chặn làm app: build, test, demo, `lint` và
  `deploy --sandbox` chạy trên máy với `AGENTFLOW_URL`, không cần repo GitHub. Chỉ các GitHub Actions của mẫu SDK phải đợi có repo.

### 8.2 Repo đã có (ví dụ `agentflow-hrm`) (đề xuất, PM chưa chốt)

1. **Phía GitHub:** PM chạy `/create-repo` trên repo có sẵn. Giữ nguyên tên, thêm topic `kh-<khach-hang>` và
   `innomation-du-an`, tạo bộ nhãn. Không đụng code, nhánh hay Actions (nhánh dữ liệu của beads được thêm ở bước 5).
2. **Trên máy:** dời thư mục về `C:\Projects\<khach-hang>\<du-an>\` (chỉ là chỗ để trên máy, git không ảnh hưởng).
3. **`/adopt-standard` làm trên một nhánh riêng và mở PR:**
   - chèn đoạn chuẩn lên đầu `CLAUDE.md`, giữ nguyên phần riêng;
   - **không dời tài liệu đang có**, vì plan, `CLAUDE.md` và link đang trỏ vào đó; chỉ thêm các thư mục còn thiếu
     (`trao-doi/`, `infra/`, `media/`), `docs/media.md` và `docs/phien-ban.md` (bắt đầu từ phiên bản 1);
   - plan cũ giữ lại; plan đã làm xong thì ghi dòng "Đã xong" lên đầu (PM chọn);
   - biên bản hay đề xuất đã lỡ nằm trong git thì để nguyên, không viết lại lịch sử; file mới loại này theo quy tắc chỉ lên SharePoint;
   - gộp `.gitignore`; file nhị phân đã nằm trong git (HRM có 1, XGA 3, PL 14, Procurement 77, không file nào trên 10 MB) được
     giữ lại kèm ngoại lệ có lý do, vì demo và test đọc trực tiếp chúng; chỉ file thêm mới từ nay theo quy tắc SharePoint;
   - không đụng `config/`, `package/`, `src/`, `e2e/`;
   - cài git hook.
4. **Media và hạ tầng:** gom video demo vào `media/`, file khách gửi và biên bản vào `trao-doi/`; người phụ trách hạ tầng chép
   các thư mục triển khai hiện có vào `infra/` và viết `infra/dich-vu.md`; rồi `media-sync push`.
5. **Tạo task từ hiện trạng:**
   - Claude đọc code và tài liệu hiện có để lập danh sách module, chức năng và trạng thái;
   - `bd init`, rồi module chưa xong thành epic, chức năng chưa xong thành việc con trong beads; phần đã xong không tạo;
   - các điểm ghi **MỞ** trong tài liệu quyết định thành việc có nhãn `y-tuong`;
   - Claude in danh sách trước, **PM duyệt rồi mới tạo**; sau đó `bd dolt push` và `bd github sync --push-only`.
6. **Các PR `chore/status-json` của bản portal** (HRM #17, Procurement #3, PL #47, XGA #1) đã được đóng kèm comment và xoá
   nhánh ngày 18/12/2026.

### 8.3 Kiểm tra chuẩn

- **Kiểm tra chuẩn:** `/adopt-standard --check` chỉ báo, không sửa, để PM hay dev xem repo đã đủ chuẩn chưa.
- **Sổ tay dev** (`docs/so-tay-dev.md` trong repo này): cài Claude Code, plugin và beads, đăng nhập `gh` và `media-sync`, cách làm việc
  hằng ngày, kèm ví dụ câu nói với Claude. Viết cho người mới vào đọc 10 phút là làm được.

## 9. Repo này và bản portal cũ

- Repo `Projects-Manager` trở thành nơi chứa bộ chuẩn: plugin (cũng là marketplace để cài), mã `media-sync`, mẫu thư mục,
  sổ tay, hướng dẫn PM đăng ký ứng dụng. Đẩy lên GitHub thành một repo private của org.
- Bản portal AgentFlow chỉ còn giữ ở tag `portal-agentflow-v1` (máy PM, chưa push), không merge; nhánh `feat/project-portal` đã xoá. Công việc
  mới bắt đầu từ `master` trên nhánh mới. Có thể dùng lại một phần ý tưởng (skill nhắc Claude cập nhật khi xong việc), nhưng
  không dùng lại code.

## 10. Triển khai

1. Làm xong plugin, `core.md`, `media-sync`, mẫu và sổ tay. PM đăng ký ứng dụng, tạo thư viện SharePoint "Du-an" với hai
   nhánh Customer và Product, cấp quyền Contribute cho nhóm dev, tạo nhóm hạ tầng, và kiểm tra Conditional Access theo
   hướng dẫn.
2. **Thí điểm** trên một repo AgentFlow do PM chọn. Việc đầu tiên là kiểm `bd github sync --push-only --dry-run` trên một repo
   thử: loại, ưu tiên, trạng thái, epic và việc con hiện trên GitHub ra sao (mục 6.1), và hai dev đồng bộ beads có trơn tru
   không. Sau đó chạy `/adopt-standard`, làm một plan thật (epic, việc con), đẩy vài video
   demo. PM xem trên GitHub và SharePoint rồi góp ý.
3. Chuyển 3 repo AgentFlow còn lại. Đích SharePoint (PM đã chốt): HRM và PL ở `Customer/TERABOX/`, Procurement ở `Customer/LOF/`, XGA ở `Customer/TATC/XGA/`.
4. Phổ biến cho cả team: các dự án mới tạo bằng `/new-project`, dự án khác chuyển dần.

## 11. Để người xây quyết

- Tên plugin, tên lệnh và skill cuối cùng (giữ tiếng Việt không dấu cho lệnh dev gõ).
- Phần bổ sung sau `bd github sync` (gắn nhãn, nối sub-issue bằng `gh` hoặc GraphQL `addSubIssue`) tuỳ kết quả kiểm khi thí điểm.
- Cài beads qua npm hay qua script PowerShell của beads, và phiên bản ghim ban đầu.
- Plugin được cài từ repo private của org như plugin `agentflow` hiện nay, dùng đăng nhập `gh` sẵn có, không thêm khoá nào.
- Cách `media-sync` nhận ra file đã đổi (kích thước và thời điểm sửa, hoặc băm nội dung) và chỗ lưu trạng thái đã đẩy.
- Định dạng chính xác của `docs/media.md`, `docs/phien-ban.md` và file cấu hình đích SharePoint của repo.
- Cách tách quyền thư mục `infra/` qua Microsoft Graph (hoặc hướng dẫn PM làm tay nếu Graph không đủ).
- Ngôn ngữ viết `media-sync` (Node, cùng hệ với các repo hiện có) và thư viện đăng nhập Microsoft.
