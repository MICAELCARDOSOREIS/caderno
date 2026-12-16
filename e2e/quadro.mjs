import assert from "node:assert/strict";

export async function quadro(page, snapshot) {
  const click = name => page.getByRole("button", { name, exact: true }).click();
  await page.goto("/biblioteca");
  const saved = page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().method() === "PUT" && r.request().postDataJSON().state.library.length > 0);
  await click("Novo quadro");
  await page.getByRole("dialog").getByLabel("Nome", {exact:true}).fill("Projeto pessoal");
  await click("Criar quadro");
  assert.ok((await saved).ok());
  const original = (await snapshot()).library[0];
  const board = page.getByRole("region", { name: "Quadro de " + original.title });
  for (const width of [1366, 375, 320]) {
    await page.setViewportSize({width, height: 812});
    await board.waitFor();
    assert.ok(await board.evaluate(el => el.childElementCount === 1 &&
      el.clientWidth > 250 && el.clientHeight > 400 &&
      getComputedStyle(el).backgroundImage.includes("radial-gradient")));
    assert.equal(await board.getByRole("button", {name:"Documento"}).count(), 1);
    await click("Catálogo");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const tabs = page.getByRole("navigation", {name:"Tipos de material"});
    assert.ok(await tabs.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (process.env.CADERNO_CAPTURAS) await page.screenshot({path:process.env.CADERNO_CAPTURAS + "/biblioteca-" + width + ".png"});
    await page.getByRole("link", {name:original.title, exact:true}).click();
  }
  await board.waitFor();
  assert.equal((await snapshot()).library[0].isBoard, true);
  await page.setViewportSize({width:1366, height:850});
  const persisted = test => page.waitForResponse(r => r.url().endsWith("/api/data") &&
    r.request().method() === "PUT" && test(r.request().postDataJSON().state.library[0].boardDocument) && r.ok());
  await click("Documento");
  const first = page.getByLabel("Página 1", {exact:true});
  await first.waitFor();
  const rect = () => first.evaluate(el => {
    const {width,height,x,y} = el.parentElement.getBoundingClientRect();
    return {width,height,x,y};
  });
  const drag = async (name, dx, dy) => {
    const handle = page.getByRole("button", {name, exact:true});
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    const x = box.x + box.width/2, y = box.y + box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y+dy,{steps:5});
    await page.mouse.up();
  };
  const initial = await rect();
  assert.ok(Math.abs(initial.height / initial.width - 297/210) < 0.01);
  await page.getByLabel("Nome do documento").fill("Notas da aula");
  await first.fill("Primeira folha");
  await drag("Mover documento", -45, 20);
  assert.ok(Math.abs((await rect()).x - initial.x + 45) < 2);
  await drag("Redimensionar documento", -60, -35);
  const resized = await rect();
  assert.ok(Math.abs(resized.width - initial.width + 60) < 2);
  await click("Tela cheia");
  await page.getByRole("dialog", {name:"Documento em tela cheia"}).waitFor();
  await click("Adicionar página");
  const second = page.getByLabel("Página 2", {exact:true});
  const savedPage = persisted(doc => doc?.pages[1] === "Segunda folha");
  await second.fill("Segunda folha");
  await savedPage;
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await page.reload();
  await first.waitFor();
  assert.equal(await first.inputValue(), "Primeira folha");
  assert.equal(await second.inputValue(), "Segunda folha");
  assert.equal(await page.getByLabel("Nome do documento").inputValue(), "Notas da aula");
  assert.ok(Math.abs((await rect()).width - resized.width) < 2);
  assert.ok(Math.abs((await rect()).x - resized.x) < 2);
  for (const width of [1366,320]) {
    await page.setViewportSize({width,height:850});
    assert.ok(await board.evaluate(el => el.scrollWidth <= el.clientWidth));
    if (process.env.CADERNO_CAPTURAS) await page.screenshot({path:process.env.CADERNO_CAPTURAS + "/folha-" + width + ".png"});
  }
  await page.setViewportSize({width:1366,height:850});

}

// Cenários anteriores preservados para a reconstrução gradual das ferramentas.
export async function quadroAnterior(page, snapshot) {
  const click = name => page.getByRole("button", { name, exact: true }).click();
  const mode = page.getByRole("combobox", {name:"Modo do quadro"});
  const switchMode = async (value, label) => {
    await page.getByRole("group", {name:"Modos do quadro"}).waitFor();
    if (await mode.isVisible()) await mode.selectOption(value);
    else await click(label);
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
  await switchMode("planning", "Planejamento");
  await click("Nova nota");
  await page.getByLabel("Título da nota").fill("Roteiro de estudos");
  await page.getByLabel("Texto da nota").fill("Revisar conceitos e separar as referências.");
  await Promise.all([saved(), click("Salvar nota")]);
  await switchMode("maps", "Mapas mentais");
  await Promise.all([saved(), click("Criar mapa mental")]);
  assert.equal(await page.getByText("Roteiro de estudos", {exact:true}).count(), 0);
  await page.getByRole("group", { name: /Mapa mental:/ }).waitFor();
  await capture("modo-mapas");
  await page.setViewportSize({width:1680,height:900});
  await click("Documentos");
  assert.equal(await page.getByRole("group", { name: /Mapa mental:/ }).count(), 0);
  await page.getByLabel("Novo documento", {exact:true}).waitFor();
  await page.setViewportSize({width:320,height:812});
  await mode.selectOption("drawing");
  await click("Caneta");
  await page.getByLabel("Opções de desenho").waitFor();
  await capture("modo-desenho-celular");
  await mode.selectOption("maps");
  await page.setViewportSize({width:1366,height:850});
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
  await switchMode("documents", "Documentos");
  await click("Nova página em blocos");
  await page.getByLabel("Título na Biblioteca").fill("Resumo da semana");
  await Promise.all([saved(), click("Concluir")]);
  await switchMode("planning", "Planejamento");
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
  await switchMode("planning", "Planejamento");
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
  await switchMode("planning", "Planejamento");
  await note.waitFor();
  await page.setViewportSize({width:1366,height:850});
  await click("Catálogo");
  await Promise.all([saved(), click("Criar mapa mental")]);
  await page.getByRole("group", { name: "Mapa mental: Novo mapa" }).waitFor();
  await page.getByLabel("Nome de Tema", { exact: true }).waitFor();
  await page.setViewportSize({width:1680,height:900});
  await click("Documentos");
  await Promise.all([saved(), click("Novo documento")]);
  await click("Formatar folha");
  const format = page.getByRole("group", {name:"Formatação do documento"});
  await Promise.all([saved(), format.getByLabel("Tamanho").selectOption("24")]);
  await capture("modo-documentos");
  await click("Mapas mentais");
  await click("Documentos");
  const editor = page.getByLabel("Editor visual estilo Word");
  assert.equal(await editor.evaluate(el => el.style.fontSize), "24px");
  await page.setViewportSize({width:320,height:812});
  await click("Formatar folha");
  await format.waitFor();
  const panel = await format.boundingBox();
  assert.ok(panel.x >= 0 && panel.x + panel.width <= 320);
  await capture("modo-documentos-celular");
  await mode.selectOption("diagrams");
  await click("Formas de diagramas");
  await capture("formas-celular");
  await page.getByLabel("Pesquisar formas").fill("hexagono");
  await Promise.all([saved(), click("Hexágono")]);
  await Promise.all([saved(), page.getByLabel("Texto do elemento").fill("Processo")]);
  await page.setViewportSize({width:1680,height:900});
  await page.getByText("Processo", {exact:true}).waitFor();
  await capture("elemento");
  const scale = page.getByRole("button", {name:"Restaurar tamanho original"});
  await Promise.all([saved(),click("Aumentar objeto")]);
  assert.equal(await scale.textContent(),"120%");
  await Promise.all([saved(),click("Diminuir objeto")]);
  assert.equal(await scale.textContent(),"100%");
  const corner=await page.locator('[data-corner="se"]').boundingBox();
  await page.mouse.move(corner.x+12,corner.y+12);
  await page.mouse.down();
  await page.mouse.move(corner.x+64,corner.y+40,{steps:6});
  await Promise.all([saved(),page.mouse.up()]);
  assert.ok(parseInt(await scale.textContent())>100);
  await Promise.all([saved(),click("Restaurar tamanho original")]);
  await Promise.all([saved(),click("Girar objeto")]);
  await Promise.all([saved(),click("Desfazer no quadro")]);
  assert.equal(await page.getByLabel("Girar objeto").textContent(),"");
  await click("Formas de diagramas");
  const picker = await page.getByRole("region", {name:"Biblioteca de formas"}).boundingBox();
  const tools = await page.getByRole("toolbar", {name:"Formatar elemento"}).boundingBox();
  assert.ok(picker.y >= tools.y + tools.height || picker.x + picker.width <= tools.x);
  await capture("formas");
  await click("Fechar formas");
  await click("Documentos");
  await click("Diagramas");
  await page.getByText("Processo", {exact:true}).waitFor();
  await click("Mais ferramentas");
  await capture("ferramentas");
  await Promise.all([saved(),click("Adicionar Planilha")]);
  const cell=id=>page.getByRole("textbox",{name:id,exact:true});
  await cell("A1").fill("4");
  await cell("A2").fill("6");
  await cell("B1").fill("=SOMA(A1:A2)");
  await cell("A1").focus();
  assert.equal(await cell("B1").inputValue(),"10");
  await Promise.all([saved(),click("Aumentar objeto")]);
  await capture("planilha");
  await click("Mais ferramentas");
  await click("Usar seleção");
  await Promise.all([saved(),click("Criar gráfico dos dados")]);
  await page.getByLabel("Tipo de gráfico").selectOption("Pizza");
  await capture("grafico");
  await page.setViewportSize({width:1366,height:850});
}
