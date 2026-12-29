import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createAppClient() {
  if (!process.env.DATABASE_URL) return new PrismaClient();
  const url = new URL(process.env.DATABASE_URL);
  if (!url.searchParams.has("connect_timeout")) url.searchParams.set("connect_timeout", "10");
  // Release stalled connections before queued requests exhaust their wait budget.
  if (!url.searchParams.has("socket_timeout")) url.searchParams.set("socket_timeout", "15");
  if (!url.searchParams.has("pool_timeout")) url.searchParams.set("pool_timeout", "20");
  return new PrismaClient({ datasourceUrl: url.toString() });
}

export const prisma = globalForPrisma.prisma ?? createAppClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
