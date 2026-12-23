import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/** Districts for a given state, for the Qualified form's cascading address fields. */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const stateId = req.nextUrl.searchParams.get("stateId");
  if (!stateId) return NextResponse.json({ error: "Missing stateId" }, { status: 400 });

  const districts = await prisma.geoDistrict.findMany({
    where: { stateId },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json(districts);
}
