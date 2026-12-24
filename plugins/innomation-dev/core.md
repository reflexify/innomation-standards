# Quy tắc cấu trúc của bộ chuẩn Innomation

File này là nơi **duy nhất** ghi các quy tắc về thư mục, đặt tên, quy ước task và sổ phiên bản. Lệnh và skill của plugin
`innomation-dev` dẫn tới đây, không chép lại.

## 1. Năm thư mục chuẩn

```
C:\Projects\<khach-hang>\<du-an>\        (macOS/Linux: ~/Projects/<khach-hang>/<du-an>/)
  CLAUDE.md      chuẩn chung (plugin ghi) + phần riêng của dự án                  git
  README.md      dự án là gì, khách hàng, người phụ trách, 2 người xử lý hạ tầng,
                 link SharePoint                                                  git + SharePoint
  docs/          kỹ thuật: yêu cầu, spec, plan, thiết kế                           git + SharePoint
  trao-doi/      biên bản họp, đề xuất, báo giá, file khách gửi và file gửi khách  chỉ SharePoint
  infra/         sơ đồ hạ tầng, docker compose, file triển khai, dich-vu.md       git + SharePoint
  media/         video, hình, file nặng                                            chỉ SharePoint
  mau/           hồ sơ mẫu, file đầu vào và đầu ra mẫu của flow                    git + SharePoint
  src/ … config/ …   code, nếu có (dự án AgentFlow giữ cấu trúc SDK của nó)        git
```

- **`docs/` không bắt thư mục con.** Superpowers ghi spec và plan vào `docs/superpowers/specs/` và `docs/superpowers/plans/`;
  tài liệu kỹ thuật khác đặt tự do trong `docs/`. Hai file sổ do Claude tự ghi, dev không đụng: `docs/phien-ban.md` (mục 4) và
  `docs/media.md` (danh mục file trên SharePoint, do `media-sync` ghi).
- **Git chỉ chứa code, thiết kế, spec và file mẫu dạng chữ.** `trao-doi/` và `media/` bị `.gitignore` chặn, chỉ nằm trên SharePoint.
- **`mau/`: mọi file mẫu flow cần** (hồ sơ mẫu, giấy tờ đầu vào, kết quả đầu ra mong muốn) đều đặt ở đây để luôn có trên
  SharePoint. Mỗi flow một thư mục con, gợi ý `mau/<ten-flow>/dau-vao/` và `mau/<ten-flow>/dau-ra/`. Được dùng hồ sơ thật,
  không bắt buộc mẫu trắng hay ẩn danh. File chữ (json, xml, csv, md…) lên cả git để test và Claude trên máy nào cũng dùng được;
  Word, PDF, Excel, ảnh vẫn bị chặn theo đuôi nên chỉ nằm trên SharePoint (danh sách trong `docs/media.md`).
- **Plan giữ lại sau khi xong:** khi mọi việc con của epic đã đóng, Claude ghi dòng "Đã xong ngày …, epic #…" lên đầu file
  plan. Không xoá plan.
- **`infra/`:** người phụ trách hạ tầng chép các thư mục triển khai vào đây, đặt tự do bên trong. Bắt buộc có
  `infra/dich-vu.md`: mỗi service một mục gồm tên nói rõ service là gì (không dùng tên chung chung), mô tả ngắn, protocol, port,
  domain, gọi vào từ đâu, gọi ra đâu, phụ thuộc; phần giải thích dài để ở mục chi tiết. **File trong `infra/` không chứa mật khẩu
  hay khoá.**
- **`.gitignore` chuẩn** chặn `trao-doi/`, `media/` và theo đuôi file: `*.mp4 *.mov *.avi *.mkv *.png *.jpg *.jpeg *.gif *.webp
  *.heic *.docx *.doc *.xlsx *.xls *.pptx *.ppt *.pdf *.zip *.rar *.7z`. Cần commit một file thuộc loại này (logo, ảnh mẫu cho
  test, ảnh sơ đồ trong `infra/`) thì thêm ngoại lệ `!<đường dẫn>` kèm dòng `# ly do: …` ngay trên.
- **Pre-commit** chặn file lớn hơn 10 MB lọt vào git.

## 2. Đặt tên

- **Trên máy:** viết thường, không dấu, nối bằng `-`, theo mã khách hàng và mã dự án, ví dụ `C:\Projects\tatc\xga\`.
- **Trên SharePoint:** thư viện `Du-an`, hai nhánh `Customer/<MA_KH>/<MA_DU_AN>/` và `Product/<san-pham>/<phien-ban>/`. Mã khách
  hàng, dự án, sản phẩm viết hoa, ngắn, không dấu (`TATC`, `XGA`, `Agentflow`). Bên trong thư mục dự án giữ nguyên đường dẫn
  tương đối của file trong repo (ví dụ `media/demo/buoi-1.mp4`, `trao-doi/bao-gia-v7.docx`). Dự án nội bộ để ở
  `Customer/INNOMATION/<du-an>/` hoặc `Customer/TERABOX/<du-an>/`; chỉ thứ công ty bán như sản phẩm mới nằm ở `Product/`.
- **Repo mới:** tên `<khach-hang>-<du-an>`, private, gắn topic `kh-<khach-hang>` và `innomation-du-an`. Đặt trong `reflexify`
  nếu là app AgentFlow, còn lại ở org do cấu hình plugin liệt kê. Repo cũ giữ tên.
- **Mã khách hàng:** gợi ý từ các thư mục đã có dưới `Customer/`. Mã mới chỉ thêm sau khi cho xem các mã gần giống (tránh
  `SKHCN` và `SO-KHCN` cùng tồn tại).
- **File gửi khách** ghi số phiên bản trong tên, ví dụ `trao-doi/bao-gia-v7.docx`.
- **`.innomation.json`** ở gốc repo (lên git) ghi mã khách hàng, dự án, loại, đường dẫn SharePoint, repo và người xử lý hạ tầng.

## 3. Task, bug, backlog: beads trên máy, GitHub Issues để xem

Sổ task là beads (`bd`) trong `.beads/` của repo. Claude ghi task vào beads; beads đẩy một chiều lên GitHub Issues
(`bd github sync --push-only`) để PM xem. Dev không mở GitHub để sửa issue.

| Thông tin | Trong beads | Trên GitHub |
|---|---|---|
| Loại | `-t epic`, `task`, `bug`, `feature`; ý tưởng là `task` có nhãn `y-tuong` và trạng thái `deferred` | nhãn `epic`, `task`, `bug`, `y-tuong` |
| Ưu tiên | `-p 0` (gấp) … `-p 3`, mặc định `2` (không dùng `4`) | nhãn `p0`, `p1`, `p2`, `p3` |
| Trạng thái | `open`, `in_progress`, `blocked`, `deferred`, `closed` | mở hay đóng, cộng nhãn `dang-lam`, `bi-chan` |
| Epic và việc con | `bd create ... --parent <epic>` (mã dạng `bd-a3f8.1`) | sub-issue của epic, hoặc ít nhất dòng "thuộc #…" |
| Mảng | nhãn `ha-tang` | nhãn `ha-tang` |
| Người làm | `bd update --claim` | assignee |

Bộ nhãn chuẩn trên GitHub gồm 11 nhãn: `epic`, `task`, `bug`, `y-tuong`, `p0`, `p1`, `p2`, `p3`, `dang-lam`, `bi-chan`,
`ha-tang`.

**Hai bộ nhãn cùng xuất hiện.** Chính `bd github sync` tự tạo nhãn `type::*`, `priority::*`, `status::*` và nối sub-issue thật.
Plugin thêm bộ nhãn chuẩn ở trên chồng lên. Người xem lọc theo **nhãn chuẩn** (`epic`, `task`, `bug`, `y-tuong`, `p0`–`p3`,
`dang-lam`, `bi-chan`, `ha-tang`); các nhãn `type::`, `priority::`, `status::` chỉ là dấu vết của beads, không lọc theo chúng.

## 4. Sổ phiên bản tài liệu (`docs/phien-ban.md`)

Một số tăng dần cho cả dự án (không chia cấp). Mỗi phiên bản một dòng trong bảng:

```
| Phiên bản | Ngày | File đổi | Mô tả | Production |
|---|---|---|---|---|
| 1 | 2026-12-18 | (khởi tạo) | Bắt đầu theo chuẩn |  |
```

- Khi một lần push có đổi tài liệu trong `docs/`, `trao-doi/`, `infra/` hay `mau/`, skill `project-docs` tăng số lên 1, ghi dòng mới và
  cập nhật dòng `Phiên bản: N` ở đầu các file markdown vừa đổi. File không sửa được đầu (ảnh, Word) thì chỉ ghi trong sổ.
- Khi triển khai lên production, dev bảo Claude "đánh dấu production": Claude chuyển dấu production sang phiên bản hiện tại,
  kèm git tag phát hành nếu có.
