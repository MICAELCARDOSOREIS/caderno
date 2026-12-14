/** @jest-environment node */
import { NextRequest } from "next/server";
import { stubEnv, stubGlobal, unstubAllEnvs, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { POST } from "@/app/api/chat/route";
import { getSession } from "@/shared/server/session";
import { reserveChatCall } from "@/shared/server/chat-quota";

jest.mock("@/shared/server/session", () => ({
  ...jest.requireActual<typeof import("@/shared/server/session")>("@/shared/server/session"),
  getSession: jest.fn(),
}));
stubEnv("CADERNO_DB_PATH", ":memory:");
stubEnv("NVIDIA_API_KEY", "teste");
afterAll(() => {
  unstubAllEnvs();
  unstubAllGlobals();
  jest.useRealTimers();
});

it("compartilha 40 chamadas em 60 segundos entre contas e modelos, sem cobrar o modo local", async () => {
  jest.useFakeTimers({
    doNotFake: [
      "hrtime",
      "nextTick",
      "performance",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "requestIdleCallback",
      "cancelIdleCallback",
      "setImmediate",
      "clearImmediate",
      "setInterval",
      "clearInterval",
      "setTimeout",
      "clearTimeout",
    ],
  });
  const provider = jest.fn(async () => Response.json({ choices: [{ message: { content: '{"content":"Ok","suggestedTask":null}' } }] }));
  stubGlobal("fetch", provider);
  const send = (model: string) => POST(new NextRequest("http://localhost/api/chat", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Caderno-Model": model },
    body: JSON.stringify([{ role: "user", content: "Olá" }]),
  }));
  jest.mocked(getSession).mockResolvedValue({ id: "1", name: "A", email: "a@example.org" });
  expect((await send("desconhecido")).status).toBe(400);
  for (let i = 0; i < 39; i++) await reserveChatCall();
  expect((await send("bolt")).status).toBe(200);
  jest.mocked(getSession).mockResolvedValue({ id: "2", name: "B", email: "b@example.org" });
  jest.advanceTimersByTime(59500);
  const rejected = await send("ultra");
  expect(rejected.status).toBe(429);
  expect(rejected.headers.get("retry-after")).toBe("1");
  expect(await (await send("local")).json()).toEqual({ local: true });
  expect(provider).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(500);
  const ok = await send("lightning");
  expect(ok.status).toBe(200);
  expect(ok.headers.get("x-ratelimit-limit")).toBe("40");
  expect(ok.headers.get("x-ratelimit-remaining")).toBe("39");
  expect(ok.headers.get("cache-control")).toBe("no-store");
});
