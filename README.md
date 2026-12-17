# FrameFind

**Live App:** [framefind.themisbah.xyz](https://framefind.themisbah.xyz)

**Privacy-first event photo discovery.** Organizers upload event galleries directly to S3-compatible storage, a background worker indexes facial embeddings with `pgvector`, and participants find every photo of themselves using an **ephemeral, RAM-only selfie search** — without ever persisting their selfie or biometric query.

---

## Highlights

- **Ephemeral Selfie Search:** Capture a live selfie via webcam or upload a portrait. The backend extracts a 512-dimensional embedding strictly in memory, queries `pgvector` by cosine similarity, and discards the selfie immediately. Matched moments live only in client memory (Zustand) with a full-resolution lightbox and individual downloads.
- **Direct-to-Storage Uploads:** Photos upload straight from the browser to S3/RustFS via presigned URLs, with a concurrent upload queue, status filters (`UPLOADING`, `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`), and per-file retry.
- **Asynchronous Face Indexing:** Celery workers backed by Valkey/Redis decode images (including HEIC/EXIF orientation) and index face embeddings with InsightFace (`buffalo_l`) into PostgreSQL (`pgvector`).
- **Event Workspaces & Invitations:** Clerk authentication, Organizer and Participant roles, shareable invitation links with QR codes, and customizable Event covers.

---

## Architecture

![FrameFind System Architecture](docs/architecture.svg)

> Editable source: [docs/diagram.excalidraw](docs/diagram.excalidraw)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Zustand, Clerk, Vitest + MSW |
| **Backend** | FastAPI, SQLAlchemy, Alembic, Celery, InsightFace (`buffalo_l`), `boto3` |
| **Data & Infra** | PostgreSQL (`pgvector`), Valkey / Redis, RustFS (S3-compatible), Docker Compose |

---

## Local Development

### 1. Backend & Infrastructure (Docker Compose)

Create `backend/.env` from `backend/.env.example` and configure your Clerk and database/storage settings:

```sh
cd backend
cp .env.example .env
docker compose up -d --build
```

This starts PostgreSQL (`pgvector`), Valkey, RustFS (`:9000` / `:9001`), the FastAPI server (`:8000`), and the Celery worker.

To run migrations or backend commands directly with [`uv`](https://docs.astral.sh/uv/):

```sh
cd backend
uv sync --no-install-project
uv run --no-sync alembic upgrade head
```

### 2. Frontend

Configure `frontend/.env` with your `VITE_CLERK_PUBLISHABLE_KEY`, then start the Vite dev server:

```sh
cd frontend
pnpm install
pnpm dev
```

The app runs at `http://localhost:5173` and proxies `/api` requests to `http://localhost:8000`.

---

## Verification

- **Frontend:**
  ```sh
  cd frontend && pnpm test && pnpm build && pnpm lint
  ```
- **Backend** *(requires Postgres, RustFS, and Valkey running on `5432` / `9000` / `6379`)*:
  ```sh
  cd backend && uv run pytest -q && uv run ruff check .
  ```

---

## Documentation

- [System Architecture](docs/04-system-architecture.md)
- [API Contracts (v1)](docs/05-api-contracts.md)
- [Database Schema](docs/database.dbml)
- [Architecture Diagram (Excalidraw)](docs/diagram.excalidraw)
- [Architecture Decision Records](docs/adr/)
