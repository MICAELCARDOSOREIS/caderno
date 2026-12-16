import { testMcp } from "./mcp.mjs";
import { quadro } from "./quadro.mjs";
import { diario } from "./diario.mjs";
import { studio } from "./estudio.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { zipSync, strToU8 } from "fflate";
import { chromium } from "playwright";

const dir = await mkdtemp(join(tmpdir(), "caderno-"));
const baseURL = "http://127.0.0.1:3417";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3417"], {
  env: {
    ...process.env,
    CADERNO_DB_PATH: join(dir, "test.sqlite"),
    DATABASE_URL: "",
    SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_URL: "",
    SUPABASE_SECRET_KEY: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
  },
  stdio: "inherit",
});
let browser;
try {
  for (let i = 0; i < 300; i++) {
    assert.equal(server.exitCode, null);
    if (await fetch(baseURL).catch(() => false)) break;
    await delay(150);
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  const button = name => page.getByRole("button", { name, exact: true });
  const account = async (email, register = true) => {
    await page.goto(register ? "/criar-conta" : "/entrar");
    if (register) await page.locator('[name="name"]').fill("Teste");
    await page.locator('[type=email]').fill(email);
    await page.locator('[type=password]').fill("Exemplo123!");
    await page.locator("form button[type=submit]").click();
    await page.waitForURL("**/hoje");
    await button("Abrir menu").or(button("Sair")).first().waitFor();
  };
  const configureModels = async () => {
    const response = await page.request.put("/api/ai-config", {
      headers: { Origin: baseURL },
      data: {
        models: [
          { id: "proprio", label: "Meu modelo", modelId: "vendor/proprio" },
          { id: "rapido", label: "Meu modelo rápido", modelId: "vendor/rapido" },
          { id: "compacto", label: "Meu modelo compacto", modelId: "vendor/compacto" },
        ],
      },
    });
    assert.ok(response.ok());
  };
  const snapshot = async () => (await (await page.request.get("/api/session")).json()).state;
  const logout = async () => {
    await page.locator('button[aria-label="Sair"]:visible').click();
    await page.waitForURL("**/entrar");
  };
  const report = [];
  async function inspect(route, name = route) {
    if (!process.env.CADERNO_CAPTURAS) return;
    await page.goto("/" + route);
    if (route && !["entrar", "criar-conta"].includes(route)) {
      await page.locator('button[aria-label="Sair"]:visible,button[aria-label="Abrir menu"]:visible').first().waitFor();
    }
    await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    for (const width of [1440, 768, 375, 320]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 812 });
      await page.evaluate(() => document.fonts.ready);
      await delay(250);
      const file = name + "-" + width;
      await page.screenshot({ path: join(process.env.CADERNO_CAPTURAS, file + ".png"), fullPage: true });
      const result = await page.evaluate(async () => {
        const overflow = document.documentElement.scrollWidth - innerWidth;
        const issues = [1440, 375].includes(innerWidth)
          ? (await window.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }))
            .violations.map(v => [v.id, v.nodes.length, v.nodes[0].html.slice(0, 180), v.nodes[0].failureSummary.slice(0, 210)])
          : [];
        return { overflow, issues };
      });
      console.log(JSON.stringify({ file, ...result }));
      if (result.overflow > 0 || result.issues.length) report.push(file);
    }
    await page.setViewportSize({ width: 1366, height: 850 });
  }
  await account("mapa@example.org");
  await page.goto("/chat");
  const firstModel = page.getByRole("button", { name: "Modelo do Chat" });
  await firstModel.getByText("Ajuda local").waitFor();
  await firstModel.click();
  assert.equal(await page.getByText(/Nemotron|NVIDIA/).count(), 0);
  await page.getByRole("link", { name: "Configurar meus modelos" }).click();
  await page.getByRole("heading", { name: "API e chaves" }).waitFor();
  await page.getByRole("link", { name: "Cadastrar ou importar meus modelos" }).click();
  await page.getByLabel("Nome do modelo").fill("Modelo do mapa");
  await page.getByLabel("ID do modelo").fill("vendor/mapa");
  await button("Adicionar modelo").click();
  await page.getByText("vendor/mapa", { exact: true }).waitFor();
  await page.goto("/chat");
  await firstModel.getByText("Modelo do mapa").waitFor();
  await page.context().route("**/api/chat", route => route.fulfill({ json: { content: [
    "## Mapa mental: Catálogo",
    "### View | ação | estado", "- Mostra a tela e recebe toques.",
    "### View Model | consulta | livros", "- Controla o estado e as ações da tela.",
    "### Use Case | usa", "- Organiza a consulta ao catálogo.",
    "### Model | | implementa", "- Define o livro e o contrato de acesso aos dados.",
    "### Infra", "- Implementa o contrato e consulta os dados.",
  ].join("\n") } }), {times:1});
  await button("Sair").waitFor();
  const mapInput = page.getByLabel("Mensagem", {exact:true});
  await mapInput.fill("Crie um mapa mental de um catálogo");
  await mapInput.press("Enter");
  await button("Ampliar mapa").click({timeout:8000}).catch(async err => {
    console.log(errors,await page.locator("main").innerText());
    throw err;
  });
  const diagram = page.getByRole("region",{name:"Mapa mental"});
  await page.setViewportSize({width:375,height:812});
  assert.ok(await diagram.locator("canvas").evaluate(canvas => canvas.width === 2676 && canvas.parentElement.scrollWidth > canvas.parentElement.clientWidth));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const png = page.waitForEvent("download");
  await button("Baixar PNG").click();
  const mapFile = await png;
  if (process.env.CADERNO_CAPTURAS) await mapFile.saveAs(join(process.env.CADERNO_CAPTURAS,"mapa-catalogo.png"));
  await button("Ajustar à tela").click();
  await page.setViewportSize({width:1366,height:850});
  await studio(page,button,snapshot);
  await logout();
  await account("quadro@example.org");
  await quadro(page, snapshot);
  await testMcp(page, "Exemplo123!");
  await page.reload();
  await button("Sair").first().waitFor();
  await logout();
  await diario(page, account, logout, snapshot);
  await inspect("", "landing");
  await inspect("entrar");
  await inspect("criar-conta");
  await page.goto("/agenda");
  await page.waitForURL("**/entrar");
  await account("primeira@example.org");
  await configureModels();
  assert.ok((await page.request.get("/api/health")).ok());
  assert.equal((await (await page.request.get("/api/push")).json()).key.length,87);
  await button("Recolher menu").click();
  await button("Expandir menu").click();
  await button("Criar espaço").click();
  await page.locator("#space-name").waitFor();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    assert.ok(await page.evaluate(() => !!document.activeElement.closest("dialog")), await page.evaluate(() => document.activeElement.outerHTML.slice(0, 100)));
  }
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.ok(await button("Criar espaço").evaluate(el => el === document.activeElement));
  await button("Criar espaço").click();
  await page.locator("#space-name").fill("Estudos");
  await page.locator('dialog button[type=submit]').click();
  await page.waitForURL("**/espacos/estudos*");
  const space = new URL(page.url()).pathname.slice(1);
  await page.locator('a[href="/hoje"]').first().click();
  await button("Iniciar foco").click();
  await page.getByText(/^24:[0-9]{2}$/).waitFor();
  await page.locator('a[href="/foco"]').first().click();
  await page.getByText("Em foco", { exact: true }).waitFor();
  await button("Pausar").click();
  assert.match(await page.getByTestId("focus-timer-display").innerText(), /^24:/);
  const pausedTime = await page.getByTestId("focus-timer-display").innerText();
  await page.reload();
  await button("Retomar").waitFor();
  assert.equal(await page.getByTestId("focus-timer-display").innerText(), pausedTime);
  await page.setViewportSize({ width: 375, height: 812 });
  await button("Abrir menu").click();
  await page.getByRole("link", { name: "Chat IA" }).click();
  await button("Histórico").click();
  await page.getByPlaceholder("Pesquisar").waitFor();
  await button("Histórico").click();
  const model = page.getByLabel("Modelo do Chat");
  await model.click();
  await page.getByRole("button", { name: /^Meu modelo rápido\b/ }).click();
  await page.getByLabel("Usar meu dia").check();
  await model.click();
  await page.getByLabel("Buscar modelo").fill("compacto");
  await page.getByRole("button", { name: /^Meu modelo compacto\b/ }).click();
  assert.equal(await page.getByLabel("Usar meu dia").isChecked(), false);
  await model.click();
  await page.getByRole("button", { name: /Ajuda local/ }).click();
  await page.getByLabel("Pergunta de suporte").fill("Agendar reunião às 14h30");
  await button("Consultar ajuda").click();
  await page.getByText(/Abra Agenda → Nova tarefa/).waitFor();
  const helpInput = page.getByLabel("Pergunta de suporte");
  await helpInput.fill("E como repetir?");
  await helpInput.press("Enter");
  const helpLog = page.getByRole("log", { name: "Conversa de suporte" });
  await helpLog.getByText(/escolha a recorrência diária/).waitFor();
  await button("Não funcionou").click();
  await helpLog.getByText(/filtro de categoria/).waitFor();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("Limpar conversa").click();
  assert.equal(await helpLog.count(), 0);
  assert.equal(await button("Aplicar à Agenda").count(), 0);
  assert.equal((await snapshot()).tasks.length, 0);
  assert.equal((await snapshot()).conversations.length, 0);
  await model.click();
  await page.getByRole("button", { name: /^Meu modelo\s+vendor\/proprio$/ }).click();
  await page.context().route("**/api/chat", route => route.fulfill({ json: {
    content: "Agendar reunião?", suggestedTask: {
      title: "Reunião", subtitle: "Hoje", time: "14:30", category: "work",
    },
  }}), { times: 1 });
  const input = page.getByPlaceholder("Mensagem");
  await input.fill("Agendar reunião às 14h30");
  await input.press("Enter");
  await button("Aplicar à Agenda").waitFor();
  assert.equal((await snapshot()).tasks.length, 0);
  const saved = page.waitForResponse(res => res.url().endsWith("/api/data") &&
    res.request().postDataJSON().state.tasks.length === 1);
  await button("Aplicar à Agenda").click();
  assert.ok((await saved).ok());
  assert.equal((await snapshot()).tasks[0].time, "14:30");
  await page.goto("/agenda");
  await page.route("https://accounts.google.com/gsi/client", route => route.fulfill({
    contentType: "application/javascript",
    body: 'window.google={accounts:{oauth2:{initTokenClient:opts=>({requestAccessToken:()=>opts.callback({access_token:"simulado"})})}}}',
  }));
  await page.context().route("https://www.googleapis.com/calendar/**", route => {
    const headers = { "Access-Control-Allow-Origin": baseURL, "Access-Control-Allow-Headers": "authorization", "Access-Control-Allow-Methods": "GET" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const date = new URL(route.request().url()).searchParams.get("timeMin").slice(0,10);
    return route.fulfill({ headers, json: { items: [{ id: "agenda", summary: "Teste externo",
      start: { dateTime: date + "T14:30:00-03:00" }, end: { dateTime: date + "T15:00:00-03:00" } }] } });
  });
  const deleted = page.waitForResponse(r => r.url().endsWith("/api/data") && !r.request().postDataJSON().state.tasks.length);
  await page.getByRole("button", {name:/Excluir tarefa/}).first().click();
  assert.ok((await deleted).ok());
  const undone = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.tasks.length === 1);
  await button("Desfazer").click();
  assert.ok((await undone).ok());
  assert.equal((await snapshot()).tasks[0].time, "14:30");
  await button("Google Calendar").click();
  await page.getByLabel("ID público do cliente OAuth Web").fill("teste.apps.googleusercontent.com");
  await button("Preparar conexão").click();
  await button("Conectar ao Google").click();
  await page.getByText("Horário ocupado").waitFor({timeout: 5000}).catch(async error => {
    console.log(await page.locator("dialog[open]").innerText());
    throw error;
  });
  assert.equal(await button("Enviar ao Google").count(), 0);
  await button("Fechar modal").click();

  for (const route of ["hoje", "agenda", "chat", "habitos", "ideias", "metas", "biblioteca", "foco", "configuracoes"]) {
    await page.goto("/" + route);
    await button("Abrir menu").waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route);
    if (route === "agenda") await page.getByText("14:30").first().waitFor();
    await inspect(route);
    await page.setViewportSize({ width: 375, height: 812 });
  }
  await inspect(space, "espacos");
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/biblioteca");
  await button("Importar").click();
  const importScreens = process.env.CADERNO_CAPTURAS_IMPORTAR || process.env.CADERNO_CAPTURAS;
  const importer = page.getByRole("dialog", {name:"Importar material"});
  for (const width of [320, 1366]) {
    await page.setViewportSize({width, height: 812});
    for (const kind of ["Livro", "Link", "Arquivo"]) {
      await importer.getByRole("button", {name:kind, exact:true}).click();
      assert.ok(await importer.locator(":scope > div").evaluate(el => el.scrollWidth <= el.clientWidth));
      if (importScreens) await importer.locator(":scope > div").screenshot({
        path: join(importScreens, "importar-" + kind + "-" + width + ".png"),
      });
    }
  }
  const printStyle = await page.addStyleTag({ content: "@media print { body::after { display:block; break-before:page; content:'Segunda página'; } }" });
  const pdf = await page.pdf();
  await printStyle.evaluate(el => el.remove());
  await page.locator('dialog input[type=file]').setInputFiles({
    name: "Apostila.pdf", mimeType: "application/pdf", buffer: pdf,
  });
  const upload = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library.some(i => i.fileId));
  await button("Importar arquivo").click();
  assert.ok((await upload).ok());
  const [material] = (await snapshot()).library;
  assert.equal(material.title, "Apostila");
  assert.ok(material.content.includes("Biblioteca"));
  const fileUrl = "/api/library/files?id=" + material.fileId;
  assert.deepEqual(await (await page.request.get(fileUrl)).body(), pdf);
  const openReader = async title => {
    const row = page.locator("tr").filter({has:page.getByText(title,{exact:true})});
    assert.equal(await row.getByRole("link", { name: /^Ler / }).count(), 0);
    await row.getByRole("link", {name:title, exact:true}).click();
    await page.waitForURL(url => url.searchParams.has("quadro") && url.searchParams.has("ler"));
    return page;
  };
  const reader = await openReader("Apostila");
  await reader.locator("canvas[width]").waitFor();
  await reader.getByLabel("Aumentar zoom").click();
  await reader.getByText("125%").waitFor();
  const progress = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library[0]?.page === 2);
  await reader.getByLabel("Próxima página").click();
  await reader.getByLabel("PDF, página 2").waitFor();
  assert.ok((await progress).ok());
  const marked = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library[0]?.bookmarks?.includes(2));
  await reader.getByLabel("Marcar página", { exact: true }).click();
  assert.ok((await marked).ok());
  await reader.getByLabel("Páginas marcadas").waitFor();
  await reader.getByLabel("Página anterior").click();
  const jump = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library[0]?.page === 2);
  await reader.getByLabel("Páginas marcadas").selectOption("2");
  assert.ok((await jump).ok());
  await reader.getByLabel("PDF, página 2").waitFor();
  await reader.getByRole("button", {name:"Voltar ao quadro"}).click();
  await page.getByRole("region", {name:"Quadro de Apostila"}).waitFor();
  await page.getByRole("button", {name:"Catálogo"}).click();
  await openReader("Apostila");
  const unmarked = reader.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.library[0].bookmarks.length === 0);
  await reader.getByLabel("Desmarcar página", { exact: true }).click();
  assert.ok((await unmarked).ok());
  await page.goto("/biblioteca");
  await button("Mais opções de Apostila").click();
  await button("Detalhes e anotações").click();
  assert.equal(await page.locator("dialog canvas").count(), 0);
  const notes = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library[0]?.notes === "Revisão");
  await page.getByLabel("Anotações", { exact: true }).fill("Revisão");
  assert.ok((await notes).ok());
  await page.reload();
  await page.getByRole("searchbox", { name: "Buscar na Biblioteca" }).fill("revisao");
  await page.getByRole("link", {name: "Apostila", exact: true}).waitFor();
  await button("Grade").click();
  for (const [name, buffer] of [
    ["Texto.txt", Buffer.from("Conteúdo do texto" + " trecho".repeat(9000) + " Fim do texto")],
    ["Resumo.md", Buffer.from("# Conteúdo Markdown")],
    ["Anexo.docx", Buffer.from(zipSync({ "word/document.xml": strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Conteúdo do DOCX</w:t></w:r></w:p></w:body></w:document>') }))],
  ]) {
    await button("Importar").click();
    await page.locator('dialog input[type=file]').setInputFiles({
      name, buffer, mimeType: "application/octet-stream",
    });
    const stored = page.waitForResponse(r => r.url().endsWith("/api/data") &&
      r.request().postDataJSON().state.library[0]?.fileName === name);
    await button("Importar arquivo").click();
    const storedRes = await stored;
    assert.ok(storedRes.ok(), `stored ${name} failed with ${storedRes.status()}`);
    assert.ok((await snapshot()).library[0].content.includes("Conteúdo"));
    const doc = await openReader(name.split(".")[0]);
    await doc.setViewportSize({ width: 375, height: 812 });
    await doc.getByRole("button", { name: "Visualizar" }).waitFor();
    if (name === "Texto.txt") {
      await doc.getByRole("button", { name: "Markdown" }).click();
      const editor = doc.getByLabel("Conteúdo do documento");
      const original = await editor.inputValue();
      assert.ok(original.length > 60000 && original.endsWith("Fim do texto"));
      const versions = doc.getByRole("button", { name: "Versões", exact: true });
      await versions.click();
      const storedVersion = doc.waitForResponse(r => r.url().endsWith("/api/data") &&
        r.request().postDataJSON().state.library[0]?.versions?.length === 1);
      await doc.getByRole("button", { name: "Guardar versão atual" }).click();
      assert.ok((await storedVersion).ok());
      await doc.getByLabel("Fechar modal").click();
      const edited = "Revisado " + original;
      const saved = doc.waitForResponse(r => r.url().endsWith("/api/data") &&
        r.request().postDataJSON().state.library[0]?.content === edited);
      await editor.fill(edited);
      await doc.getByRole("button", { name: "Salvar documento" }).click();
      assert.ok((await saved).ok());
      await doc.reload();
      await doc.getByRole("button", { name: "Markdown" }).click();
      assert.equal(await editor.inputValue(), edited);
      await versions.click();
      const restored = doc.waitForResponse(r => r.url().endsWith("/api/data") &&
        r.request().postDataJSON().state.library[0]?.content === original);
      await doc.getByRole("button", { name: "Restaurar versão" }).click();
      assert.ok((await restored).ok());
      assert.equal(await editor.inputValue(), original);
      assert.equal((await snapshot()).library[0].versions[0].content, edited);
      await doc.getByRole("button", { name: "Post-its", exact: true }).click();
      await doc.getByLabel("Novo post-it").fill("Revisar esta página");
      const pinned = doc.waitForResponse(r => r.url().endsWith("/api/data") &&
        r.request().postDataJSON().state.library[0]?.stickyNotes?.length === 1);
      await doc.getByRole("button", { name: "Fixar post-it" }).click();
      assert.ok((await pinned).ok());
      await doc.getByRole("button", { name: "Fechar Post-its" }).click();
      const layer = doc.getByLabel("Post-its colados na folha");
      for (const width of [375, 320]) {
        await doc.setViewportSize({ width, height: 812 });
        for (const action of ["Diminuir post-it", "Expandir post-it"]) {
          const control = layer.getByRole("button", { name: action });
          await control.waitFor();
          assert.ok(await layer.evaluate(el => {
            const box = el.getBoundingClientRect();
            const note = el.firstElementChild.getBoundingClientRect();
            return note.left >= box.left && note.right <= box.right &&
              note.top >= box.top && note.bottom <= box.bottom;
          }));
          await control.click();
        }
      }
    }
    if (name === "Resumo.md") {
      await doc.getByRole("button", { name: "Markdown" }).click();
      const editor = doc.getByLabel("Conteúdo do documento");
      await editor.waitFor();
      await doc.getByRole("button", { name: "Assistente IA" }).click();
      const readerModel = doc.getByLabel("Modelo de IA");
      await readerModel.getByRole("option", { name: "Meu modelo", exact: true }).waitFor({ state: "attached" });
      assert.equal(await readerModel.inputValue(), "custom:proprio");
      await readerModel.selectOption("custom:rapido");
      await doc.route("**/api/chat", async (route) => {
        assert.equal(route.request().headers()["x-caderno-model"], "custom:rapido");
        await route.fulfill({ json: { content: "## Resumo gerado pela IA\n\n- Ponto 1" } });
      }, { times: 1 });
      await doc.getByRole("button", { name: "Resumir" }).click();
      await doc.getByText("Resumo gerado pela IA").waitFor();
      await doc.getByRole("button", { name: "Inserir no editor" }).click();
      assert.ok((await editor.inputValue()).includes("Resumo gerado pela IA"));
      await doc.getByRole("button", { name: "Salvar documento" }).click();
      await doc.getByRole("button", {name:"Organizar",exact:true}).click();
      await doc.getByLabel("Pasta",{exact:true}).fill("Estudos/Aula");
      await doc.getByLabel("Vincular documento").selectOption({label:"Texto"});
      await doc.getByLabel("Descer bloco 1").click();
      const changed = doc.waitForResponse(r => r.url().endsWith("/api/data") &&
        r.request().postDataJSON().state.library[0].collection === "Estudos/Aula" &&
        r.request().postDataJSON().state.library[0].content.startsWith("## Resumo"));
      await doc.getByRole("button", {name:"Aplicar organização"}).click();
      assert.ok((await changed).ok());
      assert.equal((await snapshot()).library[0].related.length,1);
    }
    await doc.getByRole("button", { name: "Visualizar" }).click();
    await doc.locator("main article").waitFor();
    const text = await doc.locator("main article").innerText();
    assert.ok(text.includes(name.endsWith(".txt") ? "Fim do texto" : "Conteúdo"));
    assert.ok(await doc.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole("button", {name:"Catálogo"}).click();
    await page.setViewportSize({ width: 1366, height: 850 });
  }
  await page.goto("/chat");
  await page.getByRole("button", { name: "Modelo do Chat" }).getByText("Meu modelo rápido").waitFor();
  await page.goto("/biblioteca");
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1366, height: 850 });
  await logout();
  await account("segunda@example.org");
  assert.deepEqual((await (await page.request.get("/api/ai-config")).json()).models, []);
  assert.equal((await page.request.get("/api/history?revision=1")).status(),404);
  assert.equal((await (await page.request.get("/api/history")).json()).trash.length,0);
  assert.equal((await page.request.get(fileUrl)).status(), 404);
  assert.equal((await snapshot()).tasks.length, 0);
  assert.equal((await snapshot()).conversations.length, 0);
  await logout();
  await account("primeira@example.org", false);
  assert.equal((await snapshot()).tasks.length, 1);
  await page.getByRole("link", { name: "Configurações" }).click();
  await page.waitForURL("**/configuracoes");
  await page.getByRole("link", { name: "Lixeira e backup" }).click();
  await button("Backup do Caderno").click();
  const download = page.waitForEvent("download");
  await button("Exportar backup").click();
  const file = page.getByLabel("Selecionar arquivo de backup JSON");
  const backupPath = await (await download).path();
  await file.setInputFiles(backupPath);
  await button("Confirmar restauração").waitFor();
  await button("Cancelar").click();
  await file.setInputFiles({name: "invalido.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...(await snapshot()), version: 1, tasks: [null] }))});
  await page.getByText(/Arquivo inválido/).waitFor();
  assert.equal(await button("Confirmar restauração").count(), 0);
  const before = await snapshot();
  await file.setInputFiles(backupPath);
  const imported = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().method() === "PUT");
  await button("Confirmar restauração").click();
  assert.ok((await imported).ok());
  assert.deepEqual(await snapshot(), before);
  await button("Fechar modal").click();
  await page.locator('a[href="#config-conta-heading"]').click();
  await button("Recuperação da conta").click();
  await page.getByLabel("Senha atual").fill("Exemplo123!");
  await button("Gerar código").click();
  const code = await page.locator("dialog code").innerText();
  await button("Concluir").click();
  await logout();
  await button("Esqueci minha senha").click();
  await page.locator("[type=email]").fill("primeira@example.org");
  await page.getByLabel("Código de recuperação").fill(code);
  await page.locator("[type=password]").fill("SegundaSenha!");
  await button("Salvar senha e entrar").click();
  await page.waitForURL("**/hoje");
  assert.equal((await snapshot()).tasks.length, 1);
  await page.context().route("**/api/chat", route => route.fulfill({ json: { content: "Plano de teste aprovado" } }), { times: 1 });
  page.once("dialog", dialog => dialog.accept());
  await button("Sugerir plano com IA").click();
  await page.getByText("Plano de teste aprovado").waitFor();
  assert.equal((await snapshot()).tasks[0].time, "14:30");
  await page.setViewportSize({ width: 320, height: 812 });
  await page.getByText("Revisão dos últimos 7 dias").click();
  await button("hábitos").click();
  const labels = await page.locator("ol time[datetime]").evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
  assert.equal(labels.length, 7);
  assert.ok(labels.every((label, i) => !i || label.left - labels[i - 1].right > 4));
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.getByText("Por dia · hábitos registrados").waitFor();
  await page.keyboard.press("Control+k");
  const globalSearch = page.getByLabel("Buscar em todo o Caderno");
  await globalSearch.fill("Agendar reuniao");
  await page.getByRole("option", { name: /Conversas/ }).first().click();
  await page.waitForURL("**/chat?conversa=*");
  await page.getByRole("log").getByText("Agendar reunião às 14h30").waitFor();
  await button("Memória").click();
  await page.getByLabel("Preferências e objetivos").fill("Prefiro listas");
  await button("Salvar memória").click();
  await page.getByText("Salvo na conta.").waitFor();
  await button("Usar nesta conversa").click();
  await button("Pausar memória").click();
  await page.reload();
  await button("Memória").click();
  await page.getByText("Salvo na conta.").waitFor();
  assert.equal(await page.getByLabel("Preferências e objetivos").inputValue(),"Prefiro listas");
  page.once("dialog",dialog => dialog.accept());
  await button("Apagar memória").click();
  await page.getByText("0 / 1500").waitFor();
  assert.equal((await (await page.request.get("/api/memory")).json()).memory,"");
  await button("Fechar modal").click();

  await page.goto("/biblioteca");
  await page.evaluate(() => {
    window.showDirectoryPicker = async () => navigator.storage.getDirectory();
  });
  const realNote = process.env.CADERNO_NOTA_TESTE ? await readFile(process.env.CADERNO_NOTA_TESTE, "utf8") : "";
  if (realNote) await page.evaluate(async text => {
    const root = await navigator.storage.getDirectory();
    const stream = await (await root.getFileHandle("Leitura.md", {create:true})).createWritable();
    await stream.write(text);
    await stream.close();
  }, realNote);
  await page.getByText("Ferramentas", {exact:true}).click();
  await button("Obsidian Mind").click();
  await button("Escolher cofre").click();
  if (realNote) {
    await button("Leitura.md").click();
    const preview = await page.locator("dialog article").textContent();
    assert.ok(preview.includes(realNote.slice(0,500)), "A prévia deve coincidir com o arquivo de referência");
  }
  await page.getByLabel("Nova nota Markdown").fill("# Exemplo de estudo");
  await button("Criar nota em inbox").click();
  await page.getByText(/Nota criada em inbox/).waitFor();
  await page.locator("dialog button").filter({ hasText: /^inbox\// }).first().click();
  await page.locator("dialog article").getByText(/Exemplo de estudo/).waitFor();
  await button("Fechar modal").click();

  await page.goto("/configuracoes#config-offline-heading");
  await page.getByLabel("Tema do painel").selectOption("contraste");
  await page.getByLabel("Primeiro módulo do menu").selectOption("/agenda");
  await page.getByLabel("Atalho de busca").selectOption("j");
  await page.reload();
  await page.locator('[data-panel="contraste"]').waitFor();
  await page.keyboard.press("Control+j");
  await globalSearch.fill("Fim do texto");
  await page.getByRole("option", { name: /Texto.*Biblioteca/ }).first().waitFor();
  await page.keyboard.press("Escape");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.goto("/offline.html");
  const password = page.getByLabel("Senha da cópia local");
  await password.fill("ExemploOffline!");
  await button("Preparar cópia").click();
  await page.getByText("Cópia disponível sem conexão.").waitFor();
  await page.context().setOffline(true);
  try {
    await page.goto("/hoje");
    await password.fill("ExemploOffline!");
    await button("Desbloquear").click();
    await page.getByText("Cópia disponível sem conexão.").waitFor();
    for (const kind of ["tasks","habits","ideas","goals","library"]) {
      await page.getByLabel("Módulo").selectOption(kind);
      await button("Adicionar").click();
      await page.getByLabel("Título").fill("Offline " + kind);
      await button("Salvar localmente").click();
      await page.getByRole("button",{name:new RegExp("Offline " + kind + " · Pendente")}).waitFor();
    }
    await page.getByLabel("Suas anotações").fill("Anotação offline de teste");
    await button("Guardar neste dispositivo").click();
    await page.getByText("Guardado neste navegador.").waitFor();
  } finally {
    await page.context().setOffline(false);
  }
  await button("Sincronizar agora").click();
  await page.getByText(/Sincronizado. Recarregue/).waitFor();
  const synced = await snapshot();
  for (const kind of ["tasks","habits","ideas","goals","library"]) assert.ok(synced[kind].some(i => i.title === "Offline " + kind));
  await page.getByLabel("Módulo").selectOption("goals");
  await button("Adicionar").click();
  await page.getByLabel("Título").fill("Alteração concorrente");
  await button("Salvar localmente").click();
  await button("Alteração concorrente · Pendente").waitFor();
  const remote = await (await page.request.get("/api/session")).json();
  remote.state.focus.priorityTitle = "Edição de outra aba";
  assert.ok((await page.request.put("/api/data",{data:remote})).ok());
  await button("Sincronizar agora").click();
  await page.getByText(/O servidor mudou/).waitFor();
  await button("Confirmar sincronização").click();
  await page.getByText(/Sincronizado. Recarregue/).waitFor();
  assert.ok((await snapshot()).goals.some(g => g.title === "Alteração concorrente"));
  await button("Alteração concorrente").click();
  await page.getByLabel("Título").fill("Nome local");
  await button("Salvar localmente").click();
  await button("Nome local · Pendente").waitFor();
  const competing = await (await page.request.get("/api/session")).json();
  const goal = competing.state.goals.find(g => g.title === "Alteração concorrente");
  goal.title = "Nome remoto";
  goal.description = "Descrição remota";
  assert.ok((await page.request.put("/api/data",{data:competing})).ok());
  await button("Sincronizar agora").click();
  await page.getByRole("dialog").getByRole("combobox").selectOption("local");
  await button("Confirmar sincronização").click();
  await page.getByText(/Sincronizado. Recarregue/).waitFor();
  assert.equal((await snapshot()).goals.find(g => g.title === "Nome local").description,"Descrição remota");
  assert.equal((await snapshot()).focus.priorityTitle,"Edição de outra aba");
  await page.goto("/configuracoes#config-offline-heading");
  const idea = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.ideas.some(i => i.content === "Anotação offline de teste"));
  await button("Importar como ideia").click();
  assert.ok((await idea).ok());
  await page.goto("/agenda");
  await page.getByText(/Kanban da semana/).click();
  const move = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.tasks.some(t => t.inProgress));
  await page.getByLabel(/^Etapa de /).first().selectOption("1");
  assert.ok((await move).ok());
  const calendar = page.locator(".touch-pan-y");
  await calendar.evaluate(target => {
    const start = new Touch({identifier:1,target,clientX:275,clientY:20});
    const end = new Touch({identifier:1,target,clientX:40,clientY:23});
    target.dispatchEvent(new TouchEvent("touchstart",{touches:[start],bubbles:true}));
    target.dispatchEvent(new TouchEvent("touchend",{changedTouches:[end],bubbles:true}));
  });
  await page.getByRole("group",{name:"Dias da semana"}).getByText("Hoje").waitFor({state:"hidden"});
  await button("Hoje").click();
  await button("Mês").click();
  await page.locator('input[type="month"]').fill("2028-02");
  await page.getByText(/fevereiro de 2028/i).first().waitFor();
  await button("Hoje").click();
  await button("Semana").click();
  const beforeDelete = await snapshot();
  const removed = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.tasks.length === beforeDelete.tasks.length - 1);
  await page.getByRole("button",{name:/Excluir tarefa/}).first().click();
  assert.ok((await removed).ok());
  await page.goto("/configuracoes#config-dados-heading");
  await page.getByText("Lixeira e versões automáticas").click();
  const recovered = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.tasks.length === beforeDelete.tasks.length);
  await button("Recuperar").first().click();
  assert.ok((await recovered).ok());
  assert.deepEqual((await snapshot()).tasks.map(t=>t.id).sort(),beforeDelete.tasks.map(t=>t.id).sort());
  await button("Atualizar histórico").click();
  await button("Restaurar versão").first().waitFor();
  assert.equal(await button("Restaurar versão").count(),10);
  page.once("dialog", d => d.accept());
  const restored = page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().postDataJSON().state.tasks.length === beforeDelete.tasks.length-1);
  await button("Restaurar versão").first().click();
  assert.ok((await restored).ok());
  await page.locator('a[href="#config-offline-heading"]').click();
  await page.evaluate(() => {
    const event = Object.assign(new Event("beforeinstallprompt",{ cancelable:true }), {
      prompt: async () => {}, userChoice:Promise.resolve({outcome:"accepted"})
    });
    window.dispatchEvent(event);
  });
  await button("Instalar neste dispositivo").click();
  await page.getByText("Instalação solicitada.").waitFor();
  await page.getByLabel("Tema do painel").selectOption("claro");
  await page.goto("/hoje");
  await page.locator('[data-panel="claro"]').waitFor();
  await page.getByText("Personalizar Hoje").click();
  await button("Subir Revisão semanal").click();
  await page.getByRole("checkbox",{name:"Fechamento"}).uncheck();
  await page.reload();
  await page.getByText("Personalizar Hoje").click();
  assert.equal(await page.getByRole("checkbox",{name:"Fechamento"}).isChecked(),false);
  await button("Restaurar disposição inicial").click();
  if (process.env.CADERNO_CAPTURAS) {
    for (const route of ["hoje","agenda","configuracoes","chat","habitos","metas","biblioteca","ideias","foco"]) {
      await page.goto("/"+route);
      await page.locator('[data-panel="claro"]').waitFor();
      await page.addScriptTag({ path:"node_modules/axe-core/axe.min.js" });
      await page.setViewportSize({width:375,height:812});
      await delay(300);
      await page.screenshot({path:join(process.env.CADERNO_CAPTURAS,"claro-"+route+".png"),fullPage:true});
      const contrast = await page.evaluate(async()=> (await window.axe.run({runOnly:["color-contrast"]})).violations.flatMap(v=>v.nodes.map(n=>n.html.slice(0,125))));
      console.log("Contraste",route,JSON.stringify(contrast.slice(0,5)));
      if(contrast.length) report.push(route+" claro");
    }
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(report, []);
  console.log("Fluxo completo aprovado em desktop e celular.");
} finally {
  await browser?.close();
  server.kill();
  await rm(dir, { recursive: true, force: true });
}
