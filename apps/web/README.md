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

## Run the Pick screen on a phone

A phone's browser only opens the camera on HTTPS. With the API running (`npm run dev:api`), start the web app in phone mode from the repo root:

```bash
npm run dev:web:phone
```

Vite prints a `Network: https://<laptop-ip>:5173/` address. Open it on a phone on the same Wi-Fi, accept the warning about the self-signed certificate, and choose Johan in the person picker. The phone remembers the choice.

If a phone refuses the certificate, run `npm run dev:web` and open the address that `cloudflared tunnel --url http://localhost:5173` prints.

Tap the screen once before the first scan: an iPhone only plays sound after a tap. Hold a barcode in the frame until it beeps. The same barcode counts again only after it has been out of the frame for 1.5 s (D-018).

On an iPhone the camera picture sometimes turns narrow after unlocking, with grey bars on both sides. Scans still count, and reloading the page clears it. It was seen with the phone lying flat when unlocked, but the cause is not confirmed.

Screens: role picker + country picker, Inbox, Review, Pick (mobile), Load (mobile), Timeline, KPI.
Never put `GEMINI_API_KEY` in the web app; only `apps/api` calls Gemini.
