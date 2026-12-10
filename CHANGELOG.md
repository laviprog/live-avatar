# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-10

### Added

- Native browser fullscreen mode in `LiveAvatarSession` with overlay status badges, talking indicators, voice/avatar controls, and floating chat.
- Collapsible chat panel with hide/show toggles in both normal and fullscreen modes.
- Built-in SQLite (`node:sqlite`) persistence in `data/live-avatar.db` with `scrypt` password hashing and initial admin seeding (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
- Custom avatar profiles (`avatars` table) allowing multiple distinct configurations (Persona with voice/context/language or Voice Agent) over the same LiveAvatar `live_avatar_id`.
- Admin panel (`/admin`) and `/api/admin/*` endpoints for managing avatar profiles (visual LiveAvatar picker, create, edit, duplicate, delete) and users (CRUD, roles, avatar access).
- SELinux-compatible `:z` bind mount (`./data:/app/data:z`) in `docker-compose.yml` and `/app/data` directory setup in `Dockerfile`.

### Changed

- Simplified the user-facing `LiveAvatar` screen to select from assigned ready-to-use avatar profiles.
- Restricted voice agent fetching to `scope=private`.
- Moved admin panel toast notifications to the `bottom-right` corner.
- Updated `.env.example` to replace `USERS` with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
- Updated dependencies (`next` 16.5.1, `react` 19.3.1, `@heygen/liveavatar-web-sdk` 0.0.21, `@biomejs/biome` 2.6.10, `tailwindcss` 4.3.5, `typescript` 7.0.2).

### Fixed

- Prevented video container and chat height collapse before WebRTC stream dimensions are ready (`onLoadedMetadata` / `onResize`).
- Added fullscreen exit cleanup on component unmount and chat auto-scroll when reopening the chat panel.
- Improved responsive layout (`flex-col lg:flex-row`), button hit areas, cursor states, and `focus-visible` accessibility rings.
