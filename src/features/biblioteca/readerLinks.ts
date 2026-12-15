import { useEffect, useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import type { LibraryItem } from "@/shared/types/domain";

export function readerLabel(item: LibraryItem) {
  if (item.trashed) return;
  if (item.studio) return "Abrir no quadro";
  if (item.fileId && /\.pdf$/i.test(item.fileName || "")) return "Ler PDF";
  if (item.fileId || item.content?.trim() || (item.type === "Documento" && item.content !== undefined)) return "Ler documento";
}

// Só a aba de origem grava o progresso, evitando conflitos de revisão entre abas.
export function useReaderLinks() {
  const { state, updateLibraryItem } = useCaderno();
  const [channel] = useState(() => "leitura-" + crypto.randomUUID());

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const connection = new BroadcastChannel(channel);
    connection.onmessage = ({ data }) => {
      const item = state.library.find(i => i.id === data?.id && !i.trashed);
      if (!item) return;
      const page = data.page;
      if (data.bookmarks && item.pages && Array.isArray(data.bookmarks) &&
          data.bookmarks.every((n: number) => Number.isInteger(n) && n > 0 && n <= item.pages!)) {
        updateLibraryItem(item.id, { bookmarks: data.bookmarks });
        connection.postMessage({ received: data.token });
        return;
      }
      const progress = item.pages && Number.isInteger(page) && page > 0 && page <= item.pages
        ? { page, reading: page === item.pages ? "Concluído" as const : "Lendo" as const }
        : {};
      updateLibraryItem(item.id, { accessed: Date.now(), ...progress });
    };
    return () => connection.close();
  }, [channel, state.library, updateLibraryItem]);

  return (item: LibraryItem) => item.studio && !item.trashed
    ? "/biblioteca?" + new URLSearchParams({ quadro: item.boardId || item.id, ler: item.id })
    : readerLabel(item)
    ? `/biblioteca/ler/${encodeURIComponent(item.id)}#${channel}`
    : undefined;
}
