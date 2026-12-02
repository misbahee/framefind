2# FrameFind Coding Standards

## 1. Domain Vocabulary
- Use the canonical terms defined in `GLOSSARY.md` (`FrameFind`, `Organizer`, `Participant`, `Event`, `Photo`, `Invitation`, `Selfie`) across code, schemas, and docs.

## 2. Domain-Based Service Layer Architecture (Backend)
- **Domain Packaging:** Organize backend code by domain (`auth/`, `users/`, `events/`, `photos/`, `invitations/`, `storage/`), with shared infrastructure in `core/`.
- **Thin Routers (`router.py`):** FastAPI route handlers only validate input schemas, resolve dependencies via `Depends()`, call a single Service method, and return the response. No SQLAlchemy queries, `db.commit()`, `boto3` calls, or `cv2`/`PIL` image processing inside routers.
- **Transport-Agnostic Services (`service.py`):** Services orchestrate use cases and accept plain Python primitives or Pydantic schemas — never FastAPI `Request`, `Response`, or `HTTPException`.
- **Domain Exceptions (`core/exceptions.py`):** Services raise plain Python `DomainError` subclasses (mapped to HTTP status codes centrally in `main.py`), never `HTTPException`.
- **Data Access Separation (`repository.py`):** SQLAlchemy queries belong in repositories; external I/O (S3/RustFS, InsightFace) belongs in dedicated adapter/storage modules so Celery tasks and FastAPI routes share the same services.
- **Shared `Base` (`core/base.py`):** Every domain `models.py` imports `Base` from `app.core.base`, and all domain `models.py` modules are imported in `alembic/env.py` and `tests/conftest.py`.

## 3. Security & Privacy Invariants
- Never persist participant Selfies or query face embeddings to disk or PostgreSQL.
- Never expose raw storage credentials or internal infrastructure endpoints in public API responses.
- Every protected route (including Invitation join/preview and Selfie search) must require Clerk authentication.

## 4. Testing
- Test through high-level public seams (FastAPI ASGI HTTP endpoints and `process_single_photo`) against real PostgreSQL + pgvector and real RustFS rather than mocking `boto3` or SQLAlchemy.
