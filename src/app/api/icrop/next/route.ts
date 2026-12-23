import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkApiKey } from "@/lib/api-auth";
import { leadNo } from "@/lib/lead-options";

/**
 * Returns the oldest lead that's been queued for i-CROP (via the "Push to i-CROP" button)
 * and not yet filled, shaped for the local fill-customer.js automation script. Null if none
 * are queued.
 */
export async function GET(req: Request) {
  const auth = await checkApiKey(req);
  if (!auth.ok) return NextResponse.json({ error: auth.message }, { status: auth.status });

  const lead = await prisma.lead.findFirst({
    where: { icropPushRequestedAt: { not: null }, icropFilledAt: null },
    orderBy: { icropPushRequestedAt: "asc" },
    include: {
      geoState: { select: { icropValue: true, name: true } },
      geoDistrict: { select: { icropValue: true, name: true } },
      geoCity: { select: { icropValue: true, name: true } },
      geoLocation: { select: { icropValue: true, name: true } },
    },
  });
  if (!lead) return NextResponse.json(null);

  return NextResponse.json({
    id: lead.id,
    leadNo: leadNo(lead.id),
    title: lead.title,
    firstName: lead.firstName ?? lead.name.split(" ")[0],
    lastName: lead.lastName ?? (lead.name.split(" ").slice(1).join(" ") || null),
    mobile: lead.phone,
    customerCategory: lead.customerCategory,
    customerSubCategory1: lead.customerSubCategory1,
    organizationName: lead.organizationName,
    address1: lead.address1,
    address2: lead.address2,
    address3: lead.address3,
    state: lead.geoState,
    district: lead.geoDistrict,
    city: lead.geoCity,
    location: lead.geoLocation,
    tradeIn: lead.tradeIn,
    tradeInMake: lead.tradeInMake,
    tradeInModel: lead.tradeInModel,
    tradeInYear: lead.tradeInYear,
    tradeInKm: lead.tradeInKm,
    lastRemarks: lead.lastRemarks,
  });
}
