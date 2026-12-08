# FrameFind Coding Standards

## 1. Domain Vocabulary
- Use the canonical terms defined in `GLOSSARY.md` (`FrameFind`, `Organizer`, `Participant`, `Event`, `Photo`, `Invitation`, `Selfie`) across code, schemas, and docs. `GLOSSARY.md` is authoritative over any differing wording in Figma mocks.

## 2. Domain-Based Service Layer Architecture (Backend)
- **Domain Packaging:** Organize backend code by domain (`auth/`, `users/`, `events/`, `photos/`, `invitations/`, `storage/`), with shared infrastructure in `core/`.
- **Thin Routers (`router.py`):** FastAPI route handlers only validate input schemas, resolve dependencies via `Depends()`, call a single Service method, and return the response. No SQLAlchemy queries, `db.commit()`, `boto3` calls, or `cv2`/`PIL` image processing inside routers.
- **Transport-Agnostic Services (`service.py`):** Services orchestrate use cases and accept plain Python primitives or Pydantic schemas — never FastAPI `Request`, `Response`, or `HTTPException`.
- **Domain Exceptions (`core/exceptions.py`):** Services raise plain Python `DomainError` subclasses, and every `DomainError` subclass must be explicitly mapped in `EXCEPTION_STATUS_MAP` in `main.py` (never raise `HTTPException` in services or leak raw infra exceptions like `ClientError` in `main.py`).
- **Data Access Separation (`repository.py`):** SQLAlchemy queries belong in repositories; external I/O (S3/RustFS, InsightFace) belongs in dedicated adapter/storage modules so Celery tasks and FastAPI routes share the same services.
- **Shared `Base` (`core/base.py`):** Every domain `models.py` imports `Base` from `app.core.base`, and all domain `models.py` modules are imported in `alembic/env.py` and `tests/conftest.py`.
- **Schema Naming (`schemas.py`):** Every endpoint with a request body must use a Pydantic `*Request` schema and every non-`204` endpoint must declare a `*Response` `response_model` (no untyped `dict` returns; e.g., `EventCreateRequest`, `EventResponse`).
- **Docstrings:** Every new class and public method/function must include a concise docstring explaining what it does.

## 3. Security & Privacy Invariants
- Never persist participant Selfies or query face embeddings to disk or PostgreSQL.
- Never expose raw storage credentials or internal infrastructure endpoints in public API responses.
- Every protected route (including Invitation join/preview and Selfie search) must require Clerk authentication.

## 4. Testing
- Test through high-level public seams (FastAPI ASGI HTTP endpoints and `process_single_photo`) against real PostgreSQL + pgvector and real RustFS rather than mocking `boto3` or SQLAlchemy.

## 5. Frontend
- Follow `docs/adr/0003-frontend-architecture-and-state-boundaries.md` (`Component -> Feature Hook (TanStack Query) -> Feature api.ts -> shared/api/client.ts`); keep feature code strictly in `features/events/` (Events, Invitations, Join) or `features/photos/` (Photos, Selfie search).
- Build responsive layouts mobile-first across phone, tablet, and desktop breakpoints (`sm:`, `md:`, `lg:`, `xl:`) without horizontal overflow.
- Keep all frontend tests under `frontend/src/test/` (never inside `features/` or `app/`).
- Use `text-muted-foreground` or `text-ink-muted` for muted copy (Tailwind v4 maps `text-muted` to the `--muted` background token).
