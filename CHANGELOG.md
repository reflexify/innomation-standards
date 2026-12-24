# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## 0.1.2 - 2026-12-24

### Added

- Thư mục chuẩn thứ năm `mau/`: hồ sơ mẫu, file đầu vào và đầu ra mẫu của flow (git + SharePoint; Word, PDF, Excel, ảnh chỉ lên SharePoint). `innomation init`, `media-sync mkdir`, `media-sync push`, sổ phiên bản tài liệu và `innomation check` đều tính `mau/`.

## 0.1.1 - 2026-12-24

### Fixed

- `innomation` và `media-sync` không làm gì (im lặng, mã 0) khi plugin cài qua Claude Code nằm sau symlink/junction. Nay so đường dẫn thật khi xác định file chạy chính.

## 0.1.0 - 2026-12-23

### Added

- Marketplace `innomation` và plugin `innomation-dev` (phiên bản 0.1.0).
- CLI `innomation`: `init` (có `--fill-missing`), `check [--json]`, `labels`, `version bump`, `version production [--tag]`,
  `sync [--message]`, `session-start`, `import-issues [--comment]`, `hook pre-commit|pre-push`.
- CLI `media-sync`: `login [--browser]`, `status [--short]`, `push`, `ls`, `mkdir`, `snapshot`.
- Lệnh slash `/new-project`, `/create-repo`, `/connect-repo`, `/adopt-standard [--check]`.
- Skill `task-tracking` (beads và GitHub Issues) và `project-docs` (đặt file, phiên bản tài liệu).
- Hook `SessionStart` ghi shim vào `~/.innomation/bin/`, kéo beads.
- Git hook pre-commit (chặn file lớn) và pre-push (chỉ in nhắc chạy `media-sync push` khi còn file chưa lên SharePoint, không bao giờ trả lỗi; hook cũ của repo được giữ và vẫn quyết định kết quả). Hook cài đúng chỗ trong git worktree; `check` cảnh báo khi `core.hooksPath` làm hook không chạy.
- Beads: tự đặt Dolt remote `origin` (`git+<url origin>`) khi nối repo, nhắc `bd bootstrap` trên bản clone mới, chỉ gợi ý `bd dolt pull` khi push bị từ chối.
- Shim `.cmd` cho Windows; cảnh báo đường dẫn dự án dài hơn 60 ký tự.
- SharePoint không bao giờ nhận `.env`, khoá riêng (`*.pem`, `*.key`, `id_*`...), `*.kdbx`, `.beads/`.
- `core.md`, `config/chuan.json` và các mẫu thư mục.
- Tài liệu: sổ tay dev, hướng dẫn PM, ghi chép thí nghiệm beads, spec và plan.
