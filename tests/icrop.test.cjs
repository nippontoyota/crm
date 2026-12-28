/* eslint-disable @typescript-eslint/no-require-imports -- Mock Next cache before loading the route handlers in this CommonJS test. */
// Run with node --import tsx --test tests/icrop.test.cjs on an isolated PostgreSQL database.
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("i-CROP claims and callbacks", async t => {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.ICROP_TEST_DATABASE, "isolated");
  process.env.ICROP_API_TOKEN = "worker";
  process.env.ICROP_WEBHOOK_TOKEN = "callback";
  t.mock.method(require("next/cache"), "revalidatePath", () => {});
  t.mock.method(require("next/cache"), "revalidateTag", () => {});
  const { prisma } = require("../src/lib/db.ts");
  const { enqueue } = require("../src/lib/icrop-jobs.ts");
  const next = require("../src/app/api/icrop/next/route.ts").POST;
  const hook = require("../src/app/api/icrop/webhook/route.ts").POST;
  const request = (key, body) => new Request("http://localhost", {
    method: "POST", headers: { authorization: "Bearer " + key }, body: JSON.stringify(body),
  });
  const claim = async () => (await next(request("worker"))).json();
  const callback = async body => (await hook(request("callback", body))).status;
  t.after(() => prisma.$disconnect());
  assert.equal(await prisma.icropLog.count({ where: { status: "QUEUED" } }), 0);
  const { id } = await prisma.lead.create({ data: {
    name: "Test Lead", source: "Test", phone: "0000000000", tradeIn: "Yes", tradeInModel: "*000065",
  } });
  t.after(() => prisma.lead.delete({ where: { id } }));
  assert.equal((await next(request("callback"))).status, 401);
  assert.equal((await hook(request("worker"))).status, 401);
  assert.equal(await callback({}), 400);
  const attempts = await Promise.all([enqueue(id, "test"), enqueue(id, "test")]);
  assert.equal(attempts.filter(Boolean).length, 1);
  const claimed = (await Promise.all([claim(), claim()])).filter(Boolean);
  assert.equal(claimed.length, 1);
  const [job] = claimed;
  assert.equal(job.tradeInModel, "*000065");
  assert.equal(job.demandCode, "2_1");
  const failure = { jobId: job.jobId, leadId: id, status: "FAILED", message: "Invalid model" };
  assert.equal(await callback({ ...failure, leadId: id + 1 }), 404);
  assert.equal(await callback(failure), 200);
  assert.equal(await callback(failure), 200);
  assert.equal(await enqueue(id, "test"), true);
  const second = await claim();
  assert.equal(await callback({ ...failure, status: "SUCCESS" }), 409);
  const success = { jobId: second.jobId, leadId: id, status: "SUCCESS", reference: "TEST" };
  assert.equal(await callback(success), 200);
  assert.equal(await callback(success), 200);
  assert.equal(await claim(), null);
  const saved = await prisma.lead.findUniqueOrThrow({ where: { id }, include: { icropLogs: true } });
  assert.ok(saved.icropFilledAt);
  assert.equal(saved.icropLogs.length, 2);
});
