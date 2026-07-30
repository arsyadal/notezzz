# Notezzz — Architecture & Context

## Directory Structure
```
notezzz/
├── backend/
│   ├── cmd/server/main.go     # Entry, router setup
│   ├── internal/
│   │   ├── handler/           # HTTP: auth.go, notes.go, ws.go
│   │   ├── model/             # note.go struct
│   │   ├── store/             # db.go, notes.go (SQLite queries)
│   │   ├── sync/              # hub.go (WS hub per user)
│   │   └── middleware/        # auth.go (JWT middleware)
│   ├── go.mod / go.sum
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── components/        # Editor, Sidebar, SearchBar, NoteItem
│   │   ├── hooks/             # useSync, useLocalStore
│   │   ├── lib/               # api.ts, ws.ts
│   │   └── types.ts
│   ├── package.json, vite.config.ts
```

## Data Flow: Save + Sync

```
User ngetik
  → onChange → debounce 1.5s
  → Simpan ke IndexedDB (idb library)
  → Kirim PUT /api/notes/{id} { content, updated_at }
  → Server update SQLite
  → Server broadcast via WS ke room user_id
  → Client lain terima, update IndexedDB + UI
```

## Data Flow: Load

```
Login → GET /api/notes
  → Simpan response ke IndexedDB
  → Render dari IndexedDB (cepat)
  → Buka WS /ws (token di query param)
  → Listen event "note:updated" "note:deleted"
```

## API Spec (detail)

| Method | Path | Body/Query | Response |
|--------|------|------------|----------|
| POST | /api/auth/register | {email, password} | {token} |
| POST | /api/auth/login | {email, password} | {token} |
| GET | /api/notes | ?page=1&limit=50 | {notes[], total} |
| POST | /api/notes | {title, content?} | {note} |
| PUT | /api/notes/:id | {title?, content?} | {note} |
| DELETE | /api/notes/:id | - | {ok} |
| WS | /ws?token=xxx | - | realtime frames |

## WS Frame Format

```json
// Server → Client
{"type": "note:updated", "note": {...}}
{"type": "note:deleted", "id": "..."}
{"type": "note:created", "note": {...}}

// Client → Server
{"type": "ping"}
```

## Deployment
- Backend: Build Go binary → Deploy to Railway/Fly.io
- Persistent volume untuk SQLite file (atau pakai Turso/LibSQL kalau scale)
- Frontend: Build static → Deploy ke Cloudflare Pages / Vercel (gratis)
- Environment: JWT_SECRET, DATABASE_PATH, CORS_ORIGIN

## Constraints
- SQLite = single writer. Fine untuk personal use.
- Kalau mau scale horizontally nanti migrasi ke PostgreSQL + Turso/LibSQL
