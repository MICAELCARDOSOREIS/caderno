import assert from "node:assert/strict";

export async function testMcp(page, password) {
  const button = name => page.getByRole("button", {name,exact:true});
  await page.goto("/configuracoes#config-mcp-heading");
  await button("Configurar MCP").click();
  await page.getByLabel("Senha da conta", {exact:true}).fill(password);
  await button("Gerar token MCP").click();
  const token = await page.getByLabel("Token MCP").inputValue();
  const rpc = async (method,params={},key=token) => {
    const response = await page.request.post("/api/mcp",{
      headers: {Authorization:"Bearer "+key, Accept:"application/json, text/event-stream"},
      data:{jsonrpc:"2.0",id:1,method,params},
    });
    if (response.status() === 401) return 401;
    assert.ok(response.ok(), "HTTP "+response.status());
    const json=await response.json();
    assert.equal(json.error,undefined);
    return json.result;
  };
  const call = (name,args) => rpc("tools/call",{name,arguments:args});
  const read = async section => JSON.parse((await call("ler_dados",{section})).content[0].text);
  const tools = await rpc("tools/list");
  assert.ok(tools.tools.some(t=>t.name==="alterar_registro"));
  const {revision} = await read("ideas");
  const result = await call("executar_acoes",{revision,actions:[{type:"idea",title:"Ideia de teste"}]});
  assert.equal(result.isError,false);
  const ideas=await read("ideas");
  const id=ideas.items.find(row=>row.value.title==="Ideia de teste").id;
  const edit={revision,section:"ideas",id,operacao:"editar",dados:{title:"Ideia editada"}};
  assert.equal((await call("alterar_registro",edit)).isError,true);
  assert.equal((await call("alterar_registro",{...edit,revision:ideas.revision})).isError,false);
  assert.ok((await read("ideas")).items.some(row=>row.value.title==="Ideia editada"));
  const diary = await read("diary");
  const entry = {section:"diary",id:"2026-12-14",operacao:"criar",revision:diary.revision,dados:{title:"Teste",text:"Texto privado"}};
  assert.equal((await call("alterar_registro",entry)).isError,false);
  assert.equal((await read("diary")).items[0].value.text,"Texto privado");
  assert.equal((await call("alterar_registro",{section:"diary",id:entry.id,operacao:"excluir",revision:diary.revision+1})).isError,false);
  assert.equal((await read("diary")).total,0);
  const restricted=await page.request.post("/api/mcp-access",{data:{action:"issue",read:true,password}});
  const limited=(await restricted.json()).token;
  assert.equal(await rpc("tools/list"),401);
  const list=await rpc("tools/list",{},limited);
  assert.deepEqual(list.tools.map(t=>t.name).sort(),["consultar_caderno","propor_acoes"]);
  page.once("dialog",dialog=>dialog.accept());
  await Promise.all([page.waitForResponse(r=>r.url().endsWith("/mcp-access") && r.request().method()==="POST"),button("Revogar acesso").click()]);
  assert.equal(await rpc("tools/list",{},limited),401);
}
