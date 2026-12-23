import { createPrismaClient } from "../src/lib/prisma-client";
import bcrypt from "bcryptjs";

const prisma = createPrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME ?? "System Admin";
  if (!email || !password) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin ${email} already exists, skipping.`);
    return;
  }
  await prisma.user.create({
    data: { name, email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 10), employeeCode: "ADM-001" },
  });
  console.log(`Created admin ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
