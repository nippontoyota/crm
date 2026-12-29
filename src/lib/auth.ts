import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { readWithRetry } from "./db-read";
import { prisma } from "./db";
import { SESSION_COOKIE, decrypt } from "./session";

/** Current signed-in user, re-checked against the database on every request. */
export const getCurrentUser = cache(async () => {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const user = await readWithRetry(() => prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, role: true, isActive: true, branchId: true },
  }));
  if (!user || !user.isActive) return null;
  return user;
});

export async function requireUser() {
  const user = await getCurrentUser();
  // Cookie may still be valid while the account was disabled: clear it via /logout to avoid a redirect loop.
  if (!user) redirect("/logout");
  return user;
}

/** For server actions: throws instead of redirecting. */
export async function assertRole(...roles: Role[]) {
  const user = await getCurrentUser();
  if (!user || !roles.includes(user.role)) throw new Error("Not authorised");
  return user;
}

export async function requireRole(...roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/dashboard");
  return user;
}
