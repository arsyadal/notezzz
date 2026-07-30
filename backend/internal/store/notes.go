package store

import (
	"database/sql"
	"fmt"
	"notezzz/internal/model"
)

type NoteStore struct {
	db *sql.DB
}

func NewNoteStore(db *sql.DB) *NoteStore {
	return &NoteStore{db: db}
}

func (s *NoteStore) Create(note *model.Note) error {
	_, err := s.db.Exec(
		`INSERT INTO notes (id, user_id, title, content, deleted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		note.ID, note.UserID, note.Title, note.Content, note.Deleted, note.CreatedAt, note.UpdatedAt,
	)
	return err
}

func (s *NoteStore) Update(note *model.Note) error {
	_, err := s.db.Exec(
		`UPDATE notes SET title=?, content=?, updated_at=? WHERE id=? AND user_id=?`,
		note.Title, note.Content, note.UpdatedAt, note.ID, note.UserID,
	)
	return err
}

func (s *NoteStore) SoftDelete(id, userID string) error {
	_, err := s.db.Exec(`UPDATE notes SET deleted=1, updated_at=datetime('now') WHERE id=? AND user_id=?`, id, userID)
	return err
}

func (s *NoteStore) GetByID(id, userID string) (*model.Note, error) {
	row := s.db.QueryRow(`SELECT id, user_id, title, content, deleted, created_at, updated_at FROM notes WHERE id=? AND user_id=? AND deleted=0`, id, userID)
	var n model.Note
	err := row.Scan(&n.ID, &n.UserID, &n.Title, &n.Content, &n.Deleted, &n.CreatedAt, &n.UpdatedAt)
	if err != nil {
		return nil, err
	}
	return &n, nil
}

func (s *NoteStore) PurgeOld(days int) (int64, error) {
	res, err := s.db.Exec(`DELETE FROM notes WHERE deleted=1 AND updated_at < datetime('now', ?)`, fmt.Sprintf("-%d days", days))
	if err != nil {
		return 0, err
	}
	return res.RowsAffected()
}

func (s *NoteStore) List(userID string, page, limit int) ([]model.Note, int, error) {
	var total int
	s.db.QueryRow(`SELECT COUNT(*) FROM notes WHERE user_id=? AND deleted=0`, userID).Scan(&total)

	offset := (page - 1) * limit
	rows, err := s.db.Query(
		`SELECT id, user_id, title, content, deleted, created_at, updated_at FROM notes WHERE user_id=? AND deleted=0 ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
		userID, limit, offset,
	)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var notes []model.Note
	for rows.Next() {
		var n model.Note
		if err := rows.Scan(&n.ID, &n.UserID, &n.Title, &n.Content, &n.Deleted, &n.CreatedAt, &n.UpdatedAt); err != nil {
			return nil, 0, err
		}
		notes = append(notes, n)
	}
	return notes, total, nil
}
