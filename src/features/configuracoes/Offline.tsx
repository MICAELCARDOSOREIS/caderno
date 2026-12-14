import { useEffect, useState } from "react";
import { Button, Card } from "@/shared/ui";
import { useCaderno } from "@/shared/lib/caderno-store";

const key = "caderno-offline-note";
export function Offline() {
  const { addIdea, state } = useCaderno();
  const [note, setNote] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => setNote(localStorage.getItem(key) || "");
    read();
    window.addEventListener("storage", read);
    if ("serviceWorker" in navigator) void navigator.serviceWorker.ready.then(() => setReady(true));
    return () => window.removeEventListener("storage", read);
  }, []);
  const imported = state.ideas.some(i => i.content === note);
  return <Card className="space-y-3 p-4 text-sm sm:p-6">
    <h2 className="text-base font-semibold">Instalação e uso offline</h2>
    <p className="text-[var(--text-dark-secondary)]">No menu do navegador, escolha Instalar aplicativo ou Adicionar à Tela de Início. {ready ? "Área offline disponível. Prepare a cópia antes de desconectar." : "O modo offline ainda não está disponível."}</p>
    <a className="inline-block underline underline-offset-4" href="/offline.html">Abrir área offline</a>
    {note.trim() && <div className="space-y-3">
      <p className="max-h-44 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[var(--surface-dark-bg)] p-3">{note}</p>
      {imported ? <p>Já existe uma ideia com este texto. Confira a sincronização antes de apagar a cópia local.</p> :
        <Button size="sm" onClick={() => addIdea({ title: note.trim().split("\n")[0].slice(0,80), content: note,
          pinned: false, draft: false, category: "personal" })}>Importar como ideia</Button>}
      <Button variant="ghost" size="sm" onClick={() => {
        if (localStorage.getItem(key) === note && confirm("Apagar este rascunho do navegador?")) {
          localStorage.removeItem(key);
          setNote("");
        }
      }}>Apagar cópia local</Button>
    </div>}
  </Card>;
}
