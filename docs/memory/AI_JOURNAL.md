# AI Journal (internal log)

Each member adds 3–5 lines every evening. On 8/11, IkenUyh picks the best 5 for the official AI Journal template.
Log both Gemini inside the product and AI tools the team used (Claude, ChatGPT…). No API keys, no case text.

| Date | Who | Task / purpose | AI tool | What AI gave | How we verified | Accepted / changed / rejected | Where AI was wrong |
|---|---|---|---|---|---|---|---|
| 2026-11-02 | Huy | T01/T02 repo scaffold, Prisma schema v0, Zod contract | Claude | Monorepo skeleton, schema, contract, mock data | Read every file; ran `npm install`, `db:migrate`, `/health`, `check:mocks` on own laptop | _fill in_ | _fill in_ |
| 2026-11-03 | Quang | T04 spike: can the model read Swedish orders into JSON | Claude (code), gateway model `ag/gemini-3.8-flash` | Spike script + 2 text samples | Ran it: 3/3 valid JSON (2 texts + 1 handwritten letter) | Changed: schema moved into the prompt | Gateway ignored `response_format` and renamed fields (`items` instead of `lines`) |
| 2026-11-03 | Quang | T06 CP1 pipeline (READ -> top-5 -> PICK -> rules) | Claude (code), gateway + Google models | `extractOrder`, CLI, matching, rules | 6 self-made cases on both providers; debug-match tool to inspect top-5 | Changed twice | Model flagged normal units (`rullar`, `kartong`) as nonstandard -> code now decides units; first matching code let "st" match inside "fästmassa" and missed "75mm" -> fixed with graded word/number scoring |
| 2026-11-05 | Quang | T12 eval script + two flag rules from the first gold cases | Claude (code), gateway model `ag/gemini-3.8-flash-low` | `eval` runner, baseline, tests, prompt `cp1-read@v3.1`, unit aliases, whole-name match | Ran all 15 gold cases before/after; read the blurry and crossed-out photos myself; 6 unit tests for the scoring | Accepted fixes, rejected "model confidence" as the flag signal | Model read the blurry photo correctly but nothing flagged it; crossed-out numbers were flagged as unreadable; "sackar"/"rul" counted as wrong units |
