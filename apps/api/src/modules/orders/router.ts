import { Router } from "express";
import { ApproveRequest, EditLineRequest, EditOrderRequest, ListOrdersQuery, LogComplaintRequest, RejectRequest, RetryExportRequest } from "@agmd/shared";
import { parse } from "../../lib/http";
import { listTimeline, toAuditEvent, writeAudit } from "../audit/service";
import { approveOrder, editLine, editOrder, getOrder, listOrders, loadOrder, rejectOrder } from "./service";
import { prisma } from "../../lib/prisma";
import { exportOrder, retryExport } from "../connectors";

// Endpoints 5–9, 8b, 14, 19 and 20 of docs/api-contract.md. Mounted at /api/orders.
export const ordersRouter = Router();

ordersRouter.get("/", async (req, res) => {
  res.json(await listOrders(parse(ListOrdersQuery, req.query)));
});

ordersRouter.get("/:id", async (req, res) => {
  res.json(await getOrder(req.params.id));
});

ordersRouter.patch("/:id", async (req, res) => {
  res.json(await editOrder(req.params.id, parse(EditOrderRequest, req.body)));
});

ordersRouter.patch("/:id/lines/:lineId", async (req, res) => {
  res.json(await editLine(req.params.id, req.params.lineId, parse(EditLineRequest, req.body)));
});

ordersRouter.post("/:id/approve", async (req, res) => {
  const { actor } = parse(ApproveRequest, req.body);
  const order = await approveOrder(req.params.id, actor);
  res.json({ order, export: await exportOrder(order.id, actor) }); // ApproveResponse
});

ordersRouter.post("/:id/export", async (req, res) => {
  const { actor } = parse(RetryExportRequest, req.body);
  res.json(await retryExport(req.params.id, actor)); // RetryExportResponse (ErpExport)
});

ordersRouter.post("/:id/reject", async (req, res) => {
  const { actor, reason } = parse(RejectRequest, req.body);
  res.json(await rejectOrder(req.params.id, actor, reason));
});

// A complaint is one audit event on the order it is about, so the Timeline that answers it shows it too (D-030).
// Any status: a customer can complain about an order that was rejected as well as one that was delivered.
ordersRouter.post("/:id/complaints", async (req, res) => {
  const { actor, via, text } = parse(LogComplaintRequest, req.body);
  await loadOrder(prisma, req.params.id); // 404 when the order does not exist
  const row = await writeAudit(prisma, { orderId: req.params.id, checkpoint: null, actor, type: "COMPLAINT_RECEIVED", payload: { via, text } });
  res.status(201).json(toAuditEvent(row));
});

ordersRouter.get("/:id/timeline", async (req, res) => {
  await loadOrder(prisma, req.params.id); // 404 when the order does not exist
  res.json(await listTimeline(req.params.id));
});
