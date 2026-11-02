# apps/web — React + Vite + TypeScript

Owner: **IkenUyh** · Tasks: T03, T07, T10 (UI), T13 (UI), T15 (UI)

This folder is intentionally empty. Create the app here (from the repo root):

```bash
cd apps/web
npm create vite@latest . -- --template react-ts
```

Then in `apps/web/package.json`:

1. Set `"name": "@agmd/web"`.
2. Add `"@agmd/shared": "*"` to `dependencies`.
3. Go back to the repo root and run `npm install` (never `npm install` inside `apps/web` alone).

Use the shared contract and mock data until the API is ready:

```ts
import { mockOrder, type Order } from "@agmd/shared";
```

Pick screen (T10): after each scan, use `SCAN_FEEDBACK[result]` from `@agmd/shared` →
`navigator.vibrate?.(pattern)` + play the beep + flash the colour. iPhone Safari cannot vibrate, so the beep must always play.
Test on a real Android phone and an iPhone.

Screens: role picker + country picker, Inbox, Review, Pick (mobile), Load (mobile), Timeline, KPI.
Never put `GEMINI_API_KEY` in the web app; only `apps/api` calls Gemini.
