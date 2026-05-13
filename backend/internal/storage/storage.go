package storage

import (
	"crypto/rand"
	"encoding/hex"
	"io"
	"os"
	"path/filepath"
)

type Store struct {
	root string
}

func New(root string) *Store { return &Store{root: root} }

// Save writes the upload stream to disk and returns the absolute path on disk.
func (s *Store) Save(src io.Reader) (string, int64, error) {
	id := make([]byte, 16)
	if _, err := rand.Read(id); err != nil {
		return "", 0, err
	}
	name := hex.EncodeToString(id)
	dir := filepath.Join(s.root, name[:2])
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", 0, err
	}
	full := filepath.Join(dir, name)
	dst, err := os.Create(full)
	if err != nil {
		return "", 0, err
	}
	defer dst.Close()
	n, err := io.Copy(dst, src)
	if err != nil {
		_ = os.Remove(full)
		return "", 0, err
	}
	return full, n, nil
}

func (s *Store) Open(path string) (*os.File, error) {
	return os.Open(path)
}

func (s *Store) Remove(path string) error {
	if path == "" {
		return nil
	}
	return os.Remove(path)
}
