# PlacementOS

PlacementOS is an AI-powered placement preparation platform for students.  
It combines resume intelligence, skill-gap analysis, JD matching, recruiter-style feedback, and application tracking in one system.

## Tech Stack

- **Frontend:** React (CRA + CRACO), React Router, Tailwind, shadcn/ui
- **Backend:** FastAPI, Motor (MongoDB), JWT auth
- **AI Integration:** `emergentintegrations` with selectable models:
  - `gpt-5.2`
  - `claude-sonnet-4.5`
  - `gemini-3-flash`
- **Storage:** Emergent object storage for uploaded resume files

## Core Features

- Authentication: email/password + Google OAuth session flow
- User profile management
- Dashboard with application stats and resume grouping by role
- Resume upload (text, PDF, DOCX, TXT) and resume list/detail/delete
- Resume analysis with score and structured feedback
- Resume optimizer flow:
  - parse sections
  - optimize to line budgets
  - save generated version as a new resume record
- Resume versioning and default-per-role behavior
- Skill-gap analyzer
- JD matching and ATS-style keyword analysis
- Recruiter simulation feedback
- Application tracker with status history
- Company prep management with admin-seeded companies
- Model catalog endpoint for frontend model picker

## Repository Structure

```text
placementOS/
├── backend/
│   ├── server.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── package.json
│   └── ...
├── memory/
│   └── PRD.md
├── backend_test.py
└── README.md
```

## Environment Variables

### Backend (`backend/.env`)

Required:

- `MONGO_URL`
- `DB_NAME`
- `JWT_SECRET`

Recommended / optional:

- `EMERGENT_LLM_KEY` (required for AI features and object storage init)
- `FRONTEND_URL` (default: `http://localhost:3000`)
- `ADMIN_EMAIL` (default: `admin@example.com`)
- `ADMIN_PASSWORD` (default: `admin123`)

### Frontend (`frontend/.env`)

Required:

- `REACT_APP_BACKEND_URL` (example: `http://localhost:8000`)

## Local Development Setup

### 1) Backend

```bash
cd /home/runner/work/placementOS/placementOS/backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn server:app --reload --host 0.0.0.0 --port 8000
```

### 2) Frontend

```bash
cd /home/runner/work/placementOS/placementOS/frontend
npm install
npm start
```

Frontend runs on `http://localhost:3000` by default.

## Available Scripts

From `frontend/`:

- `npm start` — start dev server
- `npm run build` — production build
- `npm test` — frontend tests

From repository root / backend context:

- `python -m pytest` — backend test execution (after backend deps are installed)

## API Overview

The backend exposes routes under `/api` in `backend/server.py`.

Main groups:

- `/auth/*`
- `/profile`
- `/resume/*`
- `/skills/*`
- `/jd/*`
- `/recruiter-reviews`
- `/applications/*`
- `/companies/*`
- `/dashboard`
- `/models`

## Notes

- CORS allows `FRONTEND_URL` and `http://localhost:3000`.
- Backend startup seeds admin and predefined companies if missing.
- Google OAuth session exchange is handled via `/api/auth/session`.

## Status

This README is aligned with the current implementation in:

- `backend/server.py`
- `frontend/src/App.js`
- `frontend/src/lib/api.js`
