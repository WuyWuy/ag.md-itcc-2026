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
npm run db:seed                               # loads the Swedish catalog (126 products, fictional EANs)
npm run db:seed:demo                          # 7 demo orders for the Inbox/Review screens (resets only those)
npm run demo:reset                            # back to the demo start: DELETES ALL orders and files, keeps the AI replay cache
npm run dev:api                               # http://localhost:4000/health -> { ok: true, db: "up" }
npm run dev:web                               # second terminal: http://localhost:5173 (calls the API via Vite proxy)
npm run check:mocks -w @agmd/shared           # mock data matches the contract
npm test                                      # unit tests, no database needed
npm run test:api                              # API tests: real API + temporary database, removed afterwards (needs Docker)
```

Step-by-step guide for first-time Git/GitHub users (Vietnamese): [`docs/SETUP.md`](docs/SETUP.md).

## Branches

Small team, short project → one shared branch (`main`) plus one short branch per task.

| Branch | What it is | Who writes to it |
|---|---|---|
| `main` | The team's shared code, used for demos and the final submission. Must always run. | Only through Pull Requests |
| `<name>/t<NN>-<short>` | One branch per feature/task, e.g. `huy/t08-orders-api`, `quang/t06-matching`, `ikenuyh/t10-scan-ui` | The owner |
| `<name>/fix-<short>` | Bug fix, e.g. `huy/fix-scan-duplicate` | The owner |

```
main ──branch──▶ huy/t08-orders-api ──PR + 1 review──▶ main
```

## Team rules

**Branches and Pull Requests**

1. Never commit or push directly to `main`. Every change goes through a Pull Request (PR).
2. One feature/task = one branch, created from the latest `main`. Don't mix two tasks in one branch.
3. Branch name: `<name>/t<NN>-<short-description>` in lowercase with dashes (task number from the tracker).
4. Keep branches short: open the PR within 1–2 days. Big task → split it into several PRs.
5. Before opening a PR, update your branch with `main` (`git pull origin main`) and make sure it passes:
   `npm run typecheck`, `npm test`, `npm run check:mocks -w @agmd/shared`, and the API starts (`npm run dev:api`).
6. PR target is **`main`**. Fill in the PR template and ask **at least 1 teammate** to review.
7. The reviewer runs the branch locally when it touches `apps/api`, `prisma` or `packages/shared`.
8. Merge with **Squash and merge**, then delete the branch on GitHub.
9. Before each demo and at feature freeze (6/11), the team runs `main` together and Huy tags it, e.g. `git tag demo-2026-11-06` + `git push origin --tags`. If `main` breaks right before a demo, run the last tag (`git switch --detach demo-2026-11-06`).

**Commits**

- Format: `type(scope): what changed (T<NN>)`. Types: `feat` new feature, `fix` bug fix, `docs` documentation, `test` tests, `refactor` same behaviour cleaner code, `chore` config/tools.
  Example: `feat(orders): add approve/reject endpoints (T08)`.
- Small commits that each do one thing. Check `git status` before every commit.

**Shared code and database**

- Changing `packages/shared` (contract, types) or `schema.prisma` → tell the team at the evening standup **before** merging.
- One schema change = one new migration (`npm run db:migrate -w @agmd/api -- --name <what-changed>`), committed in the same PR. Never edit a migration that is already on `main`.
- After pulling a PR that changed the schema: `npm install`, `npm run db:migrate`, `npm run db:seed`.

**Scope and safety**

- Ideas outside the task tracker → `docs/PARKING_LOT.md`, not code.
- Stack or design decisions → a new row in `docs/decision-log.md`.
- Never commit `.env`, API keys or the competition case PDF. Leaked key → tell Huy immediately (the key must be replaced).
- Do not merge AI-generated code you can't explain in 2 minutes.
