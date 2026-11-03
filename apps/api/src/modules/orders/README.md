# module: orders

- Owner: Huy
- Task: T08
- Purpose: Order CRUD + state machine (use canTransition from @agmd/shared).

- Code: `router.ts` (endpoints 5–9, 14, 19), `service.ts`, `mapper.ts` (DB row → `@agmd/shared` shapes).
- `changeStatus(tx, id, from, to)` is the only way to change `Order.status`; picking (T10) and loading (T13) must use it too.
- Approve is blocked (409 `INVALID_TRANSITION`, `details.lines`) while any line has no product or no quantity.
