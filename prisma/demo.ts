/**
 * Optional demo data for trying the app locally: branches, models, and one test user per role.
 * Run with `npm run db:demo`. Safe to run more than once. Test users share DEMO_PASSWORD from .env.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error("Set DEMO_PASSWORD in .env");
  const hash = await bcrypt.hash(password, 10);

  const branches = [
    { name: "Demo Branch A", city: "Kochi" },
    { name: "Demo Branch B", city: "Thrissur" },
  ];
  for (const b of branches) await prisma.branch.upsert({ where: { name: b.name }, update: {}, create: b });
  const [a, b] = await Promise.all(branches.map((x) => prisma.branch.findUniqueOrThrow({ where: { name: x.name } })));

  const models: Record<string, string[]> = { "Demo Model 1": ["Base", "Mid", "Top"], "Demo Model 2": ["Petrol MT", "Petrol AT", "Diesel MT"] };
  for (const [name, variants] of Object.entries(models)) {
    const m = await prisma.carModel.upsert({ where: { name }, update: {}, create: { name } });
    for (const v of variants) await prisma.variant.upsert({ where: { modelId_name: { modelId: m.id, name: v } }, update: {}, create: { name: v, modelId: m.id } });
  }

  const users = [
    { name: "Demo CAC One", email: "cac1@demo.local", role: "CAC" as const },
    { name: "Demo CAC Two", email: "cac2@demo.local", role: "CAC" as const },
    { name: "Demo SO Branch A", email: "so.a@demo.local", role: "SALES_OFFICER" as const, branchId: a.id },
    { name: "Demo SO Branch B", email: "so.b@demo.local", role: "SALES_OFFICER" as const, branchId: b.id },
    { name: "Demo Marketing Agent", email: "agent@demo.local", role: "MARKETING_AGENT" as const },
  ];
  for (const u of users) await prisma.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash: hash } });

  console.log("Demo data ready.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
