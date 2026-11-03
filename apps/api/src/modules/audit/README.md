# module: audit

- Owner: Huy
- Task: T08
- Purpose: writeAudit() helper — every state-changing action creates one AuditEvent. Timeline endpoint reads from here.

- Code: `service.ts` — `writeAudit(tx, …)` (always pass the transaction so the event saves together with the change) and `listTimeline()`.
