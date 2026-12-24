/* eslint-disable @typescript-eslint/no-require-imports -- Mock server dependencies before loading the page. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const Module = require("node:module");
const { renderToStaticMarkup } = require("react-dom/server");

test("manager flag tabs group by IST opening or closing day, oldest first", async t => {
  global.React = require("react");
  t.after(() => { delete global.React; });
  const manager = { id: "sm", role: "SALES_MANAGER" };
  const load = Module._load;
  let closed = false;
  const leadFlag = {
    count: async () => 3,
    findMany: async ({ where, orderBy }) => {
      assert.equal(where.lead.branch.users.some.id, manager.id);
      assert.deepEqual(where.closedAt, closed ? { not: null } : null);
      assert.deepEqual(orderBy[0], closed ? { closedAt: "asc" } : { openedAt: "asc" });
      return ["18:29", "18:30"].map((time, i) => {
        const date = new Date("2026-12-23T" + time + ":00Z");
        return { id: String(i), leadId: i+1, lead: { name: "Customer" }, openedByName: "CAC",
          openedAt: closed ? new Date("2026-12-20") : date, closedAt: closed ? date : null,
          remark: "issue" + i, resolution: "fixed" + i, closedByName: "Manager" };
      });
    },
  };
  t.mock.method(Module, "_load", function(name, ...args) {
    if (name === "server-only") return {};
    if (name === "@/lib/auth") return { requireRole: async role => {
      assert.equal(role, manager.role);
      return manager;
    } };
    if (name === "@/lib/db") return { prisma: { leadFlag } };
    return load.call(this, name, ...args);
  });
  const page = require("../src/app/(app)/flags/page.tsx").default;
  for (closed of [false, true]) {
    const html = renderToStaticMarkup(await page({ searchParams: Promise.resolve({ tab: closed ? "closed" : "open" }) }));
    const text = html.replace(/<[^>]*>/g, "");
    assert.ok(text.includes(closed ? "Open3Closed2" : "Open2Closed3"));
    assert.match(text, /23 Dec 2026.*issue0.*24 Dec 2026.*issue1/);
    assert.equal(text.includes("fixed0"), closed);
    assert.equal(text.includes("Close flag"), !closed);
  }
});
