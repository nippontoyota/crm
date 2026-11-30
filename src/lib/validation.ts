import { z } from "zod";

/** Treats an empty form field as "not provided". */
export const optionalString = (schema: z.ZodString = z.string()) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.trim().optional());

export function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const oneOf = <T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z.enum(values, { message });
