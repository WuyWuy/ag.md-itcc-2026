<!-- Base branch must be `develop` (only release PRs and hotfix/… go to `main`). -->

## What & which task (T__)

## How I tested it

## Checklist
- [ ] Branch is up to date with `develop` and targets `develop`
- [ ] `npm run typecheck`, `npm test`, `npm run check:mocks -w @agmd/shared` pass; `npm run dev:api` starts
- [ ] Schema change? The new migration folder is in this PR
- [ ] No `.env`, API key, or case PDF in the diff
- [ ] If I changed `packages/shared` or `schema.prisma`, I told the team
- [ ] Explain-back: I can explain any AI-generated code here in 2 minutes
