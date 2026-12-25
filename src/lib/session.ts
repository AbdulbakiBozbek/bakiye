import { cookies } from "next/headers";
import { prisma, ensureSqlitePragmas } from "./prisma";

export const PROFILE_COOKIE = "bakiye_profile";
export const DEFAULT_USER_ID = "default-user";

/**
 * Resolve the currently active profile/portfolio userId from the HTTP cookie,
 * verifying it still exists in SQLite and falling back safely to default-user.
 */
export async function getActiveUserId(): Promise<string> {
  await ensureSqlitePragmas();
  try {
    const store = await cookies();
    const fromCookie = store.get(PROFILE_COOKIE)?.value?.trim();
    if (fromCookie) {
      const exists = await prisma.user.findUnique({
        where: { id: fromCookie },
        select: { id: true },
      });
      if (exists) return exists.id;
    }
  } catch {
    // Fallback when called outside a request context (e.g. CLI/build)
  }

  const def = await prisma.user.findUnique({
    where: { id: DEFAULT_USER_ID },
    select: { id: true },
  });
  if (def) return def.id;

  const first = await prisma.user.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  return first?.id ?? DEFAULT_USER_ID;
}
