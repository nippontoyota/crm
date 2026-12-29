/* eslint-disable @typescript-eslint/no-require-imports -- Load the application with the isolated test database. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { pageSlices } = require("../src/lib/team-lead-order.ts");

test("priority pages return each lead once", () => {
  for (const counts of [[0,0,0,0], [20,20,20,20], [18,1,0,42], [0,25,6,1]]) {
    const groups = counts.map((count,i) => Array.from({length:count}, (_,j) => i+"-"+j));
    const all = groups.flat();
    for (let offset = 0; offset <= all.length + 20; offset += 20) {
      const rows = pageSlices(counts,offset,20).flatMap(({index,skip,take}) => groups[index].slice(skip,skip+take));
      assert.deepEqual(rows, all.slice(offset,offset+20));
    }
  }
});

test("SO dashboard totals respect officer and IST date ranges", async t => {
  assert.equal(new URL(process.env.DATABASE_URL).hostname, "localhost");
  assert.equal(process.env.COUNTS_TEST_DATABASE, "isolated");
  const { prisma } = require("../src/lib/db.ts");
  const { salesCounts } = require("../src/lib/lead-counts.ts");
  const { fromDateInput } = require("../src/lib/dates.ts");
  const id = crypto.randomUUID();
  await prisma.user.create({data:{id, email:id+"@example.invalid", passwordHash:"-", role:"SALES_OFFICER", name:"Test"}});
  t.after(async () => {
    await prisma.lead.deleteMany({where:{salesOfficerId:id}});
    await prisma.user.delete({where:{id}});
    await prisma.$disconnect();
  });
  const day = "2026-12-24";
  const today = fromDateInput(day);
  const yesterday = new Date(today.getTime()-1);
  const range = {from:day,to:day};
  await prisma.lead.createMany({data:[
    {soStatus:"FRESH", soAssignedAt:yesterday},
    {soStatus:"FOLLOW_UP",soNextFollowUpAt:today},
    {soStatus:"FOLLOW_UP",soNextFollowUpAt:yesterday},
    {soStatus:"FOLLOW_UP",soNextFollowUpAt:fromDateInput("2026-12-25")},
    {soStatus:"BOOKED",bookedAt:today},
    {soStatus:"RETAILED",bookedAt:yesterday,retailedAt:yesterday},
    {soStatus:"LOST"},
  ].map(row => ({name:"Sample",phone:"0000000000",source:"Test",salesOfficerId:id,soAssignedAt:today,...row}))});
  assert.deepEqual(await salesCounts(id,day,range,range,range), {
    total:7,fresh:1,followUp:3,dueToday:1,overdue:1,booked:1,bookedMonth:2,retailed:1, retailedMonth:1,
    lost:1,allInRange:6,bookedInRange:1,retailedInRange:0,
  });
  assert.equal((await salesCounts(id,day,{from:"",to:""},range,range)).allInRange,7);
  assert.equal((await salesCounts("different-officer",day,range,range,range)).total,0);
});

test("CAC status trend buckets by IST day and month with zero-filled ranges", () => {
  const { buildStatusTrend } = require("../src/lib/lead-counts.ts");
  const day = "2026-12-10";
  const now = new Date("2026-12-10T10:00:00+05:30");
  const midnightIST = new Date("2026-11-30T18:30:00Z"); // 2026-12-01 00:00 IST
  const beforeMidnightIST = new Date("2026-11-30T18:29:59Z"); // 2026-11-30 23:59:59 IST
  const laterToday = new Date("2026-12-10T11:00:00+05:30"); // after now
  const result = buildStatusTrend([
    { leadId: 1, type: "PENDING", createdAt: midnightIST },
    { leadId: 1, type: "QUALIFIED", createdAt: midnightIST },
    { leadId: 1, type: "PENDING", createdAt: new Date("2026-11-30T19:00:00Z") },
    { leadId: 2, type: "LOST", createdAt: beforeMidnightIST },
    { leadId: 3, type: "QUALIFIED", createdAt: laterToday },
  ], day, now);

  assert.equal(result.daily.length, 10);
  assert.equal(result.daily[0].key, "2026-12-01");
  assert.equal(result.daily[9].key, "2026-12-10");
  assert.equal(result.daily[0].pending, 2);
  assert.equal(result.daily[0].qualified, 1);
  assert.deepEqual(result.daily[0].leads.pending, [1]);
  assert.equal(result.daily[9].qualified, 0);
  assert.equal(result.daily[0].lost, 0);

  assert.equal(result.monthly.length, 12);
  assert.equal(result.monthly[0].key, "2026-01");
  assert.equal(result.monthly[11].key, "2026-12");
  assert.equal(result.monthly[10].key, "2026-11");
  assert.equal(result.monthly[10].lost, 1);
  assert.equal(result.monthly[11].pending, 2);
  assert.equal(result.monthly[11].qualified, 1);
});
