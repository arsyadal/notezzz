package handler

import (
	"encoding/json"
	"net/http"
	"strconv"
	"time"

	"notezzz/internal/middleware"
	"notezzz/internal/model"
	"notezzz/internal/store"
	"notezzz/internal/sync"

	"github.com/go-chi/chi/v5"
)

type NoteHandler struct {
	notes *store.NoteStore
	hub   *sync.Hub
}

func NewNoteHandler(notes *store.NoteStore, hub *sync.Hub) *NoteHandler {
	return &NoteHandler{notes: notes, hub: hub}
}

func (h *NoteHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	if page < 1 {
		page = 1
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit < 1 || limit > 100 {
		limit = 50
	}

	notes, total, err := h.notes.List(userID, page, limit)
	if err != nil {
		jsonError(w, "failed to list notes", http.StatusInternalServerError)
		return
	}

	jsonResp(w, http.StatusOK, map[string]interface{}{
		"notes": notes,
		"total": total,
	})
}

func (h *NoteHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	now := time.Now().UTC().Format(time.RFC3339)

	var note model.Note
	if err := json.NewDecoder(r.Body).Decode(&note); err != nil {
		jsonError(w, "invalid request", http.StatusBadRequest)
		return
	}

	note.ID = generateID()
	note.UserID = userID
	note.Deleted = 0
	note.CreatedAt = now
	note.UpdatedAt = now

	if err := h.notes.Create(&note); err != nil {
		jsonError(w, "failed to create note", http.StatusInternalServerError)
		return
	}

	h.hub.Broadcast(userID, "note:created", note)
	jsonResp(w, http.StatusCreated, note)
}

func (h *NoteHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	id := chi.URLParam(r, "id")

	var req model.Note
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		jsonError(w, "invalid request", http.StatusBadRequest)
		return
	}

	existing, err := h.notes.GetByID(id, userID)
	if err != nil {
		jsonError(w, "note not found", http.StatusNotFound)
		return
	}

	if req.Title != "" {
		existing.Title = req.Title
	}
	if req.Content != "" || r.ContentLength > 0 {
		existing.Content = req.Content
	}
	existing.UpdatedAt = time.Now().UTC().Format(time.RFC3339)

	if err := h.notes.Update(existing); err != nil {
		jsonError(w, "failed to update note", http.StatusInternalServerError)
		return
	}

	h.hub.Broadcast(userID, "note:updated", *existing)
	jsonResp(w, http.StatusOK, existing)
}

func (h *NoteHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	id := chi.URLParam(r, "id")

	if err := h.notes.SoftDelete(id, userID); err != nil {
		jsonError(w, "note not found", http.StatusNotFound)
		return
	}

	h.hub.Broadcast(userID, "note:deleted", map[string]string{"id": id})
	jsonResp(w, http.StatusOK, map[string]string{"ok": "true"})
}
