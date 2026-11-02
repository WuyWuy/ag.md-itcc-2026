# packages/ai — CP1 AI pipeline

Owner: **Quang** · Tasks: T04 (spike), T06 (prompt v1 + matching + CLI), T17 (prompt v2 + injection)

- The function signature is already fixed in `src/index.ts` (`extractOrder(input, options) → DraftOrder`). Don't change it without telling Huy.
- Output must pass `DraftOrder.parse()` from `@agmd/shared`.
- Prompts live in `src/prompts/` with a version in the file name (e.g. `cp1-extract.v1.md`).
- Add a CLI (e.g. `src/cli.ts`, run with `npx tsx src/cli.ts <image>`) so you can test without the backend.
- Use only self-made test images: the Gemini free tier may use uploaded data.
- `GEMINI_API_KEY` comes from the environment. Never commit it.
