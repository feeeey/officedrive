package handlers

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"officedrive/internal/models"

	"github.com/go-chi/chi/v5"
	"golang.org/x/crypto/bcrypt"
)

func (a *API) ListUsers(w http.ResponseWriter, r *http.Request) {
	rows, err := a.db.Query(`
		SELECT u.id, u.username, u.role, u.created_at,
		       (SELECT COUNT(*) FROM files f WHERE f.owner_id = u.id) AS files
		FROM users u
		ORDER BY u.id ASC
	`)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	defer rows.Close()
	type row struct {
		models.User
		Files int `json:"files"`
	}
	out := make([]row, 0)
	for rows.Next() {
		var u row
		if err := rows.Scan(&u.ID, &u.Username, &u.Role, &u.CreatedAt, &u.Files); err != nil {
			writeErr(w, http.StatusInternalServerError, "scan")
			return
		}
		out = append(out, u)
	}
	writeJSON(w, http.StatusOK, out)
}

type createUserReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
	Role     string `json:"role"`
}

func (a *API) CreateUser(w http.ResponseWriter, r *http.Request) {
	var req createUserReq
	if err := decodeJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || req.Password == "" {
		writeErr(w, http.StatusBadRequest, "username and password required")
		return
	}
	if req.Role != "admin" {
		req.Role = "user"
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "hash")
		return
	}
	res, err := a.db.Exec(
		`INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)`,
		req.Username, string(hash), req.Role,
	)
	if err != nil {
		if strings.Contains(err.Error(), "UNIQUE") {
			writeErr(w, http.StatusConflict, "username already exists")
			return
		}
		writeErr(w, http.StatusInternalServerError, "insert")
		return
	}
	id, _ := res.LastInsertId()
	writeJSON(w, http.StatusCreated, map[string]any{
		"id":       id,
		"username": req.Username,
		"role":     req.Role,
	})
}

type updateUserReq struct {
	Password *string `json:"password,omitempty"`
	Role     *string `json:"role,omitempty"`
}

func (a *API) UpdateUser(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	var req updateUserReq
	if err := decodeJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	if req.Password != nil {
		hash, err := bcrypt.GenerateFromPassword([]byte(*req.Password), bcrypt.DefaultCost)
		if err != nil {
			writeErr(w, http.StatusInternalServerError, "hash")
			return
		}
		if _, err := a.db.Exec(`UPDATE users SET password_hash = ? WHERE id = ?`, string(hash), id); err != nil {
			writeErr(w, http.StatusInternalServerError, "db")
			return
		}
	}
	if req.Role != nil {
		role := *req.Role
		if role != "admin" && role != "user" {
			writeErr(w, http.StatusBadRequest, "invalid role")
			return
		}
		if _, err := a.db.Exec(`UPDATE users SET role = ? WHERE id = ?`, role, id); err != nil {
			writeErr(w, http.StatusInternalServerError, "db")
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *API) DeleteUser(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "invalid id")
		return
	}
	if id == c.UserID {
		writeErr(w, http.StatusBadRequest, "cannot delete yourself")
		return
	}
	// First, remove the user's files from disk.
	rows, err := a.db.Query(`SELECT stored_path FROM files WHERE owner_id = ?`, id)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	var paths []string
	for rows.Next() {
		var p string
		if err := rows.Scan(&p); err == nil {
			paths = append(paths, p)
		}
	}
	rows.Close()

	if _, err := a.db.Exec(`DELETE FROM users WHERE id = ?`, id); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeErr(w, http.StatusNotFound, "not found")
			return
		}
		writeErr(w, http.StatusInternalServerError, "db")
		return
	}
	for _, p := range paths {
		_ = a.store.Remove(p)
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
