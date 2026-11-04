import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Order } from "@agmd/shared";
import { STORAGE_DIR, fileUrl } from "../../../lib/storage";
import { buildSeCsv, seCsvFileName } from "./csv";

/** Writes the CSV into apps/api/storage/exports/se/ (served at /files/exports/se/<file>). */
export async function exportToSeFile(order: Order, approvedBy: string, at: Date) {
  const name = seCsvFileName(order.id, at);
  const relative = path.join("exports", "se", name);
  await mkdir(path.join(STORAGE_DIR, "exports", "se"), { recursive: true });
  await writeFile(path.join(STORAGE_DIR, relative), buildSeCsv(order, approvedBy, at), "utf8");
  return { reference: name, url: fileUrl(relative) };
}
