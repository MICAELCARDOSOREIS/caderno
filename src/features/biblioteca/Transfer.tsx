import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { catalog, duplicate } from "./library";
import styles from "./library.module.css";

export function Transfer() {
  const { state, addLibraryItem } = useCaderno();
  const [notice, notify] = useState("");
  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            state.library.filter((i) => !i.trashed),
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
    );
    link.download = "biblioteca.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  async function load(file: File) {
    try {
      if (file.size > 4000000) throw Error();
      const entries = catalog.parse(JSON.parse(await file.text()));
      const existing = [...state.library];
      const fresh = entries.filter((i) => {
        if (existing.some((j) => duplicate(i, j))) return false;
        existing.push({ ...i, id: "", addedLabel: "" });
        return true;
      });
      if (
        new Blob([JSON.stringify({ ...state, library: existing })]).size +
          fresh.length * 80 >
        4800000
      ) {
        notify("Catálogo excede o espaço disponível.");
        return;
      }
      // O catálogo recebe novos IDs na importação. Vincule cada cartão ao novo documento.
      const ids = new Map<string, string>();
      for (const { id, ...item } of fresh.reverse().filter(i => !i.boardId)) {
        const created = addLibraryItem(item);
        if (id) ids.set(id, created);
      }
      for (const item of fresh) {
        if (item.boardId) addLibraryItem({ ...item, boardId: ids.get(item.boardId) });
      }
      notify(
        "Importados: " +
          fresh.length +
          ". Duplicados ignorados: " +
          (entries.length - fresh.length) +
          ".",
      );
    } catch {
      notify("Use um catálogo JSON válido de até 4 MB.");
    }
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer">Importar e exportar</summary>
      <p className="my-3">
        Catálogo JSON sem lixeira. Os anexos permanecem na conta de origem.
      </p>
      <div className={styles.tools}>
        <button onClick={download}>Exportar</button>
        <label>
          Importar
          <input
            type="file"
            accept=".json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void load(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p role="status">{notice}</p>
    </details>
  );
}
