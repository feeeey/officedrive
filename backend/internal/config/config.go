package config

import (
	"crypto/rand"
	"encoding/hex"
	"log"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

type Config struct {
	Listen        string
	DataDir       string
	UploadDir     string
	JWTSecret     string
	TokenTTL      time.Duration
	AdminUsername string
	AdminPassword string
	MaxUploadMB   int64
}

func Load() *Config {
	dataDir := env("DATA_DIR", "/data")
	cfg := &Config{
		Listen:        env("LISTEN", ":8080"),
		DataDir:       dataDir,
		UploadDir:     env("UPLOAD_DIR", filepath.Join(dataDir, "uploads")),
		JWTSecret:     env("JWT_SECRET", ""),
		AdminUsername: env("ADMIN_USERNAME", "admin"),
		AdminPassword: env("ADMIN_PASSWORD", "admin"),
		MaxUploadMB:   envInt64("MAX_UPLOAD_MB", 1024),
	}
	ttl, err := time.ParseDuration(env("TOKEN_TTL", "168h"))
	if err != nil {
		log.Printf("invalid TOKEN_TTL, fallback 168h: %v", err)
		ttl = 168 * time.Hour
	}
	cfg.TokenTTL = ttl

	if cfg.JWTSecret == "" {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		cfg.JWTSecret = hex.EncodeToString(b)
		log.Printf("JWT_SECRET not set, generated ephemeral one (sessions will not survive restart)")
	}
	return cfg
}

func (c *Config) DBPath() string {
	return filepath.Join(c.DataDir, "officedrive.db")
}

func env(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		return v
	}
	return fallback
}

func envInt64(key string, fallback int64) int64 {
	if v, ok := os.LookupEnv(key); ok && v != "" {
		if n, err := strconv.ParseInt(v, 10, 64); err == nil {
			return n
		}
	}
	return fallback
}
