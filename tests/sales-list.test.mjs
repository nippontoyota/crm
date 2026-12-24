import test from "node:test";
import assert from "node:assert/strict";
import sales from "../src/lib/sales-list.ts";

const day = "2026-12-24";
const today = new Date("2026-12-23T18:30:00Z");
const earlier = new Date("2026-11-30T18:29:59Z");
function lead(id, fields = {}) {
  return {
    id, name: "Sample " + id, phone: "1234567890", source: "Website", leadCategory: "Hot",
    soStatus: "FRESH", soAssignedAt: today, createdAt: today, duplicateOfId: null, ...fields,
  };
}
const leads = [
  lead(1, { icropFilledAt: today, testDriveDone: true }),
  lead(2, { testDriveDone: true }),
  lead(3, { soStatus: "FOLLOW_UP", soNextFollowUpAt: today, source: "Meta" }),
  lead(4),
  lead(5, { soAssignedAt: earlier, soStatus: "FOLLOW_UP", soNextFollowUpAt: earlier }),
];
const list = (params, data = leads) => sales.filterSales(data, "Test", day, { view: "all", ...params });
const ids = params => list(params).rows.map(row => row.id);

test("SO priority and filter combinations match the table", () => {
  assert.deepEqual(ids({}), [4,2,1,3]);
  assert.deepEqual(ids({ from: "", to: "" }), [4,2,1,3,5]);
  assert.deepEqual(ids({ view: "fresh" }), [4,2,1]);
  assert.deepEqual(ids({ q: "L-00003", source: "Meta", category: "Hot", status: "FOLLOW_UP" }), [3]);
  assert.deepEqual(ids({ q: "7890", category: "Cold" }), []);
  assert.deepEqual(ids({ view: "followups" }), [5,3]);
  assert.deepEqual(ids({ view: "followups", due: "today" }), [3]);
  assert.deepEqual(ids({ view: "followups", due: "overdue" }), [5]);
});

test("SO date filters include the whole IST day and keep the other tab counts", () => {
  const data = [
    lead(1, { soStatus: "BOOKED", bookedAt: new Date("2026-12-24T18:29:59Z") }),
    lead(2, { soStatus: "BOOKED", bookedAt: new Date("2026-12-24T18:30:00Z") }),
  ];
  const result = list({ view: "booked", from: day, to: day }, data);
  assert.equal(result.total, 1);
  assert.equal(result.counts.bookedInRange, 1);
  assert.equal(result.counts.allInRange, 2);
});

test("local pages keep all leads in priority order", () => {
  const data = Array.from({ length: 41 }, (_, i) => lead(i + 1));
  const pages = ["1","2","3"].map(page => list({ page }, data).rows);
  assert.deepEqual(pages.map(rows => rows.length), [20,20,1]);
  assert.deepEqual(pages.flat().map(row => row.id), data.map(row => row.id).reverse());
});

test("Fresh leads sort by assignment date before other stages", () => {
  const data = [
    lead(90, { soAssignedAt: earlier }),
    lead(7, { testDriveDone: true }),
    lead(10, { soAssignedAt: null }),
    lead(100, { soStatus: "FOLLOW_UP" }),
    lead(8, { icropFilledAt: today }),
  ];
  const fresh = list({ view: "fresh" }, data);
  assert.deepEqual(fresh.rows.map(r => r.id), [8,7,90,10]);
  assert.equal(fresh.rows[3].date, "—");
  assert.deepEqual(list({ from: "", to: "" }, data).rows.map(r => r.id), [8,7,90,10,100]);
});
