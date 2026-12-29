import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ContactsPanel } from "./contacts-panel";
import { leadNo } from "@/lib/lead-options";

export default async function ContactsPage() {
  const user = await requireRole("SALES_OFFICER");
  const [models, contacts] = await Promise.all([
    prisma.carModel.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.contact.findMany({
      where: { salesOfficerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true, name: true, phone: true, address: true, pincode: true, createdAt: true,
        convertedLeadId: true, convertedAt: true,
        model: { select: { name: true } },
      },
    }),
  ]);
  const items = contacts.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    address: c.address,
    pincode: c.pincode,
    modelName: c.model?.name ?? null,
    createdAt: c.createdAt.toISOString(),
    convertedAt: c.convertedAt?.toISOString() ?? null,
    convertedLeadId: c.convertedLeadId,
    convertedLeadNo: c.convertedLeadId ? leadNo(c.convertedLeadId) : null,
  }));
  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Contacts</h1>
          <p className="mt-1 text-sm text-slate-500">
            Quick-save a prospect. Convert to an enquiry when they&apos;re ready — it will land in your{" "}
            <Link href="/dashboard?view=fresh" className="text-brand-700 underline">Fresh Leads</Link>.
          </p>
        </div>
      </div>
      <ContactsPanel models={models} contacts={items} />
    </div>
  );
}
