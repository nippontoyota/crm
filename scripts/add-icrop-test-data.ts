import { Prisma, LeadStatus } from "@prisma/client";
import { createPrismaClient } from "../src/lib/prisma-client";

const prisma = createPrismaClient();

async function main() {
  const now = new Date();
  const stamp = Date.now().toString().slice(-6);

  const branch =
    (await prisma.branch.findFirst({ where: { isActive: true }, orderBy: { name: "asc" } })) ??
    (await prisma.branch.create({ data: { name: `Test Branch ${stamp}`, city: "Bangalore", isActive: true } }));

  const model =
    (await prisma.carModel.findFirst({ where: { isActive: true }, orderBy: { name: "asc" } })) ??
    (await prisma.carModel.create({ data: { name: `Test Model ${stamp}`, isActive: true } }));

  const tl =
    (await prisma.user.findFirst({ where: { role: "TEAM_LEADER", isActive: true }, orderBy: { createdAt: "asc" } })) ??
    null;
  const so =
    (await prisma.user.findFirst({
      where: { role: "SALES_OFFICER", isActive: true, ...(tl ? { teamLeaderId: tl.id } : {}) },
      orderBy: { createdAt: "asc" },
    })) ??
    (await prisma.user.findFirst({ where: { role: "SALES_OFFICER", isActive: true }, orderBy: { createdAt: "asc" } })) ??
    null;

  const base = {
    branchId: branch.id,
    modelId: model.id,
    teamLeaderId: tl?.id ?? null,
    salesOfficerId: so?.id ?? null,
    source: "Tele-in",
    leadSubSource: "GOOGLE",
    city: "Bangalore",
    customerLocation: "Bangalore",
    leadCategory: "Warm",
  } as const;

  const rows: Prisma.LeadCreateManyInput[] = [
    {
      name: `iCROP Ready Qualified ${stamp}`,
      phone: `90000${stamp}`,
      status: LeadStatus.QUALIFIED,
      qualifiedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      icropFilledAt: null,
      icropPushRequestedAt: null,
      ...base,
    },
    {
      name: `iCROP Ready Pending ${stamp}`,
      phone: `91000${stamp}`,
      status: LeadStatus.PENDING,
      qualifiedAt: new Date(now.getTime() - 3 * 60 * 60 * 1000),
      pendingReason: "RNR",
      nextFollowUpAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
      icropFilledAt: null,
      icropPushRequestedAt: null,
      ...base,
    },
    {
      name: `iCROP Already Uploaded ${stamp}`,
      phone: `92000${stamp}`,
      status: LeadStatus.QUALIFIED,
      qualifiedAt: new Date(now.getTime() - 26 * 60 * 60 * 1000),
      icropFilledAt: new Date(now.getTime() - 30 * 60 * 1000),
      icropPushRequestedAt: new Date(now.getTime() - 35 * 60 * 1000),
      ...base,
    },
  ];

  const created = await prisma.lead.createMany({ data: rows });

  console.log("Inserted test leads:", created.count);
  console.log("Branch:", branch.name, branch.id);
  console.log("Model:", model.name, model.id);
  console.log("Team leader:", tl?.name ?? "(none)");
  console.log("Sales officer:", so?.name ?? "(none)");
  console.log("");
  console.log("Expected on /dashboard/upload-to-icrop:");
  console.log("- Ready table: iCROP Ready Qualified ..., iCROP Ready Pending ...");
  console.log("- Uploaded table: iCROP Already Uploaded ...");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
