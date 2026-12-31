import { test } from "node:test";
import assert from "node:assert/strict";
import payloadModule from "../src/lib/icrop-payload.ts";

const { buildBatchPayload } = payloadModule;

const baseLead = (overrides = {}) => ({
  id: 1,
  name: "Test Person",
  phone: "9000000000",
  customerCategory: "Individual",
  customerSubCategory1: null,
  organizationName: null,
  firstName: "Test",
  lastName: "Person",
  title: "Mr.",
  address1: "Addr 1",
  address2: null,
  address3: null,
  tradeIn: "Yes",
  tradeInMake: "10",
  tradeInModel: "*000065",
  tradeInYear: 2020,
  tradeInKm: 15000,
  tradeInOwnership: "1",
  icropMemo: "memo",
  icropCategory: "1",
  icropSource: "107",
  icropSubSource: "1",
  icropContact: "33",
  icropNext: "42",
  branch: { id: "b1", name: "Branch One" },
  model: { name: "Model X" },
  variant: { name: "Variant Y" },
  salesOfficer: {
    id: "so1", name: "Officer One", icropId: "LOGIN1", icropPassword: "PASS1",
    branch: { id: "b1", name: "Branch One" },
  },
  geoState: { icropValue: "21", name: "Kerala" },
  geoDistrict: { icropValue: "101", name: "Thrissur" },
  geoCity: { icropValue: "1001", name: "Thrissur" },
  geoLocation: { icropValue: "10001", name: "Thrissur" },
  ...overrides,
});

test("buildBatchPayload groups leads by Sales Officer and emits SO credentials once per group", () => {
  const t1 = new Date("2026-12-31T10:00:00.000Z");
  const t2 = new Date("2026-12-31T10:00:01.000Z");
  const soB = { id: "so2", name: "Officer Two", icropId: "LOGIN2", icropPassword: "PASS2", branch: { id: "b2", name: "Branch Two" } };

  const payload = buildBatchPayload({
    jobId: "batch-123",
    timestamp: t1,
    items: [
      { jobId: "log-a2", queuedAt: t2, lead: baseLead({ id: 2 }) },
      { jobId: "log-b1", queuedAt: t1, lead: baseLead({ id: 3, salesOfficer: soB, branch: { id: "b2", name: "Branch Two" } }) },
      { jobId: "log-a1", queuedAt: t1, lead: baseLead({ id: 1 }) },
    ],
  });

  assert.equal(payload.jobId, "batch-123");
  assert.equal(payload.date, "2026-12-31");
  assert.equal(payload.timestamp, "2026-12-31T10:00:00.000Z");
  assert.equal(payload.groups.length, 2);

  const [g1, g2] = payload.groups;
  assert.equal(g1.so_id, "so1");
  assert.equal(g1.branch_id, "b1");
  assert.equal(g1.icrop_login_id, "LOGIN1");
  assert.equal(g1.icrop_login_password, "PASS1");
  assert.deepEqual(g1.leads.map(l => l.jobId), ["log-a1", "log-a2"]);

  assert.equal(g2.so_id, "so2");
  assert.equal(g2.branch_id, "b2");
  assert.equal(g2.icrop_login_id, "LOGIN2");

  const lead = g1.leads[0];
  assert.equal(lead.leadId, 1);
  assert.equal(lead.icropStatus, "21");
  assert.equal(lead.state.icropValue, "21");
  assert.equal(lead.district.icropValue, "101");
  assert.equal(lead.demandCode, "2_1");
  assert.equal(lead.demandStructure, "Replacement");
  assert.equal(lead.middleName, null);
  assert.equal(lead.gender, null);
});

test("buildBatchPayload demand codes and trade-in mapping", () => {
  const now = new Date("2026-12-31T00:00:00.000Z");
  const cases = [
    ["First Time", "0_0", "First Time"],
    ["Additional", "1_0", "Additional"],
    ["Yes", "2_1", "Replacement"],
    [null, null, null],
  ];
  for (const [tradeIn, code, structure] of cases) {
    const p = buildBatchPayload({ jobId: "b", timestamp: now, items: [{ jobId: "l", queuedAt: now, lead: baseLead({ tradeIn }) }] });
    assert.equal(p.groups[0].leads[0].demandCode, code);
    assert.equal(p.groups[0].leads[0].demandStructure, structure);
  }
});
