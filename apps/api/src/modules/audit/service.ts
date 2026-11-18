import type { Prisma, AuditEvent as AuditEventRow } from "@prisma/client";
import type { Actor, AuditEvent, AuditEventType, Checkpoint } from "@agmd/shared";
import { prisma } from "../../lib/prisma";

type Db = Prisma.TransactionClient | typeof prisma;

export type AuditInput = {
  orderId: string | null;
  checkpoint: Checkpoint | null;
  actor: Actor;
  type: AuditEventType;
  payload?: Prisma.InputJsonValue;
};

/**
 * Every state-changing action writes exactly one AuditEvent.
 * Pass the transaction client (tx) so the event is saved together with the change, or not at all.
 */
export function writeAudit(db: Db, e: AuditInput) {
  return db.auditEvent.create({
    data: {
      orderId: e.orderId,
      checkpoint: e.checkpoint,
      actor: e.actor.name,
      actorRole: e.actor.role,
      type: e.type,
      payload: e.payload,
    },
  });
}

/** Timeline for one order, oldest first (GET /api/orders/:id/timeline). */
export async function listTimeline(orderId: string): Promise<AuditEvent[]> {
  const rows = await prisma.auditEvent.findMany({ where: { orderId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  return rows.map(toAuditEvent);
}

export function toAuditEvent(r: AuditEventRow): AuditEvent {
  return {
    id: r.id,
    orderId: r.orderId,
    checkpoint: r.checkpoint,
    actor: r.actor,
    actorRole: r.actorRole,
    type: r.type as AuditEventType,
    payload: r.payload,
    createdAt: r.createdAt.toISOString(),
  };
}
