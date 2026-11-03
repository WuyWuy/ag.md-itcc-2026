import { Router } from "express";
import { ApproveRequest, EditLineRequest, ListOrdersQuery, RejectRequest } from "@agmd/shared";
import { parse } from "../../lib/http";
import { listTimeline } from "../audit/service";
import { approveOrder, editLine, getOrder, listOrders, loadOrder, rejectOrder } from "./service";
import { prisma } from "../../lib/prisma";

// Endpoints 5–9 and 14 of docs/api-contract.md. Mounted at /api/orders.
export const ordersRouter = Router();

ordersRouter.get("/", async (req, res) => {
  res.json(await listOrders(parse(ListOrdersQuery, req.query)));
});

ordersRouter.get("/:id", async (req, res) => {
  res.json(await getOrder(req.params.id));
});

ordersRouter.patch("/:id/lines/:lineId", async (req, res) => {
  res.json(await editLine(req.params.id, req.params.lineId, parse(EditLineRequest, req.body)));
});

ordersRouter.post("/:id/approve", async (req, res) => {
  const { actor } = parse(ApproveRequest, req.body);
  res.json(await approveOrder(req.params.id, actor));
});

ordersRouter.post("/:id/reject", async (req, res) => {
  const { actor, reason } = parse(RejectRequest, req.body);
  res.json(await rejectOrder(req.params.id, actor, reason));
});

ordersRouter.get("/:id/timeline", async (req, res) => {
  await loadOrder(prisma, req.params.id); // 404 when the order does not exist
  res.json(await listTimeline(req.params.id));
});
