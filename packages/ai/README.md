# packages/ai — CP1 AI pipeline

Owner: **Quang** · Tasks: T04 (spike), T06 (prompt v1 + matching + CLI), T17 (prompt v2 + injection)

- The function signature is already fixed in `src/index.ts` (`extractOrder(input, options) → DraftOrder`). Don't change it without telling Huy.
- Output must pass `DraftOrder.parse()` from `@agmd/shared`.
- Prompts live in `src/prompts/` with a version in the file name (e.g. `cp1-extract.v1.md`).
- Add a CLI (e.g. `src/cli.ts`, run with `npx tsx src/cli.ts <image>`) so you can test without the backend.
- Use only self-made test images: the Gemini free tier may use uploaded data.
- `GEMINI_API_KEY` comes from the environment. Never commit it.

## Run it (CP1 pipeline, no backend needed)

1. `copy .env.example .env` (macOS/Linux: `cp`) and put **your own** gateway key in `AI_API_KEY`. `.env` is git-ignored.
2. From `packages/ai`:
   - `npx tsx src/cli.ts --dir spikes-inputs` runs every sample order (images `.jpg/.png/.webp`, texts `.txt`).
   - `npx tsx src/cli.ts <file> --no-cache --json` runs one file and prints the full DraftOrder.
   - `npx tsx src/spikes/t04.ts --models` lists the models your key can use.
3. Use only self-made orders: the model provider sees what you send.
