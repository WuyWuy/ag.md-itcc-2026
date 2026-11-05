# AI Journal (internal log)

Each member adds 3–5 lines every evening. On 8/11, IkenUyh picks the best 5 for the official AI Journal template.
Log both Gemini inside the product and AI tools the team used (Claude, ChatGPT…). No API keys, no case text.

| Date | Who | Task / purpose | AI tool | What AI gave | How we verified | Accepted / changed / rejected | Where AI was wrong |
|---|---|---|---|---|---|---|---|
| 2026-11-02 | Huy | T01/T02 repo scaffold, Prisma schema v0, Zod contract | Claude | Monorepo skeleton, schema, contract, mock data | Read every file; ran `npm install`, `db:migrate`, `/health`, `check:mocks` on own laptop | _fill in_ | _fill in_ |
| 2026-11-03 | Quang | T04 spike: can the model read Swedish orders into JSON | Claude (code), gateway model `ag/gemini-3.8-flash` | Spike script + 2 text samples | Ran it: 3/3 valid JSON (2 texts + 1 handwritten letter) | Changed: schema moved into the prompt | Gateway ignored `response_format` and renamed fields (`items` instead of `lines`) |
| 2026-11-03 | Quang | T06 CP1 pipeline (READ -> top-5 -> PICK -> rules) | Claude (code), gateway + Google models | `extractOrder`, CLI, matching, rules | 6 self-made cases on both providers; debug-match tool to inspect top-5 | Changed twice | Model flagged normal units (`rullar`, `kartong`) as nonstandard -> code now decides units; first matching code let "st" match inside "fästmassa" and missed "75mm" -> fixed with graded word/number scoring |
| 2026-11-05 | IkenUyh | T09 first 15 gold cases | Claude | Order inputs for cases 001-015 (IkenUyh copied 011-015 by hand and took the photos), photo cropping, a one-off checker script, flag rules in the gold-case README, a review of the answers against the catalog | IkenUyh wrote all 15 answers from `catalogSe`. The script reported 0 problems after the fixes, and Claude compared every answer with its input and the catalog | Accepted 6 corrections to the answers. Rejected a software-blurred photo and used a real blurry one | Suggested `MISSING_DELIVERY_ADDRESS` for a misspelled address, but the address was present. The checker accepted a mistyped SKU because it read the locally edited catalog, and `git diff` caught it |
