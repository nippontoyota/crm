import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Locations for a given city/town, for the Qualified form's cascading address fields. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const cityId = req.nextUrl.searchParams.get("cityId");
  if (!cityId) return NextResponse.json({ error: "Missing cityId" }, { status: 400 });

  const locations = await prisma.geoLocation.findMany({
    where: { cityId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json(locations);
}
