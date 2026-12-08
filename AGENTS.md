## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `misbahee/framefind` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout: one `GLOSSARY.md` at the repo root, ADRs in `docs/adr/`. See `docs/agents/domain.md`.

### Standards & API contracts

- Coding standards & review baseline: `CODING_STANDARDS.md`
- v1 HTTP contracts: `docs/05-api-contracts.md`
- Backend checks (requires local Docker Compose services on `5432`/`9000`/`6379`): `cd backend && uv run pytest -q` and `cd backend && uv run ruff check .`
- Frontend checks: `cd frontend && pnpm test && pnpm build && pnpm lint`
