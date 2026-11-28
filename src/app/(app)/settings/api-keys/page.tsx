import { headers } from "next/headers";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { PageHeader, EmptyState } from "@/components/page-header";
import { CreateKeyButton, RevokeKeyButton } from "./keys-client";

export default async function ApiKeysPage() {
  await requireRole("ADMIN");
  const keys = await prisma.apiKey.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }] });
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  return (
    <div>
      <PageHeader
        crumb="Admin / Settings"
        title="Lead API Keys"
        description="Give each lead source (Meta, CarWale, CarDekho…) its own key. Leads they send are shared to CAC by round robin."
        actions={<CreateKeyButton />}
      />

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full whitespace-nowrap text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Key</th>
              <th className="px-4 py-3">Last used</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {keys.map((k) => (
              <tr key={k.id} className={k.isActive ? "" : "text-slate-400"}>
                <td className="px-4 py-3 font-medium">{k.name}</td>
                <td className="px-4 py-3">{k.source}</td>
                <td className="px-4 py-3 font-mono text-xs">{k.prefix}…</td>
                <td className="px-4 py-3">{k.lastUsedAt ? formatDateTime(k.lastUsedAt) : "Never"}</td>
                <td className="px-4 py-3">{k.isActive ? <span className="text-emerald-700">Active</span> : "Revoked"}</td>
                <td className="px-4 py-3 text-right">{k.isActive && <RevokeKeyButton id={k.id} name={k.name} />}</td>
              </tr>
            ))}
            {keys.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <EmptyState title="No API keys yet" description="Create a key for each source that will send leads." />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="card mt-6 p-6">
        <h2 className="font-semibold">How a source sends a lead</h2>
        <p className="mt-1 text-sm text-slate-500">
          Send a <code className="rounded bg-slate-100 px-1">POST</code> request with the key in the{" "}
          <code className="rounded bg-slate-100 px-1">x-api-key</code> header. Only <b>name</b> and <b>phone</b> are required.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{`POST ${origin}/api/leads
x-api-key: <your key>
Content-Type: application/json

{
  "name": "Arjun Menon",
  "phone": "+91 98470 12345",
  "email": "arjun@example.com",
  "city": "Kochi",
  "model": "Model name as configured",
  "campaign": "Diwali offer",
  "sourceRef": "id in the source system",
  "note": "Any message from the customer"
}

→ 201 { "id": 123, "leadNo": "L-00123", "assignedTo": "CAC name", "duplicateOf": null }`}</pre>
      </div>
    </div>
  );
}
