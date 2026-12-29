const transientCodes = new Set(["P1001", "P1002", "P1017", "P2024"]);

export function isConnectionFailure(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  for (const field of ["code", "errorCode"] as const) {
    const code = (error as Error & { code?: string; errorCode?: string })[field];
    if (code && transientCodes.has(code)) return true;
  }
  // Prisma can omit errorCode when the engine fails on its first query.
  return error.name === "PrismaClientInitializationError" &&
    /can't reach database server|timed out reaching database server|server has closed the connection/i.test(error.message);
}

/** Recreate the read on retry. Never replay a write or a transaction. */
export async function readWithRetry<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (!isConnectionFailure(error)) throw error;
    await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 300));
    return read();
  }
}
