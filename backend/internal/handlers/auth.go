package handlers

import (
	"database/sql"
	"errors"
	"net/http"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type loginReq struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (a *API) Login(w http.ResponseWriter, r *http.Request) {
	var req loginReq
	if err := decodeJSON(r, &req); err != nil {
		writeErr(w, http.StatusBadRequest, err.Error())
		return
	}
	if req.Username == "" || req.Password == "" {
		writeErr(w, http.StatusBadRequest, "username and password required")
		return
	}

	var (
		id    int64
		hash  string
		role  string
	)
	err := a.db.QueryRow(
		`SELECT id, password_hash, role FROM users WHERE username = ?`,
		req.Username,
	).Scan(&id, &hash, &role)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "db error")
		return
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)); err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	token, err := a.jwt.Issue(id, req.Username, role)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, "issue token")
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		Expires:  time.Now().Add(a.jwt.TTL()),
	})
	writeJSON(w, http.StatusOK, map[string]any{
		"id":       id,
		"username": req.Username,
		"role":     role,
	})
}

func (a *API) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookie,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		MaxAge:   -1,
	})
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (a *API) Me(w http.ResponseWriter, r *http.Request) {
	c, _ := userFrom(r)
	writeJSON(w, http.StatusOK, map[string]any{
		"id":       c.UserID,
		"username": c.Username,
		"role":     c.Role,
	})
}
