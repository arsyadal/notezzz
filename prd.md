# Notezzz — PRD

## Vision
Notepad ringan, buka-langsung-ngetik, auto-sync cloud.
Seperti Obsidian tanpa graph/plugin bloat. Seperti Notion tanpa block/database overhead.

## Target User
- Individual user, 1 device atau multi-device
- Gak butuh kolaborasi realtime (sendiri aja)
- Males setup ribet, mau langsung ngetik

## Platform
- Web-first (PWA, bisa di-install ke taskbar)
- Responsive: laptop + HP

## Core Features (MVP)
1. **Instant Editor**
   - Markdown plain text (CodeMirror 6)
   - Auto-save lokal (IndexedDB) — zero lag
   - Dark mode default

2. **Note Management**
   - List notes di sidebar (title + preview)
   - Create / Rename / Delete (soft delete)
   - Search by title & content (fuzzy)

3. **Auto Sync**
   - Local-first: ngetik → IndexedDB instan → debounce → cloud
   - WebSocket realtime sync antar device
   - Last-Write-Wins conflict resolution
   - Offline support: tulis tetep aman, sync pas online balik

4. **Auth**
   - Register / Login (email + password)
   - JWT stateless

## Non-Goals (sengaja ga dibikin)
- ❌ Block editor / drag & drop
- ❌ Database / table views
- ❌ Kanban / calendar
- ❌ Graph view 3D
- ❌ Plugins ecosystem
- ❌ Real-time kolaborasi multi-user
- ❌ Rich text (WYSIWYG)

## Tech Stack
- Frontend: Vite + React + Tailwind + CodeMirror 6
- Backend: Go + Chi + SQLite
- Sync: WebSocket
- Auth: JWT
- Deploy: Railway / Fly.io (1 binary + 1 file DB)

## Data Model
notes: id, user_id, title, content, deleted(soft), created_at, updated_at

## Milestones
1. **M1: Lokal dulu** — editor + IndexedDB + list notes
2. **M2: Auth + Cloud** — register/login + REST API + sync
3. **M3: Realtime** — WebSocket sync antar device
4. **M4: Polish** — search, PWA, offline, responsive HP
