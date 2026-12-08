# Frontend Feature Architecture and State Boundaries

The FrameFind frontend (`frontend/`) is built with React, Vite, TypeScript (`strict: true`), Tailwind CSS, and shadcn/ui, organized into `app/`, `features/events/`, `features/photos/`, and `shared/`. State is split strictly by ownership: React Router URL owns `selectedEventId`, TanStack Query owns server state and `PROCESSING` polling, and Zustand owns only genuine client-side state (such as the active Photo Upload Queue).

## Considered Options

- **Technical-Type Folders with Global Store & Axios Interceptors**: Separates `components/`, `hooks/`, `services/`, and `store/` globally and mirrors server entities into a client store. Leads to cross-feature coupling, duplicated server cache, and unnecessary Axios/interceptor boilerplate around Clerk's `getToken()`.
- **Full `features/auth` + `features/events/store` + Frontend Repositories**: Treats auth as a full feature (duplicating Clerk's `<SignIn />` and session management), stores `selectedEventId` in Zustand (duplicating the URL and breaking deep-links), and adds repository/DI layers with no demonstrated need.
- **Feature-Sliced TypeScript (`events`, `photos`) + Clear State Boundaries (Chosen)**:
  - **App Layer (`app/`)**: Routing, layouts, `ClerkProvider`, `QueryClientProvider`, Toaster, and `SignInPage` (`ADR-0001`).
  - **Features (`features/events/`, `features/photos/`)**: `events` owns Events Hub, Event Workspace shell, Event mutations, and Invitations/Join; `photos` owns Photo Grid, Lightbox, Upload Queue, Face Scan polling, and Selfie Search / Matched Moments. Each feature uses a `Component → Feature Hook (TanStack Query) → Feature api.ts → shared/api/client.ts` flow, starting with flat files and splitting into subfolders only when needed. All naming follows `GLOSSARY.md` (no `Gallery`).
  - **Shared (`shared/`)**: `api/client.ts` (typed `fetch` wrapper with Clerk Bearer token, `ApiError(status, detail)`, and a separate unauthenticated `PUT` helper for presigned S3/RustFS uploads), `components/ui/` (shadcn/ui primitives styled with Warm Minimalist tokens), `types/`, and `utils/cn.ts`.
  - **Error & Verification Boundaries**: `401` redirects to Clerk sign-in; `403`/`404`/`409` render inline in the active page/modal; quick confirmations use a lightweight toast. Tests use Vitest + React Testing Library + MSW at the `/api/v1/*` and presigned S3 `PUT` HTTP boundary.

## Consequences

- Eliminates duplicated server state in Zustand and avoids stale `selectedEventId` bugs on refresh or deep-linking.
- Keeps Clerk authentication and S3 presigned uploads cleanly separated so `Authorization` headers are never sent to RustFS/S3 `PUT` URLs.
- Prevents premature abstraction (no frontend repositories, DI, or empty feature folders) while giving future contributors and agents a clear `shadcn/ui` + Tailwind token and testing convention.
