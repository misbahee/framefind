# FrameFind

FrameFind is an event photo discovery product. Organizers store event photos in Google Drive; participants can join an event and search for photos using a selfie.

## Current stage

The FastAPI backend contains the core authentication, event, upload, background photo processing, and participant selfie search flows. The React + Vite frontend has not been implemented; `frontend/` currently contains the project logo assets. The next work is frontend design for owner authentication and onboarding, the dashboard, and event creation.

The Stage 1 requirements remain the product source of truth. Check the development status and PRD before relying on any endpoint or feature; both document known unfinished work.

## Documentation

- [Project overview](docs/01-project-overview.md)
- [Feature inventory](docs/02-feature-inventory.md)
- [Development status](docs/03-development-status.md)
- [System architecture](docs/04-system-architecture.md)
- [API contracts](docs/05-api-contracts.md)
- [Stage 1 PRD](FrameFind_PRD.md) (local file; currently excluded by `.gitignore`)
- [Frontend design decisions](FRONTEND_DESIGN.md)
- [React notes](REACT.md)
- [Database diagram](docs/database.dbml)

## Backend development

Requirements: Python 3.11+, [`uv`](https://docs.astral.sh/uv/), PostgreSQL with pgvector, and a Redis-compatible task broker such as Valkey or Redis. Google OAuth credentials are needed for authentication and Drive operations.

1. Create `backend/.env` from `backend/.env.example` and fill in the required database, Google OAuth, JWT, frontend/backend URL, and broker settings.
2. From `backend/`, install dependencies and apply database migrations:

   ```sh
   uv sync --no-install-project
   uv run --no-sync alembic upgrade head
   ```

3. Start the API from `backend/`:

   ```sh
   uv run --no-sync uvicorn app.main:app --reload
   ```

4. In another terminal, start a Celery worker from `backend/`:

   ```sh
   uv run --no-sync celery -A app.celery_app:celery_app worker --loglevel=INFO
   ```

The face-recognition model is initialized when the API starts. Local setup and end-to-end behavior may require additional environment-specific configuration; see the PRD and API contracts for current boundaries and known gaps.

## Frontend

The frontend application is not scaffolded yet. Design the owner authentication/onboarding, dashboard, and create-event experience before starting frontend implementation, following [the frontend design decisions](FRONTEND_DESIGN.md) and the Stage 1 PRD.
