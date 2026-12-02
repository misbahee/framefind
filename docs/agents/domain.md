# Domain Docs

**Layout:** single-context

## Glossary

A single `GLOSSARY.md` lives at the repo root. It defines the project's domain vocabulary — the canonical names for concepts, entities, and boundaries that code and docs must use consistently.

### Consumer rules

- Before writing or reviewing code that touches a domain concept, read `GLOSSARY.md`.
- If a term is missing or ambiguous, add or refine it in `GLOSSARY.md` before proceeding.
- Never introduce a synonym for a term that already has a glossary entry.

## ADRs

Architecture Decision Records live in `docs/adr/`. Each ADR is a markdown file named `NNN-<slug>.md` (e.g., `001-use-pgvector-for-embeddings.md`).

### Consumer rules

- Before proposing a change that contradicts an existing ADR, read the ADR and address it explicitly.
- When making an architectural decision, record it as a new ADR.
