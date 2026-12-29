import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Cities/towns for a given district, for the Qualified form's cascading address fields. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const districtId = req.nextUrl.searchParams.get("districtId");
  if (!districtId) return NextResponse.json({ error: "Missing districtId" }, { status: 400 });

  const cities = await prisma.geoCity.findMany({
    where: { districtId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json(cities);
}
