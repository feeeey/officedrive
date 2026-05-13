package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"

	"officedrive/internal/auth"
	"officedrive/internal/config"
	"officedrive/internal/storage"

	"github.com/go-chi/chi/v5"
)

type API struct {
	db    *sql.DB
	store *storage.Store
	jwt   *auth.JWT
	cfg   *config.Config
}

func New(db *sql.DB, store *storage.Store, jwt *auth.JWT, cfg *config.Config) *API {
	return &API{db: db, store: store, jwt: jwt, cfg: cfg}
}

func (a *API) Routes(r chi.Router) {
	r.Post("/auth/login", a.Login)
	r.Post("/auth/logout", a.Logout)

	r.Group(func(r chi.Router) {
		r.Use(a.requireAuth)
		r.Get("/auth/me", a.Me)
		r.Get("/files", a.ListFiles)
		r.Post("/files", a.UploadFile)
		r.Delete("/files/{id}", a.DeleteFile)
		r.Post("/files/{id}/share", a.CreateShare)
		r.Delete("/files/{id}/share", a.RevokeShare)
		r.Get("/files/{id}/download", a.AuthedDownload)

		r.Group(func(r chi.Router) {
			r.Use(a.requireAdmin)
			r.Get("/admin/users", a.ListUsers)
			r.Post("/admin/users", a.CreateUser)
			r.Patch("/admin/users/{id}", a.UpdateUser)
			r.Delete("/admin/users/{id}", a.DeleteUser)
		})
	})
}

type apiError struct {
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, apiError{Error: msg})
}

func decodeJSON(r *http.Request, v any) error {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return errors.New("invalid json body")
	}
	return nil
}
