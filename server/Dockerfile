# Build from the repo root, which has content/: docker build -f server/Dockerfile .
FROM golang:1.27-alpine AS build
WORKDIR /src/server
COPY content/ ../content/
COPY server/go.mod server/go.sum ./
RUN go mod download
COPY server/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/server ./cmd/server

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/server /server
EXPOSE 8080
USER nonroot
ENTRYPOINT ["/server"]
