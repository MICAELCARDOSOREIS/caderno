"use client";

import { useState } from "react";
import { getTodayISO } from "@/shared/lib/date";
import { Button, Modal } from "@/shared/ui";

type Directory = FileSystemDirectoryHandle & {
  values(): AsyncIterableIterator<FileSystemHandle>;
};
type Entry = { path: string; handle: FileSystemFileHandle };
const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

async function scan(dir: FileSystemDirectoryHandle, list: Entry[], prefix = "") {
  for await (const handle of (dir as Directory).values()) {
    if (list.length >= 5000) break;
    if (handle.name.startsWith(".") || handle.name === "node_modules") continue;
    const path = prefix + handle.name;
    if (handle.kind === "directory") {
      await scan(handle as FileSystemDirectoryHandle, list, path + "/");
    } else if (/\.md$/i.test(path)) {
      list.push({ path, handle: handle as FileSystemFileHandle });
    }
  }
}

export function Vault() {
  const [open, setOpen] = useState(false);
  const [root, setRoot] = useState<FileSystemDirectoryHandle>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setStatus("");
    try {
      await work();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setStatus("Não foi possível acessar o cofre. Confira a pasta e as permissões do navegador.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    const browser = window as Window & {
      showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
    };
    if (!browser.showDirectoryPicker) {
      setStatus("A seleção de pasta requer Chrome ou Edge em HTTPS ou localhost.");
      return;
    }
    const dir = await browser.showDirectoryPicker();
    const files: Entry[] = [];
    setStatus("Procurando notas Markdown…");
    await scan(dir, files);
    setRoot(dir);
    setEntries(files);
    setPreview("");
    setStatus(
      files.length === 5000
        ? "Exibindo as primeiras 5.000 notas."
        : files.length + " notas encontradas.",
    );
  }

  async function save() {
    if (!root || !note.trim()) return;
    const folder = await root.getDirectoryHandle("inbox", { create: true });
    const name = getTodayISO() + "-caderno-" + crypto.randomUUID() + ".md";
    const file = await folder.getFileHandle(name, { create: true });
    const stream = await file.createWritable();
    await stream.write(note.trim() + "\n");
    await stream.close();
    setEntries([{ path: "inbox/" + name, handle: file }, ...entries]);
    setNote("");
    setQuery("");
    setStatus("Nota criada em inbox/" + name);
  }

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Obsidian Mind
      </Button>
      <Modal
        open={open}
        title="Obsidian Mind"
        onClose={() => setOpen(false)}
        subtitle="Escolha a raiz do cofre. A busca por caminho e a leitura acontecem neste dispositivo."
      >
        <div className="space-y-3 text-sm">
          <Button disabled={busy} onClick={() => run(connect)}>
            {root ? "Trocar pasta" : "Escolher cofre"}
          </Button>
          <p role="status" className="break-all">
            {status}
          </p>
          {root && (
            <>
              <p className="break-all">{root.name}</p>
              <input
                aria-label="Buscar nota no cofre"
                placeholder="Nome da nota ou pasta"
                className="w-full rounded-lg bg-[var(--surface-dark-bg)] p-3"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="max-h-44 overflow-auto">
                {entries
                  .filter((e) => normalize(e.path).includes(normalize(query)))
                  .slice(0, 80)
                  .map((entry) => (
                    <button
                      key={entry.path}
                      disabled={busy}
                      className="block w-full break-all rounded-lg p-2 text-left hover:bg-[var(--surface-dark-elevated)]"
                      onClick={() =>
                        run(async () => {
                          const file = await entry.handle.getFile();
                          setPreview(
                            entry.path +
                              "\n\n" +
                              (await file.slice(0, 200000).text()) +
                              (file.size > 200000 ? "\n… Prévia limitada a 200 KB." : ""),
                          );
                        })
                      }
                    >
                      {entry.path}
                    </button>
                  ))}
              </div>
              {preview && (
                <article className="max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-[var(--surface-dark-bg)] p-3">
                  {preview}
                </article>
              )}
              <textarea
                className="w-full rounded-lg bg-[var(--surface-dark-bg)] p-3"
                rows={4}
                aria-label="Nova nota Markdown"
                placeholder="Nova nota Markdown"
                disabled={busy}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button disabled={busy || !note.trim()} onClick={() => run(save)}>
                Criar nota em inbox
              </Button>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
