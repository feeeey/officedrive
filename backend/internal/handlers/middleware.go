package handlers

import (
	"context"
	"net/http"

	"officedrive/internal/auth"
)

type ctxKey string

const userCtxKey ctxKey = "user"

const sessionCookie = "od_session"

func (a *API) requireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie(sessionCookie)
		if err != nil || c.Value == "" {
			writeErr(w, http.StatusUnauthorized, "not authenticated")
			return
		}
		claims, err := a.jwt.Parse(c.Value)
		if err != nil {
			writeErr(w, http.StatusUnauthorized, "invalid session")
			return
		}
		ctx := context.WithValue(r.Context(), userCtxKey, claims)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func (a *API) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c, ok := userFrom(r)
		if !ok || c.Role != "admin" {
			writeErr(w, http.StatusForbidden, "admin only")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func userFrom(r *http.Request) (*auth.Claims, bool) {
	c, ok := r.Context().Value(userCtxKey).(*auth.Claims)
	return c, ok
}
