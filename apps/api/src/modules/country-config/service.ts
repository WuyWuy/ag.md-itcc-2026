import type { Prisma } from "@prisma/client";
import type { Checkpoint, Country } from "@agmd/shared";
import { HttpError } from "../../lib/http";

type Tx = Prisma.TransactionClient;

/** A country without a config row (not seeded yet) runs every checkpoint. */
export async function enabledCheckpoints(tx: Tx, country: Country): Promise<Checkpoint[]> {
  const config = await tx.countryConfig.findUnique({ where: { country } });
  return config?.enabledCheckpoints ?? ["CP1", "CP2", "CP3"];
}

/** 409 CHECKPOINT_DISABLED when the checkpoint is switched off for the order's country (V1 slide 9). */
export async function requireCheckpoint(tx: Tx, country: Country, cp: Checkpoint) {
  if (!(await enabledCheckpoints(tx, country)).includes(cp)) {
    throw new HttpError(409, "CHECKPOINT_DISABLED", `${cp} is switched off for ${country}`, { country, checkpoint: cp });
  }
}
