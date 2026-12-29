/* eslint-disable @typescript-eslint/no-require-imports -- Mock session and Next cache before loading server actions. */
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("flag ownership, required remarks, history and concurrent closure", async t => {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.FLAG_TEST_DATABASE, "isolated");
  const { prisma } = require("../src/lib/db.ts");
  const Module = require("node:module");
  let current;
  const load = Module._load;
  t.mock.method(Module, "_load", function (name, ...args) {
    if (name === "server-only") return {};
    if (name === "@/lib/auth") return { getCurrentUser: async () => current };
    if (name === "next/cache") return { revalidatePath() {} };
    return load.call(this, name, ...args);
  });
  const { saveFlag } = require("../src/app/(app)/leads/flag-actions.ts");
  const tag = crypto.randomUUID();
  const branch = await prisma.branch.create({ data: { name: tag } });
  const users = await Promise.all(["CAC","TEAM_LEADER","SALES_MANAGER","SALES_MANAGER","TEAM_LEADER"].map((role,i) =>
    prisma.user.create({ data: { role, email: tag+i+"@example.invalid", name: role+i, passwordHash: "-", branchId: i===3 ? null : branch.id } })));
  const [cac,tl,sm,other,otherTl] = users;
  const lead = await prisma.lead.create({ data: { name:"Sample", phone:"0000000000", source:"Test", cacId:cac.id, branchId:branch.id, teamLeaderId:tl.id } });
  t.after(async () => {
    await prisma.lead.delete({where:{id:lead.id}});
    await prisma.user.deleteMany({where:{id:{in:users.map(u=>u.id)}}});
    await prisma.branch.delete({where:{id:branch.id}});
    await prisma.$disconnect();
  });
  const act = (user, remark, id = null) => {
    current = user;
    const fd = new FormData();
    fd.set("remark", remark);
    return saveFlag(lead.id,id,undefined,fd);
  };
  const { getLeadDetail } = require("../src/lib/lead-detail.ts");
  assert.ok((await act(cac,"unqualified")).error);
  await prisma.lead.update({ where: { id: lead.id }, data: { status: "QUALIFIED", teamLeaderId: null } });
  assert.ok((await act(cac,"no team")).error);
  await prisma.lead.update({ where: { id: lead.id }, data: { teamLeaderId: tl.id } });
  await prisma.user.update({ where: { id: sm.id }, data: { isActive: false } });
  assert.ok((await act(cac,"inactive manager")).error);
  await prisma.user.update({ where: { id: sm.id }, data: { isActive: true } });
  assert.ok((await act(cac,"   ")).error);
  assert.ok((await act(tl,"test")).error);
  assert.ok((await act({...cac,id:"another"},"test")).error);
  assert.ok((await act(cac," Review ")).ok);
  assert.ok((await act(cac,"duplicate")).error);
  const {id} = await prisma.leadFlag.findUniqueOrThrow({where:{openLeadId:lead.id}});
  for (const user of [other,otherTl,tl,cac]) assert.ok((await act(user,"deny",id)).error);
  assert.ok((await act(sm,"  ",id)).error);
  const results = await Promise.all([act(sm,"resolved",id),act(sm,"resolved",id)]);
  assert.equal(results.filter(r=>r.ok).length,1);
  const closed = await prisma.leadFlag.findUniqueOrThrow({where:{id}});
  assert.equal(closed.remark,"Review");
  assert.equal(closed.resolution,"resolved");
  assert.ok(closed.closedAt);
  assert.equal((await getLeadDetail(lead.id,tl)).flags,undefined);
  const detail = await getLeadDetail(lead.id,cac);
  assert.equal(detail.flags[0].remark,"Review");
  assert.ok(detail.flags[0].closedAt);
  assert.equal(detail.flags[0].resolution,undefined);
  assert.equal((await getLeadDetail(lead.id,sm)).flags[0].resolution,"resolved");
  assert.ok((await act(cac,"Second review")).ok);
  assert.equal(await prisma.leadFlag.count({where:{leadId:lead.id}}),2);
});
