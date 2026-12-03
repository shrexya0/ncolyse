# Docker Compose Setup

## Architecture

- The React/Vite frontend is built with Node.js and served as static production files by Nginx.
- Nginx serves the frontend on `http://localhost:8080` and proxies `/api/` requests to the FastAPI backend. Browser requests use the same origin; they do not address a container-only hostname.
- FastAPI runs on port `8000`, available at `http://localhost:8000` and through the frontend proxy.
- The backend uses the existing SQLite database at `backend/data/prioritask.db`.

## Environment

Compose loads `backend/.env` into the backend container environment at runtime; the file is neither mounted nor copied into either image. If setting up a fresh checkout, copy `.env.example` to `backend/.env`, then set `GEMINI_API_KEY` to a valid key. Keep that file private and do not put the key in frontend variables.

Supported settings include:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For AI task analysis and prioritization | Empty | Private Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model name |
| `APP_NAME` | No | `Prioritask` | API display name |
| `APP_VERSION` | No | `1.0.0` | API version |
| `DEBUG` | No | `true` in the application | Compose sets this to `false` |
| `DATABASE_URL` | No | `sqlite:///./data/prioritask.db` | Compose sets this to the persistent container path |

Compose expects `backend/.env` to exist. Do not overwrite an existing file when applying the example.
Compose normally uses `backend/data/prioritask.db`; an optional `PRIORITASK_DATABASE_URL` environment variable can override the container database URL when a separate local test database is needed.

## Start

Run these commands from the `Prioritask` project directory:

```powershell
docker compose up --build
```

Or start in the background:

```powershell
docker compose up -d --build
```

Open the frontend at `http://localhost:8080`. The backend health endpoint is `http://localhost:8000/api/health`.

## View containers and logs

```powershell
docker compose ps
docker compose logs -f
```

## Stop

```powershell
docker compose down
```

Do not use `docker compose down -v` if you want to retain volumes.

## SQLite persistence

Compose bind-mounts the host directory `backend/data` to `/app/data` in the backend container. This includes the existing `backend/data/prioritask.db`; the database path is explicitly configured to use that mounted directory. Records therefore remain on the host when containers are stopped, rebuilt, or recreated. Startup initializes missing tables and adds missing columns without dropping existing tables or records.

Do not delete or replace files in `backend/data` while the application is running. Back up `backend/data/prioritask.db` before performing any manual database maintenance.

## Troubleshooting

- **Compose cannot find `backend/.env`:** Copy `.env.example` to `backend/.env`; keep the existing file if one is already present.
- **Gemini requests fail:** Check that `GEMINI_API_KEY` is valid, that the selected model is available to the key, and that quota/network access is available. The API can report healthy even when Gemini credentials are invalid.
- **Frontend cannot reach the API:** Use the Compose frontend URL (`http://localhost:8080`) and check `docker compose ps` and `docker compose logs backend frontend`. The `/api/` proxy is configured in Nginx; do not set a container URL such as `http://backend:8000` in browser code.
- **Backend health check fails:** Inspect backend logs and confirm port `8000` is available. Confirm that `backend/data` is writable by Docker Desktop and that the database is intact.
- **Port conflict:** Stop the other process using host port `8080` or `8000` before starting Compose.
