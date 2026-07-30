# Notezzz

A fast, lightweight, Markdown-first note-taking web application with local-first storage and real-time cloud synchronization.

## Features

- **Instant Markdown Editor**: Built with CodeMirror 6 with live preview toggle.
- **Local-First & Offline First**: Auto-saves locally to IndexedDB for zero latency and offline capability.
- **Real-Time Sync**: Synchronizes across devices via WebSockets with Last-Write-Wins conflict resolution.
- **PWA Ready**: Installable as a Progressive Web App on desktop and mobile.
- **Simple Note Management**: Create, search, soft delete, and organize your notes effortlessly.

## Tech Stack

- **Frontend**: Vite, TypeScript, Vanilla CSS, CodeMirror 6, IndexedDB (0 framework)
- **Backend**: Go (Chi router), SQLite (`modernc.org/sqlite`), WebSockets, JWT Authentication

## Getting Started

### Prerequisites

- Go 1.21+
- Node.js & `pnpm`

### Local Development

1. **Backend**
   ```bash
   cd backend
   go run ./cmd/server
   ```
   Runs on `http://localhost:8080`.

2. **Frontend**
   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```
   Runs on `http://localhost:5173` (Vite proxies API requests to `:8080`).

## License

MIT
