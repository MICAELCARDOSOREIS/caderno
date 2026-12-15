import assert from "node:assert/strict";

export async function quadro(page, snapshot) {
  const click = name => page.getByRole("button", { name, exact: true }).click();
  const pickMenu = async (menuName, itemPattern) => {
    await click(menuName);
    await page.getByRole("menuitem", { name: itemPattern }).click();
  };
  const saved = () => page.waitForResponse(r => r.url().endsWith("/api/data") && r.request().method() === "PUT" && r.ok());
  const capture = async name => {
    if (process.env.CADERNO_CAPTURAS)
      await page.screenshot({path: process.env.CADERNO_CAPTURAS + "/quadro-" + name + ".png"});
  };
  await page.goto("/biblioteca");
  await page.getByRole("heading", {name:"Biblioteca",exact:true}).waitFor();
  for (const title of ["Projeto pessoal", "Caderno de estudo"]) {
    await click("Criar página");
    await page.getByLabel("Título na Biblioteca").fill(title);
    await Promise.all([saved(), click("Concluir")]);
    await click("Catálogo");
  }
  const enter = title => page.getByRole("link", {name:title,exact:true}).click();
  await capture("inicio");
  const actionRow = page.locator("tbody tr").first().locator("td").last();
  assert.ok(await actionRow.evaluate(cell => cell.clientHeight < 100));
  await enter("Caderno de estudo");
  await page.getByRole("region", {name:"Quadro de Caderno de estudo"}).waitFor();
  await page.goBack();
  await enter("Caderno de estudo");
  await click("Nova nota");
  await page.getByLabel("Título da nota").fill("Roteiro de estudos");
  await page.getByLabel("Texto da nota").fill("Revisar conceitos e separar as referências.");
  await Promise.all([saved(), click("Salvar nota")]);
  await Promise.all([saved(), pickMenu("Mapas e documentos", /Criar mapa mental/i)]);
  await page.getByRole("group", { name: /Mapa mental:/ }).waitFor();
  const titleUpdated = page.waitForResponse(
    r => r.url().endsWith("/api/data") && r.request().method() === "PUT" && r.ok() &&
      r.request().postDataJSON().state.library.some(i => i.title === "Ideias para o projeto"),
  );
  await page.getByLabel("Título do mapa", { exact: true }).fill("Ideias para o projeto");
  await titleUpdated;
  await click("Adicionar conceito");
  await click("Conexões");
  await page.getByLabel("Conectar ao conceito", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Rótulo da conexão", { exact: true }).fill("origina");
  const edgeSaved = page.waitForResponse(
    r => r.url().endsWith("/api/data") && r.request().method() === "PUT" && r.ok() &&
      r.request().postDataJSON().state.library.some(i => i.studio?.edges?.some(e => e.label === "origina")),
  );
  await click("Conectar");
  await edgeSaved;
  await page.locator("svg text", { hasText: "origina" }).waitFor();
  await click("Fechar painel de conexões");
  await pickMenu("Mapas e documentos", /Criar página/i);
  await page.getByLabel("Título na Biblioteca").fill("Resumo da semana");
  await Promise.all([saved(), click("Concluir")]);
  await click("Conectar materiais");
  const note = page.getByText("Roteiro de estudos", {exact:true});
  await note.click();
  await Promise.all([saved(), page.getByText("Ideias para o projeto",{exact:true}).click()]);
  await page.locator("path[data-link]").first().waitFor({state:"attached"});
  const box = await note.boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 42, {steps:8});
  await Promise.all([saved(), page.mouse.up()]);
  assert.equal(await page.getByRole("dialog").count(),0);
  const position = (await snapshot()).library.find(i=>i.sticky).position;
  assert.ok(position);
  const zoomReadout = page.getByTitle("Restaurar visualização");
  const beforeZoom = Number.parseInt(await zoomReadout.innerText(), 10);
  await click("Aumentar zoom");
  await page.getByText(`${Math.round(beforeZoom * 1.25)}%`, { exact: true }).waitFor();
  await click("Enquadrar tudo");
  await capture("materiais");
  await page.reload();
  await note.waitFor();
  assert.deepEqual((await snapshot()).library.find(i=>i.sticky).position, position);
  await page.locator("path[data-link]").first().waitFor({state:"attached"});
  await page.setViewportSize({width:375,height:812});
  await click("Enquadrar tudo");
  await capture("celular");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:true});
  try {
    const mobile = await note.boundingBox();
    const touch = (type, dx) => cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{x:mobile.x + 15 + dx, y:mobile.y + 6}],
    });
    await touch("touchStart", 0);
    for (let i = 1; i <= 6; i++) await touch("touchMove", i * 7);
    await Promise.all([saved(), touch("touchEnd", 0)]);
    assert.ok((await snapshot()).library.find(i=>i.sticky).position.x > position.x);
  } finally {
    await cdp.send("Emulation.setTouchEmulationEnabled", {enabled:false});
    await cdp.detach();
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  const boardSearch = page.getByRole("searchbox", { name: "Buscar no quadro" });
  await boardSearch.locator("..").click();
  await boardSearch.fill("referencias");
  await note.click();
  assert.equal(await page.getByLabel("Texto da nota").inputValue(), "Revisar conceitos e separar as referências.");
  await click("Fechar modal");
  await click("Catálogo");
  await page.getByText("Materiais salvos", {exact:true}).waitFor();
  await capture("catalogo-celular");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
  await enter("Projeto pessoal");
  assert.equal(await note.count(), 0);
  await click("Catálogo");
  await enter("Caderno de estudo");
  await note.waitFor();
  await page.setViewportSize({width:1366,height:850});
  await click("Catálogo");
  await Promise.all([saved(), click("Criar mapa mental")]);
  await page.getByRole("group", { name: "Mapa mental: Novo mapa" }).waitFor();
  await page.getByLabel("Nome de Tema", { exact: true }).waitFor();
}
