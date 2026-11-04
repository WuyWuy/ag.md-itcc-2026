# module: loading

- Owner: Huy
- Task: T13
- Purpose: Receives the already-blurred pallet photo, stores it under apps/api/storage/loading/, sets LOADED.
- Files: `logic.ts` (file type + privacy check, tested in `logic.test.ts`), `service.ts`, `router.ts` (endpoint 13, multer).
- Photos are served read-only at `/files/loading/<file>`. Decision: D-014.
