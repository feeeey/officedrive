package handlers

import (
	"database/sql"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"strings"

	"officedrive/internal/models"
	"officedrive/internal/storage"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
)

func (a *API) ListFiles(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	var (
		rows *sql.Rows
		err  error
	)
	if c.Role == "admin" && r.URL.Query().Get("scope") == "all" {
		rows, err = a.db.Query(`
			SELECT f.id, f.owner_id, u.username, f.name, f.size, f.mime_type,
			       COALESCE(f.share_token, ''), f.created_at
			FROM files f
			JOIN users u ON u.id = f.owner_id
			ORDER BY f.created_at DESC
		`)
	} else {
		rows, err = a.db.Query(`
			SELECT f.id, f.owner_id, '', f.name, f.size, f.mime_type,
			       COALESCE(f.share_token, ''), f.created_at
			FROM files f
			WHERE f.owner_id = ?
			ORDER BY f.created_at DESC
		`, c.UserID)
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	defer rows.Close()

	out := make([]models.File, 0)
	for rows.Next() {
		var f models.File
		if err := rows.Scan(&f.ID, &f.OwnerID, &f.Owner, &f.Name, &f.Size, &f.MimeType, &f.ShareToken, &f.CreatedAt); err != nil {
			writeErr(w, http.StatusInternalServerError, "scan")
			return
		}
		out = append(out, f)
	}
	writeJSON(w, http.StatusOK, out)
}

func (a *API) UploadFile(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	maxBytes := a.cfg.MaxUploadMB * 1024 * 1024
	r.Body = http.MaxBytesReader(w, r.Body, maxBytes)
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		writeErr(w, http.StatusBadRequest, "upload too large or malformed: "+err.Error())
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		writeErr(w, http.StatusBadRequest, "file field required")
		return
	}
	defer file.Close()

	stored, n, err := a.store.Save(file)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "save: "+err.Error())
		return
	}
	mime := header.Header.Get("Content-Type")
	cleanName := sanitizeFilename(header.Filename)

	res, err := a.db.Exec(`
		INSERT INTO files (owner_id, name, stored_path, size, mime_type)
		VALUES (?, ?, ?, ?, ?)
	`, c.UserID, cleanName, stored, n, mime)
	if err != nil {
		_ = a.store.Remove(stored)
		writeErr(w, http.StatusInternalServerError, "db insert")
		return
	}
	id, _ := res.LastInsertId()
	writeJSON(w, http.StatusCreated, map[string]any{
		"id":       id,
		"name":     cleanName,
		"size":     n,
		"mimeType": mime,
	})
}

func (a *API) DeleteFile(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var ownerID int64
	var stored string
	err = a.db.QueryRow(`SELECT owner_id, stored_path FROM files WHERE id = ?`, id).
		Scan(&ownerID, &stored)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	if c.Role != "admin" && ownerID != c.UserID {
		writeErr(w, http.StatusForbidden, "not your file")
		return
	}
	if _, err := a.db.Exec(`DELETE FROM files WHERE id = ?`, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "delete")
		return
	}
	_ = a.store.Remove(stored)
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *API) CreateShare(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var ownerID int64
	if err := a.db.QueryRow(`SELECT owner_id FROM files WHERE id = ?`, id).Scan(&ownerID); err != nil {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if c.Role != "admin" && ownerID != c.UserID {
		writeErr(w, http.StatusForbidden, "not your file")
		return
	}
	token := strings.ReplaceAll(uuid.NewString(), "-", "")
	if _, err := a.db.Exec(`UPDATE files SET share_token = ? WHERE id = ?`, token, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"shareToken": token})
}

func (a *API) RevokeShare(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var ownerID int64
	if err := a.db.QueryRow(`SELECT owner_id FROM files WHERE id = ?`, id).Scan(&ownerID); err != nil {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if c.Role != "admin" && ownerID != c.UserID {
		writeErr(w, http.StatusForbidden, "not your file")
		return
	}
	if _, err := a.db.Exec(`UPDATE files SET share_token = NULL WHERE id = ?`, id); err != nil {
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *API) AuthedDownload(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var (
		ownerID  int64
		name     string
		stored   string
		mime     string
		size     int64
	)
	err = a.db.QueryRow(`SELECT owner_id, name, stored_path, mime_type, size FROM files WHERE id = ?`, id).
		Scan(&ownerID, &name, &stored, &mime, &size)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "not found")
		return
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	if c.Role != "admin" && ownerID != c.UserID {
		writeErr(w, http.StatusForbidden, "not your file")
		return
	}
	serveFile(w, r, a.store, stored, name, mime, size)
}

// PublicDownload serves a file via its share token without requiring auth.
func (a *API) PublicDownload(w http.ResponseWriter, r *http.Request) {
	token := chi.URLParam(r, "token")
	if token == "" {
		writeErr(w, http.StatusBadRequest, "missing token")
		return
	}
	var (
		name   string
		stored string
		mime   string
		size   int64
	)
	err := a.db.QueryRow(
		`SELECT name, stored_path, mime_type, size FROM files WHERE share_token = ?`,
		token,
	).Scan(&name, &stored, &mime, &size)
	if errors.Is(err, sql.ErrNoRows) {
		http.Error(w, "link not found or revoked", http.StatusNotFound)
		return
	}
	if err != nil {
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	serveFile(w, r, a.store, stored, name, mime, size)
}

func serveFile(w http.ResponseWriter, r *http.Request, store *storage.Store, path, name, mime string, size int64) {
	f, err := store.Open(path)
	if err != nil {
		http.Error(w, "file missing on disk", http.StatusGone)
		return
	}
	defer f.Close()
	if mime == "" {
		mime = "application/octet-stream"
	}
	w.Header().Set("Content-Type", mime)
	w.Header().Set("Content-Length", strconv.FormatInt(size, 10))
	w.Header().Set("Content-Disposition", contentDisposition(name))
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if r.Method == http.MethodHead {
		return
	}
	_, _ = io.Copy(w, f)
}

func contentDisposition(name string) string {
	// RFC 5987 compatible header for unicode filenames
	return fmt.Sprintf(`attachment; filename="%s"; filename*=UTF-8''%s`,
		strings.ReplaceAll(name, `"`, ``),
		url.PathEscape(name),
	)
}

func sanitizeFilename(name string) string {
	name = filepath.Base(name)
	name = strings.ReplaceAll(name, "\x00", "")
	if name == "" || name == "." || name == ".." {
		return "untitled"
	}
	return name
}
