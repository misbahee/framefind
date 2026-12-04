# FrameFind — System Architecture

**Project:** FrameFind  
**Stage:** v1  
**Architecture status:** Aligned with v1 backend implementation, [ADR-0001](adr/0001-use-clerk-for-authentication.md), and [ADR-0002](adr/0002-use-s3-compatible-storage-with-presigned-urls.md)

## 1. Architecture Overview

FrameFind follows a client-server architecture with asynchronous background processing and direct-to-object-storage media transfers.

The React frontend communicates with a FastAPI backend through `/api/v1` HTTP APIs using Clerk Bearer JWTs. FastAPI handles authentication verification, authorization, Event management, Invitation handling, presigned storage coordination, and ephemeral Selfie searches.

PostgreSQL (`pgvector`) stores application data and 512-dimensional face embeddings. Celery workers handle computationally intensive Photo processing asynchronously, using Redis/Valkey as the message broker. S3-compatible object storage (RustFS locally, AWS S3 / R2 in production) stores original Event Photos, accessed directly by clients via short-lived presigned URLs.

## 2. System Components

### 2.1 Frontend

**Technology:** React + Vite + TypeScript + Tailwind CSS + React Router + TanStack Query + Zustand + `@clerk/clerk-react`

Responsibilities:

- Provide the Organizer experience (Event creation, Invitation sharing, direct S3 Photo uploads, scan triggering, cover selection, deletion).
- Provide the Participant experience (Invitation preview/join, Event Photo browsing, ephemeral Selfie search, individual Photo downloads).
- Authenticate users via Clerk and attach `Authorization: Bearer <clerk_jwt>` to `/api/v1/*` requests.
- Execute 2-step direct-to-S3 Photo uploads (`presign` → direct `PUT` → `confirm`).
- Poll Event and Photo status while `PROCESSING` and display Selfie search results ephemerally in memory.

### 2.2 Backend API

**Technology:** FastAPI (Python 3.11)

Responsibilities:

- Verify Clerk RS256 Bearer JWTs via JWKS and perform lazy/JIT creation of local `User` records (`external_auth_id`).
- Enforce Organizer ownership and Participant membership permissions.
- Create, list, update cover, and delete Events.
- Manage Invitation previews and Event joining.
- Issue presigned `PUT` URLs and confirm uploaded Photos in S3/RustFS.
- Issue short-lived presigned `GET` URLs on Event covers, Photo lists, Photo detail requests, and Selfie search matches.
- Enqueue Celery Photo-processing tasks.
- Execute ephemeral Selfie embedding extraction strictly in RAM and run Event-scoped `pgvector` similarity queries.

The API exposes versioned endpoints under `/api/v1` (see [05-api-contracts.md](05-api-contracts.md)).

### 2.3 Database

**Technology:** PostgreSQL 16 + pgvector

Responsibilities:

- Store minimal local User records (`id`, `external_auth_id`, `created_at`).
- Store Event metadata, Organizer ownership, cover Photo reference, and lifecycle status.
- Store Participant `event_memberships`.
- Store Photo metadata (`object_key`, `filename`, `mime_type`, `file_size`, `processing_status`).
- Store face embeddings (`VECTOR(512)`) and execute Event-scoped cosine similarity searches.

### 2.4 Background Processing

**Technology:** Celery + Valkey (Redis-compatible)

Valkey acts as the Celery message broker and result backend.

Celery workers handle:

- Downloading confirmed Photos from S3/RustFS.
- Decoding image files (JPEG, PNG, WebP, HEIC).
- Detecting faces and generating 512-dimensional embeddings.
- Persisting `FaceEmbedding` rows and updating Photo `processing_status` (`COMPLETED` / `FAILED`).
- Syncing `Event.status` (`PROCESSING` → `READY`) once all claimed Photos finish.

### 2.5 Face Recognition

**Technology:** InsightFace `buffalo_l` (SCRFD + ArcFace via ONNX Runtime CPU)

Each detected face receives a 512-dimensional embedding.

There are two processing contexts:

1. **API process:** Extracts a single-face embedding from a Participant's Selfie strictly in RAM (never persisted to disk or database).
2. **Celery worker:** Extracts all face embeddings from Event Photos and persists them to `face_embeddings`.

### 2.6 External & Storage Services

**Clerk ([ADR-0001](adr/0001-use-clerk-for-authentication.md))**
- Handles sign-up, sign-in, OAuth providers, and user profile UI (`<UserButton />`, `<UserProfile />`).
- Issues RS256 JWTs verified statelessly by FastAPI via JWKS.

**S3-Compatible Storage / RustFS ([ADR-0002](adr/0002-use-s3-compatible-storage-with-presigned-urls.md))**
- Stores original Event Photos under `events/{event_id}/photos/{photo_id}/{filename}`.
- Serves uploads (`PUT`) and downloads/viewing (`GET`) directly to the browser via short-lived presigned URLs.

## 3. High-Level Architecture Diagram

> An interactive visual architecture diagram is available at [`docs/diagram.excalidraw`](diagram.excalidraw).

```mermaid
flowchart TB
    USER[Organizer / Participant]
    FE[React + Vite + TypeScript Frontend]
    API[FastAPI Application]
    CLERK[Clerk Auth & JWKS]
    S3[(S3 / RustFS Object Storage)]

    subgraph Backend["Backend Infrastructure"]
        API
        DB[(PostgreSQL + pgvector)]
        VALKEY[(Valkey / Redis)]
        WORKER[Celery Worker]
        API_MODEL[InsightFace - API Instance]
        WORKER_MODEL[InsightFace - Worker Instance]
    end

    USER --> FE
    FE <-->|Auth UI & JWT| CLERK
    FE <-->|HTTPS + Bearer JWT| API
    FE <-->|Presigned PUT / GET| S3

    API -->|Verify JWKS| CLERK
    API <--> DB
    API --> API_MODEL
    API <-->|Head / Delete / Presign| S3

    API -->|Publish tasks| VALKEY
    VALKEY -->|Consume tasks| WORKER

    WORKER --> WORKER_MODEL
    WORKER <-->|GetObject| S3
    WORKER <--> DB
```

## 4. Core Data Flows

### 4.1 Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant React
    participant Clerk
    participant FastAPI
    participant DB as PostgreSQL

    User->>React: Sign in via Clerk
    React->>Clerk: Authenticate
    Clerk-->>React: Session + RS256 Bearer JWT
    React->>FastAPI: GET /api/v1/auth/me (Bearer JWT)
    FastAPI->>Clerk: Verify JWT via JWKS
    FastAPI->>DB: Lazy/JIT lookup or insert User (external_auth_id)
    FastAPI-->>React: UserResponse
```

### 4.2 Photo Upload and Processing Flow

```mermaid
sequenceDiagram
    actor Organizer
    participant React
    participant API as FastAPI
    participant S3 as S3 / RustFS
    participant DB as PostgreSQL
    participant Valkey
    participant Worker as Celery Worker
    participant Model as InsightFace

    Organizer->>React: Select Photos
    React->>API: POST /events/{id}/photos/presign
    API->>DB: Create Photo (UPLOADING)
    API-->>React: photo_id + presigned PUT URL

    React->>S3: PUT Photo bytes directly
    S3-->>React: 200 OK

    React->>API: POST /events/{id}/photos/{photo_id}/confirm
    API->>S3: head_object (verify existence & size)
    API->>DB: Transition Photo UPLOADING -> PENDING
    API-->>React: PhotoResponse (with presigned GET url)

    Organizer->>React: Start scanning
    React->>API: POST /events/{id}/scan
    API->>DB: Claim PENDING (and optionally FAILED) Photos -> PROCESSING
    API->>Valkey: Enqueue process_photo tasks
    API-->>React: ScanResponse (queued_count)

    Valkey->>Worker: Deliver task
    Worker->>S3: GetObject
    Worker->>Model: Detect faces & extract 512-d embeddings
    Worker->>DB: Persist FaceEmbeddings & set Photo COMPLETED
    Worker->>DB: Transition Event -> READY when batch completes
```

### 4.3 Selfie Search Flow

```mermaid
sequenceDiagram
    actor Participant
    participant React
    participant API as FastAPI
    participant Model as InsightFace
    participant DB as PostgreSQL + pgvector
    participant S3 as S3 / RustFS

    Participant->>React: Capture or upload Selfie
    React->>API: POST /api/v1/events/{id}/search (multipart/form-data)
    API->>DB: Verify Event access & READY status
    API->>Model: Validate 1 face & extract 512-d embedding in RAM
    API->>DB: Event-scoped cosine similarity query
    DB-->>API: Matching Photo rows
    API->>S3: Sign short-lived presigned GET URLs
    API-->>React: SearchResponse (matches with similarity & url)
```

The Selfie and its query embedding exist strictly in RAM for the duration of the request and are never persisted.

## 5. Database Architecture

PostgreSQL contains the following application entities:

| Entity | Responsibility |
|---|---|
| `users` | Minimal local user identity mapped to Clerk (`external_auth_id`) |
| `events` | Event metadata, Organizer ownership (`organizer_id`), `cover_photo_id`, `status` |
| `event_memberships` | Participant membership |
| `photos` | S3 `object_key`, file metadata, and `processing_status` |
| `face_embeddings` | 512-dimensional face vectors associated with Photos |

### Entity relationships

```mermaid
erDiagram
    USERS ||--o{ EVENTS : organizes
    USERS ||--o{ EVENT_MEMBERSHIPS : joins
    EVENTS ||--o{ EVENT_MEMBERSHIPS : has
    EVENTS ||--o{ PHOTOS : contains
    PHOTOS ||--o{ FACE_EMBEDDINGS : contains

    USERS {
        uuid id PK
        string external_auth_id UK
        datetime created_at
    }

    EVENTS {
        uuid id PK
        uuid organizer_id FK
        uuid cover_photo_id FK
        string name
        date date
        string invitation_token UK
        string status
    }

    EVENT_MEMBERSHIPS {
        uuid id PK
        uuid event_id FK
        uuid user_id FK
    }

    PHOTOS {
        uuid id PK
        uuid event_id FK
        string object_key UK
        string filename
        string mime_type
        bigint file_size
        string processing_status
    }

    FACE_EMBEDDINGS {
        uuid id PK
        uuid photo_id FK
        vector embedding
    }
```

## 6. Photo and Event Lifecycle

### Photo processing states

```mermaid
stateDiagram-v2
    [*] --> UPLOADING: presign
    UPLOADING --> PENDING: confirm
    PENDING --> PROCESSING: scan
    PROCESSING --> COMPLETED
    PROCESSING --> FAILED
    FAILED --> PROCESSING: scan?retry_failed=true
```

A Photo with zero detectable faces still reaches `COMPLETED` with zero `FaceEmbedding` rows. Confirmed listings (`GET /events/{id}/photos`) exclude `UPLOADING` rows.

### Event states

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> PROCESSING: scan
    PROCESSING --> READY: all claimed Photos settled with >= 1 COMPLETED
    READY --> CREATED: last COMPLETED Photo deleted
```

## 7. Security & Privacy Invariants

- **Zero Selfie Retention:** Selfies and query embeddings are processed strictly in RAM and never written to disk, S3, or PostgreSQL.
- **Event-Scoped Isolation:** Every Event, Photo, and Search endpoint verifies Organizer ownership or `event_memberships` access.
- **No Credential Exposure:** S3/RustFS credentials remain server-side; clients only receive short-lived presigned URLs scoped to individual objects.
- **Stateless Clerk Auth:** Every endpoint (including Invitation preview/join and Selfie search) requires a valid Clerk Bearer JWT.
