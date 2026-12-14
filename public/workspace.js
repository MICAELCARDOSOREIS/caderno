const el = id => document.getElementById(id);
const enc = new TextEncoder();
const db = await new Promise((resolve,reject) => {
  const request = indexedDB.open("caderno-protegido",1);
  request.onupgradeneeded = () => request.result.createObjectStore("copies");
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
}).catch(() => null);
let originals = {};
let key, salt, snapshot, version, pending, editing = false;
function readOrWrite(change) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction("copies",change ? "readwrite" : "readonly");
    const store = tx.objectStore("copies");
    const request = store.get("local");
    request.onsuccess = () => {
      if (!change) return;
      if (version !== request.result?.version) {
        tx.abort();
        return;
      }
      if (change.remove) store.delete("local");
      else store.put(change,"local");
    };
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(Error("A cópia mudou em outra aba ou não há espaço. Confira antes de recarregar."));
  });
}
const message = text => { el("feedback").textContent = text; };
const saved = db && await readOrWrite();
if (!db) {
  message("O armazenamento local está indisponível.");
  el("unlock").disabled = true;
}
if (saved) el("unlock").textContent = "Desbloquear";
async function persist(next, dirty, before = {}) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify({next,dirty,originals:before})));
  const stamp = crypto.randomUUID();
  await readOrWrite({salt,iv,data,version:stamp});
  originals = before;
  snapshot = next;
  pending = dirty;
  version = stamp;
}
async function session() {
  const response = await fetch("/api/session",{cache:"no-store"});
  if (!response.ok) throw Error("Entre na conta do Caderno em outra aba e tente de novo.");
  return response.json();
}
async function run(action) {
  const controls = Array.from(document.querySelectorAll("input, textarea, button, select")).filter(c => !c.disabled);
  controls.forEach(c => c.disabled = true);
  try { await action(); }
  catch (err) {
    message(err.name === "OperationError" ? "Senha incorreta ou arquivo inválido." :
      err instanceof TypeError ? "Sem conexão. A cópia local continua disponível." : err.message);
  } finally { controls.forEach(c => c.disabled = false); }
}
el("access").onsubmit = event => {
  event.preventDefault();
  run(async () => {
    salt = saved?.salt ?? crypto.getRandomValues(new Uint8Array(16));
    const seed = await crypto.subtle.importKey("raw",enc.encode(el("pass").value),"PBKDF2",false,["deriveKey"]);
    el("pass").value = "";
    key = await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:600000,hash:"SHA-256"},seed,
      {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
    if (saved) {
      const raw = await crypto.subtle.decrypt({name:"AES-GCM",iv:saved.iv},key,saved.data);
      const {next,dirty,originals:before = {}} = JSON.parse(new TextDecoder().decode(raw));
      originals = before;
      snapshot = next;
      pending = dirty;
      version = saved.version;
    } else await persist(await session(),false);
    el("access").hidden = true;
    el("workspace").hidden = false;
    show();
    message(pending ? "Há edições locais para sincronizar." : "Cópia disponível sem conexão.");
  });
};
const today = () => new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
function button(label, click) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.onclick = click;
  return b;
}
function show() {
  editing = false;
  el("edit").hidden = true;
  el("edit").replaceChildren();
  el("sync").disabled = el("kind").disabled = false;
  const kind = el("kind").value;
  const list = el("items");
  list.replaceChildren(button("Adicionar", () => edit(kind)));
  for (const item of snapshot.state[kind]) {
    if (kind === "library" && (item.studio || item.trashed || item.truncated || item.type === "Link" ||
      /\.pdf$/i.test(item.fileName || "") || (item.fileId && item.content === undefined))) continue;
    const changed = Array.isArray(pending) && pending.includes(kind + ":" + item.id);
    list.append(button((item.time ? item.date + " · " + item.time + " · " : "") + item.title + (changed ? " · Pendente" : ""), () => edit(kind,item)));
  }
}
function edit(kind, item) {
  editing = true;
  el("sync").disabled = el("kind").disabled = true;
  el("items").replaceChildren();
  const form = el("edit");
  form.hidden = false;
  const data = item ? structuredClone(item) : Object.assign({id:crypto.randomUUID()}, {
    tasks:{category:"personal",subtitle:"",date:today(),time:"09:00",completed:false},
    habits:{frequency:"Diário",description:"",dates:[],completedToday:false},
    ideas:{category:"personal",content:"",draft:true,pinned:false,dateLabel:today()},
    goals:{description:"",badgeLabel:"Projeto",role:"work",current:0,target:1,unitLabel:"itens"},
    library:{type:"Documento",addedLabel:today(),subtitle:"",content:""},
  }[kind]);
  function field(name,label,type="text") {
    const wrap = document.createElement("label");
    const node = document.createElement(type === "textarea" ? "textarea" : "input");
    if (type === "textarea") node.rows = 10;
    else node.type = type;
    node.required = !["checkbox","textarea"].includes(type);
    if (type === "number") node.min = name === "target" ? "1" : "0";
    node.value = data[name] ?? "";
    if (type === "checkbox") node.checked = !!data[name];
    node.oninput = () => { data[name] = type === "checkbox" ? node.checked : type === "number" ? node.valueAsNumber : node.value; };
    wrap.append(label,node);
    form.append(wrap);
  }
  field("title","Título");
  if (kind === "tasks") {
    field("date","Data","date"); field("time","Horário","time"); field("subtitle","Descrição","textarea"); field("completed","Concluída","checkbox");
  } else if (kind === "habits") {
    data.completedToday = data.dates?.includes(today()) ?? data.completedToday;
    field("description","Descrição","textarea"); field("completedToday","Feito hoje","checkbox");
  } else if (kind === "ideas") {
    field("content","Anotação","textarea"); field("draft","Rascunho","checkbox"); field("pinned","Fixada","checkbox");
  } else if (kind === "goals") {
    field("current","Progresso","number"); field("target","Objetivo","number"); field("unitLabel","Unidade"); field("description","Descrição","textarea");
  } else field("content","Conteúdo Markdown","textarea");
  const save = button("Salvar localmente",null);
  save.type = "submit";
  form.append(document.createElement("br"),save,button("Cancelar",show));
  form.onsubmit = event => {
    event.preventDefault();
    run(async () => {
      if (!data.title.trim()) throw Error("Informe o título.");
      if (kind === "habits") {
        const dates = new Set(data.dates);
        if (data.completedToday) dates.add(today()); else dates.delete(today());
        data.dates = [...dates];
      }
      const next = structuredClone(snapshot);
      if (item) next.state[kind] = next.state[kind].map(row => row.id === data.id ? data : row);
      else next.state[kind].push(data);
      if (enc.encode(JSON.stringify(next)).length > 5000000) throw Error("O limite da conta é 5 MB.");
      const changes = Array.isArray(pending) ? pending : [];
      const entry = kind + ":" + data.id;
      const before = changes.includes(entry) ? originals : {...originals,[entry]:item ?? null};
      await persist(next,[...new Set([...changes, entry])],before);
      show();
      message("Salvo neste dispositivo. Sincronização pendente.");
    });
  };
}
el("kind").onchange = show;
el("lock").onclick = () => location.reload();
el("forget").onclick = () => run(async () => {
  if (!confirm("Apagar a cópia local, incluindo edições não sincronizadas?")) return;
  await readOrWrite({remove:true});
  editing = false;
  location.reload();
});
// A base de cada edição permanece dentro da cópia criptografada.
async function reconcile(remote) {
  if (!Array.isArray(pending)) throw Error("Cópia antiga. Confira os dados pendentes manualmente.");
  const dialog = document.createElement("dialog");
  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("h2");
  heading.textContent = "O servidor mudou";
  dialog.setAttribute("aria-label",heading.textContent);
  form.append(heading);
  const labels = {title:"Título",content:"Texto",description:"Descrição",subtitle:"Descrição",
    date:"Data",time:"Horário",completed:"Conclusão",dates:"Dias",completedToday:"Feito hoje",
    draft:"Rascunho",pinned:"Fixada",current:"Progresso",target:"Objetivo",unitLabel:"Unidade"};
  const same = (a,b) => JSON.stringify(a) === JSON.stringify(b);
  const choices = [];
  for (const entry of pending) {
    const kind = entry.slice(0,entry.indexOf(":"));
    const id = entry.slice(kind.length+1);
    const list = remote.state[kind];
    const local = snapshot.state[kind].find(row => row.id === id);
    const server = list.find(row => row.id === id);
    const base = originals[entry];
    if (base === undefined || !local) throw Error("Edição sem versão inicial. Compare manualmente antes de sincronizar.");
    const title = document.createElement("h3");
    title.textContent = local.title;
    form.append(title);
    if (same(server,local)) continue;
    function choose(label, here, there, apply) {
      const wrap = document.createElement("label");
      const select = document.createElement("select");
      select.required = true;
      select.append(new Option("Escolha uma versão",""),new Option("Usar deste dispositivo","local"),new Option("Manter servidor","remote"));
      wrap.append(label + "\nNeste dispositivo · " + here + "\nServidor · " + there,select);
      form.append(wrap);
      choices.push(() => { if (select.value === "local") apply(); });
    }
    if (!server && base === null) {
      list.push(local);
      form.append("Novo item deste dispositivo.");
    } else if (!server || !base || server.trashed) {
      choose("Registro completo",JSON.stringify(local),server ? JSON.stringify(server) : "Excluído",
        () => { if (server) list[list.indexOf(server)] = local; else list.push(local); });
    } else {
      for (const field of Object.keys(labels)) {
        if (same(local[field],base[field]) || same(local[field],server[field])) continue;
        const apply = () => { server[field] = local[field]; };
        if (same(server[field],base[field])) {
          apply();
          form.append(document.createTextNode(labels[field] + " atualizado neste dispositivo. "));
        } else choose(labels[field],JSON.stringify(local[field]),JSON.stringify(server[field]),apply);
      }
    }
  }
  const accept = button("Confirmar sincronização",null);
  accept.type = "submit";
  accept.value = "apply";
  form.append(document.createElement("hr"),accept,button("Cancelar",() => dialog.close()));
  dialog.append(form);
  document.body.append(dialog);
  const closed = new Promise(resolve => dialog.onclose = resolve);
  dialog.showModal();
  await closed;
  dialog.remove();
  if (dialog.returnValue !== "apply") return false;
  choices.forEach(apply => apply());
  return true;
}
el("sync").onclick = () => run(async () => {
  if (editing) return;
  const remote = await session();
  if (remote.state.user.email !== snapshot.state.user.email) throw Error("Entre na mesma conta usada para criar a cópia.");
  if (pending) {
    const conflict = "O servidor mudou. A cópia local foi mantida. Sincronize novamente para conferir as alterações.";
    let next = snapshot;
    if (remote.revision !== snapshot.revision) {
      if (!await reconcile(remote)) return message("A cópia local foi mantida. Sincronização pendente.");
      next = remote;
    }
    const response = await fetch("/api/data",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(next)});
    if (!response.ok) throw Error(response.status === 409 ? conflict : "O servidor não aceitou os dados. A cópia local foi mantida.");
    await persist({...next,revision:(await response.json()).revision},false);
  } else await persist(remote,false);
  show();
  message("Sincronizado. Recarregue outras abas abertas.");
});
window.addEventListener("beforeunload",event => {
  if (editing) { event.preventDefault(); event.returnValue = true; }
});
window.addEventListener("online", () => {
  if (pending) message("Conexão restabelecida. Use Sincronizar agora.");
});
