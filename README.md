# ag.md — ITCC 2026 Round 2 MVP

Web app that catches order errors at three checkpoints before the truck leaves:
**CP1** order intake (AI reads the order, a human approves) → **CP2** picking (barcode scan, block incomplete orders) → **CP3** loading (pallet photo, faces blurred on the phone).

Private repo. Do not commit the competition case, API keys, or `.env`.

## Folder map

| Folder | What goes here | Owner |
|---|---|---|
| `apps/api` | Node + Express + Prisma backend. One folder per module in `src/modules/` | Huy |
| `apps/api/prisma` | Database schema (`schema.prisma`) and migrations | Huy |
| `apps/web` | React + Vite frontend (desk + mobile layouts) | IkenUyh |
| `packages/shared` | Zod schemas, types, API contract, mock data — used by everyone | Huy |
| `packages/ai` | CP1 AI pipeline, prompts with versions, CLI | Quang |
| `eval` | Gold cases and accuracy results | Quang (+ Huy, IkenUyh for answers) |
| `docs` | Decision log, API contract table, diagrams, parking lot, AI journal | All |

## Quick start (after cloning)

Requirements: Node.js 22 LTS, Docker Desktop (running), Git.

```bash
npm install                                   # installs everything for all workspaces
copy apps\api\.env.example apps\api\.env      # Windows (macOS/Linux: cp)
npm run db:up                                 # starts Postgres in Docker
npm run db:migrate                            # creates/updates tables
npm run dev:api                               # http://localhost:4000/health -> { ok: true, db: "up" }
npm run check:mocks -w @agmd/shared           # mock data matches the contract
```

Step-by-step guide for first-time Git/GitHub users (Vietnamese): [`docs/SETUP.md`](docs/SETUP.md).

## Team rules

- `main` must always run. Work on a branch (`huy/t08-orders-api`), open a Pull Request, merge after it runs.
- Changing `packages/shared` or `schema.prisma` → tell the team at the evening standup.
- Ideas outside the task tracker → `docs/PARKING_LOT.md`, not code.
- Do not merge AI-generated code you can't explain in 2 minutes.
