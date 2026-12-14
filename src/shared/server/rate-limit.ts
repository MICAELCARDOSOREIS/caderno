import { getDb } from "./session";

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

/**
 * Aplica rate limit em janela móvel (sliding window) com persistência atômica no banco (SQLite ou PostgreSQL).
 */
export async function consumeRateLimit({
  key,
  limit,
  windowMs,
  now = Date.now(),
}: RateLimitOptions): Promise<RateLimitResult> {
  const database = await getDb();
  const cutoff = now - windowMs;

  return database.transaction(async (tx) => {
    await tx.lock(`rate:${key}`);
    await tx.run("DELETE FROM rate_limits WHERE bucket = ? AND at <= ?", [key, cutoff]);

    const row = await tx.get<{ used?: number | string; oldest?: number | string | null }>(
      "SELECT COUNT(*) AS used, MIN(at) AS oldest FROM rate_limits WHERE bucket = ?",
      [key],
    );

    const used = Number(row?.used ?? 0);
    const oldest = row?.oldest != null ? Number(row.oldest) : now;

    if (used < limit) {
      await tx.run("INSERT INTO rate_limits (bucket, at) VALUES (?, ?)", [key, now]);
      const resetMs = (used === 0 ? now : oldest) + windowMs;
      return {
        allowed: true,
        limit,
        remaining: Math.max(0, limit - used - 1),
        resetAt: Math.ceil(resetMs / 1000),
        retryAfterSeconds: 0,
      };
    }

    const resetMs = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetMs - now) / 1000));
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt: Math.ceil(resetMs / 1000),
      retryAfterSeconds,
    };
  });
}

/**
 * Gera cabeçalhos padrão de rate limit (RFC / padrão de APIs REST).
 */
export function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAt),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}

/**
 * Retorna resposta HTTP 429 padronizada com cabeçalhos de rate limit e Cache-Control: no-store.
 */
export function tooManyRequestsResponse(
  result: RateLimitResult,
  message?: string,
): Response {
  const headers = {
    ...rateLimitHeaders(result),
    "Cache-Control": "no-store",
  };
  if (message) {
    return Response.json({ error: message }, { status: 429, headers });
  }
  return new Response(null, { status: 429, headers });
}
