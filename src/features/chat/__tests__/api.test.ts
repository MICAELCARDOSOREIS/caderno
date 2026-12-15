/** @jest-environment node */
import { NextRequest } from "next/server";
import sharp from "sharp";
import { stubEnv, stubGlobal, unstubAllEnvs, unstubAllGlobals } from "@/shared/lib/test-stubs";
import { POST } from "@/app/api/chat/route";
import { POST as DISCOVER_MODELS } from "@/app/api/ai-config/discover/route";
import { getDb, getSession, snapshot } from "@/shared/server/session";
import { getAiConfig, saveAiConfig } from "@/shared/server/ai-config";
import { isSafePublicUrl } from "@/shared/server/fetch-link-preview";
import { generateAssistantReply } from "../usecase/generateAssistantReply";

jest.mock("node:dns/promises", () => ({
  lookup: jest.fn().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]),
}));

jest.mock("@/shared/server/session", () => ({
  ...jest.requireActual<typeof import("@/shared/server/session")>("@/shared/server/session"),
  getSession: jest.fn(),
  snapshot: jest.fn(),
}));

function request(role = "user", content = "Agendar reunião às 14h30") {
  return new NextRequest("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify([{ role, content }]),
  });
}

async function mockGeneratedSticker(provider: jest.Mock, label: string, subjectEn: string | null) {
  const conn = await getDb();
  await conn.run(
    "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
    [Buffer.from([0])],
  );
  const svg = Buffer.from('<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="160" fill="#141414"/><circle cx="80" cy="80" r="52" fill="#f5f0e1"/><circle cx="80" cy="80" r="42" fill="#5b8def"/><circle cx="68" cy="72" r="5" fill="#141414"/><circle cx="92" cy="72" r="5" fill="#141414"/><path d="M68 92Q80 104 92 92" fill="none" stroke="#141414" stroke-width="5"/></svg>');
  const image = await sharp(svg).jpeg().toBuffer();
  provider.mockImplementation(async (url: string) => {
    if (String(url).includes("/chat/completions")) {
      const content = subjectEn
        ? JSON.stringify({ label, subjectEn })
        : "A resposta de refinamento não veio em JSON.";
      return Response.json({ choices: [{ message: { content } }] });
    }
    return Response.json({ artifacts: [{ base64: image.toString("base64"), finishReason: "SUCCESS" }] });
  });
}

describe("F11 — integração do Chat", () => {
  const provider = jest.fn();

  beforeEach(async () => {
    provider.mockReset();
    stubEnv("CADERNO_DB_PATH", ":memory:");
    stubGlobal("fetch", provider);
    stubEnv("NVIDIA_API_KEY", "teste");
    jest.mocked(getSession).mockResolvedValue({ id: "1", name: "Teste", email: "a@example.com" });
    await (await getDb()).run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );
    await saveAiConfig("1", { apiBaseUrl: "", apiKey: "chave-pessoal", imageModel: "",
      models: [{ id: "pessoal", label: "Pessoal", modelId: "vendor/model" }] });
  });

  afterEach(() => {
    unstubAllGlobals();
    unstubAllEnvs();
  });

  it.each([
    ["Agendar reunião às 14h30", "Agenda → Nova tarefa"],
    ["Como usar o foco?", "cronômetro"],
    ["Esqueci a senha", "Recuperação da conta"],
    ["Como abrir PDF?", "Biblioteca"],
    ["Faça uma receita de bolo", "Para outros assuntos"],
  ])("orienta sobre o Caderno sem executar ações: %s", (prompt, hint) => {
    expect(generateAssistantReply(prompt)).toContain(hint);
    expect(provider).not.toHaveBeenCalled();
  });

  it("exige sessão antes de consultar o provedor", async () => {
    jest.mocked(getSession).mockResolvedValue(null);
    expect((await POST(request())).status).toBe(401);
    expect(provider).not.toHaveBeenCalled();
  });

  it("rejeita instruções privilegiadas do cliente", async () => {
    expect((await POST(request("developer"))).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });

  it("mantém a conta nova em modo local mesmo com a chave do servidor", async () => {
    await saveAiConfig("1", { apiKey: "", models: [] });
    expect(await (await POST(request())).json()).toEqual({ local: true });
    expect(provider).not.toHaveBeenCalled();
  });

  it("gera uma figurinha retrô e a isola pela conta", async () => {
    await mockGeneratedSticker(provider, "Sol retrô", "A golden smiling sun with short rays");
    const req = request("user","/figura sol");
    req.headers.set("X-Caderno-Figura","1");
    const response = await POST(req);
    const result = await response.json();
    expect(result).toMatchObject({ content:"Sol retrô", art:{kind:"image",label:"Sol retrô",style:"die-cut"} });
    expect(result.art.id).toMatch(/^[0-9a-f]{64}$/);
    expect(provider).toHaveBeenCalledTimes(2);
    expect(JSON.parse(provider.mock.calls[0][1].body).messages[1].content).toContain("sol");
    expect(provider.mock.calls[1][0]).toContain("flux.1-dev");
    expect(snapshot).not.toHaveBeenCalled();
  });

  it("mantém o pedido original se o refinamento do texto falha e ignora contexto da agenda", async () => {
    await mockGeneratedSticker(provider, "Robô de IA", null);
    const req = request("user", "/figura um robô de IA");
    req.headers.set("X-Caderno-Figura", "1");
    req.headers.set("X-Caderno-Context", "today");
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Um robô de IA", art:{kind:"image",label:"Um robô de IA"} });
    expect(snapshot).not.toHaveBeenCalled();
    expect(provider).toHaveBeenCalledTimes(2);
    expect(JSON.parse(provider.mock.calls[0][1].body).messages[1].content).toContain("robô de IA");
  });

  it("gera figurinha usando o mesmo provedor e chave do Chat com fallback para /v1/images/generations", async () => {
    const conn = await getDb();
    await conn.run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );
    await saveAiConfig("1", {
      apiBaseUrl: "http://127.0.0.1:20128/api/v1/vscode/sk-omni-shared/chat/completions",
      imageModel: "openai/gpt-image-1",
    });
    const svg = Buffer.from('<svg width="160" height="160" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="160" fill="#141414"/><circle cx="80" cy="80" r="52" fill="#f5f0e1"/><circle cx="80" cy="80" r="42" fill="#5b8def"/></svg>');
    const image = await sharp(svg).jpeg().toBuffer();
    provider.mockImplementation(async (url: string) => {
      if (String(url).includes("/chat/completions")) {
        return Response.json({ choices: [{ message: { content: JSON.stringify({ label: "Gato retrô", subjectEn: "A retro cat" }) } }] });
      }
      if (String(url).endsWith("/api/v1/images/generations")) {
        return new Response(null, { status: 404 });
      }
      return Response.json({ data: [{ b64_json: image.toString("base64") }] });
    });

    const req = request("user", "/figura gato");
    req.headers.set("X-Caderno-Figura", "1");
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Gato retrô", art: { kind: "image", label: "Gato retrô" } });
    expect(provider.mock.calls[1][0]).toBe("http://127.0.0.1:20128/api/v1/images/generations");
    expect(provider.mock.calls[2][0]).toBe("http://127.0.0.1:20128/v1/images/generations");
    expect(provider.mock.calls[2][1].headers.Authorization).toBe("Bearer sk-omni-shared");
    expect(JSON.parse(provider.mock.calls[2][1].body).model).toBe("openai/gpt-image-1");

    // Sem modelo de imagem salvo, o provedor decide o padrão.
    provider.mockClear();
    await saveAiConfig("1", { imageModel: "" });
    const again = request("user", "/figura gato");
    again.headers.set("X-Caderno-Figura", "1");
    expect((await POST(again)).status).toBe(200);
    const imageCall = provider.mock.calls.find(([url]) => String(url).includes("/images/generations"))!;
    expect(JSON.parse(imageCall[1].body).model).toBeUndefined();

    await saveAiConfig("1", { apiBaseUrl: "", apiKey: "", imageModel: "" });
  });

  it("mantém a sugestão pendente até o usuário confirmar", async () => {
    const reply = {
      content: "Que tal esse horário?",
      suggestedTask: { title: "Reunião", time: "14:30", category: "work", applied: true },
    };
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] }));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      suggestedTask: { title: "Reunião", time: "14:30", applied: false },
    });
    const [url, options] = provider.mock.calls[0];
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions");
    expect(options.headers.Authorization).toBe("Bearer chave-pessoal");
    const body = JSON.parse(options.body);
    expect(body.model).toBe("vendor/model");
    expect(body.messages[0].role).toBe("system");
    expect(body.response_format).toBeUndefined();
  });

  it("envia apenas o documento escolhido e limita o texto, sem divulgar outros registros", async () => {
    const item = { id: "a", type: "Documento" as const, title: "Apostila", subtitle: "", addedLabel: "", content: "x".repeat(6000) + "EXCEDENTE" };
    jest.mocked(snapshot).mockResolvedValue({ revision: 1, state: {
      user: { name: "Teste", email: "a@example.com", authenticated: true },
      tasks: [{ id: "1", title: "Reunião futura", category: "work", date: "2099-01-01", time: "08:00", completed: false, subtitle: "" }],
      focus: { priorityTitle: "", priorityDescription: "", durationMinutes: 25 },
      ideas: [], habits: [], goals: [], spaces: [], conversations: [],
      library: [item, { ...item, id: "b", title: "RESERVADO" }, { ...item, id: "c", trashed: true }],
    } });
    const req = request();
    req.headers.set("X-Caderno-Context", "agenda");
    req.headers.set("X-Caderno-Document", "a");
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content: JSON.stringify({ content: "Tudo certo", suggestedTask: null }) } }] }));
    expect((await POST(req)).status).toBe(200);
    const body = provider.mock.calls[0][1].body;
    expect(body).toContain("Apostila");
    expect(body).toContain("Reunião futura");
    expect(body).not.toMatch(/RESERVADO|EXCEDENTE/);
    const removed = request();
    removed.headers.set("X-Caderno-Document", "c");
    expect((await POST(removed)).status).toBe(400);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("aceita modelo configurado e resposta JSON em bloco Markdown", async () => {
    const content = '```json\n{"content":"Olá","suggestedTask":null}\n```';
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    expect(await (await POST(request())).json()).toMatchObject({ content: "Olá" });
    const body = JSON.parse(provider.mock.calls[0][1].body);
    expect(body.model).toBe("vendor/model");
    expect(body.chat_template_kwargs).toBeUndefined();
  });

  it("descarta respostas inválidas sem expor erros internos", async () => {
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content: "erro interno" } }] }));
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect(await response.text()).toBe("");
  });

  it("aproveita resposta longa em HTML/Markdown quando o modelo quebra o escape do JSON", async () => {
    const htmlReply = "Aqui está o protótipo:\n```html\n<!DOCTYPE html><html><body><div class=\"card\">{ok}</div></body></html>\n```";
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content: htmlReply } }] }));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: htmlReply });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("faz streaming SSE com deltas parciais quando X-Caderno-Stream é 1", async () => {
    const encoder = new TextEncoder();
    const sseBody = new ReadableStream<Uint8Array>({
      start(controller) {
        const chunks = [
          'data: {"choices":[{"delta":{"content":"{\\"content\\":\\"Olá "}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"mundo!\\",\\"actions\\":[]}"}}]}\n\n',
          "data: [DONE]\n\n",
        ];
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      },
    });
    provider.mockResolvedValueOnce(
      new Response(sseBody, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );

    const req = request("user", "Diga olá");
    req.headers.set("X-Caderno-Stream", "1");
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const text = await response.text();
    expect(text).toContain("event: delta");
    expect(text).toContain('"text":"Olá "');
    expect(text).toContain("event: done");
    expect(text).toContain('"content":"Olá mundo!"');
  });

  it("aplica a instrução de tom quando X-Caderno-Mode é enviado", async () => {
    provider.mockResolvedValueOnce(
      Response.json({ choices: [{ message: { content: '{"content":"Revisado.","actions":[]}' } }] }),
    );
    const req = request("user", "Revise este algoritmo");
    req.headers.set("X-Caderno-Mode", "revisor");
    const response = await POST(req);
    expect(response.status).toBe(200);
    const body = JSON.parse(provider.mock.calls[0][1].body);
    expect(body.messages[0].content).toContain("Revisor técnico");
  });

  it("envia imagens válidas no formato multimodal e rejeita anexos inválidos", async () => {
    const validImage = "data:image/png;base64,iVBORw0KGgo=";
    provider.mockResolvedValueOnce(
      Response.json({ choices: [{ message: { content: '{"content":"Vi a imagem.","actions":[]}' } }] }),
    );
    const req = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        images: [validImage],
        messages: [{ role: "user", content: "Descreva" }],
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const sent = JSON.parse(provider.mock.calls[0][1].body);
    expect(sent.messages.at(-1).content).toEqual([
      { type: "text", text: "Descreva" },
      { type: "image_url", image_url: { url: validImage } },
    ]);

    const invalidReq = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        images: ["https://externo.exemplo/foto.png"],
        messages: [{ role: "user", content: "Descreva" }],
      }),
    });
    expect((await POST(invalidReq)).status).toBe(400);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("extrai JSON mesmo quando há bloco <think> ou texto ao redor", async () => {
    const content = '<think>raciocínio</think>\nAqui está:\n```json\n{"content":"Organizado!","actions":[]}\n```';
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Organizado!" });
  });

  it("aceita mapa Markdown sem pedir conversão", async () => {
    const content = "## Mapa mental: Energia\n\n### Solar\n- Painéis";
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    const response = await POST(request("user", "cria  um mapa mental"));
    expect(await response.json()).toMatchObject({ content });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("preserva o mapa mental em bloco de código dentro da resposta JSON", async () => {
    const map = "Segue o mapa:\n```mermaid\nmindmap\n  root((Energia))\n    Solar\n    Eólica\n```";
    const content = JSON.stringify({ content: map, actions: [] });
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    const response = await POST(request("user", "cria  um mapa mental"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: map });
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("repara quebras de linha literais e vírgula sobrando dentro do JSON", async () => {
    const content = '{"content":"Linha 1\nLinha 2","actions":[],}';
    provider.mockResolvedValue(Response.json({ choices: [{ message: { content } }] }));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Linha 1\nLinha 2" });
  });

  it("solicita conversão para JSON quando o modelo responde em texto simples", async () => {
    provider
      .mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: "stop", message: { content: "Perfeito! Qual horário você prefere para organizar sua tarde?" } }] }))
      .mockResolvedValueOnce(Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"content":"Perfeito! Qual horário você prefere para organizar sua tarde?","actions":[]}' } }] }));
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Perfeito! Qual horário você prefere para organizar sua tarde?" });
    expect(provider).toHaveBeenCalledTimes(2);
  });

  it("bloqueia URLs locais ou privadas contra SSRF", async () => {
    expect(await isSafePublicUrl("http://exemplo.com")).toBeNull();
    expect(await isSafePublicUrl("https://localhost:3000")).toBeNull();
    expect(await isSafePublicUrl("https://127.0.0.1/admin")).toBeNull();
    expect(await isSafePublicUrl("https://192.168.0.1")).toBeNull();
    expect((await isSafePublicUrl("https://exemplo.com/artigo"))?.hostname).toBe("exemplo.com");
  });

  it("lê conteúdo de link público enviado na mensagem e envia como contexto", async () => {
    provider
      .mockResolvedValueOnce(
        new Response("<html><head><title>Portfólio</title></head><body><h1>Olá mundo</h1></body></html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        })
      )
      .mockResolvedValueOnce(
        Response.json({ choices: [{ message: { content: '{"content":"Li o portfólio!","actions":[]}' } }] })
      );
    const req = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify([{ role: "user", content: "Analise [Link: https://exemplo.com/]" }]),
    });
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Li o portfólio!" });
    const sentBody = JSON.parse(provider.mock.calls[1][1].body);
    expect(sentBody.messages.some((m: { content: string }) => m.content.includes("Título: Portfólio"))).toBe(true);
  });

  it("devolve o timeout do modelo pessoal sem enviar a mensagem a outro provedor", async () => {
    provider.mockRejectedValueOnce(Object.assign(new Error("Tempo esgotado."), { name: "TimeoutError" }));
    expect((await POST(request())).status).toBe(504);
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it.each(["ultra", "lightning", "bolt", "nvidia-direct", "custom:outra-conta"])(
    "rejeita o modelo não cadastrado %s sem consultar um provedor",
    async model => {
      const req = request();
      req.headers.set("X-Caderno-Model", model);
      expect((await POST(req)).status).toBe(400);
      expect(provider).not.toHaveBeenCalled();
    },
  );

  it("salva modelos personalizados e chave secreta do usuário sem expô-la e usa no chat", async () => {
    await (await getDb()).run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );

    await expect(saveAiConfig("1", { apiBaseUrl: "http://192.168.1.10:8080" })).rejects.toThrow();

    const localSaved = await saveAiConfig("1", {
      apiBaseUrl: "http://localhost:11434/v1/chat/completions",
      apiKey: "",
      models: [{ id: "ollama-1", label: "Ollama Local", modelId: "llama3.1" }],
    });
    expect(localSaved.apiBaseUrl).toBe("http://localhost:11434/v1/chat/completions");

    const saved = await saveAiConfig("1", {
      apiBaseUrl: "https://api.exemplo.com/v1/chat/completions",
      apiKey: "sk-segredo-9876",
      models: [{ id: "meu-1", label: "Meu Modelo", modelId: "vendor/custom-model" }],
    });
    expect(saved.hasApiKey).toBe(true);
    expect(saved.apiKeyPreview).toBe("••••9876");
    expect(JSON.stringify(saved)).not.toContain("sk-segredo-9876");
    expect((await getAiConfig("1")).models).toHaveLength(1);

    provider.mockResolvedValueOnce(
      Response.json({ choices: [{ message: { content: '{"content":"Respondido pelo endpoint próprio!","actions":[]}' } }] })
    );
    const req = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-caderno-model": "custom:meu-1" },
      body: JSON.stringify([{ role: "user", content: "Olá" }]),
    });
    const response = await POST(req);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ content: "Respondido pelo endpoint próprio!" });
    expect(provider.mock.calls[0][0]).toBe("https://api.exemplo.com/v1/chat/completions");
    expect(provider.mock.calls[0][1].headers.Authorization).toBe("Bearer sk-segredo-9876");
    expect(JSON.parse(provider.mock.calls[0][1].body).model).toBe("vendor/custom-model");
  });

  it("busca e importa automaticamente os modelos disponíveis no endpoint da API", async () => {
    await (await getDb()).run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );

    provider.mockResolvedValueOnce(
      Response.json({ data: [{ id: "llama3.1:latest" }, { id: "qwen2.5:7b" }] })
    );

    const req = new NextRequest("http://localhost/api/ai-config/discover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiBaseUrl: "http://localhost:11434/v1/chat/completions" }),
    });
    const res = await DISCOVER_MODELS(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.discoveredCount).toBe(2);
    expect(data.models.map((m: { modelId: string }) => m.modelId)).toContain("llama3.1:latest");
    expect(provider.mock.calls[0][0]).toBe("http://localhost:11434/v1/models");
  });

  it("repete o mesmo modelo personalizado no 503 e preserva a indisponibilidade", async () => {
    await (await getDb()).run(
      "INSERT INTO users (id, email, name, salt, hash, data, revision) VALUES ('1', 'a@example.com', 'Teste', 's', ?, '{}', 0) ON CONFLICT(id) DO NOTHING",
      [Buffer.from([0])],
    );
    await saveAiConfig("1", { apiBaseUrl:"https://api.exemplo.com/v1/chat/completions", apiKey:"chave-local",
      models:[{id:"auto1", label:"Auto", modelId:"auto/pro-coding"}] });
    const req = request();
    req.headers.set("x-caderno-model","custom:auto1");
    provider.mockResolvedValueOnce(new Response(null,{status:503,headers:{"retry-after":"0"}}))
      .mockResolvedValueOnce(Response.json({error:{code:"ALL_TARGETS_SKIPPED"}},{status:503,headers:{"retry-after":"45"}}));
    const res = await POST(req);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("45");
    expect(res.headers.get("X-Caderno-Error")).toBe("targets-skipped");
    expect(provider.mock.calls.map(([,options])=>JSON.parse(options.body).model)).toEqual(["auto/pro-coding","auto/pro-coding"]);
    const direct = request();
    direct.headers.set("x-caderno-model","nvidia-direct");
    expect((await POST(direct)).status).toBe(400);
    expect(provider).toHaveBeenCalledTimes(2);
    await saveAiConfig("1", {apiBaseUrl:"",models:[]});
  });

  it("preserva o limite do modelo pessoal sem chamar um modelo do servidor", async () => {
    provider.mockResolvedValueOnce(new Response(null, { status: 429, headers: { "Retry-After": "30" } }));
    const res = await POST(request());
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("30");
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("retorna o guia curado de IA diretamente sem consultar o provedor externo", async () => {
    stubEnv("NVIDIA_API_KEY", "");
    const res = await POST(request("user", "O que é inteligência artificial?"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.content).toContain("OCDE");
    expect(body.content).toContain("https://doi.org/10.1093/qje/qjae044");
    expect(provider).not.toHaveBeenCalled();
  });

  it("consulta resumos na Crossref, remove URLs inventadas pela IA e formata referências", async () => {
    provider
      .mockResolvedValueOnce(
        Response.json({
          message: {
            items: [
              {
                title: ["Generative AI Productivity in Support Teams"],
                abstract: "<p>This empirical study evaluates generative AI productivity across customer support workers with detailed metrics and outcomes over twelve months of deployment.</p>",
                DOI: "10.1093/qje/qjae044",
                "container-title": ["Quarterly Journal of Economics"],
                published: { "date-parts": [[2025]] },
              },
              {
                title: ["Retracted: Generative AI Productivity Study"],
                abstract: "This study about generative AI productivity was later retracted due to data fabrication issues across all participating teams and control groups.",
                DOI: "10.1000/retracted",
              },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  content: "O estudo avaliou suporte [1] e inventou [9] além de https://site-falso.test.",
                  actions: [],
                }),
              },
            },
          ],
        }),
      );

    const req = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        research: "generative AI productivity",
        messages: [{ role: "user", content: "O que os estudos mostram?" }],
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.content).toContain("[1]");
    expect(body.content).not.toContain("[9]");
    expect(body.content).not.toContain("site-falso.test");
    expect(body.content).toContain("## Resumos localizados na Crossref");
    expect(body.content).toContain("https://doi.org/10.1093/qje/qjae044");
    expect(body.content).not.toContain("retracted");
  });

  it("devolve resumos da Crossref formatados mesmo quando o chat está em modo local ou sem chave", async () => {
    stubEnv("NVIDIA_API_KEY", "");
    provider.mockResolvedValueOnce(
      Response.json({
        message: {
          items: [
            {
              title: ["Generative AI Productivity"],
              abstract: "Empirical evaluation of generative AI productivity measuring task resolution rates, response times, and quality outcomes across customer support teams in production.",
              DOI: "10.1093/qje/qjae044",
            },
          ],
        },
      }),
    );

    const req = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-caderno-model": "local" },
      body: JSON.stringify({
        research: "generative AI productivity",
        messages: [{ role: "user", content: "Resuma os achados" }],
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.content).toContain("## Resumos encontrados na Crossref\n\n");
    expect(body.content).not.toContain("\\n");
    expect(body.content).toContain("https://doi.org/10.1093/qje/qjae044");
    expect(provider).toHaveBeenCalledTimes(1);
  });

  it("rejeita research curto demais ou contexto acima do limite", async () => {
    const shortResearch = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        research: "ai",
        messages: [{ role: "user", content: "Pesquise" }],
      }),
    });
    expect((await POST(shortResearch)).status).toBe(400);

    const hugeContext = new NextRequest("http://localhost/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        context: "a".repeat(6001),
        messages: [{ role: "user", content: "Consulte" }],
      }),
    });
    expect((await POST(hugeContext)).status).toBe(400);
    expect(provider).not.toHaveBeenCalled();
  });
});
