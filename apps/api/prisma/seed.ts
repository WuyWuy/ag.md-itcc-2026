// Loads the Swedish catalog (packages/shared/src/catalog-se.ts) and default country configs into Postgres.
// Run from repo root: npm run db:seed   Safe to run again: products are upserted by SKU.
import { PrismaClient } from "@prisma/client";
import { catalogSe, DEFAULT_COUNTRY_CONFIGS } from "@agmd/shared";

const prisma = new PrismaClient();

async function main() {
  for (const p of catalogSe) {
    await prisma.product.upsert({ where: { sku: p.sku }, create: p, update: p });
  }
  // Only created if missing, so changes made later through PUT /api/country-config survive a re-seed.
  for (const c of DEFAULT_COUNTRY_CONFIGS) {
    await prisma.countryConfig.upsert({ where: { country: c.country }, create: c, update: {} });
  }
  console.log(`Seeded ${catalogSe.length} products (catalogSe) and ${DEFAULT_COUNTRY_CONFIGS.length} country configs.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
