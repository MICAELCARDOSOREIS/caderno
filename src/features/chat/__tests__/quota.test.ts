/** @jest-environment node */
import { NextRequest } from "next/server";
import { stubEnv, stubGlobal, unstubAllEnvs, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { POST } from "@/app/api/chat/route";
import { getDb, getSession } from "@/shared/server/session";
import { saveAiConfig } from "@/shared/server/ai-config";

jest.mock("@/shared/server/session", () => ({
  ...jest.requireActual<typeof import("@/shared/server/session")>("@/shared/server/session"),
  getSession: jest.fn(),
}));
stubEnv("CADERNO_DB_PATH", ":memory:");
afterAll(() => {
  unstubAllEnvs();
  unstubAllGlobals();
  jest.useRealTimers();
});

it("limita os pedidos por conta e preserva o modo local durante a espera", async () => {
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
  for (const id of ["1", "2"]) {
    await (await getDb()).run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES (?, ?, 'Teste', 's', ?, '{}', 0)",
      [id, id + "@example.org", Buffer.from([0])],
    );
    await saveAiConfig(id, { apiKey: "chave-pessoal", models: [
      { id: "pessoal", label: "Pessoal", modelId: "vendor/model" },
    ] });
  }
  jest.mocked(getSession).mockResolvedValue({ id: "1", name: "A", email: "1@example.org" });
  expect((await send("desconhecido")).status).toBe(400);
  for (let i = 0; i < 60; i++) expect((await send("custom:pessoal")).status).toBe(200);
  jest.advanceTimersByTime(59_500);
  const rejected = await send("custom:pessoal");
  expect(rejected.status).toBe(429);
  expect(rejected.headers.get("retry-after")).toBe("1");
  expect(await (await send("local")).json()).toEqual({ local: true });
  expect(provider).toHaveBeenCalledTimes(60);

  jest.mocked(getSession).mockResolvedValue({ id: "2", name: "B", email: "2@example.org" });
  const ok = await send("custom:pessoal");
  expect(ok.status).toBe(200);
  expect(ok.headers.get("x-ratelimit-limit")).toBe("60");
  expect(ok.headers.get("x-ratelimit-remaining")).toBe("59");
  expect(ok.headers.get("cache-control")).toBe("no-store");
});
