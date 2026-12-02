# Use Clerk for Authentication

We are replacing our custom Google OAuth 2.0 + HttpOnly JWT cookie authentication with Clerk (stateless Bearer JWT verification via JWKS and lazy/JIT user syncing using a minimal 3-column `users` table).

## Considered Options

- **Custom Google OAuth + JWT Cookies**: Full control, but requires maintaining OAuth state cookies, Google token refresh logic, CSRF middleware, and custom login/callback redirects.
- **Clerk with Webhooks & Profile Mirroring**: Pushes profile updates (`email`, `name`, `avatar_url`) to PostgreSQL, but duplicates Clerk's `<UserProfile />` state and requires public webhook tunneling (`ngrok`) during local development.
- **Clerk with Lazy/JIT Sync & Minimal `users` Table (Chosen)**: Frontend uses `@clerk/clerk-react` (`<UserButton />`, `<UserProfile />`) for profile display/editing and sends `Authorization: Bearer <token>`; FastAPI verifies the JWT statelessly via JWKS and lazily creates the local `User` record (`id`, `external_auth_id`, `created_at`) from the JWT `sub` claim.

## Consequences

- Eliminates `google-auth-oauthlib`, custom JWT signing/CSRF cookie boilerplate, `/auth/google/*` routes, and stale profile columns (`email`, `name`, `avatar_url`, `updated_at`) in PostgreSQL.
- `external_auth_id` keeps the schema provider-neutral while avoiding collision with FrameFind's internal `users.id` UUID.
- All Event participants must authenticate via Clerk before joining an Event or running a Selfie search.
- Local development requires no webhook tunneling or custom Clerk JWT template claims.
