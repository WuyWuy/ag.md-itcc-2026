# eval — gold cases and accuracy measurement

- `gold-cases/` — 30 hand-written test orders (T09, written by Huy + IkenUyh; Quang does **not** write answers for his own prompt). Use only invented orders and images.
- `results/` — output tables from the eval script (T12, Quang): line accuracy, flag precision/recall, silent errors, compared with the fuzzy-only baseline.

The numbers in the video come only from real runs saved here.

## Run the eval (T12)

From the repo root (needs `packages/ai/.env` with your key; see `packages/ai/.env.example`):

```bash
npm run eval -w @agmd/ai
npm run eval -w @agmd/ai -- --only 011,012 --gap 5000
```

It runs every `case-NNN` in `gold-cases/`, compares with `case-NNN.expected.json` and with a fuzzy-only baseline, prints a table and saves `results/eval-<time>.md` and `.json`. `--gap` is the pause between cases in ms (keeps you under the provider's requests-per-minute limit). `shouldFlag: true` in an answer means the line should be flagged "needs review" for a person.
