# module: country-config

- Owner: Huy
- Task: T14
- Purpose: SE: CP1+CP2+CP3, DK: CP1, NO: CP2 (defaults in `packages/shared/src/country-defaults.ts`). Endpoints `GET /api/country-config`, `PUT /api/country-config/:country`.
- `requireCheckpoint()` is used by picking and loading (409 CHECKPOINT_DISABLED). Decision: D-015.
