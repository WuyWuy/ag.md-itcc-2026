// Loads the Swedish catalog (packages/shared/src/catalog-se.ts) and default country configs into Postgres.
// Run from repo root: npm run db:seed   Safe to run again: products are upserted by SKU.
import { PrismaClient } from "@prisma/client";
import { catalogSe, type CountryConfig } from "@agmd/shared";

const prisma = new PrismaClient();

// Roadmap defaults (SE: all 3 checkpoints, DK: CP1, NO: CP2). Only created if missing,
// so changes made later in the country-config screen survive a re-seed.
const defaultCountryConfigs: CountryConfig[] = [
  { country: "SE", enabledCheckpoints: ["CP1", "CP2", "CP3"], connector: "ERP_SE_FILE", aiEnabled: true },
  { country: "DK", enabledCheckpoints: ["CP1"], connector: "ERP_DK_API", aiEnabled: true },
  { country: "NO", enabledCheckpoints: ["CP2"], connector: "NONE", aiEnabled: false },
];

async function main() {
  for (const p of catalogSe) {
    await prisma.product.upsert({ where: { sku: p.sku }, create: p, update: p });
  }
  for (const c of defaultCountryConfigs) {
    await prisma.countryConfig.upsert({ where: { country: c.country }, create: c, update: {} });
  }
  console.log(`Seeded ${catalogSe.length} products (catalogSe) and ${defaultCountryConfigs.length} country configs.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
