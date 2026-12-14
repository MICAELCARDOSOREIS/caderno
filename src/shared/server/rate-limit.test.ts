/** @jest-environment node */
import { stubEnv, unstubAllEnvs } from "@/shared/lib/test-stubs";
import {
  consumeRateLimit,
  rateLimitHeaders,
  tooManyRequestsResponse,
} from "./rate-limit";

stubEnv("CADERNO_DB_PATH", ":memory:");

afterAll(() => {
  unstubAllEnvs();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("consumeRateLimit", () => {
  it("aplica janela móvel por chave, retorna cabeçalhos padrão e libera após expiração", async () => {
    const start = 1_700_000_000_000;
    const first = await consumeRateLimit({ key: "k1", limit: 2, windowMs: 60_000, now: start });
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);
    expect(rateLimitHeaders(first)).toEqual({
      "X-RateLimit-Limit": "2",
      "X-RateLimit-Remaining": "1",
      "X-RateLimit-Reset": String(Math.ceil((start + 60_000) / 1000)),
    });

    const second = await consumeRateLimit({ key: "k1", limit: 2, windowMs: 60_000, now: start + 1_000 });
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const blocked = await consumeRateLimit({ key: "k1", limit: 2, windowMs: 60_000, now: start + 2_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(58);

    const res = tooManyRequestsResponse(blocked, "Limite atingido.");
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("58");
    expect(res.headers.get("X-RateLimit-Limit")).toBe("2");
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("0");
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const otherKey = await consumeRateLimit({ key: "k2", limit: 2, windowMs: 60_000, now: start + 2_000 });
    expect(otherKey.allowed).toBe(true);
    expect(otherKey.remaining).toBe(1);

    const afterWindow = await consumeRateLimit({ key: "k1", limit: 2, windowMs: 60_000, now: start + 60_000 });
    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remaining).toBe(0);
  });
});
