import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaPragmasPromise: Promise<void> | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

// Always cache singleton across all environments (including serverless warm instances)
globalForPrisma.prisma = prisma;

/**
 * Only needed when running against a local SQLite file; no-op on PostgreSQL.
 */
export function ensureSqlitePragmas(): Promise<void> {
  const url = process.env.DATABASE_URL || "";
  if (!url.startsWith("file:")) {
    return Promise.resolve();
  }
  if (!globalForPrisma.prismaPragmasPromise) {
    globalForPrisma.prismaPragmasPromise = (async () => {
      try {
        await prisma.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
        await prisma.$queryRawUnsafe("PRAGMA busy_timeout = 15000;");
        await prisma.$queryRawUnsafe("PRAGMA synchronous = NORMAL;");
      } catch (err) {
        console.warn("SQLite PRAGMA init warning:", err);
      }
    })();
  }
  return globalForPrisma.prismaPragmasPromise;
}

function isRetryableDbError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const code = (err as { code?: string })?.code ?? "";
  return (
    code === "P1008" ||
    code === "P1017" ||
    code === "P2034" ||
    /SQLITE_BUSY|database is locked|timed out|socket timeout|Server has closed the connection|Connection terminated/i.test(
      msg
    )
  );
}

/**
 * Run a database operation with automatic retry on transient connection/lock errors.
 */
export async function withDbRetry<T>(fn: () => Promise<T>, maxAttempts = 4): Promise<T> {
  await ensureSqlitePragmas();
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryableDbError(err) || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 80 * attempt + Math.floor(Math.random() * 60)));
    }
  }
  throw lastErr;
}
