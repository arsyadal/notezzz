# Notezzz — Agent Context

## Project Identity
- Name: Notezzz
- Type: Web-based note-taking app
- Philosophy: Markdown-first, local-first, zero bloat
- Stack: React + Tailwind (FE), Go + SQLite (BE), WebSocket sync

## Conventions
- Language: English (kode), Indonesia (diskusi)
- React: Functional components + hooks, no class
- Tailwind: Utility-first, no CSS modules
- Go: Standard layout, Chi router, sqlite via modernc.org
- SQLite: 1 table `notes`, migrations via raw SQL
- Editor: CodeMirror 6, NOT Slate/ProseMirror/TipTap
- Sync: Local-first → debounce 1.5s → WebSocket push
- Branch: `main` (solo dev)
- Commit: Conventional Commits (feat:, fix:, chore:)

## Key Decisions
- Web-only, PWA installable (no Electron)
- JWT auth, store token in localStorage
- No rich text, only Markdown + preview toggle
- Soft delete (deleted=1), hard delete after 30 days
- Conflict: Last-Write-Wins by updated_at

## Running Locally
- BE: `cd backend && go run ./cmd/server`
- FE: `cd frontend && pnpm dev`
- BE listens :8080, FE :5173 (vite proxy ke :8080)

## Commands
- Lint FE: `pnpm lint`
- Typecheck FE: `pnpm typecheck`
- Test BE: `go test ./...`
- Build BE: `go build ./cmd/server`
