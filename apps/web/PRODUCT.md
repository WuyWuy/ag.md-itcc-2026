# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Staff at a building-materials depot of Company A, starting with one depot in Sweden. The order desk (Anna) works on a laptop and turns customer messages into orders. The picker (Johan) and the loader (Lars) work on phones in the warehouse. A supervisor reads the order timeline and KPIs when a customer complains. Customers such as Erik, a site manager in Stockholm, never use the app. They send orders as handwritten notes, photos, SMS or email, usually in Swedish.

## Product Purpose

Stop short and wrong deliveries before the truck leaves. Every order passes up to three checkpoints: CP1 order intake (AI reads the message into a draft, a person approves it), CP2 picking (barcode scans counted against the approved order, closing short is blocked unless someone writes a reason) and CP3 loading (a pallet photo with faces blurred on the phone). When a complaint comes in, the timeline shows which checkpoint caught or missed the error and who overrode what.

The MVP is the Round 2 entry of team ag.md in the IT Consultant Challenge 2026. Judges see it only through a video of at most 7 minutes plus three PDFs, so every screen has to read clearly in a 1080p screen recording.

## Positioning

AI reading and barcode counting are combined in one order flow, and a person decides at every checkpoint. Scanners alone approve an order that was typed wrong, and AI alone has no one checking it.

## Operating Context

- Order desk: office at the depot, laptop, daytime. Messages arrive as photos, screenshots or pasted text and are dropped into the Inbox.
- Picking and loading: warehouse floor, phone in one hand, camera or a keyboard-wedge scanner.
- Country rollout by configuration: Sweden runs all three checkpoints, Denmark only CP1, Norway only CP2. ERP connectors per country are simulated in the MVP and labelled SIMULATED.

## Capabilities and Constraints

- Stack: React, Vite and TypeScript in `apps/web`, types and Zod schemas from `@agmd/shared`, API in `apps/api`. Runs locally.
- No login. A role picker sets the acting person and role.
- AI (Gemini) only runs in the API. The web app never holds an API key.
- A draft line with any flag needs review. Approving requires every flag resolved by a person. Rejecting requires a written reason of at least 5 characters.
- UI language is English. Order content (product names, customer messages) stays in Swedish.

## Evidence on Hand

- Mock data in `packages/shared/src/mocks.ts`. All products, people and orders are invented and the UI must say so.
- No real Company A data, ERP access, customer photos or accuracy numbers exist yet. Accuracy figures come only from the team's eval run on 30 hand-written gold cases.

## Product Principles

- AI proposes, people decide. Uncertain AI output is visibly marked and never passes silently.
- Show where an error was stopped, by which checkpoint and which person.
- One core app, configured per country. Adding a country means a new connector, not a new screen.
- Privacy by design: faces are blurred on the device and the app does not score individual workers.
