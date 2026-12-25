/**
 * Parse a user-entered numeric string safely (supports both dot and Turkish comma decimals,
 * strips stray spaces or currency symbols).
 */
export function parseTrNumber(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  const cleaned = String(raw ?? "")
    .trim()
    .replace(/[₺$€\s]/g, "");
  if (!cleaned) return NaN;
  // If both "." and "," appear, assume "." is thousands separator and "," is decimal (tr-TR)
  if (cleaned.includes(".") && cleaned.includes(",")) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  return Number(cleaned.replace(",", "."));
}

/**
 * Resilient JSON mutation helper:
 * - Retries automatically once on transient 5xx or network error
 * - Extracts the real server `error` message on 4xx/5xx instead of hiding it
 */
export async function mutateJson<T = unknown>(
  url: string,
  init: RequestInit,
  fallbackError = "İşlem gerçekleştirilemedi"
): Promise<T> {
  const maxAttempts = 2;
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        ...init,
      });

      const contentType = res.headers.get("content-type") || "";
      const payload = contentType.includes("application/json")
        ? await res.json().catch(() => null)
        : null;

      if (res.ok) {
        return (payload ?? {}) as T;
      }

      const serverMsg =
        payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
          ? payload.error
          : fallbackError;

      // Retry only on transient 5xx errors; return 4xx validation errors immediately
      if (res.status >= 500 && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }

      throw new Error(serverMsg);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(fallbackError);
      // Retry network-level failures once
      if (attempt < maxAttempts && !(err instanceof Error && err.message !== "Failed to fetch")) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new Error(fallbackError);
}
