import { PrismaClient } from "@prisma/client";

// One shared database client for the whole API. Import it from here; do not create new PrismaClient() elsewhere.
export const prisma = new PrismaClient();
