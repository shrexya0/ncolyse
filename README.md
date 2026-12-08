# Ncolyse

<div align="center">

### Your tasks. Prioritized intelligently.

An AI-powered task management workspace designed to help you organize, prioritize, and manage your day.

![Ncolyse Dashboard](docs/images/ncolyse.png)

[Backend Image](https://hub.docker.com/r/shreyajolapara/ncolyse-backend) · [Frontend Image](https://hub.docker.com/r/shreyajolapara/ncolyse-frontend)

</div>

---

## Overview

Ncolyse is an AI-powered task management application that helps users organize tasks and identify what needs attention first.

The application combines a React frontend with a FastAPI backend and uses AI-assisted task prioritization to support daily planning.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite, Tailwind CSS |
| Backend | Python, FastAPI, Uvicorn |
| Database | SQLite |
| ORM | SQLAlchemy |
| Validation | Pydantic |
| Containerization | Docker, Docker Compose |
| AI Integration | Google Gemini |

## Project Structure

```text
ncolyse/
├── backend/
│   ├── app/
│   ├── Dockerfile
│   └── ...
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   ├── nginx.conf
│   └── ...
├── docs/
│   └── images/
│       └── ncolyse-dashboard.png
├── .dockerignore
├── docker-compose.yml
├── .env.example
├── DOCKER_SETUP.md
└── README.md
```

## Running Locally

### Prerequisites

- Python
- Node.js and npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/shrexya0/ncolyse.git
cd ncolyse
```

### 2. Start the Backend

```powershell
cd backend

# Activate the virtual environment (Windows PowerShell)
.\.venv\Scripts\Activate.ps1

# Start FastAPI
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend endpoints:

| Endpoint | URL |
|---|---|
| API Root | http://localhost:8000/ |
| Health Check | http://localhost:8000/api/health |
| Google sign-in | http://localhost:5173/api/v1/auth/google |
| Authentication status | http://localhost:5173/api/v1/auth/session |
| Swagger Documentation | http://localhost:8000/docs |

For Google sign-in setup, copy `.env.example` to `backend/.env`, fill in the backend-only OAuth credentials, and follow [DOCKER_SETUP.md](DOCKER_SETUP.md). All task APIs require a Google session and scope tasks and Gemini recommendations to the signed-in account. Any Google account can create an account. Existing tasks are left unassigned during the database migration and remain hidden until explicitly reviewed and assigned.

### 3. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

## Docker Images

Published Docker images are available on Docker Hub.

| Service | Repository | Version |
|---|---|---|
| Backend | `shreyajolapara/ncolyse-backend` | `1.0` |
| Frontend | `shreyajolapara/ncolyse-frontend` | `1.0` |

- [Ncolyse Backend on Docker Hub](https://hub.docker.com/r/shreyajolapara/ncolyse-backend)
- [Ncolyse Frontend on Docker Hub](https://hub.docker.com/r/shreyajolapara/ncolyse-frontend)

For Docker configuration and setup instructions, see [DOCKER_SETUP.md](DOCKER_SETUP.md).

## API Documentation

FastAPI provides interactive API documentation through Swagger UI:

http://localhost:8000/docs

## License

No license has been specified yet.