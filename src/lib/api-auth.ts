import "server-only";
import crypto from "node:crypto";
import { prisma } from "./db";

/** Checks the `x-api-key` / `Authorization: Bearer` header against an active ApiKey row. */
export async function checkApiKey(req: Request): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const raw = req.headers.get("x-api-key") ?? req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!raw) return { ok: false, status: 401, message: "Missing API key" };

  const keyHash = crypto.createHash("sha256").update(raw.trim()).digest("hex");
  const apiKey = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (!apiKey || !apiKey.isActive) return { ok: false, status: 401, message: "Invalid API key" };

  await prisma.apiKey.update({ where: { id: apiKey.id }, data: { lastUsedAt: new Date() } });
  return { ok: true };
}
