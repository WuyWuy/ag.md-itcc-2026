import { Router } from "express";
import { ClosePickingRequest, ScanRequest, StartPickingRequest } from "@agmd/shared";
import { parse } from "../../lib/http";
import { closePicking, scan, startPicking } from "./service";

// Endpoints 10–12 of docs/api-contract.md. Mounted at /api/orders.
export const pickingRouter = Router();

pickingRouter.post("/:id/picking/start", async (req, res) => {
  const { actor } = parse(StartPickingRequest, req.body);
  res.json(await startPicking(req.params.id, actor));
});

pickingRouter.post("/:id/scans", async (req, res) => {
  const { code, actor } = parse(ScanRequest, req.body);
  res.json(await scan(req.params.id, code, actor));
});

pickingRouter.post("/:id/picking/close", async (req, res) => {
  res.json(await closePicking(req.params.id, parse(ClosePickingRequest, req.body)));
});
