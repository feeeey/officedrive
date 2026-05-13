package models

import "time"

type User struct {
	ID           int64     `json:"id"`
	Username     string    `json:"username"`
	PasswordHash string    `json:"-"`
	Role         string    `json:"role"` // "admin" | "user"
	CreatedAt    time.Time `json:"createdAt"`
}

type File struct {
	ID         int64     `json:"id"`
	OwnerID    int64     `json:"ownerId"`
	Owner      string    `json:"owner,omitempty"`
	Name       string    `json:"name"`
	StoredPath string    `json:"-"`
	Size       int64     `json:"size"`
	MimeType   string    `json:"mimeType"`
	ShareToken string    `json:"shareToken,omitempty"`
	CreatedAt  time.Time `json:"createdAt"`
}
