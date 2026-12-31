/* eslint-disable @typescript-eslint/no-require-imports -- Mock Next cache before loading the route handlers in this CommonJS test. */
// Run with node --import tsx --test tests/icrop.test.cjs on an isolated PostgreSQL database.
const { test } = require("node:test");
const assert = require("node:assert/strict");

function setup(t) {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.ICROP_TEST_DATABASE, "isolated");
  process.env.ICROP_API_TOKEN = "worker";
  process.env.ICROP_WEBHOOK_TOKEN = "callback";
  t.mock.method(require("next/cache"), "revalidatePath", () => {});
  t.mock.method(require("next/cache"), "revalidateTag", () => {});
  const { prisma } = require("../src/lib/db.ts");
  const next = require("../src/app/api/icrop/next/route.ts").POST;
  const hook = require("../src/app/api/icrop/webhook/route.ts").POST;
  const request = (key, body) => new Request("http://localhost", {
    method: "POST", headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const claim = async () => (await next(request("worker"))).json();
  const callback = async body => (await hook(request("callback", body))).status;
  t.after(() => prisma.$disconnect());
  return { prisma, claim, callback, next, request };
}

test("i-CROP claims and callbacks", async t => {
  const { prisma, claim, callback, next, request } = setup(t);
  const { enqueue } = require("../src/lib/icrop-jobs.ts");
  assert.equal(await prisma.icropLog.count({ where: { status: "QUEUED" } }), 0);
  const { id } = await prisma.lead.create({ data: {
    name: "Test Lead", source: "Test", phone: "0000000000", tradeIn: "Yes", tradeInModel: "*000065",
  } });
  t.after(() => prisma.lead.delete({ where: { id } }));
  assert.equal((await next(request("callback"))).status, 401);
  assert.equal((await next(new Request("http://localhost", { method: "POST" }))).status, 401);

  const batchIds = [];
  t.after(() => prisma.icropBatch.deleteMany({ where: { id: { in: batchIds } } }));

  assert.equal(await callback({}), 400);
  const attempts = await Promise.all([enqueue(id, "test"), enqueue(id, "test")]);
  assert.equal(attempts.filter(Boolean).length, 1);
  const claimed = (await Promise.all([claim(), claim()])).filter(Boolean);
  assert.equal(claimed.length, 1);
  const batch = claimed[0];
  batchIds.push(batch.jobId);
  assert.ok(batch.date && batch.timestamp);
  assert.equal(batch.groups.length, 1);
  assert.equal(batch.groups[0].leads.length, 1);
  const job = batch.groups[0].leads[0];
  assert.equal(job.leadId, id);
  assert.notEqual(job.jobId, batch.jobId);
  assert.equal(job.tradeInModel, "*000065");
  assert.equal(job.demandCode, "2_1");
  assert.equal(job.icropStatus, "21");
  const failure = { jobId: job.jobId, leadId: id, status: "FAILED", message: "Invalid model" };
  assert.equal(await callback({ ...failure, leadId: id + 1 }), 404);
  assert.equal(await callback(failure), 200);
  assert.equal(await callback(failure), 200);
  assert.equal(await enqueue(id, "test"), true);
  const secondBatch = await claim();
  batchIds.push(secondBatch.jobId);
  const second = secondBatch.groups[0].leads[0];
  assert.equal(await callback({ ...failure, status: "SUCCESS" }), 409);
  const success = { jobId: second.jobId, leadId: id, status: "SUCCESS", reference: "TEST" };
  assert.equal(await callback(success), 200);
  assert.equal(await callback(success), 200);
  assert.equal(await claim(), null);
  const saved = await prisma.lead.findUniqueOrThrow({ where: { id }, include: { icropLogs: true } });
  assert.ok(saved.icropFilledAt);
  assert.equal(saved.icropLogs.length, 2);
});

test("i-CROP batch groups by SO and reports per-lead partial results", async t => {
  const { prisma, claim, callback } = setup(t);
  const { enqueueBatch } = require("../src/lib/icrop-jobs.ts");
  assert.equal(await prisma.icropLog.count({ where: { status: "QUEUED" } }), 0);

  const stamp = Date.now();
  const branch = await prisma.branch.create({ data: { name: `Test Branch ${stamp}` } });
  const soA = await prisma.user.create({ data: {
    name: `SO Alpha ${stamp}`, email: `so-a-${stamp}@test.local`, passwordHash: "x",
    role: "SALES_OFFICER", branchId: branch.id, icropId: "SO_A_LOGIN", icropPassword: "SO_A_PASS",
  } });
  const soB = await prisma.user.create({ data: {
    name: `SO Beta ${stamp}`, email: `so-b-${stamp}@test.local`, passwordHash: "x",
    role: "SALES_OFFICER", branchId: branch.id, icropId: "SO_B_LOGIN", icropPassword: "SO_B_PASS",
  } });

  const leadData = (name, soId) => ({
    name, source: "Test", phone: "9000000000", status: "QUALIFIED", salesOfficerId: soId, branchId: branch.id,
    tradeIn: "First Time", firstName: name, lastName: "Person",
  });
  const leadA1 = await prisma.lead.create({ data: leadData("A1", soA.id) });
  const leadA2 = await prisma.lead.create({ data: leadData("A2", soA.id) });
  const leadB1 = await prisma.lead.create({ data: leadData("B1", soB.id) });
  const leadIds = [leadA1.id, leadA2.id, leadB1.id];

  t.after(async () => {
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.icropBatch.deleteMany({ where: { requestedById: "batch-test" } });
    await prisma.user.deleteMany({ where: { id: { in: [soA.id, soB.id] } } });
    await prisma.branch.delete({ where: { id: branch.id } });
  });

  const queued = await enqueueBatch(leadIds, "batch-test");
  assert.ok(queued.batchId);
  assert.equal(queued.enqueued.length, 3);

  // Concurrent claims must not hand the same batch to two workers.
  const results = await Promise.all([claim(), claim()]);
  const batches = results.filter(Boolean);
  assert.equal(batches.length, 1);
  const batch = batches[0];
  assert.equal(batch.jobId, queued.batchId);
  assert.equal(batch.groups.length, 2);

  const groupA = batch.groups.find(g => g.so_id === soA.id);
  const groupB = batch.groups.find(g => g.so_id === soB.id);
  assert.equal(groupA.branch_id, branch.id);
  assert.equal(groupA.icrop_login_id, "SO_A_LOGIN");
  assert.equal(groupA.icrop_login_password, "SO_A_PASS");
  assert.deepEqual(groupA.leads.map(l => l.leadId).sort(), [leadA1.id, leadA2.id].sort());
  assert.equal(groupB.icrop_login_id, "SO_B_LOGIN");
  assert.equal(groupB.leads.length, 1);
  assert.equal(groupB.leads[0].leadId, leadB1.id);
  assert.equal(groupB.leads[0].demandCode, "0_0");
  assert.equal(groupB.leads[0].demandStructure, "First Time");
  assert.equal(groupB.leads[0].icropStatus, "21");
  assert.equal(groupB.leads[0].middleName, null);
  assert.equal(groupB.leads[0].gender, null);
  for (const l of [...groupA.leads, ...groupB.leads]) {
    assert.ok(l.jobId && l.jobId !== batch.jobId);
  }

  // Partial per-lead reporting: A1 and B1 succeed, A2 fails.
  assert.equal(await callback({ jobId: groupA.leads[0].jobId, leadId: groupA.leads[0].leadId, status: "SUCCESS", reference: "REF-A1" }), 200);
  assert.equal(await callback({ jobId: groupB.leads[0].jobId, leadId: leadB1.id, status: "SUCCESS", reference: "REF-B1" }), 200);
  assert.equal(await callback({ jobId: groupA.leads[1].jobId, leadId: groupA.leads[1].leadId, status: "FAILED", message: "Bad pincode" }), 200);

  const savedA1 = await prisma.lead.findUniqueOrThrow({ where: { id: groupA.leads[0].leadId } });
  const savedA2 = await prisma.lead.findUniqueOrThrow({ where: { id: groupA.leads[1].leadId } });
  assert.ok(savedA1.icropFilledAt);
  assert.equal(savedA2.icropFilledAt, null);
  assert.equal(await claim(), null);
});

test("upload-batch route creates one multi-SO batch, skips ineligible leads, legacy rows still claimable", async t => {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.ICROP_TEST_DATABASE, "isolated");
  process.env.ICROP_API_TOKEN = "worker";
  process.env.ICROP_WEBHOOK_TOKEN = "callback";
  t.mock.method(require("next/cache"), "revalidatePath", () => {});
  t.mock.method(require("next/cache"), "revalidateTag", () => {});
  const Module = require("node:module");
  const load = Module._load;
  const stamp = Date.now();

  const { prisma } = require("../src/lib/db.ts");
  const admin = await prisma.user.create({ data: {
    name: `Admin ${stamp}`, email: `admin-${stamp}@test.local`, passwordHash: "x", role: "ADMIN",
  } });
  t.mock.method(Module, "_load", function(name, ...args) {
    if (name === "server-only") return {};
    if (name === "@/lib/auth") return { assertRole: async (...roles) => {
      assert.ok(roles.includes("ADMIN"));
      return { id: admin.id, role: "ADMIN" };
    } };
    return load.call(this, name, ...args);
  });

  const { POST: uploadBatch } = require("../src/app/api/icrop/upload-batch/route.ts");
  const { POST: nextRoute } = require("../src/app/api/icrop/next/route.ts");
  const nextClaim = async () => (await nextRoute(new Request("http://localhost", {
    method: "POST", headers: { authorization: "Bearer worker" },
  }))).json();

  assert.equal(await prisma.icropLog.count({ where: { status: "QUEUED" } }), 0);

  const branch = await prisma.branch.create({ data: { name: `Route Branch ${stamp}` } });
  const so1 = await prisma.user.create({ data: {
    name: `Route SO1 ${stamp}`, email: `rso1-${stamp}@test.local`, passwordHash: "x",
    role: "SALES_OFFICER", branchId: branch.id, icropId: "R_LOGIN1", icropPassword: "R_PASS1",
  } });
  const so2 = await prisma.user.create({ data: {
    name: `Route SO2 ${stamp}`, email: `rso2-${stamp}@test.local`, passwordHash: "x",
    role: "SALES_OFFICER", branchId: branch.id, icropId: "R_LOGIN2", icropPassword: "R_PASS2",
  } });
  const soNoCreds = await prisma.user.create({ data: {
    name: `Route SO3 ${stamp}`, email: `rso3-${stamp}@test.local`, passwordHash: "x",
    role: "SALES_OFFICER", branchId: branch.id,
  } });

  const mk = (suffix, extra) => prisma.lead.create({ data: {
    name: `L${suffix}-${stamp}`, source: "Test", phone: "9111111111", branchId: branch.id, ...extra,
  } });
  const l1 = await mk("1", { status: "QUALIFIED", salesOfficerId: so1.id });
  const l2 = await mk("2", { status: "PENDING", salesOfficerId: so1.id });
  const l3 = await mk("3", { status: "QUALIFIED", salesOfficerId: so2.id });
  const l4NoSo = await mk("4", { status: "QUALIFIED", salesOfficerId: null });
  const l5NoCreds = await mk("5", { status: "QUALIFIED", salesOfficerId: soNoCreds.id });
  const l6Fresh = await mk("6", { status: "FRESH", salesOfficerId: so1.id });
  const leadIds = [l1, l2, l3, l4NoSo, l5NoCreds, l6Fresh].map(l => l.id);

  t.after(async () => {
    await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    await prisma.icropBatch.deleteMany({ where: { requestedById: admin.id } });
    await prisma.user.deleteMany({ where: { id: { in: [so1.id, so2.id, soNoCreds.id, admin.id] } } });
    await prisma.branch.delete({ where: { id: branch.id } });
    await prisma.$disconnect();
  });

  // Legacy pre-batch queued row for an otherwise ineligible lead — must still claim via fallback after real batches.
  const legacyLog = await prisma.icropLog.create({ data: { leadId: l4NoSo.id, activeLeadId: l4NoSo.id, status: "QUEUED" } });

  const res = await uploadBatch(new Request("http://localhost", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ leadIds }),
  }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(body.batchId);
  assert.equal(body.succeeded, 3);
  assert.equal(body.failed, 3);
  const okIds = body.results.filter(r => r.success).map(r => r.leadId).sort();
  assert.deepEqual(okIds, [l1.id, l2.id, l3.id].sort());
  for (const r of body.results.filter(r => r.success)) {
    assert.equal(r.enqueued, true);
    assert.ok(r.jobId);
  }
  const dbLogs = await prisma.icropLog.findMany({ where: { batchId: body.batchId } });
  assert.equal(dbLogs.length, 3);

  // First claim returns the real batch (not legacy rows).
  const first = await nextClaim();
  assert.equal(first.jobId, body.batchId);
  assert.equal(first.groups.length, 2);
  assert.equal(first.groups.flatMap(g => g.leads).length, 3);

  // Second claim falls back to the legacy non-batch row in the same envelope.
  const legacyBatch = await nextClaim();
  assert.ok(legacyBatch.jobId);
  assert.notEqual(legacyBatch.jobId, body.batchId);
  const legacyLeads = legacyBatch.groups.flatMap(g => g.leads);
  assert.equal(legacyLeads.length, 1);
  assert.equal(legacyLeads[0].jobId, legacyLog.id);
  assert.equal(legacyLeads[0].leadId, l4NoSo.id);

  assert.equal(await nextClaim(), null);
});
