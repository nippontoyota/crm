import { PrismaClient } from "@prisma/client";

/** Kept so other code that imported this file still compiles. The default client works on Vercel. */
export function createPrismaClient() {
  return new PrismaClient();
}
