# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/).

## 0.1.0 - 2026-12-23

### Added

- Marketplace `innomation` và plugin `innomation-dev` (phiên bản 0.1.0).
- CLI `innomation`: `init` (có `--fill-missing`), `check [--json]`, `labels`, `version bump`, `version production [--tag]`,
  `sync [--message]`, `session-start`, `import-issues [--comment]`, `hook pre-commit|pre-push`.
- CLI `media-sync`: `login [--browser]`, `status [--short]`, `push`, `ls`, `mkdir`, `snapshot`.
- Lệnh slash `/new-project`, `/create-repo`, `/connect-repo`, `/adopt-standard [--check]`.
- Skill `task-tracking` (beads và GitHub Issues) và `project-docs` (đặt file, phiên bản tài liệu).
- Hook `SessionStart` ghi shim vào `~/.innomation/bin/`, kéo beads.
- Git hook pre-commit (chặn file lớn) và pre-push (chỉ in nhắc chạy `innomation sync`, không bao giờ trả lỗi).
- `core.md`, `config/chuan.json` và các mẫu thư mục.
- Tài liệu: sổ tay dev, hướng dẫn PM, ghi chép thí nghiệm beads, spec và plan.
