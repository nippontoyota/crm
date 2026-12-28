import { test } from "node:test";
import assert from "node:assert/strict";
import dbRead from "../src/lib/db-read.ts";

const { readWithRetry, isConnectionFailure } = dbRead;
test("uncoded Prisma initialization failure recovers on a fresh read", async () => {
  let attempts = 0;
  const user = await readWithRetry(async () => {
    if (++attempts === 1) throw Object.assign(new Error("Can't reach database server at test"), { name: "PrismaClientInitializationError" });
    return "ok";
  });
  assert.equal(user, "ok");
  assert.equal(attempts, 2);
});

test("persistent outage stops after one retry", async () => {
  const failure = Object.assign(new Error(), { errorCode: "P1001" });
  let attempts = 0;
  await assert.rejects(readWithRetry(async () => { attempts++; throw failure; }), failure);
  assert.equal(attempts, 2);
  assert.ok(isConnectionFailure(Object.assign(new Error(), { code: "P1017" })));
});

test("invalid credentials are never retried", async () => {
  let attempts = 0;
  const failure = Object.assign(new Error(), { errorCode: "P1000" });
  await assert.rejects(readWithRetry(async () => { attempts++; throw failure; }), failure);
  assert.equal(attempts, 1);
});
