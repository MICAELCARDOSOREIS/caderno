import assert from "node:assert/strict";
import { join } from "node:path";

export async function studio(page, button, snapshot) {
  const dialog=page.getByRole("dialog");
  const click=name=>dialog.getByRole("button",{name,exact:true}).click();
  const output=process.env.CADERNO_CAPTURAS;
  const waitForSave=test=>page.waitForResponse(r=>r.url().endsWith("/api/data") && test(r.request().postDataJSON().state));
  const capture=async name=>{
    if(output) await page.screenshot({path:join(output,name+".png")});
    assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  };
  await button("Abrir cópia no Quadro").click();
  await page.getByRole("region", {name:/Quadro de /}).waitFor();
  assert.equal(await page.locator("[data-map-group]").count(), 0);
  await button("Catálogo").click();
  await button("Novo quadro").click();
  await dialog.getByLabel("Nome", {exact:true}).fill("Estudo");
  const created=waitForSave(s=>s.library.some(i=>i.title==="Estudo"));
  await button("Criar quadro").click();
  assert.ok((await created).ok());
  await page.getByRole("region", {name:"Quadro de Estudo"}).waitFor();
  await button("Catálogo").click();
  await page.getByText("Ferramentas", {exact:true}).click();
  await button("Grafo de conhecimento").click();
  const linked=waitForSave(s=>s.links?.length===1);
  await click("Vincular");
  assert.ok((await linked).ok());
  await capture("grafo");
  await click("Fechar modal");
  const state=await snapshot();
  assert.ok(state.library.some(i=>i.isBoard && i.title==="Estudo"));
  await page.goto("/chat");
  await button("Contexto do projeto").click();
  await dialog.getByRole("checkbox").check();
  await dialog.locator("pre").filter({hasText:"Estudo"}).waitFor();
  await click("Usar apenas no próximo envio");
  const input=page.getByLabel("Mensagem",{exact:true});
  for (const expected of [true,false]) {
    const request=page.waitForRequest(r=>r.url().endsWith("/api/chat"));
    await page.route("**/api/chat",route=>route.fulfill({json:{content:expected?"Primeira análise":"Segunda análise"}}),{times:1});
    await input.fill("Consulte o projeto");
    await input.press("Enter");
    const payload=(await request).postDataJSON();
    assert.equal(!!payload.context,expected);
    if(expected) assert.ok(payload.context.includes("Estudo")&&payload.context.includes("Catálogo"));
    await page.getByText(expected?"Primeira análise":"Segunda análise",{exact:true}).waitFor();
  }
  await page.evaluate(()=>{
    Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{speak:u=>{document.title=u.text;},cancel:()=>{}}});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class{constructor(text){this.text=text;}}});
  });
  await button("Ouvir resposta").click();
  assert.equal(await page.title(),"Segunda análise");
  await button("Parar leitura").click();
  await input.fill("O que é inteligência artificial?");
  await input.press("Enter");
  await page.getByRole("link",{name:/OCDE/}).waitFor();
  await button("Buscar estudos").click();
  const terms=page.getByLabel(/Termos para buscar na Crossref/);
  await terms.fill("ab");
  await input.fill("Qual o impacto observado?");
  assert.equal(await page.getByRole("button",{name:"Enviar mensagem"}).isDisabled(),true);
  await terms.fill("generative AI");
  const studyReq=page.waitForRequest(r=>r.url().endsWith("/api/chat"));
  await page.route("**/api/chat",route=>route.fulfill({json:{content:"Síntese com [1].\n\n## Resumos localizados na Crossref\n\n- [1] [Estudo teste](https://doi.org/10.1093/qje/qjae044)"}}),{times:1});
  await input.press("Enter");
  assert.equal((await studyReq).postDataJSON().research,"generative AI");
  await page.getByRole("link",{name:"Estudo teste"}).waitFor();
  await page.goto("/hoje");
  await page.getByText(/Produtividade mensal ·/).click();
  await page.getByLabel("Mês da análise").fill("2028-02");
  await page.getByRole("button",{name:/Minutos de foco/}).click();
  console.log("Estúdio, grafo, contexto, leitura por voz simulada e métricas aprovados.");
}
