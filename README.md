# GreenSpace

A monorepo containing the GreenSpace mobile app and its Python backend.

```
greenspace/
├── frontend/   # React Native / Expo app (pnpm)
└── backend/    # Python / Flask + FastAPI (uv)
```

---

## Prerequisites

| Tool | Purpose |
|------|---------|
| [Node.js](https://nodejs.org) ≥ 18 | Frontend runtime |
| [pnpm](https://pnpm.io) | Frontend package manager |
| [Python](https://python.org) 3.10–3.12 | Backend runtime |
| [uv](https://docs.astral.sh/uv/) | Backend package manager |
| [Expo CLI](https://docs.expo.dev/get-started/installation/) | Mobile development |

---

## Getting started

### Install dependencies

```bash
# Frontend
pnpm install

# Backend
cd backend
uv sync
```

### Run the frontend

```bash
# From repo root
pnpm frontend            # Expo dev server
pnpm frontend:android    # Android
pnpm frontend:ios        # iOS
pnpm frontend:web        # Web
```

### Run the backend

```bash
cd backend
uv run python app.py
```

---

## Environment variables

Each workspace manages its own `.env` file:

- `frontend/.env` — Expo / API URLs
- `backend/.env`  — Flask secrets, DB credentials, ML config

Copy the respective `.env.example` files and fill in the values.

---

## Project structure

### Frontend (`frontend/`)

React Native app built with Expo. Key directories:

| Path | Contents |
|------|----------|
| `screens/` | App screens |
| `components/` | Shared UI components |
| `services/` | API service layer |
| `utils/` | Helper utilities |
| `assets/` | Images, fonts, icons |

### Backend (`backend/`)

Flask + FastAPI server with ML capabilities. Key directories:

| Path | Contents |
|------|----------|
| `api/routes/` | REST API route handlers |
| `ml/` | Machine learning models & training |
| `models/` | Saved model weights |
| `scripts/` | Utility scripts |
| `tests/` | Backend tests |
