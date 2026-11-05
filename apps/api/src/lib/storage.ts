import { fileURLToPath } from "node:url";
import path from "node:path";

/** apps/api/storage/ — uploads and exports (git-ignored). Served read-only at /files. API tests point STORAGE_DIR at a temporary folder. */
export const STORAGE_DIR = process.env.STORAGE_DIR || fileURLToPath(new URL("../../storage", import.meta.url));
export const FILES_URL_PREFIX = "/files";

/** Public URL for a file stored at STORAGE_DIR/<relative>. */
export const fileUrl = (relative: string) => `${FILES_URL_PREFIX}/${relative.split(path.sep).join("/")}`;
