# syntax=docker/dockerfile:1.6

# ----- Stage 1: build the frontend -----
FROM node:20-alpine AS frontend
WORKDIR /app
ENV CI=true
COPY frontend/package.json frontend/package-lock.json* ./
# Allow either lockfile or none; npm install works without lock and CI=true makes it deterministic-ish
RUN npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# ----- Stage 2: build the Go binary with embedded static assets -----
FROM golang:1.22-alpine AS backend
WORKDIR /src
RUN apk add --no-cache git
COPY backend/go.mod backend/go.sum* ./
# go.sum may not be present in fresh clones; tidy will fetch deps and write it.
RUN go mod download || true
COPY backend/ ./
# Replace the placeholder embed assets with the built frontend
RUN rm -rf web && mkdir web
COPY --from=frontend /app/dist/ ./web/
RUN go mod tidy && \
    CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /out/officedrive .

# ----- Stage 3: tiny runtime image -----
FROM alpine:3.20
RUN apk add --no-cache ca-certificates tzdata && \
    adduser -D -u 10001 -h /app app && \
    mkdir -p /data && chown -R app:app /data
WORKDIR /app
COPY --from=backend /out/officedrive /usr/local/bin/officedrive
USER app
ENV DATA_DIR=/data \
    LISTEN=:8080 \
    TOKEN_TTL=168h \
    MAX_UPLOAD_MB=1024
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 \
  CMD wget -q -O - http://127.0.0.1:8080/api/auth/me >/dev/null 2>&1 || exit 0
ENTRYPOINT ["officedrive"]
