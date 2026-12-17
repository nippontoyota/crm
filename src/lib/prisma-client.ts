import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * Prisma without its separate query-engine program ("engineType = client"), talking to Postgres
 * through node-postgres. Serverless functions wake up much faster this way.
 */
export function createPrismaClient() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  // Prisma-only options; node-postgres takes the pool size from `max` instead.
  const max = Number(url.searchParams.get("connection_limit")) || 5;
  url.searchParams.delete("pgbouncer");
  url.searchParams.delete("connection_limit");
  const adapter = new PrismaPg({
    connectionString: url.toString(),
    max,
    // Encrypted like before; Supabase's pooler certificate isn't in Node's trusted list.
    ssl: { rejectUnauthorized: false },
    // node-postgres waits forever by default; fail a stuck connection instead of hanging the page.
    connectionTimeoutMillis: 15_000,
  });
  return new PrismaClient({ adapter });
}
