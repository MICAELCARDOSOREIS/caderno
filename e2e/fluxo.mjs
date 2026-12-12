import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { zipSync, strToU8 } from "fflate";
import { chromium } from "playwright";

const dir = await mkdtemp(join(tmpdir(), "caderno-"));
const baseURL = "http://127.0.0.1:3417";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3417"], {
  env: { ...process.env, CADERNO_DB_PATH: join(dir, "test.sqlite"), NVIDIA_API_KEY: "" },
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
  await inspect("", "landing");
  await inspect("entrar");
  await inspect("criar-conta");
  await page.goto("/agenda");
  await page.waitForURL("**/entrar");
  await account("primeira@example.org");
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
  await page.setViewportSize({ width: 375, height: 812 });
  await button("Abrir menu").click();
  await page.getByRole("link", { name: "Chat IA" }).click();
  await button("Histórico").click();
  await page.getByPlaceholder("Pesquisar").waitFor();
  await button("Histórico").click();
  const model = page.getByLabel("Modelo do Chat");
  await model.click();
  await button("Nemotron 3.5 Lightning").click();
  await page.getByLabel("Usar meu dia").check();
  await model.click();
  await page.getByLabel("Buscar modelo").fill("bolt");
  await button("Nemotron 3.5 Bolt").click();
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
  await button("Nemotron 3 Ultra").click();
  await page.route("**/api/chat", route => route.fulfill({ json: {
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
  for (const route of ["hoje", "agenda", "chat", "habitos", "ideias", "metas", "biblioteca", "foco"]) {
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
  await button("Adicionar item").click();
  const printStyle = await page.addStyleTag({ content: "@media print { body::after { display:block; break-before:page; content:'Segunda página'; } }" });
  const pdf = await page.pdf();
  await printStyle.evaluate(el => el.remove());
  await page.locator('dialog input[type=file]').setInputFiles({
    name: "Apostila.pdf", mimeType: "application/pdf", buffer: pdf,
  });
  const upload = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library.some(i => i.fileId));
  await button("Salvar material").click();
  assert.ok((await upload).ok());
  const [material] = (await snapshot()).library;
  assert.equal(material.title, "Apostila");
  assert.ok(material.content.includes("Biblioteca"));
  const fileUrl = "/api/library/files?id=" + material.fileId;
  assert.deepEqual(await (await page.request.get(fileUrl)).body(), pdf);
  const openReader = async name => {
    const opened = page.waitForEvent("popup");
    await page.getByRole("link", { name, exact: true }).click();
    const reader = await opened;
    reader.on("pageerror", error => errors.push(error.message));
    await reader.waitForURL("**/biblioteca/ler/**");
    return reader;
  };
  const reader = await openReader("Ler PDF");
  await reader.locator("canvas[width]").waitFor();
  await reader.getByLabel("Aumentar zoom").click();
  await reader.getByText("125%").waitFor();
  const progress = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().postDataJSON().state.library[0]?.page === 2);
  await reader.getByLabel("Próxima página").click();
  await reader.getByLabel("PDF, página 2").waitFor();
  assert.ok((await progress).ok());
  await reader.close();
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
    await button("Adicionar item").click();
    await page.locator('dialog input[type=file]').setInputFiles({
      name, buffer, mimeType: "application/octet-stream",
    });
    const stored = page.waitForResponse(r => r.url().endsWith("/api/data") &&
      r.request().postDataJSON().state.library[0]?.fileName === name);
    await button("Salvar material").click();
    assert.ok((await stored).ok());
    assert.ok((await snapshot()).library[0].content.includes("Conteúdo"));
    const doc = await openReader(name.split(".")[0]);
    await doc.setViewportSize({ width: 375, height: 812 });
    await doc.locator("article").waitFor();
    const text = await doc.locator("article").innerText();
    assert.ok(text.includes(name.endsWith(".txt") ? "Fim do texto" : "Conteúdo"));
    assert.ok(await doc.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await doc.close();
  }
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1366, height: 850 });
  await logout();
  await account("segunda@example.org");
  assert.equal((await page.request.get(fileUrl)).status(), 404);
  assert.equal((await snapshot()).tasks.length, 0);
  assert.equal((await snapshot()).conversations.length, 0);
  await logout();
  await account("primeira@example.org", false);
  assert.equal((await snapshot()).tasks.length, 1);
  await page.getByRole("link", { name: "Configurações" }).click();
  await page.waitForURL("**/configuracoes");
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
  assert.deepEqual(errors, []);
  assert.deepEqual(report, []);
  console.log("Fluxo completo aprovado em desktop e celular.");
} finally {
  await browser?.close();
  server.kill();
  await rm(dir, { recursive: true, force: true });
}
