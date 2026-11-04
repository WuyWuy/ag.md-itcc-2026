import type { Prisma } from "@prisma/client";
import {
  Checkpoint as CheckpointEnum,
  Country as CountryEnum,
  DEFAULT_COUNTRY_CONFIGS,
  type Checkpoint,
  type Country,
  type CountryConfig,
  type UpdateCountryConfigRequest,
} from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/http";
import { writeAudit } from "../audit/service";

type Db = Prisma.TransactionClient | typeof prisma;

// Endpoints 17–18 of docs/api-contract.md. One core, configured per country (V1 slide 9). Decision: D-015.

const defaultOf = (country: Country) => DEFAULT_COUNTRY_CONFIGS.find((c) => c.country === country)!;

/** Config for one country; a country without a row (not seeded yet) gets the roadmap default. */
export async function getConfig(db: Db, country: Country): Promise<CountryConfig> {
  const row = await db.countryConfig.findUnique({ where: { country } });
  if (!row) return defaultOf(country);
  return {
    country: row.country,
    enabledCheckpoints: row.enabledCheckpoints,
    connector: row.connector,
    aiEnabled: row.aiEnabled,
  };
}

export async function enabledCheckpoints(db: Db, country: Country): Promise<Checkpoint[]> {
  return (await getConfig(db, country)).enabledCheckpoints;
}

/** 409 CHECKPOINT_DISABLED when the checkpoint is switched off for the order's country. */
export async function requireCheckpoint(db: Db, country: Country, cp: Checkpoint) {
  if (!(await enabledCheckpoints(db, country)).includes(cp)) {
    throw new HttpError(409, "CHECKPOINT_DISABLED", `${cp} is switched off for ${country}`, { country, checkpoint: cp });
  }
}

/** GET /api/country-config — always SE, DK, NO in that order. */
export async function listConfigs(): Promise<CountryConfig[]> {
  return Promise.all(CountryEnum.options.map((c) => getConfig(prisma, c)));
}

/** Checkpoints without duplicates, always in CP1, CP2, CP3 order. */
export const normalizeCheckpoints = (list: Checkpoint[]) => CheckpointEnum.options.filter((cp) => list.includes(cp));

/** PUT /api/country-config/:country — the change is audited (COUNTRY_CONFIG_CHANGED, no order). */
export async function updateConfig(country: Country, body: UpdateCountryConfigRequest): Promise<CountryConfig> {
  return prisma.$transaction(async (tx) => {
    const before = await getConfig(tx, country);
    const after: CountryConfig = {
      country,
      enabledCheckpoints: normalizeCheckpoints(body.enabledCheckpoints),
      connector: body.connector,
      aiEnabled: body.aiEnabled,
    };
    const { country: _, ...data } = after;
    await tx.countryConfig.upsert({ where: { country }, create: after, update: data });
    await writeAudit(tx, {
      orderId: null,
      checkpoint: null,
      actor: body.actor,
      type: "COUNTRY_CONFIG_CHANGED",
      payload: { country, before, after },
    });
    return after;
  });
}
