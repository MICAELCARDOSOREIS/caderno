"use client";

import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import { libraryUseCases as defaultLibraryUseCases } from "../di/container";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";

export function useTransferViewModel(
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
) {
  const { state, addLibraryItem } = useCaderno();
  const [notice, setNotice] = useState("");

  function downloadCatalog() {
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

  async function importCatalog(file: File) {
    try {
      const rawText = await file.text();
      const { rootItems, childItems, importedCount, skippedDuplicates } =
        libraryUseCases.prepareCatalogImport(
          rawText,
          file.size,
          state.library,
          state as unknown as Record<string, unknown>,
        );

      const ids = new Map<string, string>();
      for (const entry of rootItems) {
        const created = addLibraryItem(entry.item);
        if (entry.oldId) ids.set(entry.oldId, created);
      }
      for (const entry of childItems) {
        addLibraryItem({ ...entry.item, boardId: ids.get(entry.oldBoardId) });
      }
      setNotice(
        "Importados: " + importedCount + ". Duplicados ignorados: " + skippedDuplicates + ".",
      );
    } catch (err) {
      setNotice(
        err instanceof DomainError
          ? err.message
          : "Use um catálogo JSON válido de até 4 MB.",
      );
    }
  }

  return [{ notice }, { downloadCatalog, importCatalog }] as const;
}
