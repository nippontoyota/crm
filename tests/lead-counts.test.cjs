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
