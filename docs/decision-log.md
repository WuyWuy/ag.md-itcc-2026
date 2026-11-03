# Decision log

Format: ID · date · decision · why (link to Round 1 V1 slide when possible) · alternatives rejected · owner.
Changing the stack needs an entry here (roadmap rule).

| ID | Date | Decision | Why | Rejected | Owner |
|---|---|---|---|---|---|
| D-001 | 2026-11-02 | One private monorepo, npm workspaces: `apps/api`, `apps/web`, `packages/shared`, `packages/ai` | One TypeScript codebase; frontend, backend and AI share the same types | Separate repos per member (contract drift) | Huy |
| D-002 | 2026-11-02 | API contract = Zod schemas in `packages/shared` (single source of truth) | Validates requests at runtime and gives types to all three members; same Zod checks Gemini output | Hand-written TS interfaces only (no runtime check) | Huy |
| D-003 | 2026-11-02 | Prisma 6 (`prisma-client-js`), PostgreSQL 16 in Docker Compose on host port 5433 | Stable, well-documented setup for a beginner team; 5433 avoids clashing with a locally installed Postgres | Prisma 7 (new config/adapter setup, more moving parts this week) | Huy |
| D-004 | 2026-11-02 | No login; every write request sends `actor {name, role}` from the role picker | Roadmap "Won't build: login"; still gives a full audit trail | Auth | Huy |
| D-005 | 2026-11-02 | `DUPLICATE` = same EAN read again within 1.5 s (`DUPLICATE_SCAN_WINDOW_MS`, scanner double-read); a later re-scan counts as the next unit until `OVER` | Bags of the same product share one EAN, so "same code twice" cannot mean duplicate by itself | Per-unit serial labels (out of scope) | Huy (agreed) |
| D-006 | 2026-11-02 | Every scan gives vibration + sound + colour flash per result (`SCAN_FEEDBACK` in `packages/shared`); part of T10 UI | Picker notices a wrong/duplicate scan without looking at the screen, so mistakes are fixed on the spot (supports V1 "block errors at the checkpoint") | Screen-only message (picker must look every time) | Huy · built by IkenUyh |
| D-007 | 2026-11-03 | Docker Postgres host port 5433 → 5434 (supersedes the port in D-003) | A Windows PostgreSQL 16 install on a team laptop also listened on 5433; Prisma reached it instead of Docker and failed with `P1000` | Stopping the local Postgres service (breaks other projects on that laptop) | Huy |
