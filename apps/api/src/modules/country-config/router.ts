import { Router } from "express";
import { Country, UpdateCountryConfigRequest } from "@agmd/shared";
import { parse } from "../../lib/http";
import { listConfigs, updateConfig } from "./service";

// Endpoints 17–18 of docs/api-contract.md. Mounted at /api/country-config.
export const countryConfigRouter = Router();

countryConfigRouter.get("/", async (_req, res) => {
  res.json(await listConfigs());
});

countryConfigRouter.put("/:country", async (req, res) => {
  const country = parse(Country, req.params.country);
  res.json(await updateConfig(country, parse(UpdateCountryConfigRequest, req.body)));
});
