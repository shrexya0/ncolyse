# Ncolyse CI/CD Implementation Report

Static implementation report only. No tests, builds, Docker commands, containers, API requests, browser checks, SSH sessions, deployments, pushes, or external verification were performed.

## 1. Files created and modified

| File | Status | Purpose | Important configuration |
| --- | --- | --- | --- |
| `docker-compose.yml` | MODIFIED | Runtime Compose configuration | Added Docker Hub `image:` fields for backend and frontend, a configurable `NCOLYSE_DEPLOYMENT_TAG`, `unless-stopped` restart policies, and preserved `./backend/data:/app/data`. |
| `.github/workflows/deploy.yml` | CREATED | GitHub Actions build and EC2 deployment workflow | Builds and pushes both images, deploys only `backend` and `frontend`, supports immutable SHA tags and an optional release tag, and includes automatic/explicit rollback modes. |
| `NCOlySE_DEPLOYMENT_HANDOVER.md` | UNCHANGED | Previous static handover report | It was read completely before implementation. It is not modified by this implementation. |
| `NCOlySE_CICD_IMPLEMENTATION_REPORT.md` | CREATED | This implementation handover report | Documents implementation, secrets, commands, rollback, security review, and outstanding blockers. |

No application source code, OAuth implementation, Gemini implementation, Dockerfiles, Nginx configuration, environment template, database, private key, or production environment file was modified for this deployment work.

## 2. Docker image names and tags

### Backend

- Compose repository: `shreyajolapara/ncolyse-backend`
- Complete image format: `shreyajolapara/ncolyse-backend:<tag>`
- Default Compose tag: `1.0`
- Deployment tag: Git commit SHA from `github.sha`
- Optional workflow release tag: user-supplied `release_tag`, for example `1.0`

### Frontend

- Compose repository: `shreyajolapara/ncolyse-frontend`
- Complete image format: `shreyajolapara/ncolyse-frontend:<tag>`
- Default Compose tag: `1.0`
- Deployment tag: Git commit SHA from `github.sha`
- Optional workflow release tag: user-supplied `release_tag`, for example `1.0`

### Compose variables

- `NCOLYSE_BACKEND_IMAGE`, default `shreyajolapara/ncolyse-backend`
- `NCOLYSE_FRONTEND_IMAGE`, default `shreyajolapara/ncolyse-frontend`
- `NCOLYSE_DEPLOYMENT_TAG`, default `1.0`

The workflow exports the repository variables and SHA tag on EC2. Compose therefore resolves the exact deployment images used by the workflow.

## 3. GitHub Actions secret names and purposes

Configure these as GitHub repository or environment secrets. Secret values must not be committed.

| Exact secret name | Purpose | Referenced by |
| --- | --- | --- |
| `DOCKERHUB_USERNAME` | Docker Hub account used for login and image publication | Docker login action and EC2 SSH environment |
| `DOCKERHUB_TOKEN` | Docker Hub access token/password | Docker login action and EC2 Docker login |
| `EC2_HOST` | EC2 DNS name or IP address used for SSH | `appleboy/ssh-action` `host` input |
| `EC2_SSH_USERNAME` | SSH login username on EC2 | `appleboy/ssh-action` `username` input |
| `EC2_SSH_PRIVATE_KEY` | Private key used to authenticate to EC2 | `appleboy/ssh-action` `key` input |
| `EC2_SSH_PORT` | SSH port for EC2 | `appleboy/ssh-action` `port` input |
| `EC2_SSH_FINGERPRINT` | Optional SSH host fingerprint used by the SSH action | `appleboy/ssh-action` `fingerprint` input |
| `EC2_PROJECT_DIR` | Absolute EC2 checkout directory containing `docker-compose.yml` and `backend/.env` | EC2 deployment script's project directory |

### Application environment variables

The workflow does not replace or expose these application settings. They remain in the EC2 file `backend/.env`:

- `GEMINI_API_KEY`
- `GEMINI_MODEL`
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`
- `SESSION_SECRET_KEY`
- `AUTH_COOKIE_SECURE`
- `FRONTEND_BASE_URL`
- `DATABASE_URL`
- `APP_NAME`
- `APP_VERSION`
- `DEBUG`

These values are application secrets/configuration, not GitHub Actions secrets unless a separate deployment process explicitly uses them. The workflow must not create or overwrite `backend/.env`.

## 4. GitHub Actions workflow behavior

Workflow file: `.github/workflows/deploy.yml`

### Triggers

- Automatic push trigger: `main`
- Manual `workflow_dispatch` trigger with:
  - `action=deploy` or `action=rollback`
  - `rollback_tag` for explicit rollback
  - optional `release_tag`

### Deploy mode

For a push to `main`, or manual deploy mode:

1. Checks out the repository.
2. Sets up Docker Buildx.
3. Authenticates to Docker Hub using GitHub Secrets.
4. Builds and publishes `shreyajolapara/ncolyse-backend:<commit SHA>`.
5. Builds and publishes `shreyajolapara/ncolyse-frontend:<commit SHA>`.
6. If a valid optional release tag was supplied, the workflow publishes that release tag for both repositories in addition to the immutable SHA tag.
7. Deploys to EC2 only after both image publication steps complete successfully.
8. On EC2, logs in to Docker Hub, pulls only `backend` and `frontend`, and recreates only those services.
9. Preserves `backend/.env` and `./backend/data`.
10. Records the successfully selected SHA tag in `.ncolyse-deployed-images.env` on EC2.

The backend is published before deployment begins; both backend and frontend publication steps must succeed before the SSH deployment step starts.

### Failure behavior

- Build or publication failure stops the workflow before EC2 deployment.
- EC2 SSH/deployment failure is returned as a workflow failure.
- If a deploy action fails after a previous deployment tag is recorded, the SSH script attempts to pull and recreate `backend` and `frontend` using that recorded tag.
- If no previous tag is recorded, automatic rollback is not possible and the workflow reports that explicitly.
- The script uses `set -Eeuo pipefail` and `script_stop: true`.
- The workflow does not run `docker compose down`, `docker compose down -v`, or delete volumes/directories.

### Rollback mode

Manual workflow dispatch with `action=rollback`:

1. Requires `rollback_tag`.
2. Validates the tag format.
3. Skips builds and image publication.
4. Connects to EC2.
5. Pulls both exact repository/tag combinations using the supplied tag.
6. Recreates only `backend` and `frontend`.
7. Records the selected rollback tag in the EC2 deployment state file after success.

The workflow does not infer, generate, or claim a previous tag. The user must supply a tag known to exist.

## 5. Exact EC2 setup requirements

### Repository and Compose

- Docker must be installed.
- Docker Compose v2 must provide `docker compose`.
- The EC2 user used for SSH must be able to execute Docker commands.
- An absolute project directory must exist on EC2.
- That directory must contain `docker-compose.yml`.
- The Compose project must contain `backend/.env`.
- The Compose project must contain `backend/data/prioritask.db` or allow startup to create the mounted database directory/file.

The EC2 project directory is not inventable by this implementation. It must be entered in the `EC2_PROJECT_DIR` GitHub Secret.

### Required application files

```text
<EC2_PROJECT_DIR>/
├── docker-compose.yml
├── backend/
│   ├── .env
│   └── data/
│       └── prioritask.db
```

Do not let the workflow create or overwrite `backend/.env`.

### Required EC2 access

- Confirmed EC2 SSH username
- Confirmed EC2 host or Elastic IP/DNS name
- Confirmed SSH port
- Private key corresponding to an authorized EC2 key
- Security group SSH access from GitHub Actions runners
- Docker Hub network access
- Docker and Docker Compose availability

The `EC2_SSH_FINGERPRINT` secret is optional but recommended.

### Compose services and ports

- Compose service names:
  - `backend`
  - `frontend`
- Backend host/container port: `8000:8000`
- Frontend host/container port: `8080:80`
- Frontend proxy target: `backend:8000`
- Nginx external port in Compose: `8080`

External DNS/TLS/reverse proxy setup is not provided by this workflow and must be confirmed separately.

### SQLite persistence

- Host mount: `./backend/data:/app/data`
- Container database URL: `sqlite:////app/data/prioritask.db`
- Host database path: `<EC2_PROJECT_DIR>/backend/data/prioritask.db`
- Container database path: `/app/data/prioritask.db`

The bind mount is not a named Docker volume and the workflow never removes it.

## 6. Exact commands I must execute manually

### Local Windows terminal: review and commit

Run only after reviewing the changes:

```powershell
Set-Location "C:\Users\HP\Desktop\ToDo Production tool\Prioritask"
git --no-pager status --short --branch
git --no-pager remote -v
git --no-pager diff -- docker-compose.yml
git --no-pager diff -- .github/workflows/deploy.yml
git --no-pager diff --stat
```

Review the full workflow and Compose files before staging.

### Local Windows terminal: stage and push

Replace the remote only if the existing remote URL is confirmed to be a valid repository:

```powershell
Set-Location "C:\Users\HP\Desktop\ToDo Production tool\Prioritask"
git add docker-compose.yml
git add .github/workflows/deploy.yml
git add NCOlySE_CICD_IMPLEMENTATION_REPORT.md
git diff --cached --stat
git diff --cached
git commit -m "Configure Docker image deployment and EC2 CI/CD"
git push origin main
```

Do not stage or commit `backend/.env`, private keys, `backend/data/prioritask.db`, virtual environments, or build output.

### GitHub repository setup

In GitHub repository Settings, create these Actions secrets:

```text
DOCKERHUB_USERNAME
DOCKERHUB_TOKEN
EC2_HOST
EC2_SSH_USERNAME
EC2_SSH_PRIVATE_KEY
EC2_SSH_PORT
EC2_SSH_FINGERPRINT
EC2_PROJECT_DIR
```

`EC2_SSH_FINGERPRINT` may be left empty if the selected SSH action accepts it as optional, but the secret name can still be created.

### EC2 preparation

Run after replacing `<EC2_PROJECT_DIR>` and `<EC2_HOST>` with confirmed values:

```bash
ssh -i /path/to/<SSH_PRIVATE_KEY> <EC2_SSH_USERNAME>@<EC2_HOST>
cd <EC2_PROJECT_DIR>
ls -l docker-compose.yml backend/.env backend/data/prioritask.db
docker --version
docker compose version
```

Back up the SQLite database manually before the first deployment:

```bash
cd <EC2_PROJECT_DIR>
cp -p backend/data/prioritask.db "backend/data/prioritask.db.backup.$(date +%Y%m%d-%H%M%S)"
ls -l backend/data
```

Do not run database delete, directory delete, or `docker compose down -v` commands.

### Manual pull and recreate commands

These commands require a confirmed SHA or release tag and do not remove data:

```bash
cd <EC2_PROJECT_DIR>
export NCOLYSE_BACKEND_IMAGE="shreyajolapara/ncolyse-backend"
export NCOLYSE_FRONTEND_IMAGE="shreyajolapara/ncolyse-frontend"
export NCOLYSE_DEPLOYMENT_TAG="<CONFIRMED_IMMUTABLE_TAG>"
docker compose pull backend frontend
docker compose up -d --no-build backend frontend
docker compose ps backend frontend
docker compose logs --tail=200 backend frontend
```

The placeholder `<CONFIRMED_IMMUTABLE_TAG>` must be replaced by an exact tag already known to exist on Docker Hub.

### Inspect deployment state

```bash
cd <EC2_PROJECT_DIR>
cat .ncolyse-deployed-images.env
docker compose ps
docker compose ps backend frontend
docker compose logs --tail=200 backend
docker compose logs --tail=200 frontend
```

Do not print or upload `backend/.env` contents.

## 7. Rollback instructions

### Automatic rollback

If a new deployment fails and `.ncolyse-deployed-images.env` contains a previous tag, the EC2 script automatically pulls and recreates `backend` and `frontend` with that tag.

Automatic rollback behavior is implemented in the workflow, but it is not verified until the workflow and EC2 deployment are exercised externally.

### Explicit workflow rollback

1. Obtain a tag that was already published and is known to have worked.
2. Open GitHub Actions.
3. Select `Build and deploy Ncolyse`.
4. Choose `workflow_dispatch`.
5. Set `action` to `rollback`.
6. Enter the exact previously known immutable tag in `rollback_tag`.
7. Review the workflow run before allowing deployment to continue.

The rollback tag should normally be a commit SHA that was used for deployment, not a newly invented tag.

### Manual rollback

Back up SQLite first, then select the exact known tag:

```bash
cd <EC2_PROJECT_DIR>
cp -p backend/data/prioritask.db "backend/data/prioritask.db.backup.$(date +%Y%m%d-%H%M%S)"
export NCOLYSE_BACKEND_IMAGE="shreyajolapara/ncolyse-backend"
export NCOLYSE_FRONTEND_IMAGE="shreyajolapara/ncolyse-frontend"
export NCOLYSE_DEPLOYMENT_TAG="<CONFIRMED_PREVIOUS_COMMIT_SHA>"
docker compose pull backend frontend
docker compose up -d --no-build backend frontend
docker compose ps backend frontend
docker compose logs --tail=200 backend frontend
```

Do not claim rollback was successful until container state and the application are verified personally.

## 8. Security and database preservation review

### Secrets

- Docker Hub and SSH credentials are referenced only through GitHub Actions Secrets.
- No credential values are present in Compose or the workflow source.
- The Docker Hub token is passed to the SSH action as a remote environment value and used with `docker login --password-stdin`.
- Docker login is removed with `docker logout` when the remote script exits.
- The workflow does not print `backend/.env`.
- The workflow does not print Docker Hub credentials.
- The workflow does not log the EC2 private key or application secrets.

The repository already contains a local `backend/.env`; it remains excluded by `.gitignore` and must not be staged.

### Database

- Compose still uses `./backend/data:/app/data`.
- The workflow only runs `docker compose pull` and `docker compose up -d --no-build` for `backend` and `frontend`.
- No `docker compose down -v` command exists in the workflow.
- No volume is deleted.
- No host database directory is deleted or overwritten.
- `backend/.env` is checked for existence but is not created or changed.
- The deployment state file is the only workflow-created file and it contains image variables/tag values, not database data or credentials.

Manual SQLite backup commands are included for the user, but database backup is not performed by this static implementation.

### External reverse proxy

The workflow does not configure DNS, TLS, or an external reverse proxy. Google OAuth callback and secure-cookie settings remain user-managed in `backend/.env`.

## 9. Static verification of configuration consistency

### Confirmed through static inspection

- Compose backend image repository matches the workflow backend repository.
- Compose frontend image repository matches the workflow frontend repository.
- Compose supports a shared configurable deployment tag named `NCOLYSE_DEPLOYMENT_TAG`.
- The workflow deploy tag is the Git commit SHA for deploy mode.
- The workflow optional release tag is applied to both image repositories.
- Compose preserves `./backend/data:/app/data`.
- Backend and frontend restart policies are `unless-stopped`.
- EC2 deployment pulls and recreates only `backend` and `frontend`.
- The workflow does not modify `backend/.env`.
- The workflow contains no `docker compose down -v`.
- The workflow contains no volume or database deletion command.
- The workflow has automatic rollback to a previously recorded SHA and explicit workflow rollback to a supplied tag.
- Backend and frontend Docker image tags are SHA-based.
- `1.0` remains only a Compose default and optional workflow release tag.

### Static consistency details

| Surface | Backend | Frontend |
| --- | --- | --- |
| Docker Hub repository | `shreyajolapara/ncolyse-backend` | `shreyajolapara/ncolyse-frontend` |
| Compose variable | `NCOLYSE_BACKEND_IMAGE` | `NCOLYSE_FRONTEND_IMAGE` |
| Compose host port | `8000` | `8080` |
| Container port | `8000` | `80` |
| Immutable tag | Git commit SHA | Git commit SHA |
| Optional release tag | Manual `release_tag` | Manual `release_tag` |

## 10. Outstanding blockers and unverified items

### BLOCKED until manual configuration

- GitHub Actions secrets are not configured locally or in GitHub.
- EC2 host, SSH username, private key, SSH port, fingerprint, and project directory are unknown.
- Docker and Docker Compose availability on EC2 is unverified.
- Docker Hub repositories and credentials have not been externally verified.
- `backend/.env` may exist locally, but production EC2 values are unknown and unverified.
- Production DNS/TLS/external reverse proxy configuration is unverified.
- Google OAuth callback registration and `ncolyse.ooguy.com` configuration are unverified.

### NOT VERIFIED

- Workflow YAML is not executed or parsed by GitHub Actions.
- Docker Buildx builds are not run.
- Docker images are not pushed.
- Docker Hub image names/tags are not externally confirmed.
- EC2 SSH connectivity is not tested.
- Compose image pull and recreation are not tested.
- Automatic rollback behavior is not exercised.
- The EC2 deployment state file is not created here.
- Application health and OAuth behavior are not tested.
- SQLite persistence across actual container recreation is not tested.
- The exact production callback URL and secure cookie behavior are not externally verified.

The workflow and Compose changes should be reviewed before committing and pushing.
