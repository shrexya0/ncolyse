# Docker Compose Setup

## Architecture

- The React/Vite frontend is built with Node.js and served as static production files by Nginx.
- Nginx serves the frontend on `http://localhost:8080` and proxies `/api/` requests to the FastAPI backend. Browser requests use the same origin; they do not address a container-only hostname.
- FastAPI runs on port `8000`, available at `http://localhost:8000` and through the frontend proxy.
- The backend uses the existing SQLite database at `backend/data/prioritask.db`.

## Environment

Compose loads `backend/.env` into the backend container environment at runtime; the file is neither mounted nor copied into either image. If setting up a fresh checkout, copy `.env.example` to `backend/.env`, then fill in the Google OAuth credentials and (if using AI task analysis) `GEMINI_API_KEY`. Keep `backend/.env` private and never put credentials in frontend variables.

Supported settings include:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For AI task analysis and prioritization | Empty | Private Google Gemini API key |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model name |
| `GOOGLE_OAUTH_CLIENT_ID` | For Google sign-in | Empty | Google OAuth Web Client ID |
| `GOOGLE_OAUTH_CLIENT_SECRET` | For Google sign-in | Empty | Private Google OAuth Web Client secret; backend only |
| `GOOGLE_OAUTH_REDIRECT_URI` | For Google sign-in | Empty | Exact callback URL registered in Google Cloud Console |
| `SESSION_SECRET_KEY` | For Google sign-in | Empty | Random signing key of at least 32 characters |
| `AUTH_COOKIE_SECURE` | No | `true` | Set `false` only for local HTTP development; keep `true` on HTTPS |
| `FRONTEND_BASE_URL` | No | `http://localhost:5173` | Fixed frontend origin used after OAuth callback |
| `APP_NAME` | No | `Prioritask` | API display name |
| `APP_VERSION` | No | `1.0.0` | API version |
| `DEBUG` | No | `true` in the application | Compose sets this to `false` |
| `DATABASE_URL` | No | `sqlite:///./data/prioritask.db` | Compose sets this to the persistent container path |

Compose expects `backend/.env` to exist. Do not overwrite an existing file when applying the example.
Compose normally uses `backend/data/prioritask.db`; an optional `PRIORITASK_DATABASE_URL` environment variable can override the container database URL when a separate local test database is needed.

### Create the Google OAuth credentials

1. Open [Google Cloud Console](https://console.cloud.google.com/) and select or create a project.
2. Configure the OAuth consent screen/Google Auth Platform with the app name, support email, and audience. While the app is in Testing, add the Google accounts that will test it as test users. Publishing an app for unrestricted access may require Google verification.
3. Under **Clients** (or **APIs & Services → Credentials**), create an **OAuth client ID** of type **Web application**.
4. Add the frontend origin as an authorized JavaScript origin and the exact callback URL as an authorized redirect URI. For Vite, use `http://localhost:5173` and `http://localhost:5173/api/v1/auth/google/callback`. For production, use `https://ncolyse.ooguy.com` and `https://ncolyse.ooguy.com/api/v1/auth/google/callback`.
5. Copy the generated **Client ID** and **Client secret** into `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET` in `backend/.env`. They are OAuth credentials, not an API key; never put the client secret in React/Vite settings or commit it.

The authentication uses Google OpenID Connect (`openid email profile`); no Google API key is needed for sign-in. `GEMINI_API_KEY` is a separate credential for task analysis: create it in [Google AI Studio](https://aistudio.google.com/apikey) and store it only in `backend/.env`.

Example backend-only values:

```dotenv
GOOGLE_OAUTH_CLIENT_ID=your-web-client-id.apps.googleusercontent.com
GOOGLE_OAUTH_CLIENT_SECRET=your-web-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:5173/api/v1/auth/google/callback
SESSION_SECRET_KEY=replace-with-a-random-secret
AUTH_COOKIE_SECURE=false
FRONTEND_BASE_URL=http://localhost:5173
```

Generate the session signing secret in PowerShell with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Use a unique value per environment; it is not supplied by Google.

For Vite local development, set `GOOGLE_OAUTH_REDIRECT_URI` to `http://localhost:5173/api/v1/auth/google/callback`, `FRONTEND_BASE_URL` to `http://localhost:5173`, and `AUTH_COOKIE_SECURE=false`. For production, use `https://ncolyse.ooguy.com/api/v1/auth/google/callback`, set `FRONTEND_BASE_URL=https://ncolyse.ooguy.com`, and keep `AUTH_COOKIE_SECURE=true`. Generate a unique random `SESSION_SECRET_KEY` of at least 32 characters for each environment; do not reuse the example or commit the real value. Restart the backend after changing `backend/.env`.

If testing through the Compose-served frontend at `http://localhost:8080`, use `http://localhost:8080/api/v1/auth/google/callback` and `FRONTEND_BASE_URL=http://localhost:8080` instead, and add that callback as a separate Google Cloud Console redirect URI.

The backend callback route is `/api/v1/auth/google/callback`. The OAuth client secret and Google access token are used only by the backend. The browser receives an HTTP-only, signed session cookie. Every task endpoint requires that session; task listing, ID lookup, mutations, and Gemini context are scoped to the signed-in Google account. Any Google account can self-register. Existing database tasks are migrated with no owner and are deliberately left hidden until reviewed; back up the database before deploying and do not assign legacy rows automatically to a new account.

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
