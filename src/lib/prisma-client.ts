import { PrismaClient } from "@prisma/client";

/** Plain Prisma client for CLI scripts (prisma/seed.ts, prisma/demo.ts). The app itself uses src/lib/db.ts. */
export function createPrismaClient() {
  return new PrismaClient();
}
