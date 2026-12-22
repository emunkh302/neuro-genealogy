# Core API Service (NestJS + PostgreSQL)

Business-logic microservice scaffold for **Project Neuro-Genealogy**.

## Planned Modules
1. `auth/` — Zero-Trust JWT + DAN (`sso.gov.mn`) adapter (`DAN_MODE=mock` in Phase 1).
2. `claims/` — CRUD for `:ProfileClaim` multi-variant clan names without destructive overwrites.
3. `consensus/` — Orchestrates `consensus_cases` / `consensus_ballots` in PostgreSQL and delegates scoring to `services/graph-engine` (`/v1/consensus/evaluate`).
4. `legal/` — Section III.3 Court & Government Workflow Engine (`LEGAL_REVIEW -> ACTIVE_LOCKED` / `ARCHIVED`), PKI seal verification.
5. `media/` — Issues Cloudflare R2 / MinIO presigned PUT URLs enforcing `image/avif` + max dimensions + SHA-256 `fileHash`.
6. `medical/` — AES-256-GCM envelope encryption/decryption wrapper + aggregate kinship risk tier API (never exposes raw disease history to relatives).
7. `archive/` — Connects to OCR/embedding worker and queries `pgvector` cosine similarity on `archive_documents`.
8. `billing/` — `FREE`, `FAMILY_PLUS` (199,000 ₮), `CLAN_PRO` (499,000 ₮), archive certification fees (20,000 ₮), print product orders.
9. `audit/` — Global interceptor appending SHA-256 hash-chained events to `audit_log` (WORM).

## Bootstrap Command (once Node.js 22 & pnpm are installed)
```powershell
pnpm dlx @nestjs/cli new . --package-manager pnpm --strict
```
