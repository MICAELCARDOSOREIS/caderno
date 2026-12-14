/** @jest-environment node */
import { NextRequest } from "next/server";
import { stubEnv, unstubAllEnvs } from "@/shared/lib/test-stubs";
import { POST, GET, DELETE } from "@/app/api/session/route";
import { POST as recovery } from "@/app/api/recovery/route";
import { PUT } from "@/app/api/data/route";

stubEnv("CADERNO_DB_PATH", ":memory:");
afterAll(() => { unstubAllEnvs(); });

function request(method: string, body?: unknown, cookie = "") {
  return new NextRequest("https://example.com/api/" + (method === "PUT" ? "data" : "session"), {
    method, headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const email = "livia@example.com";
const password = "uma-senha-longa";
const account = { email, password, name: "Lívia" };

describe("Sessão e persistência SQLite", () => {
  it("rejeita acesso sem sessão, origens externas e senhas curtas", async () => {
    expect((await GET(request("GET"))).status).toBe(401);
    expect((await PUT(request("PUT", {}))).status).toBe(401);
    const cross = request("POST", account);
    cross.headers.set("sec-fetch-site", "cross-site");
    expect((await POST(cross)).status).toBe(403);
    expect((await POST(request("POST", { ...account, password: "123" }))).status).toBe(400);
  });

  it("exige a senha atual, consome o código uma única vez e revoga sessões", async () => {
    const email = "reset@example.com";
    const created = await POST(request("POST", { ...account, email }));
    const cookie = created.headers.get("set-cookie")!.split(";")[0];
    const issue = { action: "issue", password };
    expect((await recovery(request("POST", issue))).status).toBe(401);
    expect((await recovery(request("POST", { ...issue, password: "incorreta" }, cookie))).status).toBe(400);
    const { code } = await (await recovery(request("POST", issue, cookie))).json();
    const reset = { action: "reset", email, code, password: "outra-senha-segura" };
    expect((await recovery(request("POST", reset))).status).toBe(204);
    expect((await GET(request("GET", undefined, cookie))).status).toBe(401);
    expect((await recovery(request("POST", reset))).status).toBe(400);
    expect((await POST(request("POST", { email, password: reset.password }))).status).toBe(200);
  });

  it("isola contas, invalida a sessão e evita que abas sobrescrevam alterações", async () => {
    const created = await POST(request("POST", account));
    expect(created.status).toBe(200);
    const cookie = created.headers.get("set-cookie")!.split(";")[0];
    expect(created.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(created.headers.get("set-cookie")).toMatch(/Secure/i);
    const payload = await created.json();
    expect(payload.state.tasks).toEqual([]);
    payload.state.spaces.push({ id: "x", slug: "x", name: "Teste", icon: "metas",
      notes: [{ id: "n", text: "Anotação pessoal", completed: false }] });
    expect((await PUT(request("PUT", payload, cookie))).status).toBe(200);
    expect((await PUT(request("PUT", payload, cookie))).status).toBe(409);
    expect((await DELETE(request("DELETE", undefined, cookie))).status).toBe(204);
    expect((await GET(request("GET", undefined, cookie))).status).toBe(401);
    expect((await POST(request("POST", account))).status).toBe(409);
    expect((await POST(request("POST", { email, password: "incorreta" }))).status).toBe(401);
    const second = await POST(request("POST", { ...account, email: "outro@example.com" }));
    const otherCookie = second.headers.get("set-cookie")!.split(";")[0];
    expect((await second.json()).state.spaces).toEqual([]);
    expect((await PUT(request("PUT", payload, otherCookie))).status).toBe(403);
    const login = await POST(request("POST", { email, password }));
    expect((await login.json()).state.spaces).toEqual(payload.state.spaces);
  });

  it("coalesce auto-saves incrementais do diário sem estourar o histórico de versões e registra exclusões", async () => {
    const { GET: getHistory } = await import("@/app/api/history/route");
    const created = await POST(request("POST", { ...account, email: "diario-hist@example.com" }));
    const cookie = created.headers.get("set-cookie")!.split(";")[0];
    let payload = await created.json();

    // Primeira gravação de tarefa para popular o banco e ter versão inicial.
    payload.state.tasks.push({
      id: "t1", title: "Estudar", subtitle: "", category: "work",
      date: "2026-12-14", time: "10:00", completed: false,
    });
    let res = await PUT(request("PUT", payload, cookie));
    expect(res.status).toBe(200);
    payload.revision = (await res.json()).revision;

    // Cinco edições incrementais rápidas no diário devem gerar no máximo 1 snapshot novo.
    for (let i = 1; i <= 5; i++) {
      payload = {
        ...payload,
        state: {
          ...payload.state,
          diary: { "2026-12-14": { title: "Hoje", text: `Parágrafo ${i}` } },
        },
      };
      res = await PUT(request("PUT", payload, cookie));
      expect(res.status).toBe(200);
      payload.revision = (await res.json()).revision;
    }

    const histReq = new NextRequest("https://example.com/api/history", { headers: { cookie } });
    const afterTyping = await (await getHistory(histReq)).json();
    // 1 versão antes do 1º auto-save (não 5 versões de digitação!).
    expect(afterTyping.versions.length).toBeLessThanOrEqual(2);

    // Excluir a página do diário deve sempre gravar uma nova versão imediata.
    payload = { ...payload, state: { ...payload.state, diary: {} } };
    res = await PUT(request("PUT", payload, cookie));
    expect(res.status).toBe(200);
    const afterDelete = await (await getHistory(histReq)).json();
    expect(afterDelete.versions.length).toBe(afterTyping.versions.length + 1);
  });
});
