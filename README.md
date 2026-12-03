# Prioritask

AI-powered task management application built with React, Vite, Tailwind CSS, FastAPI, SQLAlchemy, and SQLite.

## Project Status

**Step 1: Project Architecture and Initial Setup**

- Modular frontend (`frontend/`) initialized with React (JavaScript), Vite, and Tailwind CSS.
- Modular backend (`backend/`) initialized with FastAPI, Uvicorn, SQLAlchemy, and Pydantic configuration.

## Running Locally

### Backend

```bash
cd backend
# Activate virtual environment (Windows PowerShell)
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Root: http://localhost:8000/
- Health Check: http://localhost:8000/api/health
- Swagger Docs: http://localhost:8000/docs

### Frontend

```bash
cd frontend
npm run dev
```

- App URL: http://localhost:5173
