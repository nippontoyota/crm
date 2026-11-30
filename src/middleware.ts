import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

const SESSION_COOKIE = "nippon_session";
const PUBLIC_PATHS = ["/login"];

// Optimistic check only. Every page and server action re-checks the user in the database.
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  let valid = false;
  if (token && process.env.SESSION_SECRET) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET));
      valid = true;
    } catch {}
  }

  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));
  if (!valid && !isPublic) return NextResponse.redirect(new URL("/login", req.url));
  if (valid && isPublic) return NextResponse.redirect(new URL("/dashboard", req.url));
  return NextResponse.next();
}

export const config = {
  // /api routes do their own auth (API key or session check).
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico)$).*)"],
};
