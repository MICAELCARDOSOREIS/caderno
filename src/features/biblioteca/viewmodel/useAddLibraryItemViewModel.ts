"use client";

import { useState } from "react";
import { useCaderno } from "@/shared/lib/caderno-store";
import { DomainError } from "@/shared/model/errors/DomainErrors";
import type { LibraryItem } from "@/shared/types/domain";
import { libraryUseCases as defaultLibraryUseCases } from "../di/container";
import type { AddLibraryItemInput } from "../model/libraryTypes";
import type { ILibraryUseCases } from "../usecase/LibraryUseCases";

type Draft = { title: string; subtitle: string; url: string; file?: File };

function drafts(file?: File): Record<LibraryItem["type"], Draft> {
  const empty = { title: "", subtitle: "", url: "" };
  return {
    Documento: { ...empty, file, title: file?.name.replace(/\.[^.]+$/, "") ?? "" },
    Livro: empty,
    Link: empty,
  };
}

export function useAddLibraryItemViewModel(
  onAdd: (input: Omit<LibraryItem, "id" | "addedLabel">) => void,
  onClose: () => void,
  libraryUseCases: ILibraryUseCases = defaultLibraryUseCases,
  initialFile?:File,
) {
  const { state } = useCaderno();
  const [type, setType] = useState<LibraryItem["type"]>("Documento");
  const [forms, setForms] = useState(() => drafts(initialFile));
  const { title, subtitle, url, file } = forms[type];

  function change(patch: Partial<Draft>) {
    setForms(current => ({ ...current, [type]: { ...current[type], ...patch } }));
    setError("");
  }

  const [spaceId, setSpaceId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function clear() {
    setType("Documento");
    setForms(drafts());
    setSpaceId("");
    setError("");
    onClose();
  }

  function resetAndClose() {
    if (busy) return;
    clear();
  }

  function handleFileChange(nextFile?: File) {
    if (busy) return;
    if (nextFile && (!nextFile.size || nextFile.size > 15 * 1024 ** 2 || !/\.(pdf|docx|txt|md|markdown)$/i.test(nextFile.name))) {
      setError("Escolha um PDF, DOCX, TXT ou Markdown não vazio de até 15 MB.");
      return;
    }
    const autoTitle = file?.name.replace(/\.[^.]+$/, "");
    change({
      file: nextFile,
      title: !title.trim() || title === autoTitle ? nextFile?.name.replace(/\.[^.]+$/, "") ?? "" : title,
    });
  }

  async function submit(input: Pick<AddLibraryItemInput, "collection" | "tagsRaw">) {
    if (busy) return;
    let validated: ReturnType<ILibraryUseCases["validateNewItem"]>;
    try {
      validated = libraryUseCases.validateNewItem(
        {
          type,
          title,
          subtitle,
          url,
          collection: input.collection,
          tagsRaw: input.tagsRaw,
          spaceId,
          file,
        },
        state.library,
      );
    } catch (err) {
      setError(err instanceof DomainError ? err.message : "Dados inválidos.");
      return;
    }

    if (
      validated.isDuplicate &&
      !window.confirm("Já existe um material com esse título ou URL. Salvar outra cópia?")
    ) {
      return;
    }

    let attachment: Partial<LibraryItem> = {};
    if (file) {
      setBusy(true);
      try {
        attachment = await libraryUseCases.processAndUploadAttachment(file, state.user.email);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Falha ao importar.");
        return;
      } finally {
        setBusy(false);
      }
    }

    onAdd({
      ...attachment,
      ...validated.draft,
    });
    clear();
  }

  return [
    {
      type,
      title,
      subtitle,
      url,
      spaceId,
      error,
      busy,
      spaces: state.spaces,
      fileName:file?.name,
    },
    {
      setType: (next: LibraryItem["type"]) => {
        setType(next);
        setError("");
      },
      setTitle: (title: string) => change({ title }),
      setSubtitle: (subtitle: string) => change({ subtitle }),
      setUrl: (url: string) => change({ url }),
      setSpaceId,
      handleFileChange,
      resetAndClose,
      submit,
    },
  ] as const;
}
