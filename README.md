# Ncolyse

<div align="center">

### Your tasks. Prioritized intelligently.

A simple, AI-powered workspace that helps you organize your tasks, figure out what needs attention first, and plan your day.

![Ncolyse Dashboard](docs/images/ncolyse.png)

[Backend Image](https://hub.docker.com/r/shreyajolapara/ncolyse-backend) · [Frontend Image](https://hub.docker.com/r/shreyajolapara/ncolyse-frontend)

</div>

---

## About

Ncolyse helps you stay on top of your day with AI-assisted task prioritization and a clean space to manage everything in one place.

## Built With

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Python, FastAPI, SQLAlchemy
- **Database:** SQLite
- **AI:** Google Gemini
- **Containerization:** Docker, Docker Compose

## Getting Started

Clone the repository:

```bash
git clone https://github.com/shrexya0/ncolyse.git
cd ncolyse
```

**Backend**

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Backend endpoints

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

Open the app at [http://localhost:5173](http://localhost:5173).

## Docker Images

- [Backend](https://hub.docker.com/r/shreyajolapara/ncolyse-backend)
- [Frontend](https://hub.docker.com/r/shreyajolapara/ncolyse-frontend)

For Docker instructions, see [DOCKER_SETUP.md](DOCKER_SETUP.md).

---

<div align="center">

Made with care using React, FastAPI, and Gemini.

</div>