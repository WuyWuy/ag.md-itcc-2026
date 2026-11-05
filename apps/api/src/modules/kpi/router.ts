import { Router } from "express";
import { KpiQuery } from "@agmd/shared";
import { parse } from "../../lib/http";
import { getKpi } from "./service";

// Endpoint 15 of docs/api-contract.md. Mounted at /api/kpi.
export const kpiRouter = Router();

kpiRouter.get("/", async (req, res) => {
  const { country } = parse(KpiQuery, req.query);
  res.json(await getKpi(country));
});
