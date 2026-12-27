# Running it on Fly.io

## Deploy

One-time setup (needs a [Fly.io](https://fly.io) account with a card on file; the Free plan's $5/month covers this app):

1. Install and log in: `brew install flyctl`, then `fly auth login`.
2. Create the app without deploying. Keep the existing `fly.toml` when asked; if the name `myth-marathon` is taken, pick another and update `app` in `fly.toml`:
   ```bash
   fly launch --no-deploy --copy-config
   ```
3. Set `primary_region` in `fly.toml` to the region nearest your players (`fly platform regions` lists them).
4. First deploy, on a single machine (the volume is created automatically):
   ```bash
   fly deploy --ha=false
   ```
5. For automatic deploys on push to `main`, create a deploy token and save it as the `FLY_API_TOKEN` repository secret:
   ```bash
   fly tokens create deploy | gh secret set FLY_API_TOKEN
   ```

The game is then at `https://<app>.fly.dev`. Useful commands: `fly logs`, `fly status`, `fly ssh console`.

Keep it to **one machine**: rooms live in that machine's memory. `fly.toml` turns off auto-stop, and deploys use `--ha=false`.

## Server settings

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Listen port |
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated extra browser origins allowed to call the API and open WebSockets (the server's own origin is always allowed) |
| `STATIC_DIR` | unset | Serve the exported web app from this directory at `/` (`/site` in the Docker image) |
| `DATA_DIR` | unset | Save rooms to `rooms.json` here every 30 s and on shutdown, and restore them on start (`/data` in the Docker image) |

The web app finds the server via `NEXT_PUBLIC_API_BASE`. If it's unset, a page on port 3000 uses port 8080 on the same host, and any other page uses its own origin (the production setup, where the Go server serves both).
