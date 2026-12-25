# Production image for Fly.io: the Go game server, which also serves the
# exported web app, so the whole game runs on one origin.
#   docker build -t myth-marathon .
#   docker run -p 8080:8080 myth-marathon   → http://localhost:8080

FROM node:24-alpine AS web
WORKDIR /src/web
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
COPY web/package.json web/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY content/ ../content/
COPY web/ ./
RUN pnpm build

FROM golang:1.27-alpine AS server
WORKDIR /src/server
COPY content/ ../content/
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12
COPY --from=server /out/server /server
COPY --from=web /src/web/out /site
ENV PORT=8080 STATIC_DIR=/site DATA_DIR=/data
EXPOSE 8080
# Runs as root so it can write the Fly volume mounted at /data (mounted
# root-owned). The container is the only thing in its Fly VM.
ENTRYPOINT ["/server"]
