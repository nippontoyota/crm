/* eslint-disable @typescript-eslint/no-require-imports -- Isolate Next server imports for the database test. */
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("joined lead details preserve data, access scope and fresh reads", async t => {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.DETAIL_TEST_DATABASE, "isolated");
  const { PrismaClient } = require("@prisma/client");
  const db = new PrismaClient({ log: [{ emit: "event", level: "query" }] });
  let queries = 0;
  db.$on("query", () => queries++);
  const Module = require("node:module");
  const load = Module._load;
  t.mock.method(Module, "_load", function (name, ...args) {
    if (name === "server-only") return {};
    if (name === "./db" && args[0]?.filename.endsWith("/lead-detail.ts")) return { prisma: db };
    return load.call(this, name, ...args);
  });
  const { getLeadDetail, assignmentNames } = require("../src/lib/lead-detail.ts");
  const key = crypto.randomUUID();
  const users = await Promise.all(["CAC","SALES_OFFICER"].map(role => db.user.create({
    data: { name: role, email: role+key+"@example.invalid", passwordHash: "-", role },
  })));
  const [cac,so] = users;
  const lead = await db.lead.create({data:{
    name:"Sample",phone:"0000000000",source:"Test",cacId:cac.id,salesOfficerId:so.id,createdById:cac.id,
    activities:{create:{type:"ASSIGNED",reason:so.id,userId:cac.id}},
  }});
  await db.leadFlag.create({data:{leadId:lead.id,openLeadId:lead.id,remark:"Review",openedById:cac.id,openedByName:cac.name}});
  t.after(async () => {
    await db.lead.delete({where:{id:lead.id}});
    await db.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
    await db.$disconnect();
  });
  const name = {select:{name:true}};
  queries = 0;
  const baseline = await db.lead.findFirst({where:{id:lead.id,salesOfficerId:so.id},relationLoadStrategy:"query",
    include:{cac:name,salesOfficer:name,teamLeader:name,branch:name,createdBy:name,model:name,variant:name,
      upload:{select:{fileName:true}},icropLogs:true,activities:{include:{user:name}}}});
  await db.user.findMany({where:{id:{in:baseline.activities.map(a=>a.reason)}},select:{name:true,id:true}});
  const previous = queries;
  queries = 0;
  const result = await getLeadDetail(lead.id,so);
  assert.equal(result.flags,undefined);
  assert.equal(result.activities[0].user.name,cac.name);
  assert.equal((await assignmentNames(result)).get(so.id),so.name);
  console.log({previous,joined:queries});
  assert.equal(queries,1);
  assert.equal((await getLeadDetail(lead.id,cac)).flags.length,1);
  await db.lead.update({where:{id:lead.id},data:{testDriveDone:true}});
  assert.equal((await getLeadDetail(lead.id,so)).testDriveDone,true);
  await db.lead.update({where:{id:lead.id},data:{salesOfficerId:null}});
  assert.equal(await getLeadDetail(lead.id,so),null);
});
