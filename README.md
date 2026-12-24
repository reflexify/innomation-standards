# Bộ chuẩn làm việc cho dev Innomation

Repo nội bộ. Đây là một marketplace Claude Code tên `innomation`, chứa plugin `innomation-dev`: lệnh slash, skill, hook đầu
phiên, `core.md` (quy tắc cấu trúc dự án) và mẫu thư mục. Plugin kèm hai công cụ dòng lệnh Node, không phụ thuộc gói npm nào:

- `innomation`: dựng và kiểm chuẩn dự án, git hook, sổ phiên bản tài liệu, đồng bộ beads với GitHub.
- `media-sync`: đăng nhập Microsoft và đẩy tài liệu, media lên SharePoint.

Repo không chứa bí mật nào (token, khoá, mật khẩu). Token Microsoft nằm ngoài repo, trên máy từng người.

## Cấu trúc

```
.claude-plugin/marketplace.json     marketplace "innomation"
plugins/innomation-dev/
  .claude-plugin/plugin.json
  core.md  config/  hooks/  commands/  skills/  templates/
  bin/  innomation.mjs, media-sync.mjs
  lib/                              logic có test
tests/                              test bằng node:test
docs/                               sổ tay, hướng dẫn PM, ghi chép, spec và plan
```

## Cài plugin

Trong Claude Code (thay `<org>/<repo>` bằng nơi PM đã đưa repo này lên GitHub):

```
/plugin marketplace add reflexify/innomation-standards
/plugin install innomation-dev@innomation
```

Cần thêm: Git for Windows từ 2.56.1, Node từ 20, `gh`, và beads `npm install -g @beads/bd@1.4.0`. Từng bước ở sổ tay dev.

## Chạy test

Node từ 20 trở lên, không cần `npm install`:

```
npm test
```

(chính là `node --test`; test không gọi mạng hay `bd` thật.)

## Tài liệu

- Thiết kế: `docs/superpowers/specs/2026-12-16-chuan-lam-viec-dev-design.md`
- Kế hoạch triển khai: `docs/superpowers/plans/2026-12-18-chuan-lam-viec-dev.md`
- Sổ tay dev: `docs/so-tay-dev.md`
- Hướng dẫn PM: `docs/huong-dan-pm.md`
- Ghi chép thí nghiệm beads: `docs/ghi-chep/beads-thi-nghiem.md`
- Quy tắc chuẩn: `plugins/innomation-dev/core.md`
