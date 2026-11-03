import { Router } from "express";
import { SearchProductsQuery } from "@agmd/shared";
import { parse } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { toProduct } from "../orders/mapper";

// Endpoint 16 of docs/api-contract.md: catalog search for the Review screen's "pick another product".
// Simple contains-search on SKU and name, plus exact alias words. Fuzzy ranking for AI matching is T06.
export const productsRouter = Router();

productsRouter.get("/", async (req, res) => {
  const q = parse(SearchProductsQuery, req.query).q.trim();
  const rows = await prisma.product.findMany({
    where: q
      ? {
          OR: [
            { sku: { contains: q, mode: "insensitive" } },
            { nameSv: { contains: q, mode: "insensitive" } },
            { aliases: { has: q.toLowerCase() } },
          ],
        }
      : undefined,
    orderBy: { sku: "asc" },
    take: 20,
  });
  res.json(rows.map(toProduct));
});
