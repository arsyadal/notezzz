# Notezzz — Kanban Tasks

Legend: `🟢 Easy` `🟡 Medium` `🔴 Hard`

---

## ✅ Done

### M1: Lokal Dulu
- [x] `🟢` Init frontend Vite + Vanilla TS
- [x] `🟢` Init backend Go + Chi + SQLite
- [x] `🟢` Setup CodeMirror 6 editor component
- [x] `🟢` Dark mode layout dasar (sidebar + editor)
- [x] `🟢` Create note button + auto-generate title from content
- [x] `🟢` IndexedDB local save via idb library
- [x] `🟢` Note list di sidebar (read from IndexedDB)
- [x] `🟡` Soft delete note

### M2: Auth + Cloud
- [x] `🟢` Users table migration
- [x] `🟢` Register endpoint (bcrypt password)
- [x] `🟢` Login endpoint + JWT signing
- [x] `🟡` JWT middleware for protected routes
- [x] `🟢` Login/Register page UI
- [x] `🟢` Store token di localStorage
- [x] `🟡` Notes CRUD REST API (protected)
- [x] `🟡` Sync: debounce + PUT ke server
- [x] `🟡` Load notes from server on login → merge ke IndexedDB

### M3: Realtime Sync
- [x] `🟡` WebSocket hub (manage connections per user_id)
- [x] `🟡` WS auth via query param token
- [x] `🟡` Broadcast note:updated / note:deleted ke room user
- [x] `🟡` Client WS reconnect logic (3s auto-retry)
- [x] `🟡` Offline detection + queue sync saat online kembali
- [x] `🟡` Handle missed events saat WS reconnect → syncFromServer()

### M4: Polish
- [x] `🟢` Search notes (fuzzy by title + content)
- [x] `🟢` Markdown preview toggle (render HTML via `marked`)
- [x] `🟡` Responsive layout (mobile: sidebar ↔ editor switching)
- [x] `🟡` PWA manifest + service worker (installable)
- [x] `🟢` Auto-delete notes >30 days (goroutine every 1h)
- [x] `🟡` Shortcuts: Ctrl+N, Ctrl+K, Ctrl+S, Ctrl+Shift+F, Ctrl+P
- [x] `🟢` Settings modal (theme toggle, export notes)

---

## 📋 Backlog

*(Semua milestone M1 - M4 MVP sudah selesai!)*

---

## 🏗 In Progress

*(Pindahkan task dari Backlog ke sini saat dikerjakan)*
