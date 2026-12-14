/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as discover } from "@/app/api/ai-config/discover/route";
import { POST as testModel } from "@/app/api/ai-config/test/route";
import { db, getSession } from "@/shared/server/session";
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
beforeAll(() => {
  process.env.CADERNO_DB_PATH = ":memory:";
  global.fetch = provider;
  jest.mocked(getSession).mockReturnValue({id:"demo",name:"Teste",email:"demo@example.org"});
  db().prepare("INSERT INTO users(id,email,name,salt,hash) VALUES ('demo','demo@example.org','Teste','s',X'00')").run();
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
  expect(getAiConfig("demo").models).toEqual(models);
  expect(provider.mock.calls[0][1].headers.Authorization).toBe("Bearer sk-demo1234");
});
it("não perde a lista salva se o OmniRoute não publicar modelos", async ()=>{
  provider.mockResolvedValueOnce(Response.json({data:[]}));
  expect((await discover(call({preview:true}))).status).toBe(404);
  expect(getAiConfig("demo").models).toHaveLength(12);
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

it("permite testar Hydrogen direto mesmo com as 12 vagas ocupadas", async () => {
  provider.mockResolvedValueOnce(Response.json({choices:[{message:{content:"OK"}}]}));
  expect((await testModel(call({id:"omniroute-hydrogen-medium"}))).status).toBe(200);
  expect(JSON.parse(provider.mock.calls[0][1].body).model).toBe("agy/gemini-4-hydrogen-medium");
  expect(getAiConfig("demo").models).toHaveLength(12);
});

it("cifra as duas chaves ao salvar e mantém os provedores independentes", async () => {
  const previous = process.env.CADERNO_DATA_KEY;
  process.env.CADERNO_DATA_KEY = "teste-local";
  try {
    const config = await saveAiConfig("demo", {
      apiKey: "chat-teste-1234",
      imageApiUrl: "http://localhost:1234/v1/images/generations",
      imageApiKey: "imagem-teste-6789",
    });
    expect(config.apiKeyPreview).toBe("••••1234");
    expect(config.imageApiKeyPreview).toBe("••••6789");
    expect(JSON.stringify(config)).not.toContain("-teste-");
    const row = db().prepare("SELECT api_key, image_api_key FROM user_ai_config WHERE user_id = ?").get("demo");
    expect(JSON.stringify(row)).not.toContain("-teste-");
    expect(getAiCredentials("demo").imageApiKey).toBe("imagem-teste-6789");
    const changed = await saveAiConfig("demo", { imageApiUrl: "http://localhost:2345/images" });
    expect(changed.hasImageApiKey).toBe(false);
    expect(getAiCredentials("demo").apiKey).toBe("chat-teste-1234");
    expect((await saveAiConfig("demo", { apiKey: "" })).hasApiKey).toBe(false);
  } finally {
    if (previous === undefined) delete process.env.CADERNO_DATA_KEY;
    else process.env.CADERNO_DATA_KEY = previous;
  }
});

it("recusa credenciais em parâmetros do endereço", async () => {
  await expect(saveAiConfig("demo", {apiBaseUrl:"http://localhost:20128/v1?api_key=fake"})).rejects.toThrow("chave secreta");
  await expect(saveAiConfig("demo", {imageApiUrl:"http://localhost:1234/images?token=fake"})).rejects.toThrow("chave secreta");
  await expect(saveAiConfig("demo", {imageApiUrl:"nao-e-url"})).rejects.toThrow("HTTPS público ou local");
});
