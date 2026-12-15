/** @jest-environment node */
import { NextRequest } from "next/server";
import { imageEndpointFromChat } from "@/shared/lib/chat-endpoint";
import { isFigureRequest } from "../usecase/figureIntent";
import { POST as discover } from "@/app/api/ai-config/discover/route";
import { POST as testModel } from "@/app/api/ai-config/test/route";
import { getDb, getSession } from "@/shared/server/session";
import { getAiConfig, getAiCredentials, saveAiConfig } from "@/shared/server/ai-config";

jest.mock("@/shared/server/session", () => ({
  ...jest.requireActual<typeof import("@/shared/server/session")>("@/shared/server/session"),
  getSession: jest.fn(),
}));

const call = (data: object) => new NextRequest("http://localhost/api/ai-config", {
  method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(data),
});
const provider = jest.fn();
const original = global.fetch;
beforeAll(async () => {
  process.env.CADERNO_DB_PATH = ":memory:";
  global.fetch = provider;
  jest.mocked(getSession).mockResolvedValue({id:"demo",name:"Teste",email:"demo@example.org"});
  const database = await getDb();
  await database.run(
    "INSERT INTO users(id, email, name, salt, hash) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
    ["demo", "demo@example.org", "Teste", "s", Buffer.from([0])],
  );
});
afterAll(()=>{global.fetch = original;});
beforeEach(async () => {
  provider.mockReset();
  await saveAiConfig("demo",{
    apiBaseUrl:"http://127.0.0.1:20128/v1",
    apiKey:"demo",
    models:Array.from({length:12},(_,i)=>({id:"old"+i,modelId:"auto/"+i,label:"Modelo "+i})),
  });
});

it("separa o token da rota, prioriza agy e mantém todas as alternativas na prévia", async ()=>{
  const models = Array.from({length:12},(_,i)=>({id:"old"+i,modelId:"auto/"+i,label:"Modelo "+i}));
  const saved = await saveAiConfig("demo",{apiBaseUrl:"http://127.0.0.1:20128/api/v1/vscode/sk-demo1234/chat/completions",models});
  expect(JSON.stringify(saved)).not.toContain("sk-demo");
  expect(saved.apiBaseUrl).toBe("http://127.0.0.1:20128/api/v1/chat/completions");
  provider.mockResolvedValueOnce(Response.json({data:[...models,{id:"agy/gemini-4-hydrogen-medium"}]}));
  const res = await discover(call({preview:true}));
  const result = await res.json();
  expect(result.available).toHaveLength(13);
  expect(result.available[0].modelId).toBe("agy/gemini-4-hydrogen-medium");
  expect((await getAiConfig("demo")).models).toEqual(models);
  expect(provider.mock.calls[0][1].headers.Authorization).toBe("Bearer sk-demo1234");
});
it("não perde a lista salva se o OmniRoute não publicar modelos", async ()=>{
  provider.mockResolvedValueOnce(Response.json({data:[]}));
  expect((await discover(call({preview:true}))).status).toBe(404);
  expect((await getAiConfig("demo")).models).toHaveLength(12);
});
it("diferencia HTTP 200 sem texto de um modelo funcional",async ()=>{
  for(const content of ["","OK"]){
    provider.mockResolvedValueOnce(Response.json({choices:[{message:{content}}]}));
    expect((await testModel(call({id:"old0"}))).status).toBe(content ? 200 : 502);
  }
});
it("não envia a chave salva para um novo destino",async ()=>{
  provider.mockResolvedValueOnce(Response.json({data:["auto/chat"]}));
  await discover(call({apiBaseUrl:"http://localhost:11434/v1",preview:true}));
  expect(provider.mock.calls.at(-1)[1].headers.Authorization).toBeUndefined();
});

it("testa Hydrogen apenas quando foi cadastrado na conta", async () => {
  expect((await testModel(call({id:"omniroute-hydrogen-medium"}))).status).toBe(400);
  expect(provider).not.toHaveBeenCalled();
  const { models } = await getAiConfig("demo");
  await saveAiConfig("demo", { models: [
    ...models.slice(0, 11),
    { id: "hydrogen", label: "Hydrogen", modelId: "agy/gemini-4-hydrogen-medium" },
  ] });
  provider.mockResolvedValueOnce(Response.json({choices:[{message:{content:"OK"}}]}));
  expect((await testModel(call({id:"hydrogen"}))).status).toBe(200);
  expect(JSON.parse(provider.mock.calls[0][1].body).model).toBe("agy/gemini-4-hydrogen-medium");
  expect((await getAiConfig("demo")).models).toHaveLength(12);
});

it("cifra a chave única ao salvar, preserva imageModel e deriva o endpoint de imagem do mesmo provedor", async () => {
  const previous = process.env.CADERNO_DATA_KEY;
  process.env.CADERNO_DATA_KEY = "teste-local";
  try {
    const config = await saveAiConfig("demo", {
      apiKey: "chat-teste-1234",
      imageModel: "openai/gpt-image-1",
    });
    expect(config.apiKeyPreview).toBe("••••1234");
    expect(config.imageModel).toBe("openai/gpt-image-1");
    expect(JSON.stringify(config)).not.toContain("-teste-");
    const database = await getDb();
    const row = await database.get("SELECT api_key FROM user_ai_config WHERE user_id = ?", ["demo"]);
    expect(JSON.stringify(row)).not.toContain("-teste-");
    expect((await getAiCredentials("demo")).apiKey).toBe("chat-teste-1234");
    expect((await saveAiConfig("demo", { apiKey: "" })).hasApiKey).toBe(false);
  } finally {
    if (previous === undefined) delete process.env.CADERNO_DATA_KEY;
    else process.env.CADERNO_DATA_KEY = previous;
  }

  expect(imageEndpointFromChat("http://127.0.0.1:20128/api/v1/chat/completions")).toEqual({
    endpoint: "http://127.0.0.1:20128/api/v1/images/generations",
    fallbackEndpoint: "http://127.0.0.1:20128/v1/images/generations",
  });
  expect(imageEndpointFromChat("http://127.0.0.1:20128/v1/chat/completions")).toEqual({
    endpoint: "http://127.0.0.1:20128/v1/images/generations",
  });
});

it("recusa credenciais em parâmetros do endereço", async () => {
  await expect(saveAiConfig("demo", {apiBaseUrl:"http://localhost:20128/v1?api_key=fake"})).rejects.toThrow("chave secreta");
  await expect(saveAiConfig("demo", {apiBaseUrl:"nao-e-url"})).rejects.toThrow("Endereço de API inválido");
});

it("detecta pedidos naturais de imagem e ilustração ignorando perguntas explicativas", () => {
  expect(isFigureRequest("Crie uma imagem de um gato retrô")).toBe(true);
  expect(isFigureRequest("Desenhe uma ilustração de uma xícara de café")).toBe(true);
  expect(isFigureRequest("Como criar uma imagem no Photoshop?")).toBe(false);
  expect(isFigureRequest("Me dê ideias de ilustração para estudar")).toBe(false);
});
