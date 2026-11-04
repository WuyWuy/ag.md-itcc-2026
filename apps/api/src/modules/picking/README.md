# module: picking

- Owner: Huy
- Task: T10
- Purpose: Scans (OK/WRONG_ITEM/DUPLICATE/OVER), live count, block close, override with reason.
- Files: `logic.ts` (pure rules, tested in `logic.test.ts`), `service.ts` (DB + audit), `router.ts` (endpoints 10–12).
- Decisions: D-005 (duplicate window), D-013.
