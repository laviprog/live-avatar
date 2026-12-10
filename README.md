# Live Avatar

**Live Avatar** is a Next.js application for real-time interaction with AI-powered avatars via speech or text chat, rendered and streamed using the [LiveAvatar (HeyGen) API](https://docs.liveavatar.com/).

## Features

- **Ready-to-use avatar profiles:** Users pick from preconfigured avatar profiles assigned to them and start a session in one click (with an optional "no-interrupt" microphone lock while the avatar speaks).
- **Live session & fullscreen mode:** Real-time WebRTC avatar stream with connection quality/status badges, talking indicators, voice chat & microphone controls, listening-pose/interrupt/keep-alive actions, a **collapsible chat panel**, and a **native fullscreen mode** with overlay controls and floating chat.
- **Admin panel (`/admin`):**
  - **Avatars:** Create, edit, duplicate, and delete custom avatar profiles mapped to personal or public LiveAvatar IDs, each configured in either **Persona** mode (voice, optional context, language) or **Voice Agent** mode (private LiveAvatar agent, language).
  - **Users:** Create, edit, and delete user accounts (`admin` / `user` roles) and grant per-user access to specific avatar profiles.
- **Built-in SQLite persistence:** Stores users (with `scrypt`-hashed passwords) and avatar profiles using Node.js built-in `node:sqlite` (`./data/live-avatar.db`), requiring no external database server.

## Project Structure

```text
.
├── data/                       # SQLite database directory (gitignored, mounted in Docker)
├── src/
│   ├── app/
│   │   ├── admin/              # Admin panel page (admin-only)
│   │   ├── api/                # Auth, session, avatars, and /api/admin/* routes
│   │   ├── login/              # Login page
│   │   ├── error.tsx           # Global error screen
│   │   ├── layout.tsx          # Root layout and toast container
│   │   └── page.tsx            # Main application page
│   ├── components/             # LiveAvatar, LiveAvatarSession, AdminPanel
│   ├── data/                   # Supported language options
│   ├── hooks/                  # Chat, voice, and session hooks
│   ├── lib/
│   │   ├── auth/               # Admin guard, SQLite users, JWTs, session cookies
│   │   ├── db/                 # SQLite connection and schema initialization
│   │   └── live-avatar/        # LiveAvatar API client, avatar repository, voice agents
│   ├── logic/                  # LiveAvatar SDK context and event handling
│   ├── types/                  # Shared TypeScript types
│   └── proxy.ts                # Authentication guard
├── .env.example                # Environment variable template
├── CHANGELOG.md                # Release history
├── docker-compose.yml          # Docker Compose configuration
├── Dockerfile                  # Production container image (Node 24 Alpine)
├── next.config.ts              # Next.js configuration
├── biome.json                  # Biome linter and formatter configuration
├── package.json                # Dependencies and scripts
└── pnpm-workspace.yaml         # pnpm workspace configuration
```

## Getting Started

Requires **Node.js 24+** (for built-in `node:sqlite`) and **pnpm**.

### 1. Set up environment variables

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

Configure the required variables:

```env
API_KEY_HEYGEN=your-api-key
NEXT_PUBLIC_BASE_API_URL_HEYGEN=https://api.liveavatar.com

BASE_PATH=/avatar

# Secret used to sign the session cookie (any long random string).
# Generate one with: openssl rand -base64 32
AUTH_SECRET=change-me-to-a-long-random-string

# Initial admin account (created automatically when the SQLite database is empty).
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me
```

- Get `API_KEY_HEYGEN` from https://app.liveavatar.com.
- On first startup, if the SQLite `users` table is empty, the app automatically creates the initial `admin` user from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Additional users and avatar profiles are managed in `/admin`.
- Optional: set `DATABASE_PATH` to override the default SQLite path (`./data/live-avatar.db`).

### 2. Install dependencies

```bash
corepack enable
pnpm install
```

### 3. Run the app locally

```bash
pnpm dev
```

Open `http://localhost:3000` (or `http://localhost:3000<BASE_PATH>` if `BASE_PATH` is set).

### Base path

To serve the app under a URL prefix (for example behind a reverse proxy), set `BASE_PATH` (e.g. `BASE_PATH=/avatar`). Leave it empty to serve from the root. `BASE_PATH` is applied at **build time**, so rebuild the app after changing it.

### Code quality

Linting and formatting are handled by [Biome](https://biomejs.dev/):

```bash
pnpm check       # lint + format check
pnpm check:fix   # apply safe fixes and formatting
pnpm typecheck   # TypeScript
```

## Running with Docker

`docker-compose.yml` reads runtime environment variables from `.env.production` and mounts `./data:/app/data:z` for the SQLite database.

On Linux hosts (such as Rocky Linux), ensure the host `data` directory is owned by UID `1000` (the `node` user inside the container):

```bash
mkdir -p ./data
chown -R 1000:1000 ./data
docker compose up --build -d
```

The container listens on `127.0.0.1:3003`. `BASE_PATH` (default `/avatar`) and `NEXT_PUBLIC_BASE_API_URL_HEYGEN` (default `https://api.liveavatar.com`) are build args taken from the shell or a `.env` file:

```bash
BASE_PATH=/my-avatar docker compose up --build -d
```

## License

This project is distributed under the [MIT License](LICENSE).
