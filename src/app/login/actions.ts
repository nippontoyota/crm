"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isConnectionFailure, readWithRetry } from "@/lib/db-read";
import { prisma } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

export type LoginState = { error?: string; email?: string } | undefined;

export async function login(_: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  try {
    const user = await readWithRetry(() => prisma.user.findUnique({ where: { email: parsed.data.email } }));
    const ok = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
    if (!user || !ok) return { error: "Invalid email or password", email };
    if (!user.isActive) return { error: "Your account is disabled. Contact your admin.", email };

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await createSession({ userId: user.id, role: user.role });
  } catch (error) {
    if (!isConnectionFailure(error)) throw error;
    return { error: "The database is temporarily unavailable. Please try signing in again.", email };
  }
  redirect("/dashboard");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
