// @vitest-environment node
import { afterAll, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/chat/route";
import { getSession } from "@/shared/server/session";
import { reserveChatCall } from "@/shared/server/chat-quota";

vi.mock("@/shared/server/session", async original => ({
  ...await original<typeof import("@/shared/server/session")>(), getSession: vi.fn(),
}));
vi.stubEnv("CADERNO_DB_PATH", ":memory:");
vi.stubEnv("NVIDIA_API_KEY", "teste");
afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("compartilha 40 chamadas em 60 segundos entre contas e modelos, sem cobrar o modo local", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const provider = vi.fn(async () => Response.json({ choices: [{ message: { content: '{"content":"Ok","suggestedTask":null}' } }] }));
  vi.stubGlobal("fetch", provider);
  const send = (model: string) => POST(new NextRequest("http://localhost/api/chat", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Caderno-Model": model },
    body: JSON.stringify([{ role: "user", content: "Olá" }]),
  }));
  vi.mocked(getSession).mockReturnValue({ id: "1", name: "A", email: "a@example.org" });
  expect((await send("desconhecido")).status).toBe(400);
  for (let i = 0; i < 39; i++) reserveChatCall();
  expect((await send("bolt")).status).toBe(200);
  vi.mocked(getSession).mockReturnValue({ id: "2", name: "B", email: "b@example.org" });
  vi.advanceTimersByTime(59500);
  const rejected = await send("ultra");
  expect(rejected.status).toBe(429);
  expect(rejected.headers.get("retry-after")).toBe("1");
  expect(await (await send("local")).json()).toEqual({ local: true });
  expect(provider).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(500);
  const ok = await send("lightning");
  expect(ok.status).toBe(200);
  expect(ok.headers.get("x-ratelimit-limit")).toBe("40");
  expect(ok.headers.get("x-ratelimit-remaining")).toBe("39");
  expect(ok.headers.get("cache-control")).toBe("no-store");
});
