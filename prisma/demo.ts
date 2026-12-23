/**
 * Dummy data for trying the app: clusters for branches that have none, a sales team in every
 * active branch (1 Sales Manager, 2 Team Leaders, 3 Sales Officers), a few CAC users and
 * Marketing Agents, and a few hundred leads spread over every CAC and Sales Officer stage.
 *
 *   npm run db:demo          create (or re-create) the demo data
 *   npm run db:demo -- clear remove all demo data again
 *
 * Demo users have "@demo.local" emails and share DEMO_PASSWORD from .env.
 * Demo leads have source ref "DEMO-DATA". Re-running replaces the demo leads, never real ones.
 */
import type { Prisma, SoStatus } from "@prisma/client";
import { createPrismaClient } from "../src/lib/prisma-client";
import bcrypt from "bcryptjs";

const prisma = createPrismaClient();
const DEMO_REF = "DEMO-DATA";
const DEMO_EMAIL = "@demo.local";
const LEADS_PER_BRANCH = 25;

/* ---------- Deterministic random, so every run gives the same data ---------- */
let seed = 20261207;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const chance = (p: number) => rand() < p;

const DAY = 86_400_000;
const now = Date.now();
const daysAgo = (d: number, hour = int(9, 18)) => {
  const t = new Date(now - d * DAY);
  t.setHours(hour, int(0, 59), 0, 0);
  return t;
};
/** A follow-up date: some overdue, some today, most in the coming days. */
const followUpDate = () => {
  const r = rand();
  const offset = r < 0.2 ? -int(1, 5) : r < 0.4 ? 0 : int(1, 10);
  const t = new Date(now + offset * DAY);
  t.setHours(0, 0, 0, 0);
  return t;
};

const FIRST = ["Arun", "Anjali", "Rahul", "Divya", "Vishnu", "Meera", "Akhil", "Sneha", "Nikhil", "Lakshmi", "Jithin", "Aswathy",
  "Rohit", "Gopika", "Sreejith", "Neethu", "Abhilash", "Reshma", "Midhun", "Athira", "Sanjay", "Krishna", "Faisal", "Shabana",
  "Joseph", "Mariya", "Thomas", "Anu", "Hari", "Kavya", "Ajay", "Parvathy", "Manu", "Revathy", "Salman", "Fathima"];
const LAST = ["Nair", "Menon", "Pillai", "Kurian", "Thomas", "Varghese", "Mathew", "Kumar", "Das", "Joseph", "Rajan", "Krishnan",
  "Ali", "Abraham", "George", "Chandran", "Unni", "Babu", "Sebastian", "Raj"];
const personName = () => `${pick(FIRST)} ${pick(LAST)}`;
const usedPhones = new Set<string>();
const phone = () => {
  let p: string;
  do p = `${pick(["9", "8", "7"])}${String(int(100000000, 999999999))}`; while (usedPhones.has(p));
  usedPhones.add(p);
  return p;
};

/** Cluster for each of the real branch names; other branches get "Other Cluster". */
const CLUSTER_OF: Record<string, string> = {
  Kalamaserry: "Kochi Cluster", Nettoor: "Kochi Cluster", Muvattupuzha: "Kochi Cluster",
  Thrissur: "Thrissur Cluster", Irinjalakuda: "Thrissur Cluster",
  Kottayam: "Central Cluster", Pathanamthitta: "Central Cluster", Thiruvalla: "Central Cluster", Kayamkulam: "Central Cluster",
  Enjakkal: "Trivandrum Cluster", Kazhakootam: "Trivandrum Cluster", Kollam: "Trivandrum Cluster",
};

const CAC_LOST = ["Invalid Number", "Just enquired", "Used car", "No Response", "Plan Dropped", "Low Budget", "Out of Territory", "Lost to competition"];
const PENDING = ["RNR", "Not Reachable", "Switched Off", "Busy", "Call me back", "Plan Postponed"];
const SO_FU = ["Call not Connected", "Discount Issue", "Delayed", "Test Drive", "Planning in Next Month", "Interested", "Busy on another call", "RNR", "Call me Back"];
const SO_LOST = ["Lost to Competition", "Finance Rejected", "Dropped", "Lost to Co-dealer", "Not Interested"];
const SOURCES = ["Meta", "Meta", "CarWale", "CarDekho", "Google", "Website", "Referral", "Excel Upload"];
const EVENTS = ["Lulu Mall Display", "Onam Mela", "Technopark Expo", "Lakeshore Auto Show", "Village Road Show"];
const REMARKS = ["Customer asked for best price", "Wants to compare with competitor", "Looking for family car", "Needs finance details",
  "Will visit showroom this weekend", "Interested in hybrid", "Asked for exchange value", "Discussed with spouse, will confirm"];

async function clear() {
  const leads = await prisma.lead.deleteMany({ where: { sourceRef: DEMO_REF } });
  const users = await prisma.user.deleteMany({ where: { email: { endsWith: DEMO_EMAIL } } });
  console.log(`Removed ${leads.count} demo leads and ${users.count} demo users.`);
  console.log("Clusters were left as they are (edit them under Settings → Branches).");
}

async function main() {
  if (process.argv.includes("clear")) return clear();

  const password = process.env.DEMO_PASSWORD;
  if (!password) throw new Error("Set DEMO_PASSWORD in .env");
  const passwordHash = await bcrypt.hash(password, 10);

  const branches = await prisma.branch.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, include: { cluster: true } });
  const models = await prisma.carModel.findMany({ where: { isActive: true }, include: { variants: { where: { isActive: true } } } });
  if (!branches.length || !models.length) throw new Error("Add branches and car models first.");

  /* ---------- Clusters (only for branches without one) ---------- */
  for (const b of branches.filter((x) => !x.clusterId)) {
    const name = CLUSTER_OF[b.name] ?? "Other Cluster";
    const cluster = await prisma.cluster.upsert({ where: { name }, update: {}, create: { name } });
    await prisma.branch.update({ where: { id: b.id }, data: { clusterId: cluster.id } });
  }

  /* ---------- Users ---------- */
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const upsertUser = (data: Omit<Prisma.UserUncheckedCreateInput, "passwordHash">) =>
    prisma.user.upsert({ where: { email: data.email }, update: { ...data }, create: { ...data, passwordHash } });

  const cacs = [];
  for (let i = 1; i <= 3; i++) cacs.push(await upsertUser({ name: `Demo CAC ${i}`, email: `cac${i}${DEMO_EMAIL}`, role: "CAC" }));
  const agents = [];
  for (let i = 1; i <= 2; i++) agents.push(await upsertUser({ name: `Demo Marketing Agent ${i}`, email: `agent${i}${DEMO_EMAIL}`, role: "MARKETING_AGENT" }));

  const teams: { branchId: string; officers: { id: string; name: string; teamLeaderId: string }[] }[] = [];
  for (const b of branches) {
    const s = slug(b.name);
    // One active Sales Manager per branch: only add a demo one if the branch has none.
    const realManager = await prisma.user.findFirst({
      where: { role: "SALES_MANAGER", isActive: true, branchId: b.id, NOT: { email: { endsWith: DEMO_EMAIL } } },
    });
    if (!realManager) await upsertUser({ name: `${b.name} Sales Manager`, email: `sm.${s}${DEMO_EMAIL}`, role: "SALES_MANAGER", branchId: b.id });

    const officers: { id: string; name: string; teamLeaderId: string }[] = [];
    for (let t = 1; t <= 2; t++) {
      const tl = await upsertUser({ name: `${b.name} TL ${t}`, email: `tl${t}.${s}${DEMO_EMAIL}`, role: "TEAM_LEADER", branchId: b.id });
      const count = t === 1 ? 2 : 1;
      for (let o = 1; o <= count; o++) {
        const n = officers.length + 1;
        const so = await upsertUser({
          name: `${b.name} SO ${n}`, email: `so${n}.${s}${DEMO_EMAIL}`, role: "SALES_OFFICER", branchId: b.id, teamLeaderId: tl.id,
        });
        officers.push({ id: so.id, name: so.name, teamLeaderId: tl.id });
      }
    }
    teams.push({ branchId: b.id, officers });
  }

  /* ---------- Leads ---------- */
  const removed = await prisma.lead.deleteMany({ where: { sourceRef: DEMO_REF } });
  if (removed.count) console.log(`Replaced ${removed.count} earlier demo leads.`);

  type Stage = "CAC_FRESH" | "PENDING" | "CAC_LOST" | SoStatus;
  const STAGES: [Stage, number][] = [
    ["CAC_FRESH", 14], ["PENDING", 14], ["CAC_LOST", 10],
    ["FRESH", 10], ["FOLLOW_UP", 22], ["LOST", 8], ["BOOKED", 12], ["RETAILED", 10],
  ];
  const totalWeight = STAGES.reduce((s, [, w]) => s + w, 0);
  const pickStage = (): Stage => {
    let r = rand() * totalWeight;
    for (const [s, w] of STAGES) if ((r -= w) < 0) return s;
    return "FOLLOW_UP";
  };

  let made = 0;
  const stageCount: Record<string, number> = {};
  for (const team of teams) {
    for (let i = 0; i < LEADS_PER_BRANCH; i++) {
      const stage = pickStage();
      stageCount[stage] = (stageCount[stage] ?? 0) + 1;
      const created = daysAgo(int(1, 60));
      const cac = pick(cacs);
      const model = pick(models);
      const variant = model.variants.length ? pick(model.variants) : null;
      const name = personName();
      const so = pick(team.officers);

      // Who brought the lead in.
      const origin = rand();
      const fromAgent = origin < 0.12;
      const fromSo = !fromAgent && origin < 0.22 && !["CAC_FRESH", "PENDING", "CAC_LOST"].includes(stage);
      const source = fromAgent ? "Marketing Agent" : fromSo ? pick(["Walk-in", "Sales Cold Call", "Service Reference"]) : pick(SOURCES);
      const createdBy = fromAgent ? pick(agents).id : fromSo ? so.id : null;

      const data: Prisma.LeadUncheckedCreateInput = {
        name, phone: phone(), city: pick(["Kochi", "Thrissur", "Kottayam", "Kollam", "Trivandrum", "Alappuzha"]),
        email: chance(0.4) ? `${slug(name)}${int(1, 99)}@example.com` : null,
        source, sourceRef: DEMO_REF, createdById: createdBy, createdAt: created,
        eventName: fromAgent ? pick(EVENTS) : null,
        campaign: source === "Meta" || source === "Google" ? pick(["Hycross Launch", "Year End Offer", "Exchange Bonanza"]) : null,
        enquiryNote: chance(0.5) ? `Enquired about ${model.name}` : null,
        modelId: model.id,
      };
      const acts: Prisma.LeadActivityCreateWithoutLeadInput[] = [
        { type: "CREATED", detail: `Source: ${source}`, createdAt: created, user: createdBy ? { connect: { id: createdBy } } : undefined },
      ];
      const at = (minutes: number) => new Date(Math.min(now, created.getTime() + minutes * 60_000));

      if (!fromSo) {
        data.cacId = cac.id;
        data.assignedAt = created;
        acts.push({ type: "ASSIGNED", detail: "Round robin", reason: cac.id, createdAt: created });
      }

      if (stage === "CAC_FRESH") {
        data.status = "FRESH";
      } else if (stage === "PENDING") {
        const reason = pick(PENDING);
        data.status = "PENDING";
        data.pendingReason = reason;
        data.nextFollowUpAt = followUpDate();
        data.lastActionAt = at(90);
        data.lastRemarks = "Will try again";
        acts.push({ type: "PENDING", reason, remarks: "Will try again", nextFollowUpAt: data.nextFollowUpAt, createdAt: at(90), user: { connect: { id: cac.id } } });
      } else if (stage === "CAC_LOST") {
        const reason = pick(CAC_LOST);
        const detail = reason === "Lost to competition" ? pick(["Hyundai Creta", "Kia Seltos", "Maruti Grand Vitara"]) : null;
        data.status = "LOST";
        data.lostReason = reason;
        data.lostDetail = detail;
        data.lastActionAt = at(120);
        acts.push({ type: "LOST", reason, detail, createdAt: at(120), user: { connect: { id: cac.id } } });
      } else {
        // Qualified (by CAC, or added straight away by the Sales Officer) and with a Sales Officer.
        const qualifiedAt = at(fromSo ? 0 : int(60, 600));
        const remarks = pick(REMARKS);
        const qualifiedFollowUp = followUpDate();
        Object.assign(data, {
          status: "QUALIFIED", qualifiedAt, lastActionAt: qualifiedAt, lastRemarks: remarks,
          variantId: variant?.id ?? null,
          customerProfile: pick(["Salaried", "Business", "Self Employed", "Doctor", "Govt Employee"]),
          leadCategory: pick(["Hot", "Warm", "Warm", "Cold"]),
          customerLocation: data.city, nearestRto: data.city,
          purchasePlan: pick(["Immediate", "1-2 Months", "2-3 Months", "3+ Months"]),
          finance: pick(["Inhouse", "Out-House", "Cash"]),
          testDriveType: pick(["Home Test Drive", "Showroom Visit", "Not Required"]),
          tradeIn: pick(["Yes", "Additional", "First Time"]),
          branchId: team.branchId, salesOfficerId: so.id, teamLeaderId: so.teamLeaderId, soAssignedAt: qualifiedAt,
        } satisfies Partial<Prisma.LeadUncheckedCreateInput>);
        if (data.tradeIn === "Yes") {
          Object.assign(data, { tradeInMake: pick(["Maruti", "Hyundai", "Honda"]), tradeInModel: pick(["Swift", "i20", "City"]),
            tradeInYear: int(2012, 2021), tradeInKm: int(20, 120) * 1000, tradeInOwnership: pick(["1st Owner", "2nd Owner"]) });
        }
        acts.push({
          type: "QUALIFIED", detail: fromSo ? "Added by Sales Officer" : `Sales Officer: ${so.name}`, remarks,
          nextFollowUpAt: qualifiedFollowUp, createdAt: qualifiedAt, user: { connect: { id: fromSo ? so.id : cac.id } },
        });

        const soAt = new Date(Math.min(now, qualifiedAt.getTime() + int(1, 10) * DAY));
        const byso = { connect: { id: so.id } };
        const testDrive = (stage === "BOOKED" || stage === "RETAILED") ? chance(0.8) : stage === "FOLLOW_UP" ? chance(0.3) : false;
        if (testDrive) {
          data.testDriveDone = true;
          data.testDriveDoneAt = soAt;
          acts.push({ type: "TEST_DRIVE_DONE", createdAt: soAt, user: byso });
        }

        if (stage === "FRESH") {
          data.soStatus = "FRESH";
          if (fromSo) data.soStatus = "FOLLOW_UP";
        }
        if (stage === "FOLLOW_UP" || (stage === "FRESH" && fromSo)) {
          const reason = pick(SO_FU);
          const r = pick(REMARKS);
          Object.assign(data, { soStatus: "FOLLOW_UP", soReason: reason, soRemarks: r, soNextFollowUpAt: followUpDate(), soLastActionAt: soAt });
          acts.push({ type: "SO_FOLLOW_UP", reason, remarks: r, nextFollowUpAt: data.soNextFollowUpAt as Date, createdAt: soAt, user: byso });
        }
        if (stage === "LOST") {
          const reason = pick(SO_LOST);
          const detail = reason === "Lost to Competition" ? pick(["Hyundai Creta", "Kia Seltos", "MG Hector"])
            : reason === "Lost to Co-dealer" ? pick(["Other Toyota dealer, Kochi", "Other Toyota dealer, Thrissur"]) : null;
          Object.assign(data, { soStatus: "LOST", soReason: reason, soDetail: detail, soRemarks: "Customer decided", soLastActionAt: soAt });
          acts.push({ type: "SO_LOST", reason, detail, remarks: "Customer decided", createdAt: soAt, user: byso });
        }
        if (stage === "BOOKED" || stage === "RETAILED") {
          const orderId = `ORD-${int(100000, 999999)}`;
          Object.assign(data, { soStatus: "BOOKED", orderId, bookedAt: soAt, soLastActionAt: soAt });
          acts.push({ type: "BOOKED", detail: `Order ID: ${orderId}`, createdAt: soAt, user: byso });
        }
        if (stage === "RETAILED") {
          const retailAt = new Date(Math.min(now, soAt.getTime() + int(3, 15) * DAY));
          const dn = `DN-${int(100000, 999999)}`;
          Object.assign(data, { soStatus: "RETAILED", dnNumber: dn, retailedAt: retailAt, soLastActionAt: retailAt });
          acts.push({ type: "RETAILED", detail: `DN Number: ${dn}`, createdAt: retailAt, user: byso });
        }
      }

      await prisma.lead.create({ data: { ...data, activities: { create: acts } } });
      made++;
    }
    process.stdout.write(`\r${made} leads created…`);
  }

  const demoUsers = await prisma.user.groupBy({ by: ["role"], where: { email: { endsWith: DEMO_EMAIL } }, _count: { _all: true } });
  console.log(`\nDemo data ready: ${made} leads across ${branches.length} branches.`);
  console.log("Lead stages:", stageCount);
  console.log("Demo users:", Object.fromEntries(demoUsers.map((u) => [u.role, u._count._all])));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
